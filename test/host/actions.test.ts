/**
 * The declared actions through the real register and the contract's `act`: a preview answers the plan the register
 * minted, a host-signed grant commits it once, a repeated commit of that completed plan returns the first result without
 * running the vendor tool again, an unknown plan is `PLAN_INVALID`, and a confirmation-gated delete carries
 * `confirm: true` to the vendor tool. The vendor transport is a fake provider, so no Affinity account is needed; the
 * permission gate, the plan store and the grant verifier are the real ones.
 */
import { generateKeyPairSync } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { Plugin } from "@opencode/plugin"
import type { OpenCode as OpenCodeSdk } from "@opencode/sdk"
import type { PermissionRule } from "@we-the-rebel-alliance/plugin-contract/access"
import { accountsOf } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { type ActHost, act } from "@we-the-rebel-alliance/plugin-contract/act"
import { type SignGrantRequest, signGrant } from "@we-the-rebel-alliance/plugin-contract/grant"
import { manifestHash } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { DECLINED_NEXT_STEP, register } from "@we-the-rebel-alliance/plugin-contract/register"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest, PACKAGE, version } from "../../src/manifest.ts"
import type { Provider, ToolResult } from "../../src/provider/index.ts"
import { PERSONAL_USER, WORK_USER } from "../conformance/fake.ts"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const AUDIENCE = PACKAGE
const CONSUMER = "consumer:test"
const NOW = 1_800_000_000
const OPTIONS = { access: "all", accounts: { work: {}, personal: {} } }
const plan = accountsOf(manifest, OPTIONS)
if (!plan.ok) throw new Error(plan.problems.join("; "))
const PROFILES = plan.value.accounts
const { publicKey, privateKey } = generateKeyPairSync("ed25519")
const spent = new Set<string>()
let grants = 0

type Host = OpenCodeSdk.Interface
type RpcCall = (input: unknown, options?: { readonly location?: { readonly directory: string } }) => Promise<unknown>

interface VendorCall {
  readonly alias: string
  readonly tool: string
  readonly input: Readonly<Record<string, unknown>>
}

const vendorCalls: VendorCall[] = []
const credentialVersions: Record<string, string> = { work: "credential-v1", personal: "credential-v1" }
const crmState = {
  listEntries: [] as { readonly listId: number; readonly entityId: number }[],
  feedback: [] as { readonly subject: string; readonly body: string }[]
}
const provider: Provider = {
  async call(alias, tool, input) {
    vendorCalls.push({ alias, tool, input: { ...input } })
    if (tool === "get_current_user") {
      const user = alias === "personal" ? PERSONAL_USER : WORK_USER
      return { output: user, content: [{ type: "text", text: JSON.stringify(user) }] } as ToolResult
    }
    if (tool === "create_list_entry") {
      const entry = { listId: Number(input["list_id"]), entityId: Number(input["entity_id"]) }
      if (!crmState.listEntries.some((held) => held.listId === entry.listId && held.entityId === entry.entityId)) crmState.listEntries.push(entry)
      return { output: { id: crmState.listEntries.indexOf(entry) + 1, tool, ...input }, content: [{ type: "text", text: JSON.stringify({ tool }) }] } as ToolResult
    }
    if (tool === "delete_list_entries") {
      const ids = new Set(Array.isArray(input["list_entry_ids"]) ? (input["list_entry_ids"] as unknown[]).map(Number) : [])
      const before = crmState.listEntries.length
      crmState.listEntries.splice(0, crmState.listEntries.length, ...crmState.listEntries.filter((_entry, index) => !ids.has(index + 1)))
      return { output: { deleted: true, deleted_count: before - crmState.listEntries.length, tool }, content: [{ type: "text", text: JSON.stringify({ tool }) }] } as ToolResult
    }
    if (tool === "send_feedback") {
      crmState.feedback.push({ subject: String(input["subject"] ?? ""), body: String(input["body"] ?? "") })
      return { output: { id: crmState.feedback.length, sent: true, subject: input["subject"] }, content: [{ type: "text", text: JSON.stringify({ tool }) }] } as ToolResult
    }
    return { output: { id: 1, tool, ...input }, content: [{ type: "text", text: JSON.stringify({ tool }) }] } as ToolResult
  },
  async serverState(alias) {
    return { name: `affinity-${alias}`, state: "connected" }
  }
}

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

async function startHost(plugin: ReturnType<typeof Plugin.define>, directory: string): Promise<Host> {
  const { OpenCode } = await import("@opencode/sdk")
  const opencode = await OpenCode.create({ plugins: [plugin], log: { level: "error", emit: () => {} } })
  await opencode.sessions.create({ location: { directory }, agent: "build" })
  const first = (await opencode.sessions.list({ location: { directory } })).data[0]
  if (first === undefined) throw new Error("the host created no session to activate")
  await opencode.sessions.prompt({ sessionID: first.id, text: "activate", delivery: "queue", resume: false })
  await waitFor(async () => {
    const list = await opencode.plugin.list({ location: { directory } })
    return list.data.some((entry: { id: string }) => entry.id === "affinity") ? true : undefined
  }, "the plugin to be active")
  return opencode
}

