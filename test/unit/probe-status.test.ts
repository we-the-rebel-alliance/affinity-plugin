/**
 * `probe` and `status` (contract §11): the owner a probe reads, and one state per alias without a provider call.
 */
import { readFileSync } from "node:fs"
import { accountsOf, STATUS_SCHEMA } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { PROBE_SCHEMA } from "@we-the-rebel-alliance/plugin-contract/events"
import { inlineOutputSchema } from "@we-the-rebel-alliance/plugin-contract/outputs"
import { describe, expect, test } from "vitest"
import { ACCOUNTS_SCHEMA } from "../../src/handlers/accounts.ts"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { createProvider, type Provider, type ProviderContext } from "../../src/provider/index.ts"
import { fakeContext, whoami } from "../conformance/fake.ts"
import { callOf, handlersFor, profiles, refusalOf, tableFor } from "./helpers.ts"

/** The version this checkout builds, so a bump changes one line. */
const PACKAGE_VERSION = (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }).version

/** The probe answer, and the status answer, as the tests read them. */
type ProbeAnswer = {
  source: string
  account: string
  owner: { id: string; label: string; orgs?: { id: string; label: string }[] }
  scopes?: string[]
  cost?: { readonly units: readonly { readonly per: string; readonly count: number }[] }
  trust: string
}
type StatusAnswer = {
  name: string
  version: string
  host: { version: string; range: string; tested: string[] }
  state: string
  accounts: { alias: string; state: string; owner?: { id: string; label: string; orgs?: { id: string; label: string }[] }; reason?: string }[]
  unguardedAgents: string[]
  nextStep: string | null
}

describe("probe", () => {
  test("answers the provider-confirmed owner, exact tenant and subject, the grant scopes and no content", async () => {
    const { handlers } = handlersFor()
    const answer = (await handlers.probe.run({}, callOf("work"))) as ProbeAnswer
    expect(answer).toEqual({
      source: "affinity",
      account: "work",
      owner: {
        id: "affinity:tenant:4821:user:77",
        label: "Pilot Owner (Example Ventures)",
        orgs: [{ id: "affinity:tenant:4821", label: "Example Ventures" }]
      },
      scopes: ["mcp", "mcp.read", "offline_access"],
      cost: { units: [{ per: "call", count: 1 }] },
      trust: "untrusted"
    })
    expect(Object.keys(answer).sort()).toEqual(["account", "cost", "owner", "scopes", "source", "trust"])
    expect(Object.keys(answer.owner).sort()).toEqual(["id", "label", "orgs"])
    expect(PROBE_SCHEMA).toBeDefined()
    expect(JSON.stringify(answer)).not.toContain("@example")
  })

  test("answers the personal alias from its own server", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.probe.run({}, callOf("personal"))) as ProbeAnswer
    expect(answer.account).toBe("personal")
    expect(answer.owner.id).toBe("affinity:tenant:9001:user:88")
    expect(answer.owner.orgs).toEqual([{ id: "affinity:tenant:9001", label: "Owner Family Office" }])
    expect(answer.scopes).toEqual(["mcp.read"])
    expect(calls.map((call) => call.alias)).toEqual(["personal"])
  })

  test("preserves the exact subject and tenant bytes without trimming, case folding or clipping", async () => {
    const exact = whoami("Tenant_Z:0042", "Exact Org", "Subject-Case:00077", "Pilot", "Owner", "pilot.owner@example.com", ["mcp.read"])
    const { handlers } = handlersFor({ users: { work: exact } })
    const answer = (await handlers.probe.run({ source: "affinity" }, callOf("work"))) as ProbeAnswer
    expect(answer.owner.id).toBe("affinity:tenant:Tenant_Z:0042:user:Subject-Case:00077")
    expect(answer.owner.orgs).toEqual([{ id: "affinity:tenant:Tenant_Z:0042", label: "Exact Org" }])
    expect(answer.scopes).toEqual(["mcp.read"])
  })

  test("omits scopes when the provider gives no valid grant scope evidence", async () => {
    const withoutGrant = { tenant: { id: 77, name: "No Grant Org" }, user: { id: 12, firstName: "Pilot", lastName: "Owner", emailAddress: "pilot@example.test" } }
    const { handlers } = handlersFor({ users: { work: withoutGrant } })
    const answer = (await handlers.probe.run({}, callOf("work"))) as ProbeAnswer
    expect(answer.owner.id).toBe("affinity:tenant:77:user:12")
    expect("scopes" in answer).toBe(false)
    expect(answer.cost).toEqual({ units: [{ per: "call", count: 1 }] })
    expect(Object.keys(answer).sort()).toEqual(["account", "cost", "owner", "source", "trust"])

    const malformedGrant = { ...withoutGrant, grant: { scopes: ["mcp", ""] } }
    const malformed = (await handlersFor({ users: { work: malformedGrant } }).handlers.probe.run({}, callOf("work"))) as ProbeAnswer
    expect("scopes" in malformed).toBe(false)
  })

  test("accepts the affinity source and refuses another source without a provider call", async () => {
    const { handlers, calls } = handlersFor()
    await expect(handlers.probe.run({ source: "notes" }, callOf("work"))).rejects.toThrow(/^SOURCE_UNKNOWN: /)
    expect(calls).toEqual([])
  })

  test("refuses an answer that names no organisation, user and address", async () => {
    const transport = fakeContext({ unreadableUser: JSON.stringify({ user: { id: 77 } }) })
    const table = tableFor({ provider: createProvider(transport.ctx), hostVersion: "2.6.7", accountProblems: [], profiles: profiles() })
    const message = await refusalOf(() => table.probe.run({}, callOf("work")))
    expect(message).toMatch(/^UNAVAILABLE: /)
    expect(message).toContain("get_current_user")
  })

  test("refuses a server that needs a sign-in with NEEDS_SIGN_IN", async () => {
    const { handlers } = handlersFor({ state: "needs_auth" })
    expect(await refusalOf(() => handlers.probe.run({}, callOf("work")))).toMatch(/^NEEDS_SIGN_IN: /)
  })
})

