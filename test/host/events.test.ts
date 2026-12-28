/**
 * `events_list` over OpenCode 2.6.7's real RPC door, with the fake Affinity transport the conformance suite uses.
 *
 * The page schema carries `pattern` keywords, and OpenCode 2.6.7 refuses to encode an RPC answer against a schema it
 * does not trust. `plugin-contract` v0.4.1 attaches its Standard Schema validator to every RPC output schema, so the
 * page crosses the door. This test drives the call to a successful page, so a contract below v0.4.1 fails here with
 * `rpc.invalid_output` rather than passing on the refusal paths alone.
 */
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Plugin } from "@opencode/plugin"
import type { OpenCode as OpenCodeSdk } from "@opencode/sdk"
import { DENY_ALL, type PermissionRule } from "@we-the-rebel-alliance/plugin-contract/access"
import { accountsOf } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { register } from "@we-the-rebel-alliance/plugin-contract/register"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createDailyCallBudget } from "../../src/daily-limit.ts"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { createProvider } from "../../src/provider/index.ts"
import { fakeContext, NOW } from "../conformance/fake.ts"

const OPTIONS = { access: "all", accounts: { work: {}, personal: {} } }
const plan = accountsOf(manifest, OPTIONS)
if (!plan.ok) throw new Error(plan.problems.join("; "))
const PROFILES = plan.value.accounts
const OPEN: readonly PermissionRule[] = [{ action: "*", resource: "*", effect: "allow" }]
const MEETINGS_FENCE: readonly PermissionRule[] = [
  DENY_ALL,
  { action: "affinity.events_list", resource: "*", effect: "allow" },
  { action: "affinity-work_get_current_user", resource: "*", effect: "allow" },
  { action: "affinity-work_get_meetings", resource: "*", effect: "allow" }
]
const COMPANIES_FENCE: readonly PermissionRule[] = [
  DENY_ALL,
  { action: "affinity.events_list", resource: "*", effect: "allow" },
  { action: "affinity-work_get_current_user", resource: "*", effect: "allow" },
  { action: "affinity-work_search_all_companies", resource: "*", effect: "allow" }
]

const storageMap = new Map<string, unknown>()
const fakeStorage = {
  get: async (key: string) => storageMap.get(key),
  set: async (key: string, value: unknown) => {
    storageMap.set(key, structuredClone(value))
  },
  delete: async (key: string) => {
    storageMap.delete(key)
  }
}
const fake = fakeContext()
const dailyBudget = createDailyCallBudget({ storage: fakeStorage, limit: 60 })

type Host = OpenCodeSdk.Interface
type RpcCall = (input: unknown, options?: { readonly location?: { readonly directory: string } }) => Promise<unknown>

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor<T>(read: () => Promise<T | undefined>, label: string, timeout = 10_000): Promise<T> {
  const start = Date.now()
  for (;;) {
    const value = await read()
    if (value !== undefined) return value
    if (Date.now() - start > timeout) throw new Error(`timed out waiting for ${label}`)
    await sleep(25)
  }
}

let directory: string
let opencode: Host
const previousDataHome = process.env["XDG_DATA_HOME"]

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "affinity-events-"))
  process.env["XDG_DATA_HOME"] = join(directory, "data")
  const provider = createProvider(fake.ctx)
  const plugin = Plugin.define({
    id: "affinity",
    async setup(ctx) {
      const wrapped = Object.assign(Object.create(ctx), { options: OPTIONS }) as typeof ctx
      const registration = await register(
        wrapped,
        manifest,
        createHandlers({ provider, hostVersion: ctx.app.version, accountProblems: [], profiles: PROFILES, dailyBudget, now: () => NOW })
      )
      return () => registration.dispose()
    }
  })
  const { OpenCode } = await import("@opencode/sdk")
  opencode = await OpenCode.create({ plugins: [plugin], log: { level: "error", emit: () => {} } })
  await opencode.sessions.create({ location: { directory }, agent: "build" })
  const first = (await opencode.sessions.list({ location: { directory } })).data[0]
  if (first === undefined) throw new Error("the host created no session to activate")
  await opencode.sessions.prompt({ sessionID: first.id, text: "activate", delivery: "queue" })
  await waitFor(async () => {
    const list = await opencode.plugin.list({ location: { directory } })
    return list.data.some((entry: { id: string }) => entry.id === "affinity") ? true : undefined
  }, "the plugin to be active")
}, 90_000)

afterAll(async () => {
  await opencode?.close().catch(() => undefined)
  if (previousDataHome === undefined) delete process.env["XDG_DATA_HOME"]
  else process.env["XDG_DATA_HOME"] = previousDataHome
  if (directory !== undefined) await rm(directory, { recursive: true, force: true })
})

