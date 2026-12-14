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
import { register } from "@we-the-rebel-alliance/plugin-contract/register"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest, PACKAGE, version } from "../../src/manifest.ts"
import type { Provider, ToolResult } from "../../src/provider/index.ts"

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
const provider: Provider = {
  async call(alias, tool, input) {
    vendorCalls.push({ alias, tool, input: { ...input } })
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
  await opencode.sessions.prompt({ sessionID: first.id, text: "activate", delivery: "queue" })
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
  const client = rpcClient(opencode, ["status", "preview_create_company", "commit_create_company", "preview_delete_note", "commit_delete_note"])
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
      const registration = await register(wrapped, manifest, createHandlers({ provider, hostVersion: ctx.app.version, accountProblems: [], profiles: PROFILES, now: () => NOW }), {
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
      })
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
})
