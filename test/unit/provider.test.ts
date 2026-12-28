/**
 * The provider client: the alias's own server, the vendor tool's derived id, and the contract's error codes.
 *
 * These are the paths a real host takes too: `ctx.tool.list()` and `tool.execute` over the server that `accountName`
 * derived, so a rule for one alias's tools never matches another alias's.
 */
import { Error as ToolError } from "@opencode/plugin/promise/tool"
import { toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { accountName } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { createMcpActionAllowance, DECLINED_NEXT_STEP } from "@we-the-rebel-alliance/plugin-contract/register"
import { describe, expect, test } from "vitest"
import { OAUTH_SCOPE, serverConfig, serverName } from "../../src/accounts.ts"
import { manifest } from "../../src/manifest.ts"
import { RAW_WRITE_ROUTES } from "../../src/mcp-routes.ts"
import { createProvider, mcpServerUrl, type ProviderContext } from "../../src/provider/index.ts"
import { fakeContext, NOW } from "../conformance/fake.ts"
import { callOf, refusalOf } from "./helpers.ts"

const AT = callOf("work")
/** A bearer token, assembled at runtime so the file holds no credential-shaped literal. */
const BEARER = ["Kq7T", "z2Lm", "9Rp4", "Vw8B", "n3Cd"].join("")

/** A context with one tool that throws what a test names, for the paths the fake transport does not model. */
function throwingContext(error: unknown): ProviderContext {
  return {
    tool: { list: async () => [{ id: toolAction("affinity-work", "get_meetings"), execute: async () => Promise.reject(error) }] },
    mcp: {
      list: async () => ({
        data: [
          { name: "affinity-work", status: { status: "connected" } },
          { name: "affinity-personal", status: { status: "connected" } }
        ]
      })
    }
  } as unknown as ProviderContext
}

describe("the provider", () => {
  test("names the endpoint once, for every alias", () => {
    expect(mcpServerUrl()).toBe("https://mcp.affinity.co/mcp")
    expect(mcpServerUrl()).toBe("https://mcp.affinity.co/mcp")
  })

  test("derives one server per alias", () => {
    expect(accountName("affinity", "default")).toBe("affinity")
    expect(serverName("default")).toBe("affinity")
    expect(serverName("work")).toBe("affinity-work")
    expect(serverName("personal")).toBe("affinity-personal")
  })

  test("sets the pinned scope, and the profile's client id only when it has one", () => {
    expect(serverConfig({})).toEqual({ type: "remote", url: "https://mcp.affinity.co/mcp", oauth: { scope: OAUTH_SCOPE }, timeout: { execution: 120_000 } })
    const clientId = "5d8b4c1e-7a2f-4d3b-9c6e-1f0a2b3c4d5e"
    expect(serverConfig({ clientId })).toEqual({
      type: "remote",
      url: "https://mcp.affinity.co/mcp",
      oauth: { client_id: clientId, scope: "mcp mcp.read offline_access" },
      timeout: { execution: 120_000 }
    })
  })

  test("calls the alias's own server and tool, never another alias's", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const answer = await provider.call("personal", "get_current_user", {}, callOf("personal"))
    expect(fake.calls.map((entry) => entry.alias)).toEqual(["personal"])
    expect(answer.output).toMatchObject({ tenant: { id: 9001 } })
    // The ids the provider looked up are the ones the contract derives: affinity-personal_get_current_user.
    expect(toolAction(serverName("personal"), "get_current_user")).toBe("affinity-personal_get_current_user")
  })

  test("answers each alias from its own server", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const work = await provider.call("work", "get_current_user", {}, AT)
    const personal = await provider.call("personal", "get_current_user", {}, callOf("personal"))
    expect(work.output).toMatchObject({ tenant: { id: 4821 } })
    expect(personal.output).toMatchObject({ tenant: { id: 9001 } })
  })

  test("refuses a server that needs a sign-in with NEEDS_SIGN_IN and the alias to sign in", async () => {
    const fake = fakeContext({ state: "needs_auth" })
    const provider = createProvider(fake.ctx)
    const message = await refusalOf(() => provider.call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^NEEDS_SIGN_IN: /)
    expect(message).toContain("affinity-work needs a sign-in")
    expect(message).toContain("Open /mcps, choose affinity-work and sign in, or run: opencode mcp auth affinity-work")
    expect(message).not.toContain("/connect")
    expect(message).toContain("Next step: ")
    expect(fake.calls).toEqual([])
  })

  test("maps an undefined server status to unknown instead of pending or ready", async () => {
    const provider = createProvider({
      tool: { list: async () => [] },
      mcp: { list: async () => ({ data: [{ name: "affinity-work", status: {} }] }) }
    } as unknown as ProviderContext)
    expect(await provider.serverState("work")).toEqual({
      name: "affinity-work",
      state: "unknown",
      reason: "the MCP server status is unknown"
    })
    const message = await refusalOf(() => provider.call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^UNAVAILABLE: /)
    expect(message).toContain("status is unknown")
  })

  test("maps unrecognized MCP statuses to unknown with a redacted reason without affecting sibling accounts", async () => {
    const provider = createProvider({
      tool: { list: async () => [] },
      mcp: {
        list: async () => ({
          data: [
            { name: "affinity-work", status: { status: `retrying Bearer ${BEARER}` } },
            { name: "affinity-personal", status: { status: "connected" } }
          ]
        })
      }
    } as unknown as ProviderContext)
    const work = await provider.serverState("work")
    expect(work.name).toBe("affinity-work")
    expect(work.state).toBe("unknown")
    expect(work.reason).toContain("unrecognized status")
    expect(work.reason).not.toContain(BEARER)
    expect(work.reason).toContain("Bearer …")
    expect(await provider.serverState("personal")).toEqual({ name: "affinity-personal", state: "connected" })

    const missingLiteral = createProvider({
      tool: { list: async () => [] },
      mcp: { list: async () => ({ data: [{ name: "affinity-work", status: { status: "missing" } }] }) }
    } as unknown as ProviderContext)
    expect((await missingLiteral.serverState("work")).state).toBe("unknown")
  })

  test("guards non-array mcp.list() data without throwing", async () => {
    for (const listed of [undefined, null, {}, { data: "not-an-array" }, { data: 42 }]) {
      const provider = createProvider({
        tool: { list: async () => [] },
        mcp: { list: async () => listed }
      } as unknown as ProviderContext)
      expect(await provider.serverState("work")).toEqual({
        name: "affinity-work",
        state: "unknown",
        reason: "the MCP server list is unreadable"
      })
    }
  })

  test("refuses a missing server with UNAVAILABLE, a state and a next step", async () => {
    const fake = fakeContext({ state: "missing" })
    const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^UNAVAILABLE: /)
    expect(message).toContain("affinity-work")
    expect(message).toContain("no server")
    expect(message).toContain("Next step: ")
  })

  for (const [state, expected] of [
    ["failed", "failed"],
    ["disabled", "disabled"],
    ["pending", "still connecting"]
  ] as const) {
    test(`refuses a ${state} server with UNAVAILABLE rather than waiting on it`, async () => {
      const fake = fakeContext({ state })
      const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
      expect(message).toMatch(/^UNAVAILABLE: /)
      expect(message).toContain(expected)
      expect(fake.calls).toEqual([])
    })
  }

  test("refuses a connected server that lists no such tool", async () => {
    const provider = createProvider({
      tool: { list: async () => [] },
      mcp: { list: async () => ({ data: [{ name: "affinity-work", status: { status: "connected" } }] }) }
    } as unknown as ProviderContext)
    const message = await refusalOf(() => provider.call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^UNAVAILABLE: /)
    expect(message).toContain("affinity-work_get_meetings")
  })

  test("maps Affinity's rate limit to RATE_LIMITED, one redacted line with its request id", async () => {
    const fake = fakeContext({ fail: { tool: "get_meetings", message: "Rate limit exceeded for this organisation" } })
    const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^RATE_LIMITED: /)
    expect(message).toContain("req_0001_get_meetings")
    expect(message).toContain("Next step: ")
    expect(message.split("\n")).toHaveLength(1)
  })

  test("preserves retryAfterSec on RATE_LIMITED vendor errors", async () => {
    const err = Object.assign(new ToolError({ message: "429 Too Many Requests" }), { retryAfterSec: 42 })
    const provider = createProvider(throwingContext(err))
    let caught: unknown
    try {
      await provider.call("work", "get_meetings", {}, AT)
    } catch (error) {
      caught = error
    }
    expect((caught as { refusal?: { code?: string; retryAfterSec?: number } })?.refusal).toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSec: 42
    })
  })

  test("maps a missing scope to SCOPE_MISSING", async () => {
    const fake = fakeContext({ fail: { tool: "get_meetings", message: "Insufficient scope for this call" } })
    const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^SCOPE_MISSING: /)
    expect(message).toContain("mcp scope")
  })

  for (const variant of [
    "HTTP 401",
    "status:401",
    "401: session expired",
    "Unauthorized",
    "unauthorised",
    "unauthenticated",
    "invalid_token",
    "needs auth",
    "needs sign-in",
    "sign-in required",
    "needs_sign_in"
  ]) {
    test(`maps provider auth failure "${variant}" to NEEDS_SIGN_IN with sign-in guidance`, async () => {
      const fake = fakeContext({ fail: { tool: "get_meetings", message: variant } })
      const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
      expect(message).toMatch(/^NEEDS_SIGN_IN: /)
      expect(message).toContain("affinity-work needs a sign-in")
      expect(message).toContain("Open /mcps, choose affinity-work and sign in, or run: opencode mcp auth affinity-work")
      expect(message.split("\n")).toHaveLength(1)
    })
  }

  test("names the default server affinity for a vendor auth failure on the default alias", async () => {
    const provider = createProvider({
      tool: { list: async () => [{ id: toolAction("affinity", "get_meetings"), execute: async () => Promise.reject(new ToolError({ message: "HTTP 401" })) }] },
      mcp: { list: async () => ({ data: [{ name: "affinity", status: { status: "connected" } }] }) }
    } as unknown as ProviderContext)
    const message = await refusalOf(() => provider.call("default", "get_meetings", {}, callOf("default")))
    expect(message).toMatch(/^NEEDS_SIGN_IN: /)
    expect(message).toContain("affinity needs a sign-in")
    expect(message).toContain("Open /mcps, choose affinity and sign in, or run: opencode mcp auth affinity")
  })

  for (const variant of ["429 Too Many Requests", "status:429", "429: slowed down", "rate-limit exceeded", "monthly quota reached"]) {
    test(`maps rate-limit variant "${variant}" to RATE_LIMITED`, async () => {
      const fake = fakeContext({ fail: { tool: "get_meetings", message: variant } })
      const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
      expect(message).toMatch(/^RATE_LIMITED: /)
    })
  }

  for (const variant of ["403 insufficient_scope", "401 insufficient_scope", "Unauthorized: insufficient_scope"]) {
    test(`prefers SCOPE_MISSING over NEEDS_SIGN_IN for "${variant}"`, async () => {
      const fake = fakeContext({ fail: { tool: "get_meetings", message: variant } })
      const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
      expect(message).toMatch(/^SCOPE_MISSING: /)
    })
  }

  for (const variant of [
    "Error at src/index.ts:401:9",
    "Error at src/index.ts:401:12",
    "Error at src/index.ts:429:12",
    "missing entity rec-401",
    "missing entity rec-429",
    "failed for req_401",
    "response was 401 bytes",
    "response was 429 bytes",
    "read 429 records",
    "returned 401 items"
  ]) {
    test(`does not false-positive on "${variant}"`, async () => {
      const fake = fakeContext({ fail: { tool: "get_meetings", message: variant } })
      const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
      expect(message).toMatch(/^UNAVAILABLE: /)
    })
  }

  test("redacts bearer tokens and query parameter values on NEEDS_SIGN_IN", async () => {
    const fake = fakeContext({
      fail: {
        tool: "get_meetings",
        message: `HTTP 401: Bearer ${BEARER} https://mcp.affinity.co/mcp?token=${BEARER}&code=${BEARER}`
      }
    })
    const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^NEEDS_SIGN_IN: /)
    expect(message).not.toContain(BEARER)
    expect(message).toContain("Bearer …")
    expect(message).toContain("token=…")
    expect(message).toContain("code=…")
  })

  test("classifies long adversarial failure messages in linear time", async () => {
    const payloads = [`401${" ".repeat(100_000)}x`, `429${" ".repeat(100_000)}x`, `401${":".repeat(100_000)}`, `${"rec-401 ".repeat(15_000)}x`, `${"needs ".repeat(15_000)}x`]
    const start = performance.now()
    for (const payload of payloads) {
      const fake = fakeContext({ fail: { tool: "get_meetings", message: payload } })
      await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
    }
    expect(performance.now() - start).toBeLessThan(1000)
  })

  test("maps any other vendor failure to UNAVAILABLE and never leaks a token", async () => {
    const fake = fakeContext({ fail: { tool: "get_meetings", message: `Bad request: token Bearer ${BEARER} is expired` } })
    const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^UNAVAILABLE: /)
    expect(message).not.toContain(BEARER)
    expect(message).toContain("Bearer …")
  })

  test("maps a permission refusal to PERMISSION_DENIED with the final declined next step", async () => {
    const provider = createProvider(throwingContext(new ToolError({ message: "the rule says ask", error: { tag: "Permission.BlockedError" } })) as unknown as ProviderContext)
    const message = await refusalOf(() => provider.call("work", "get_meetings", {}, AT))
    expect(message).toMatch(/^PERMISSION_DENIED: /)
    expect(message).toContain("affinity-work_get_meetings")
    expect(message).toContain(DECLINED_NEXT_STEP)
    expect(message).not.toContain("session whose agent")
  })

  test("allows an action's inner vendor call when Code Mode maps nested permission sources to the enclosing execute call", async () => {
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases: ["work"], manifest, routes: RAW_WRITE_ROUTES })
    const action = toolAction(serverName("work"), "create_list_entry")
    let seen = ""
    const context = {
      tool: {
        list: async () => [
          {
            id: action,
            execute: async (_input: unknown, callContext: { id?: string | undefined }) => {
              seen = callContext.id ?? ""
              // The permission assertion settles asynchronously; the allowance must stay live until execute returns.
              await Promise.resolve()
              expect(allowance.allows("call_inner", action)).toBe(false)
              expect(allowance.allows("call_outer", action)).toBe(false)
              expect(allowance.allows(seen, action)).toBe(true)
              return { output: { id: 1 }, content: [] }
            }
          }
        ]
      },
      mcp: { list: async () => ({ data: [{ name: "affinity-work", status: { status: "connected" } }] }) }
    } as unknown as ProviderContext

    const answer = await createProvider(context, allowance).call("work", "create_list_entry", {}, { ...callOf("work"), id: "call_inner" })
    expect(answer.output).toEqual({ id: 1 })
    expect(seen).not.toBe("")
    expect(seen).not.toBe("call_inner")
    expect(seen).not.toBe("call_outer")
    expect(allowance.allows(seen, action)).toBe(false)
  })

  test("answers a call cancelled before it starts with the caller's own cancellation", async () => {
    const fake = fakeContext()
    const controller = new AbortController()
    controller.abort(new Error("stopped by the person"))
    const message = await refusalOf(() => createProvider(fake.ctx).call("work", "get_meetings", {}, callOf("work", { signal: controller.signal })))
    expect(message).toBe("stopped by the person")
    expect(fake.calls).toEqual([])
  })

  test("reads a server's state without a provider call", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    expect(await provider.serverState("work")).toEqual({ name: "affinity-work", state: "connected" })
    expect(await provider.serverState("personal")).toEqual({ name: "affinity-personal", state: "connected" })
    expect(fake.calls).toEqual([])
  })

  test("keeps the clock out of the provider: nothing time-dependent is read", () => {
    expect(NOW).toBe(Date.parse("2026-11-13T12:00:00.000Z"))
    expect(Object.keys(createProvider(fakeContext().ctx))).toEqual(["serverState", "call"])
  })
})