describe("events_list over the OpenCode 2.6.7 RPC door", () => {
  test("answers a page that crosses the door, against the page schema's pattern keywords", { timeout: 60_000 }, async () => {
    const definition = { id: "affinity", methods: { events_list: { input: { type: "object" }, output: { type: "object" } } }, events: {} }
    const client = opencode.rpc(definition as never) as unknown as Record<string, RpcCall>
    const created = await opencode.sessions.create({ location: { directory }, agent: "build", permissions: OPEN })
    try {
      const call = client["events_list"]
      if (call === undefined) throw new Error("the host has no events_list RPC method")
      const permissions = (
        opencode as unknown as {
          readonly permission?: {
            list(input: { readonly sessionID: string }): Promise<unknown>
            reply(input: { readonly sessionID: string; readonly requestID: string; readonly decision: string }): Promise<unknown>
          }
        }
      ).permission
      let done = false
      const seen = new Set<string>()
      const answerer = (async () => {
        while (!done && permissions !== undefined) {
          let rows: readonly Record<string, unknown>[] = []
          try {
            const listed = await permissions.list({ sessionID: created.id })
            rows = (
              Array.isArray(listed)
                ? listed
                : typeof listed === "object" && listed !== null && Array.isArray((listed as { data?: unknown }).data)
                  ? (listed as { data: readonly unknown[] }).data
                  : []
            ) as readonly Record<string, unknown>[]
          } catch {
            continue
          }
          for (const row of rows) {
            if (typeof row["id"] !== "string" || seen.has(row["id"])) continue
            seen.add(row["id"])
            await permissions.reply({ sessionID: created.id, requestID: row["id"], decision: "once" }).catch(() => undefined)
          }
          if (!done) await sleep(2)
        }
      })()
      try {
        const answer = (await call({ sessionID: created.id, input: { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z" } }, { location: { directory } })) as {
          readonly source?: string
          readonly account?: string
          readonly events?: readonly unknown[]
          readonly trust?: string
        }
        expect(answer.source).toBe("affinity")
        expect(answer.account).toBe("work")
        expect(answer.trust).toBe("untrusted")
        expect((answer.events ?? []).length).toBeGreaterThan(0)
      } finally {
        done = true
        await answerer.catch(() => undefined)
      }
    } finally {
      await opencode.sessions.remove({ sessionID: created.id }).catch(() => undefined)
    }
  })

  test("reads affinity.meetings and affinity.companies separately in fenced sessions without asking", { timeout: 60_000 }, async () => {
    const definition = { id: "affinity", methods: { events_list: { input: { type: "object" }, output: { type: "object" } } }, events: {} }
    const client = opencode.rpc(definition as never) as unknown as Record<string, RpcCall>
    const call = client["events_list"]
    if (call === undefined) throw new Error("the host has no events_list RPC method")

    const usedBefore = await dailyBudget.used("work", NOW)
    const meetingsSession = await opencode.sessions.create({ location: { directory }, agent: "build", permissions: MEETINGS_FENCE })
    const companiesSession = await opencode.sessions.create({ location: { directory }, agent: "build", permissions: COMPANIES_FENCE })
    try {
      const beforeMeetings = fake.calls.length
      const meetingsPage = (await call(
        { sessionID: meetingsSession.id, input: { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z" } },
        { location: { directory } }
      )) as {
        readonly events?: readonly unknown[]
      }
      const meetingsTools = fake.calls.slice(beforeMeetings).map((entry) => entry.tool)
      expect((meetingsPage.events ?? []).length).toBeGreaterThan(0)
      expect(meetingsTools).toContain("get_current_user")
      expect(meetingsTools).toContain("get_meetings")
      expect(meetingsTools).not.toContain("search_all_companies")

      const beforeCompanies = fake.calls.length
      const companiesPage = (await call({ sessionID: companiesSession.id, input: { source: "affinity", account: "work", list: "companies" } }, { location: { directory } })) as {
        readonly data?: { readonly rows?: readonly unknown[] }
      }
      const companiesTools = fake.calls.slice(beforeCompanies).map((entry) => entry.tool)
      expect((companiesPage.data?.rows ?? []).length).toBeGreaterThan(0)
      expect(companiesTools).toContain("get_current_user")
      expect(companiesTools).toContain("search_all_companies")
      expect(companiesTools).not.toContain("get_meetings")

      const usedAfter = await dailyBudget.used("work", NOW)
      expect(usedAfter).toBe(usedBefore + meetingsTools.length + companiesTools.length)

      const beforeCross = fake.calls.length
      const perms = (
        opencode as unknown as {
          readonly permission: {
            list(input: { readonly sessionID: string }): Promise<unknown>
            reply(input: { readonly sessionID: string; readonly requestID: string; readonly decision: string }): Promise<unknown>
          }
        }
      ).permission
      let crossPrompted = false
      let stopRejecting = false
      const rejecter = (async () => {
        while (!stopRejecting) {
          const listed = await perms.list({ sessionID: meetingsSession.id }).catch(() => [])
          const rows = (Array.isArray(listed) ? listed : []) as readonly Record<string, unknown>[]
          for (const row of rows) {
            if (typeof row["id"] !== "string") continue
            crossPrompted = true
            await perms.reply({ sessionID: meetingsSession.id, requestID: row["id"], decision: "reject" }).catch(() => undefined)
          }
          if (!stopRejecting) await sleep(5)
        }
      })()
      try {
        await expect(call({ sessionID: meetingsSession.id, input: { source: "affinity", account: "work", list: "companies" } }, { location: { directory } })).rejects.toThrow()
      } finally {
        stopRejecting = true
        await rejecter.catch(() => undefined)
      }
      expect(crossPrompted).toBe(true)
      expect(fake.calls.slice(beforeCross).map((entry) => entry.tool)).not.toContain("search_all_companies")
    } finally {
      await opencode.sessions.remove({ sessionID: meetingsSession.id }).catch(() => undefined)
      await opencode.sessions.remove({ sessionID: companiesSession.id }).catch(() => undefined)
    }
  })
})