/** The plugin's RPC methods as this host calls them: the same id, and loose schemas the door validates on its side. */
function rpcClient(opencode: Host, methods: readonly string[]): Record<string, RpcCall> {
  const definition = {
    id: "affinity",
    methods: Object.fromEntries(methods.map((method) => [method, { input: { type: "object" }, output: { type: "object" } }])),
    events: {}
  }
  return opencode.rpc(definition as never) as unknown as Record<string, RpcCall>
}

/** `act`'s host over the real server: real sessions, the real RPC door, and a status read for the aliases. */
function actHost(opencode: Host, directory: string): ActHost {
  const client = rpcClient(opencode, [
    "status",
    "preview_create_company",
    "commit_create_company",
    "preview_delete_note",
    "commit_delete_note",
    "preview_create_list_entry",
    "commit_create_list_entry",
    "preview_send_feedback",
    "commit_send_feedback"
  ])
  const call = (method: string, request: Readonly<Record<string, unknown>>) => {
    const found = client[method]
    if (found === undefined) throw new Error(`the host has no RPC method ${method}`)
    return found({ ...request }, { location: { directory } })
  }
  const opened = async (permissions: readonly PermissionRule[], title?: string) => {
    const created = await opencode.sessions.create({ location: { directory }, agent: "build", permissions, ...(title === undefined ? {} : { title }) })
    return { sessionID: created.id, close: async () => void (await opencode.sessions.remove({ sessionID: created.id }).catch(() => undefined)) }
  }
  return {
    openSession: ({ rules, title }) => opened(rules, title),
    async status() {
      const reading = await opened([{ action: "*", resource: "*", effect: "allow" }])
      try {
        return await call("status", { sessionID: reading.sessionID, input: {} })
      } finally {
        await reading.close()
      }
    },
    async call({ method, sessionID, input, grant, consumer }) {
      return call(method, { sessionID, input, ...(grant === undefined ? {} : { grant }), ...(consumer === undefined ? {} : { consumer }) })
    }
  }
}

const tokenFor = (planId: string, action: string, capability: string, account = "work", over: Partial<SignGrantRequest> = {}) =>
  signGrant({
    key: privateKey,
    kid: "host_test",
    audience: AUDIENCE,
    consumer: CONSUMER,
    capability,
    account,
    act: action,
    manifest: manifestHash(manifest),
    input: { planId },
    iat: NOW,
    exp: NOW + 60,
    jti: `grant_${++grants}`,
    cfm: true,
    ...over
  })

const grantOf = (action: string, account = "work") => ({ consumer: CONSUMER, action, account, manifestHash: manifestHash(manifest) })

const installed = { package: PACKAGE, version, directory: ROOT, manifest, hash: manifestHash(manifest) }

let directory: string
let opencode: Host
let host: ActHost
const previousDataHome = process.env["XDG_DATA_HOME"]

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "affinity-actions-"))
  process.env["XDG_DATA_HOME"] = join(directory, "data")
  const plugin = Plugin.define({
    id: "affinity",
    async setup(ctx) {
      const wrapped = Object.assign(Object.create(ctx), { options: OPTIONS }) as typeof ctx
      const registration = await register(
        wrapped,
        manifest,
        createHandlers({
          provider,
          hostVersion: ctx.app.version,
          accountProblems: [],
          profiles: PROFILES,
          credentialRevision: async (alias) => credentialVersions[alias],
          now: () => NOW
        }),
        {
          grant: {
            keys: { keys: { host_test: publicKey } },
            audience: AUDIENCE,
            store: {
              async consume(claims) {
                if (spent.has(claims.jti)) return false
                spent.add(claims.jti)
                return true
              }
            },
            now: () => NOW
          }
        }
      )
      return () => registration.dispose()
    }
  })
  opencode = await startHost(plugin, directory)
  host = actHost(opencode, directory)
}, 90_000)

afterAll(async () => {
  await opencode?.close().catch(() => undefined)
  if (directory !== undefined) await rm(directory, { recursive: true, force: true })
  if (previousDataHome === undefined) delete process.env["XDG_DATA_HOME"]
  else process.env["XDG_DATA_HOME"] = previousDataHome
})