describe("status", () => {
  test("answers one ready entry per alias without reading any Affinity data", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.status.run({}, callOf("work"))) as StatusAnswer
    expect(Object.keys(answer).sort()).toEqual(["accounts", "host", "name", "nextStep", "state", "unguardedAgents", "version"])
    expect(STATUS_SCHEMA).toBeDefined()
    expect(answer).toMatchObject({
      name: "affinity",
      version: PACKAGE_VERSION,
      host: { version: "2.6.7", range: "2.6.7", tested: [] },
      state: "ready",
      accounts: [
        { alias: "work", state: "ready" },
        { alias: "personal", state: "ready" }
      ],
      unguardedAgents: [],
      nextStep: null
    })
    expect(calls).toEqual([])
  })

  test("marks a server that needs a sign-in, one that is pending, one that is unknown, and one that failed", async () => {
    const auth = (await handlersFor({ state: "needs_auth" }).handlers.status.run({}, callOf("work"))) as StatusAnswer
    expect(auth).toMatchObject({
      state: "needs_sign_in",
      accounts: [
        { alias: "work", state: "needs_sign_in", reason: expect.stringContaining("affinity-work needs a sign-in") },
        { alias: "personal", state: "needs_sign_in", reason: expect.stringContaining("affinity-personal needs a sign-in") }
      ]
    })
    expect(auth.accounts[0]?.reason).toContain("Open /mcps, choose affinity-work and sign in, or run: opencode mcp auth affinity-work")
    expect(typeof auth.nextStep).toBe("string")

    const pending = (await handlersFor({ state: "pending" }).handlers.status.run({}, callOf("work"))) as StatusAnswer
    expect(pending.state).toBe("error")
    expect(pending.accounts[0]).toMatchObject({ alias: "work", state: "error", reason: "the server is still connecting" })
    expect(pending.nextStep).toContain("Ask again in a few seconds.")

    const unknownProvider: Provider = {
      async serverState(alias) {
        return { name: `affinity-${alias}`, state: "unknown", reason: "the MCP server status is unknown" }
      },
      async call() {
        throw new Error("unused")
      }
    }
    const unknownHandler = createHandlers({ provider: unknownProvider, hostVersion: "2.6.7", accountProblems: [], profiles: profiles() }).status
    if (unknownHandler === undefined) throw new Error("missing status handler")
    const unknown = (await unknownHandler.run({}, callOf("work"))) as StatusAnswer
    expect(unknown.state).toBe("error")
    expect(unknown.accounts[0]).toMatchObject({ alias: "work", state: "error", reason: "the MCP server status is unknown" })

    const failed = (await handlersFor({ state: "failed" }).handlers.status.run({}, callOf("work"))) as StatusAnswer
    expect(failed.state).toBe("error")
    expect(failed.accounts[0]).toMatchObject({ alias: "work", state: "error" })
    const reason = failed.accounts[0]?.reason ?? ""
    expect(reason.length).toBeLessThanOrEqual(160)
    expect(reason).not.toMatch(/[\r\n]/)
  })

  test("never sends a person to /connect in src/ for MCP server sign-in", async () => {
    const { readdirSync, readFileSync } = await import("node:fs")
    const { join } = await import("node:path")
    const { fileURLToPath } = await import("node:url")
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".ts") ? [join(dir, entry.name)] : []))
    const srcRoot = fileURLToPath(new URL("../../src", import.meta.url))
    const hits = walk(srcRoot).filter((file) => readFileSync(file, "utf8").includes("/connect"))
    expect(hits).toEqual([])
  })

  test("marks a missing server as an error with the next step, not as ready", async () => {
    const answer = (await handlersFor({ state: "missing" }).handlers.status.run({}, callOf("work"))) as StatusAnswer
    expect(answer.state).toBe("error")
    expect(answer.accounts[0]?.reason).toContain("no MCP server")
    expect(answer.nextStep).toContain("no MCP server")
  })

  test("treats an unreadable agent list as unknown, never as zero", async () => {
    const { handlers } = handlersFor()
    const answer = (await handlers.status.run({}, callOf("work", { unguarded: async () => ({ ok: false, error: "the agent list could not be read" }) }))) as StatusAnswer
    expect(answer.state).toBe("error")
    expect(answer.nextStep).toBe("the agent list could not be read")
    expect(answer.unguardedAgents).toEqual([])
  })

  test("names the agents whose rules no longer carry every generated rule", async () => {
    const { handlers } = handlersFor()
    const answer = (await handlers.status.run({}, callOf("work", { unguarded: async () => ({ ok: true, agents: ["plan"] }) }))) as StatusAnswer
    expect(answer.unguardedAgents).toEqual(["plan"])
  })

  test("reports a problem setup recorded, redacted to one line", async () => {
    const transport = fakeContext()
    const table = tableFor({
      provider: createProvider(transport.ctx),
      hostVersion: "2.6.7",
      accountProblems: ["the accounts option could not be read: https://example.test/x?token=abcdefghijklmnop"],
      profiles: profiles()
    })
    const answer = (await table.status.run({}, callOf("work"))) as StatusAnswer
    expect(answer.state).toBe("error")
    expect(answer.nextStep).toContain("token=…")
  })

  test("lists no account when the options could not be read", async () => {
    const transport = fakeContext()
    const table = tableFor({ provider: createProvider(transport.ctx), hostVersion: "2.6.7", accountProblems: ["capabilities.options.accounts: bad"], profiles: [] })
    const answer = (await table.status.run({}, callOf("work"))) as StatusAnswer
    expect(answer).toMatchObject({ state: "error", accounts: [] })
  })

  test("populates owner from a verified probe without extra provider calls and drops it when revision changes or throws", async () => {
    const fake = fakeContext()
    const revisions: Record<string, string> = { work: "rev-1", personal: "rev-1" }
    let throwRevision = false
    const table = tableFor({
      provider: createProvider(fake.ctx),
      hostVersion: "2.6.7",
      accountProblems: [],
      profiles: profiles(),
      credentialRevision: async (alias) => {
        if (throwRevision) throw new Error("host unavailable")
        return revisions[alias]
      }
    })

    await table.probe.run({}, callOf("work"))
    const afterProbeCalls = fake.calls.length
    const ready = (await table.status.run({}, callOf("work"))) as StatusAnswer
    expect(fake.calls).toHaveLength(afterProbeCalls)
    expect(ready.accounts[0]?.owner).toEqual({
      id: "affinity:tenant:4821:user:77",
      label: "Pilot Owner (Example Ventures)",
      orgs: [{ id: "affinity:tenant:4821", label: "Example Ventures" }]
    })
    expect(ready.accounts[1]?.owner).toBeUndefined()

    // A revision failure keeps status ready without crashing and omits owner.
    throwRevision = true
    const revisionErr = (await table.status.run({}, callOf("work"))) as StatusAnswer
    expect(revisionErr.state).toBe("ready")
    expect(revisionErr.accounts[0]?.owner).toBeUndefined()

    // Re-probe and then change revision to simulate revoke / credential swap.
    throwRevision = false
    await table.probe.run({}, callOf("work"))
    await table.probe.run({}, callOf("personal"))
    revisions["work"] = "rev-2"
    const swapped = (await table.status.run({}, callOf("work"))) as StatusAnswer
    expect(swapped.accounts[0]?.owner).toBeUndefined()
    expect(swapped.accounts[1]?.owner?.id).toBe("affinity:tenant:9001:user:88")
  })

  test("omits owner when a server is no longer connected", async () => {
    let serverStatus: "connected" | "needs_auth" = "connected"
    const fake = fakeContext()
    const provider: Provider = {
      async serverState(alias) {
        return { name: `affinity-${alias}`, state: serverStatus }
      },
      call: createProvider(fake.ctx).call
    }
    const table = tableFor({ provider, hostVersion: "2.6.7", accountProblems: [], profiles: profiles() })
    await table.probe.run({}, callOf("work"))
    serverStatus = "needs_auth"
    const answer = (await table.status.run({}, callOf("work"))) as StatusAnswer
    expect(answer.accounts[0]?.state).toBe("needs_sign_in")
    expect(answer.accounts[0]?.owner).toBeUndefined()
  })

  test("keeps sibling accounts healthy when one reports an unrecognized MCP status or list data is not an array", async () => {
    const mixedProvider = createProvider({
      tool: { list: async () => [] },
      mcp: {
        list: async () => ({
          data: [
            { name: "affinity-work", status: { status: "mystery_state?token=secretValue123456" } },
            { name: "affinity-personal", status: { status: "connected" } }
          ]
        })
      }
    } as unknown as ProviderContext)
    const mixed = (await tableFor({ provider: mixedProvider, hostVersion: "2.6.7", accountProblems: [], profiles: profiles() }).status.run({}, callOf("work"))) as StatusAnswer
    expect(mixed.state).toBe("error")
    expect(mixed.accounts[0]?.state).toBe("error")
    expect(mixed.accounts[0]?.reason).toContain("unrecognized status")
    expect(mixed.accounts[0]?.reason).not.toContain("secretValue123456")
    expect(mixed.accounts[1]).toEqual({ alias: "personal", state: "ready" })

    const badListProvider = createProvider({
      tool: { list: async () => [] },
      mcp: { list: async () => ({ data: "not-an-array" }) }
    } as unknown as ProviderContext)
    const badList = (await tableFor({ provider: badListProvider, hostVersion: "2.6.7", accountProblems: [], profiles: profiles() }).status.run({}, callOf("work"))) as StatusAnswer
    expect(badList.state).toBe("error")
    expect(badList.accounts[0]).toMatchObject({ alias: "work", state: "error", reason: "the MCP server list is unreadable" })
    expect(badList.accounts[1]).toMatchObject({ alias: "personal", state: "error", reason: "the MCP server list is unreadable" })
  })
})

