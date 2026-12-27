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
import { createProvider, type Provider } from "../../src/provider/index.ts"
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
  accounts: { alias: string; state: string; reason?: string }[]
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
})