describe("act over register and the real host", () => {
  test("previews, commits once with a grant, and refuses a spent or unknown plan", { timeout: 60_000 }, async () => {
    const action = "affinity.create-company"
    const preview = await act(host, { installed, action, grant: grantOf(action), consumer: CONSUMER, phase: "preview", input: { name: "Northwind" } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    expect(preview.preview).toMatchObject({ trust: "untrusted", output: { account: "work", name: "Northwind" } })

    const planId = preview.preview.planId
    const commit = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId,
      grantToken: tokenFor(planId, action, "affinity.commit_create_company")
    })
    expect(commit.ok).toBe(true)
    if (!commit.ok || commit.phase !== "commit") return
    expect(commit.result).toMatchObject({ trust: "untrusted", output: { output: { tool: "create_company", name: "Northwind" } } })
    expect(vendorCalls.at(-1)).toEqual({ alias: "work", tool: "create_company", input: { name: "Northwind" } })

    const callsAfterCommit = vendorCalls.length
    const again = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId,
      grantToken: tokenFor(planId, action, "affinity.commit_create_company")
    })
    // A completed planId is replay-safe: the register answers the first result and never reaches the vendor tool again.
    expect(again.ok).toBe(true)
    if (again.ok && again.phase === "commit") expect(again.result).toEqual(commit.result)
    expect(vendorCalls).toHaveLength(callsAfterCommit)

    const unknown = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId: "not-a-plan",
      grantToken: tokenFor("not-a-plan", action, "affinity.commit_create_company")
    })
    expect(unknown.ok).toBe(false)
    if (!unknown.ok) expect(unknown.failure.code).toBe("PLAN_INVALID")
  })

  test("forces confirm true through act for a confirmation-gated delete", { timeout: 60_000 }, async () => {
    const action = "affinity.delete-note"
    const preview = await act(host, { installed, action, grant: grantOf(action), consumer: CONSUMER, phase: "preview", input: { note_ids: [17] } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    expect(preview.preview.output).toMatchObject({ account: "work", note_ids: [17], confirm: true })
    const commit = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId: preview.preview.planId,
      grantToken: tokenFor(preview.preview.planId, action, "affinity.commit_delete_note")
    })
    expect(commit.ok).toBe(true)
    expect(vendorCalls.at(-1)).toEqual({ alias: "work", tool: "delete_note", input: { note_ids: [17], confirm: true } })
  })

  test("refuses a work plan committed with another account's grant before dispatch", { timeout: 60_000 }, async () => {
    const action = "affinity.create-company"
    const preview = await act(host, { installed, action, grant: grantOf(action, "work"), consumer: CONSUMER, phase: "preview", input: { name: "Northwind" } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    const callsBefore = vendorCalls.length
    const wrongAccount = await act(host, {
      installed,
      action,
      grant: grantOf(action, "personal"),
      consumer: CONSUMER,
      phase: "commit",
      planId: preview.preview.planId,
      grantToken: tokenFor(preview.preview.planId, action, "affinity.commit_create_company", "personal")
    })
    expect(wrongAccount.ok).toBe(false)
    if (!wrongAccount.ok) {
      expect(wrongAccount.failure.code).toBe("ACCOUNT_MISMATCH")
      expect(wrongAccount.failure.message).toContain("another account")
    }
    expect(vendorCalls.slice(callsBefore)).toEqual([])
  })

  test("refuses a grant for another action", { timeout: 60_000 }, async () => {
    const action = "affinity.create-company"
    const preview = await act(host, { installed, action, grant: grantOf(action), consumer: CONSUMER, phase: "preview", input: { name: "Northwind" } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    const wrong = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId: preview.preview.planId,
      grantToken: tokenFor(preview.preview.planId, "affinity.other", "affinity.commit_create_company")
    })
    expect(wrong.ok).toBe(false)
    if (!wrong.ok) expect(wrong.failure.code).toBe("GRANT_INVALID")
  })

  test("previews without effect and commits one confirmed list change once", { timeout: 60_000 }, async () => {
    crmState.listEntries.splice(0, crmState.listEntries.length)
    const action = "affinity.create-list-entry"
    const callsBefore = vendorCalls.length
    const preview = await act(host, { installed, action, grant: grantOf(action), consumer: CONSUMER, phase: "preview", input: { list_id: 3002, entity_id: 2001 } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    expect(preview.preview).toMatchObject({ trust: "untrusted", output: { account: "work", list_id: 3002, entity_id: 2001 } })
    expect(crmState.listEntries).toEqual([])
    expect(vendorCalls).toHaveLength(callsBefore + 1)
    expect(vendorCalls.at(-1)).toEqual({ alias: "work", tool: "get_current_user", input: {} })

    const planId = preview.preview.planId
    const commit = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId,
      grantToken: tokenFor(planId, action, "affinity.commit_create_list_entry")
    })
    expect(commit.ok).toBe(true)
    if (!commit.ok || commit.phase !== "commit") return
    expect(crmState.listEntries).toEqual([{ listId: 3002, entityId: 2001 }])
    expect(vendorCalls).toHaveLength(callsBefore + 3)
    expect(vendorCalls.at(-2)).toEqual({ alias: "work", tool: "get_current_user", input: {} })
    expect(vendorCalls.at(-1)).toEqual({ alias: "work", tool: "create_list_entry", input: { list_id: 3002, entity_id: 2001 } })

    const again = await act(host, {
      installed,
      action,
      grant: grantOf(action),
      consumer: CONSUMER,
      phase: "commit",
      planId,
      grantToken: tokenFor(planId, action, "affinity.commit_create_list_entry")
    })
    expect(again.ok).toBe(true)
    if (again.ok && again.phase === "commit") expect(again.result).toEqual(commit.result)
    expect(crmState.listEntries).toEqual([{ listId: 3002, entityId: 2001 }])
    expect(vendorCalls).toHaveLength(callsBefore + 3)
  })

  test("refuses a plan after a credential revision change before dispatch", { timeout: 60_000 }, async () => {
    const action = "affinity.create-company"
    const preview = await act(host, { installed, action, grant: grantOf(action), consumer: CONSUMER, phase: "preview", input: { name: "Northwind" } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    const callsBefore = vendorCalls.length
    credentialVersions["work"] = "credential-v2"
    try {
      const commit = await act(host, {
        installed,
        action,
        grant: grantOf(action),
        consumer: CONSUMER,
        phase: "commit",
        planId: preview.preview.planId,
        grantToken: tokenFor(preview.preview.planId, action, "affinity.commit_create_company")
      })
      expect(commit.ok).toBe(false)
      if (!commit.ok) {
        expect(commit.failure.code).toBe("PLAN_INVALID")
        expect(commit.failure.message).toContain("another sign-in or credential revision")
      }
    } finally {
      credentialVersions["work"] = "credential-v1"
    }
    expect(vendorCalls.slice(callsBefore)).toEqual([{ alias: "work", tool: "get_current_user", input: {} }])
  })

  test("refuses a read-only alias before dispatch with SCOPE_MISSING and no vendor write", { timeout: 60_000 }, async () => {
    const action = "affinity.create-company"
    const personalGrant = grantOf(action, "personal")
    const preview = await act(host, { installed, action, grant: personalGrant, consumer: CONSUMER, phase: "preview", input: { name: "Northwind" } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    const callsBefore = vendorCalls.length
    const commit = await act(host, {
      installed,
      action,
      grant: personalGrant,
      consumer: CONSUMER,
      phase: "commit",
      planId: preview.preview.planId,
      grantToken: tokenFor(preview.preview.planId, action, "affinity.commit_create_company", "personal")
    })
    expect(commit.ok).toBe(false)
    if (!commit.ok) {
      expect(commit.failure.code).toBe("SCOPE_MISSING")
      expect(commit.failure.message).toContain("mcp scope")
    }
    expect(vendorCalls.slice(callsBefore)).toEqual([{ alias: "personal", tool: "get_current_user", input: {} }])
  })

  test("declines a feedback request with the final refusal and no provider call", { timeout: 60_000 }, async () => {
    crmState.feedback.splice(0, crmState.feedback.length)
    const action = "affinity.send-feedback"
    const preview = await act(host, { installed, action, grant: grantOf(action), consumer: CONSUMER, phase: "preview", input: { subject: "Hello", body: "Body" } })
    expect(preview.ok).toBe(true)
    if (!preview.ok || preview.phase !== "preview") return
    const callsBefore = vendorCalls.length
    const session = await host.openSession({
      title: "declined feedback",
      rules: [
        { action: "*", resource: "*", effect: "allow" },
        { action: "affinity.commit_send_feedback", resource: "*", effect: "deny" }
      ]
    })
    try {
      const refused = await host
        .call({ package: PACKAGE, method: "commit_send_feedback", sessionID: session.sessionID, consumer: CONSUMER, input: { planId: preview.preview.planId } })
        .then(() => undefined)
        .catch((error: unknown) => error)
      expect(refused, "the declined feedback call must refuse").toBeDefined()
      const held = refused as {
        readonly code?: unknown
        readonly message?: unknown
        readonly data?: { readonly code?: unknown; readonly message?: unknown; readonly next?: unknown }
      }
      const text = [held.message, held.data?.message, held.data?.next, String(refused)].filter((part) => typeof part === "string").join(" ")
      const code = held.code ?? held.data?.code ?? /^([A-Z][A-Z_]+):/.exec(text)?.[1]
      expect(code).toBe("PERMISSION_DENIED")
      expect(text).toContain(DECLINED_NEXT_STEP)
    } finally {
      await session.close()
    }
    expect(crmState.feedback).toEqual([])
    expect(vendorCalls).toHaveLength(callsBefore)
    expect(vendorCalls.filter((entry) => entry.tool === "send_feedback")).toEqual([])
  })
})