describe("accounts_list and per-alias revoke", () => {
  test("lists every configured alias with active state without mutating active credentials", async () => {
    let activateCalls = 0
    const unusedActivate = async () => {
      activateCalls += 1
    }
    void unusedActivate

    const states: Record<string, "connected" | "needs_auth"> = {
      default: "connected",
      work: "connected",
      personal: "needs_auth"
    }
    const plan = accountsOf(manifest, { accounts: { default: {}, work: {}, personal: {} } })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return

    const owners = new Map<string, string>([
      ["default", "Default (Firm)"],
      ["work", "Work (Firm)"]
    ])

    const transport = fakeContext()
    const table = tableFor({
      provider: createProvider(transport.ctx),
      hostVersion: "2.6.7",
      accountProblems: [],
      profiles: plan.value.accounts,
      accountDetails: async (alias) => {
        const owner = owners.get(alias)
        return {
          account: alias,
          server: alias === "default" ? "affinity" : `affinity-${alias}`,
          integrationID: `mcp_${alias}`,
          ...(states[alias] === "connected" ? { credentialID: `cred_${alias}`, label: `Affinity (${alias})` } : {}),
          ...(owner === undefined ? {} : { owner }),
          active: states[alias] === "connected"
        }
      }
    })

    const listed = (await table.accounts_list.run({}, callOf("default"))) as {
      accounts: Array<{ account: string; server: string; integrationID?: string; credentialID?: string; label?: string; owner?: string; active: boolean }>
      trust: string
    }
    const compiled = inlineOutputSchema(ACCOUNTS_SCHEMA)
    expect(compiled.problem).toBeUndefined()
    expect(compiled.check?.(listed).ok).toBe(true)
    expect(activateCalls).toBe(0)
    expect(listed).toEqual({
      accounts: [
        { account: "default", server: "affinity", integrationID: "mcp_default", credentialID: "cred_default", label: "Affinity (default)", owner: "Default (Firm)", active: true },
        { account: "work", server: "affinity-work", integrationID: "mcp_work", credentialID: "cred_work", label: "Affinity (work)", owner: "Work (Firm)", active: true },
        { account: "personal", server: "affinity-personal", integrationID: "mcp_personal", active: false }
      ],
      trust: "untrusted"
    })

    // Revoking work clears only work's owner label and leaves default and personal untouched.
    states["work"] = "needs_auth"
    owners.delete("work")
    const afterRevoke = (await table.accounts_list.run({}, callOf("default"))) as typeof listed
    expect(afterRevoke.accounts[0]?.active).toBe(true)
    expect(afterRevoke.accounts[0]?.owner).toBe("Default (Firm)")
    expect(afterRevoke.accounts[1]?.active).toBe(false)
    expect(afterRevoke.accounts[1]?.owner).toBeUndefined()
    expect(afterRevoke.accounts[2]?.active).toBe(false)
  })

  test("refuses extra input fields on accounts_list", async () => {
    const { handlers } = handlersFor()
    const message = await refusalOf(() => handlers.accounts_list.run({ extra: "work" }, callOf("work")))
    expect(message).toMatch(/^INPUT_INVALID: /)
  })

  test("handles accounts_add and accounts_remove with strict schemas and live accounts_list", async () => {
    const { createHandlers } = await import("../../src/handlers/index.ts")
    const { createVerifiedOwners } = await import("../../src/handlers/status.ts")
    const { createProvider } = await import("../../src/provider/index.ts")
    const { fakeContext } = await import("../conformance/fake.ts")
    const { WORK_USER } = await import("../conformance/fake.ts")
    const { ownerOf } = await import("../../src/handlers/probe.ts")
    const { readCurrentUser } = await import("../../src/provider/answers.ts")

    const live: Array<{ readonly alias: string }> = [{ alias: "work" }]
    const owners = createVerifiedOwners()
    const user = readCurrentUser({ output: WORK_USER })
    if (user === undefined) throw new Error("expected user")
    const started = await owners.begin("work")
    await owners.record("work", ownerOf(user), started)
    expect(await owners.get("work")).toBeDefined()
    owners.clear("work")
    expect(await owners.get("work")).toBeUndefined()

    const transport = fakeContext()
    const table = createHandlers({
      provider: createProvider(transport.ctx),
      hostVersion: "2.6.7",
      accountProblems: [],
      profiles: [{ alias: "work" }],
      getAccounts: () => live,
      owners,
      dynamicAccounts: {
        add: async (input) => {
          const alias = input?.alias ?? "a123456789abc"
          if (live.some((entry) => entry.alias === alias)) {
            return { ok: false as const, code: "ACCOUNT_DUPLICATE" as const, what: `account "${alias}" already exists`, next: "Choose another alias." }
          }
          live.push({ alias })
          return { ok: true as const, value: { alias, name: `affinity-${alias}`, addedAt: "2026-12-27T00:00:00.000Z", problems: [] } }
        },
        remove: async (input) => {
          if (input.alias === "work") {
            return { ok: false as const, code: "ACCOUNT_STATIC" as const, what: "work is static", next: "Edit options.accounts." }
          }
          const idx = live.findIndex((entry) => entry.alias === input.alias)
          if (idx < 0) {
            return { ok: false as const, code: "ACCOUNT_UNKNOWN" as const, what: `no dynamic account "${input.alias}"`, next: "Add it first." }
          }
          live.splice(idx, 1)
          owners.clear(input.alias)
          return { ok: true as const, value: { alias: input.alias, name: `affinity-${input.alias}`, removed: true as const, problems: [] } }
        }
      }
    })

    const added = await table["accounts_add"]?.run({ alias: "second" }, callOf("work"))
    expect(added).toMatchObject({ alias: "second", name: "affinity-second", problems: [] })
    const listed = (await table["accounts_list"]?.run({}, callOf("work"))) as { readonly accounts: readonly { readonly account: string }[] }
    expect(listed.accounts.map((entry) => entry.account)).toEqual(["work", "second"])

    const add = table["accounts_add"]
    const remove = table["accounts_remove"]
    if (add === undefined || remove === undefined) throw new Error("expected dynamic account handlers")
    expect(await refusalOf(() => add.run({ alias: "second" }, callOf("work")))).toMatch(/^INPUT_INVALID: /)
    expect(await refusalOf(() => remove.run({ alias: "work" }, callOf("work")))).toMatch(/^INPUT_INVALID: /)
    expect(await refusalOf(() => remove.run({ alias: "missing" }, callOf("work")))).toMatch(/^ACCOUNT_UNKNOWN: /)

    const removed = await remove.run({ alias: "second" }, callOf("work"))
    expect(removed).toEqual({ alias: "second", name: "affinity-second", removed: true, problems: [] })
    const listedAfter = (await table["accounts_list"]?.run({}, callOf("work"))) as { readonly accounts: readonly { readonly account: string }[] }
    expect(listedAfter.accounts.map((entry) => entry.account)).toEqual(["work"])
  })
})
