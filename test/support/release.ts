/**
 * Shared release verification suite on OpenCode 2.6.7, driven through an explicit built entry against an isolated,
 * mutable synthetic CRM double.
 *
 * The release test loads the pinned v0.0.10 released entry; the separate control test loads the current checkout.
 * The suite reconciles the release report's unproven checks on the exact release bytes: every declared preview and
 * commit over the real RPC door, ask and deny confirmation refusals before any provider effect, replay of every
 * completed plan, a lost result retried across a host restart, a declined feedback submission, dynamic account
 * removal, uncertain provider outcomes, and `events_list` cursor resumption over an overlapping window after restart.
 * Other suites record the same handlers into `fixtures/conformance.json`; this one asserts the counted state changes
 * independently in the synthetic CRM.
 */
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { Plugin } from "@opencode/plugin"
import type { OpenCode as OpenCodeSdk } from "@opencode/sdk"
import { type PermissionRule, toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { decodeBoundCursor } from "@we-the-rebel-alliance/plugin-contract/cursor"
import { DECLINED_NEXT_STEP } from "@we-the-rebel-alliance/plugin-contract/register"
import { afterAll, describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"
import type { ProviderContext } from "../../src/provider/index.ts"
import { type FakeOptions, fakeContext, NOW, PERSONAL_MEETINGS, type SyntheticCrm, WORK_MEETINGS } from "../conformance/fake.ts"

const OPTIONS = { access: "all", accounts: { work: {}, personal: {} } }
const OPEN: readonly PermissionRule[] = [{ action: "*", resource: "*", effect: "allow" }]
const ENV_KEYS = ["HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME"] as const
type EnvKey = (typeof ENV_KEYS)[number]
type Host = OpenCodeSdk.Interface
type RpcCall = (input: unknown, options: { readonly location: { readonly directory: string } }) => Promise<unknown>
export type RpcResult = { readonly ok: true; readonly answer: Record<string, unknown> } | { readonly ok: false; readonly code: string; readonly message: string }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor<T>(read: () => Promise<T | undefined>, label: string, timeout = 15_000): Promise<T> {
  const start = performance.now()
  for (;;) {
    const value = await read()
    if (value !== undefined) return value
    if (performance.now() - start > timeout) throw new Error(`timed out waiting for ${label}`)
    await sleep(25)
  }
}

/** A test clock that the built handler captures as its `now` when the host activates the plugin. */
export interface ReleaseClock {
  value: number
  frozen?: boolean | undefined
}

const previousEnvironment = new Map<EnvKey, string | undefined>()
afterAll(() => {
  for (const key of ENV_KEYS) {
    const value = previousEnvironment.get(key)
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

function isolateHome(directory: string): void {
  const values: Record<EnvKey, string> = {
    HOME: join(directory, "home"),
    XDG_CONFIG_HOME: join(directory, "config"),
    XDG_CACHE_HOME: join(directory, "cache"),
    XDG_DATA_HOME: join(directory, "data"),
    XDG_STATE_HOME: join(directory, "state")
  }
  for (const key of ENV_KEYS) {
    if (!previousEnvironment.has(key)) previousEnvironment.set(key, process.env[key])
    process.env[key] = values[key]
  }
}

export interface ModelFreeHost {
  readonly opencode: Host
  readonly directory: string
  rpc(method: string, input: unknown, sessionID: string): Promise<RpcResult>
  callMcp(sessionID: string, server: string, tool: string, args: Record<string, unknown>): Promise<RpcResult>
  session(rules: readonly PermissionRule[]): Promise<string>
  mcpServers(): readonly { readonly name: string; readonly config: unknown }[]
  close(): Promise<void>
}

export interface ReleaseHost extends ModelFreeHost {
  readonly fake: ReturnType<typeof fakeContext>
}

export interface ModelFreeHostOptions {
  readonly entry: string
  readonly provider: ProviderContext
  readonly options?: Readonly<Record<string, unknown>> | undefined
  readonly directory?: string | undefined
  readonly clock?: ReleaseClock | undefined
  readonly activation?: string | undefined
}

export async function startModelFreeHost(config: ModelFreeHostOptions): Promise<ModelFreeHost> {
  const location = config.directory ?? (await mkdtemp(join(tmpdir(), "affinity-release-")))
  for (const suffix of ["home", "config", "cache", "data", "state"]) await mkdir(join(location, suffix), { recursive: true })
  isolateHome(location)
  const realDateNow = Date.now
  const clockStartedAt = performance.now()
  if (config.clock !== undefined) {
    const controlled = config.clock
    controlled.frozen = false
    Date.now = () => Math.floor(controlled.value + (controlled.frozen === true ? 0 : performance.now() - clockStartedAt))
  }
  try {
    const loaded = (await import(config.entry)) as { readonly default: Plugin.Plugin }
    const servers = new Map<string, unknown>()
    let capturedPermission:
      | { readonly assert: (input: { readonly sessionID: string; readonly action: string; readonly resources: readonly string[] }) => Promise<unknown> }
      | undefined
    const plugin = Plugin.define({
      id: loaded.default.id,
      async setup(ctx) {
        const permission = (ctx as unknown as { readonly permission?: typeof capturedPermission }).permission
        if (permission !== undefined) capturedPermission = permission
        const realTool = ctx.tool
        const tool = new Proxy(realTool, {
          get(target, prop) {
            if (prop === "list") return async () => [...(await target.list()), ...(await config.provider.tool.list())]
            const value = Reflect.get(target, prop)
            return typeof value === "function" ? value.bind(target) : value
          }
        })
        const mcp = new Proxy(ctx.mcp, {
          get(target, prop) {
            if (prop === "list")
              return async () => ({
                data: [...servers.keys()].map((name) => ({ name, integrationID: name, status: { status: "connected" } }))
              })
            if (prop === "transform")
              return async (callback: (editor: unknown) => void | Promise<void>) => {
                const added = new Set<string>()
                const editor = {
                  list: () => [...servers.entries()],
                  get: (name: string) => servers.get(name),
                  set: (name: string, config: unknown) => {
                    servers.set(name, config)
                    added.add(name)
                  },
                  update: (name: string, update: (config: unknown) => void) => {
                    const held = servers.get(name)
                    if (held !== undefined) update(held)
                  },
                  remove: (name: string) => {
                    servers.delete(name)
                    added.delete(name)
                  }
                }
                await callback(editor)
                return {
                  dispose: async () => {
                    for (const name of added) servers.delete(name)
                  }
                }
              }
            if (prop === "reload") return async () => undefined
            const value = Reflect.get(target, prop)
            return typeof value === "function" ? value.bind(target) : value
          }
        })
        const wrapped = new Proxy(ctx, {
          get(target, prop) {
            if (prop === "options") return config.options ?? OPTIONS
            if (prop === "tool") return tool
            if (prop === "mcp") return mcp
            return Reflect.get(target, prop)
          }
        })
        return loaded.default.setup(wrapped)
      }
    })
    const { OpenCode } = await import("@opencode/sdk")
    const opencode = await OpenCode.create({
      plugins: [plugin],
      database: { path: join(location, "opencode.db") },
      config: { directory: location },
      app: { name: "opencode", version: "2.6.7" },
      log: { level: "error", emit: () => undefined }
    })
    const activation = await opencode.sessions.create({ location: { directory: location }, agent: "build", permissions: OPEN })
    await opencode.sessions.prompt({ sessionID: activation.id, text: config.activation ?? "activate the release verification", delivery: "queue", resume: false })
    await waitFor(async () => {
      const list = await opencode.plugin.list({ location: { directory: location } })
      return list.data.some((entry: { id: string }) => entry.id === "affinity") ? true : undefined
    }, "the release plugin to be active")
    if (config.clock !== undefined) config.clock.frozen = true
    const methods = Object.fromEntries(
      Object.keys(manifest.methods)
        .filter((method) => !method.startsWith("mcp:"))
        .map((method) => [method, { input: { type: "object" }, output: { type: "object" } }])
    )
    const client = opencode.rpc({ id: "affinity", methods, events: {} } as never) as unknown as Record<string, RpcCall>
    const failureOf = (error: unknown): RpcResult => {
      const held = error as { readonly message?: unknown; readonly data?: unknown; readonly code?: unknown }
      const data = typeof held?.data === "object" && held.data !== null ? (held.data as Record<string, unknown>) : {}
      const parts = [held?.message, data["message"], data["next"], String(error)].filter((part): part is string => typeof part === "string")
      const message = parts.join(" ")
      const code =
        typeof data["code"] === "string"
          ? data["code"]
          : typeof held?.code === "string"
            ? held.code
            : (/(?:^|\s)([A-Z][A-Z0-9_]+):/.exec(message)?.[1] ??
              (/permission denied|denied this ask|user declined|declined the request|Permission\.DeclinedError|Permission\.BlockedError|Permission\.CorrectedError/i.test(message)
                ? "PERMISSION_DENIED"
                : "UNAVAILABLE"))
      return { ok: false, code, message }
    }
    const rpc = async (method: string, input: unknown, sessionID: string): Promise<RpcResult> => {
      const fn = client[method]
      if (fn === undefined) throw new Error(`the host has no RPC method ${method}`)
      try {
        const answer = await fn({ sessionID, input }, { location: { directory: location } })
        return { ok: true, answer: (answer ?? {}) as Record<string, unknown> }
      } catch (error) {
        return failureOf(error)
      }
    }
    const callMcp = async (sessionID: string, server: string, tool: string, args: Record<string, unknown>): Promise<RpcResult> => {
      const action = toolAction(server, tool)
      if (capturedPermission === undefined) return { ok: false, code: "UNAVAILABLE", message: "the packed plugin did not expose its permission gate" }
      try {
        await capturedPermission.assert({ sessionID, action, resources: ["*"] })
      } catch (error) {
        return failureOf(error)
      }
      try {
        const found = (await config.provider.tool.list()).find((entry) => entry.id === action)
        if (found === undefined) return { ok: false, code: "UNAVAILABLE", message: `the fixture provider lists no ${action} tool` }
        const answer = await found.execute(structuredClone(args), {
          sessionID,
          agent: "build",
          messageID: "msg_fixture_raw",
          id: `call_fixture_raw_${Date.now()}`,
          signal: new AbortController().signal,
          progress: async () => undefined,
          codemode: false
        } as never)
        return { ok: true, answer: (answer ?? {}) as Record<string, unknown> }
      } catch (error) {
        return failureOf(error)
      }
    }
    return {
      opencode,
      directory: location,
      rpc,
      callMcp,
      async session(rules) {
        const created = await opencode.sessions.create({ location: { directory: location }, agent: "build", permissions: rules })
        return created.id
      },
      mcpServers() {
        return [...servers.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([name, config]) => ({ name, config: structuredClone(config) }))
      },
      async close() {
        await opencode.close().catch(() => undefined)
        if (config.directory === undefined) await rm(location, { recursive: true, force: true })
      }
    }
  } finally {
    if (config.clock !== undefined) Date.now = realDateNow
  }
}

async function startReleaseHost(entry: string, fake: ReturnType<typeof fakeContext>, directory?: string, clock?: ReleaseClock): Promise<ReleaseHost> {
  const host = await startModelFreeHost({
    entry,
    provider: fake.ctx,
    options: OPTIONS,
    directory,
    clock
  })
  return { ...host, fake }
}

export interface PermissionRequest {
  readonly id: string
  readonly sessionID: string
  readonly action: string
  readonly resources: readonly string[]
}

export interface PermissionExpectation {
  readonly sessionID: string
  readonly action: string
  readonly resources: readonly string[]
  /** Runs after the fresh exact ask is observed and before its reply is sent: proves nothing dispatched first. */
  readonly beforeReply?: () => void | Promise<void>
}

export interface PermissionAnswerer {
  readonly replied: () => number
  readonly requests: () => readonly PermissionRequest[]
  stop(): Promise<void>
}

/** The exact action and resource list the registered permission gate asks for one method. */
export function manifestPermission(methodName: string, account = "work"): { readonly action: string; readonly resources: readonly string[] } {
  const item = manifest.methods[methodName]
  if (item === undefined) throw new Error(`manifest has no method ${methodName}`)
  const operations = item.operations ?? []
  return {
    action: `affinity.${methodName}`,
    resources: operations.length === 0 ? [`${account}:*`] : operations.map((operation) => `${account}:${operation}`)
  }
}

const handledPermissionIDs = new WeakMap<object, Map<string, Set<string>>>()

/**
 * Answer one fresh, exact permission request with awaited successful replies. List and reply errors propagate through
 * stop(); no request id is reused across calls; beforeReply runs while the request is pending, proving no provider work
 * happened before confirmation.
 */
export function answerPermissions(opencode: Host, expectation: PermissionExpectation, decision: "once" | "reject"): PermissionAnswerer {
  const permissions = (
    opencode as unknown as {
      readonly permission?: {
        list(input: { readonly sessionID: string }): Promise<unknown>
        reply(input: { readonly sessionID: string; readonly requestID: string; readonly decision: string; readonly message?: string }): Promise<unknown>
      }
    }
  ).permission
  if (permissions === undefined) throw new Error("the host permission domain is unavailable")
  let perHost = handledPermissionIDs.get(opencode)
  if (perHost === undefined) {
    perHost = new Map()
    handledPermissionIDs.set(opencode, perHost)
  }
  let handled = perHost.get(expectation.sessionID)
  if (handled === undefined) {
    handled = new Set()
    perHost.set(expectation.sessionID, handled)
  }
  const seen = new Set<string>()
  const requests: PermissionRequest[] = []
  let replied = 0
  let done = false
  const rowsOf = (value: unknown): readonly Record<string, unknown>[] =>
    Array.isArray(value)
      ? (value as readonly Record<string, unknown>[])
      : (((value as { readonly data?: unknown } | undefined)?.data as readonly Record<string, unknown>[] | undefined) ?? [])
  const rejectPending = async (requestID: string, label: string, error: unknown): Promise<never> => {
    try {
      await permissions.reply({
        sessionID: expectation.sessionID,
        requestID,
        decision: "reject",
        message: `Test expectation failed: ${label}`
      })
    } catch (replyError) {
      throw new Error(`${label}: rejecting mismatched request also failed: ${replyError instanceof Error ? replyError.message : String(replyError)}`)
    }
    throw error
  }
  const loop = (async () => {
    while (!done) {
      const listed = await permissions.list({ sessionID: expectation.sessionID })
      for (const row of rowsOf(listed)) {
        const id = row["id"]
        if (typeof id !== "string" || id === "") throw new Error(`permission request has no id for ${expectation.action}`)
        if (seen.has(id)) continue
        seen.add(id)
        if (handled.has(id)) throw new Error(`permission request ${id} for ${expectation.action} is not fresh`)
        const rowSession = row["sessionID"]
        const action = row["action"]
        const resources = row["resources"]
        if (rowSession !== expectation.sessionID) {
          await rejectPending(id, `permission request session ${String(rowSession)} != ${expectation.sessionID}`, new Error(`wrong permission session for ${expectation.action}`))
        }
        if (action !== expectation.action) {
          await rejectPending(id, `permission action ${String(action)} != ${expectation.action}`, new Error(`wrong permission action for ${expectation.action}`))
        }
        if (!Array.isArray(resources) || resources.some((item) => typeof item !== "string") || JSON.stringify(resources) !== JSON.stringify(expectation.resources)) {
          await rejectPending(
            id,
            `permission resources ${JSON.stringify(resources)} != ${JSON.stringify(expectation.resources)}`,
            new Error(`wrong permission resources for ${expectation.action}`)
          )
        }
        if (replied > 0) {
          await rejectPending(id, `extra permission ask for ${expectation.action}`, new Error(`extra permission ask for ${expectation.action}`))
        }
        try {
          await expectation.beforeReply?.()
        } catch (error) {
          await rejectPending(id, `pre-dispatch proof failed for ${expectation.action}`, error)
        }
        await permissions.reply({ sessionID: expectation.sessionID, requestID: id, decision })
        handled.add(id)
        replied += 1
        requests.push({ id, sessionID: expectation.sessionID, action: expectation.action, resources: [...expectation.resources] })
      }
      if (!done) await sleep(2)
    }
  })()
  return {
    replied: () => replied,
    requests: () => requests,
    stop: async () => {
      done = true
      await loop
      if (replied !== 1) throw new Error(`expected exactly one permission reply for ${expectation.action}, got ${replied}`)
    }
  }
}

function restoreCrm(target: SyntheticCrm, seed: SyntheticCrm): void {
  const writable = target as unknown as Record<string, unknown>
  for (const key of Object.keys(seed) as readonly (keyof SyntheticCrm)[]) writable[key] = structuredClone(seed[key])
}

const actionInput = (schema: unknown): { readonly properties?: Record<string, unknown> } =>
  typeof schema === "object" && schema !== null ? (schema as { readonly properties?: Record<string, unknown> }) : {}

interface ActionExpectation {
  readonly input: Record<string, unknown>
  readonly check: (before: SyntheticCrm, after: SyntheticCrm) => void
}

const EXPECTATIONS: Readonly<Record<string, ActionExpectation>> = {
  "affinity.create-company": {
    input: { name: "Release Probe Co", domain: "release-probe.example.test" },
    check: (before, after) => {
      expect(after.companies).toHaveLength(before.companies.length + 1)
      expect(after.companies.slice(0, -1)).toEqual(before.companies)
      expect(after.companies.at(-1)).toEqual({ id: before.nextId, name: "Release Probe Co", domain: "release-probe.example.test" })
    }
  },
  "affinity.send-feedback": {
    input: { subject: "Release probe", body: "Please add CSV export." },
    check: (before, after) => {
      expect(after.feedback).toEqual([...before.feedback, { id: before.nextId, subject: "Release probe", body: "Please add CSV export." }])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.create-field": {
    input: { name: "Stage note", value_type: "text", entity_type: 1 },
    check: (before, after) => {
      expect(after.entityFields["1"]).toEqual([
        ...(before.entityFields["1"] ?? []),
        { id: `field-${before.nextId}`, name: "Stage note", valueType: "text", allowsMultiple: false, isRequired: false }
      ])
      expect(after.entityFields["0"]).toEqual(before.entityFields["0"])
    }
  },
  "affinity.create-list-field-dropdown-option": {
    input: { list_id: 3001, field_id: "field-1", option_type: "dropdown", text: "Qualified" },
    check: (before, after) => {
      const beforeOptions = before.lists.find((list) => list.id === 3001)?.fields.find((field) => field.id === "field-1")?.dropdownOptions ?? []
      const afterOptions = after.lists.find((list) => list.id === 3001)?.fields.find((field) => field.id === "field-1")?.dropdownOptions ?? []
      expect(afterOptions).toEqual([...beforeOptions, { id: before.nextId, text: "Qualified", optionType: "dropdown" }])
      expect(after.lists[1]).toEqual(before.lists[1])
    }
  },
  "affinity.create-interaction": {
    input: { interaction_type: "email", date: "2026-11-10T09:00:00Z", person_ids: [501], content: "Intro email" },
    check: (before, after) => {
      const input = EXPECTATIONS["affinity.create-interaction"]?.input ?? {}
      expect(after.interactions).toEqual([...before.interactions, { id: before.nextId, ...input }])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.create-list": {
    input: { name: "Secondaries", entity_type: 1, is_public: false },
    check: (before, after) => {
      expect(after.lists).toEqual([...before.lists, { id: before.nextId, name: "Secondaries", entityType: 1, isPublic: false, fields: [] }])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.create-list-entry": {
    input: { list_id: 3002, entity_id: 2001 },
    check: (before, after) => {
      expect(after.listEntries).toEqual([...before.listEntries, { id: before.nextId, listId: 3002, entityId: 2001, entityType: 1, fields: {} }])
      expect(after.lists).toEqual(before.lists)
    }
  },
  "affinity.create-note": {
    input: { note_type: "plain", content: "Disposable release note", company_ids: [2001] },
    check: (before, after) => {
      expect(after.notes).toEqual([...before.notes, { id: before.nextId, noteType: "plain", content: "Disposable release note", companyIds: [2001] }])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.create-opportunity": {
    input: { name: "Release opportunity", list_id: 3001, company_ids: [2001] },
    check: (before, after) => {
      expect(after.opportunities).toEqual([...before.opportunities, { id: before.nextId, name: "Release opportunity", listId: 3001, companyIds: [2001] }])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.create-person": {
    input: { first_name: "Ada", last_name: "Lovelace", emails: ["ada@example.test"] },
    check: (before, after) => {
      expect(after.persons).toEqual([...before.persons, { id: before.nextId, firstName: "Ada", lastName: "Lovelace", emails: ["ada@example.test"] }])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.create-reminder": {
    input: { owner_id: 77, reminder_type: "one-time", entity_id: 2001, entity_type: 1, content: "Disposable reminder" },
    check: (before, after) => {
      expect(after.reminders).toEqual([
        ...before.reminders,
        { id: before.nextId, ownerId: 77, reminderType: "one-time", entityId: 2001, entityType: 1, content: "Disposable reminder" }
      ])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.update-company": {
    input: { company_id: 2001, name: "Northwind Robotics (disposable update)" },
    check: (before, after) => {
      expect(after.companies).toEqual(before.companies.map((company) => (company.id === 2001 ? { ...company, name: "Northwind Robotics (disposable update)" } : company)))
      expect(after.listEntries).toEqual(before.listEntries)
    }
  },
  "affinity.delete-company": {
    input: { company_ids: [2004] },
    check: (before, after) => {
      expect(after.companies).toEqual(before.companies.filter((company) => company.id !== 2004))
      expect(after.listEntries).toEqual(before.listEntries)
    }
  },
  "affinity.merge-companies": {
    input: { primary_company_id: 2001, duplicate_company_id: 2002 },
    check: (before, after) => {
      expect(after.companies).toEqual(
        before.companies.filter((company) => company.id !== 2002).map((company) => (company.id === 2001 ? { ...company, mergedIds: [2002] } : company))
      )
      expect(after.listEntries).toEqual(before.listEntries.map((entry) => (entry.entityId === 2002 ? { ...entry, entityId: 2001 } : entry)))
      expect(after.persons).toEqual(before.persons)
    }
  },
  "affinity.update-list-field-dropdown-option": {
    input: { list_id: 3001, field_id: "field-1", dropdown_option_id: 1, text: "Qualified" },
    check: (before, after) => {
      const optionsBefore = before.lists.find((list) => list.id === 3001)?.fields.find((field) => field.id === "field-1")?.dropdownOptions ?? []
      const optionsAfter = after.lists.find((list) => list.id === 3001)?.fields.find((field) => field.id === "field-1")?.dropdownOptions ?? []
      expect(optionsAfter).toEqual(optionsBefore.map((option) => (option.id === 1 ? { ...option, text: "Qualified" } : option)))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-list-field-dropdown-option": {
    input: { list_id: 3001, field_id: "field-1", dropdown_option_id: 3 },
    check: (before, after) => {
      const optionsBefore = before.lists.find((list) => list.id === 3001)?.fields.find((field) => field.id === "field-1")?.dropdownOptions ?? []
      const optionsAfter = after.lists.find((list) => list.id === 3001)?.fields.find((field) => field.id === "field-1")?.dropdownOptions ?? []
      expect(optionsAfter).toEqual(optionsBefore.filter((option) => option.id !== 3))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-list-entries": {
    input: { list_id: 3001, list_entry_ids: [4002] },
    check: (before, after) => {
      expect(after.listEntries).toEqual(before.listEntries.filter((entry) => !(entry.listId === 3001 && entry.id === 4002)))
      expect(after.lists).toEqual(before.lists)
    }
  },
  "affinity.upsert-entity-field-values": {
    input: { entity_type: 1, entity_id: 2001, upserts: [{ field_id: "field-12", value: "Pilot" }] },
    check: (before, after) => {
      expect(after.companies).toEqual(before.companies.map((company) => (company.id === 2001 ? { ...company, fieldValues: { "field-12": "Pilot" } } : company)))
      expect(after.listEntries).toEqual(before.listEntries)
    }
  },
  "affinity.upsert-list-entry-field-values": {
    input: { list_id: 3001, list_entry_id: 4001, upserts: [{ field_id: "field-2", value: 3333333 }] },
    check: (before, after) => {
      const entryBefore = before.listEntries.find((entry) => entry.id === 4001)
      expect(entryBefore).toBeDefined()
      expect(after.listEntries).toEqual(
        before.listEntries.map((entry) => (entry.id === 4001 ? { ...entry, fields: { ...(entryBefore?.fields ?? {}), "field-2": 3333333 } } : entry))
      )
    }
  },
  "affinity.update-note": {
    input: { note_id: 5001, content: "Disposable updated note" },
    check: (before, after) => {
      expect(after.notes).toEqual(before.notes.map((note) => (note.id === 5001 ? { ...note, content: "Disposable updated note" } : note)))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-note": {
    input: { note_ids: [5001] },
    check: (before, after) => {
      expect(after.notes).toEqual(before.notes.filter((note) => note.id !== 5001))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.update-opportunity": {
    input: { opportunity_id: 6001, name: "Northwind Series A (disposable update)" },
    check: (before, after) => {
      expect(after.opportunities).toEqual(
        before.opportunities.map((opportunity) => (opportunity.id === 6001 ? { ...opportunity, name: "Northwind Series A (disposable update)" } : opportunity))
      )
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-opportunity": {
    input: { opportunity_ids: [6002] },
    check: (before, after) => {
      expect(after.opportunities).toEqual(before.opportunities.filter((opportunity) => opportunity.id !== 6002))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.update-person": {
    input: { person_id: 501, first_name: "Kofi Updated" },
    check: (before, after) => {
      expect(after.persons).toEqual(before.persons.map((person) => (person.id === 501 ? { ...person, firstName: "Kofi Updated" } : person)))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-person": {
    input: { person_ids: [502] },
    check: (before, after) => {
      expect(after.persons).toEqual(before.persons.filter((person) => person.id !== 502))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.merge-persons": {
    input: { primary_person_id: 501, duplicate_person_id: 502 },
    check: (before, after) => {
      expect(after.persons).toEqual(
        before.persons
          .filter((person) => person.id !== 502)
          .map((person) => (person.id === 501 ? { ...person, emails: [...new Set([...(person.emails ?? []), "ana@example.test"])], mergedIds: [502] } : person))
      )
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.update-reminder": {
    input: { reminder_id: 7001, content: "Follow up later" },
    check: (before, after) => {
      expect(after.reminders).toEqual(before.reminders.map((reminder) => (reminder.id === 7001 ? { ...reminder, content: "Follow up later" } : reminder)))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-reminder": {
    input: { reminder_id: 7001 },
    check: (before, after) => {
      expect(after.reminders).toEqual(before.reminders.filter((reminder) => reminder.id !== 7001))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.issue-entity-files-upload-token": {
    input: { entity_id: 2001, entity_type: 1, filename: "note.txt", filesize: 12, content_type: "text/plain" },
    check: (before, after) => {
      expect(after.tokens).toEqual([
        ...before.tokens,
        { id: before.nextId, kind: "upload", entityId: 2001, entityType: 1, filename: "note.txt", filesize: 12, contentType: "text/plain" }
      ])
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.issue-entity-files-download-token": {
    input: { file_id: 8001 },
    check: (before, after) => {
      expect(after.tokens).toEqual([...before.tokens, { kind: "download", fileId: 8001 }])
      expect(after.companies).toEqual(before.companies)
      expect(after.nextId).toBe(before.nextId)
    }
  },
  "affinity.update-field": {
    input: { field_id: "field-12", name: "Profile" },
    check: (before, after) => {
      expect(after.entityFields["1"]).toEqual((before.entityFields["1"] ?? []).map((field) => (field.id === "field-12" ? { ...field, name: "Profile" } : field)))
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.apply-suggested-field-updates": {
    input: { suggested_field_update_id: "11111111-1111-4111-8111-111111111111" },
    check: (before, after) => {
      expect(after.suggestions.slice(0, -1)).toEqual(before.suggestions)
      expect(after.suggestions).toHaveLength(before.suggestions.length + 1)
      expect(after.suggestions.at(-1)).toMatchObject({
        id: before.nextId,
        tool: "apply_suggested_field_updates",
        input: EXPECTATIONS["affinity.apply-suggested-field-updates"]?.input ?? {}
      })
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.dismiss-suggested-field-updates": {
    input: { suggested_field_update_id: "11111111-1111-4111-8111-111111111111" },
    check: (before, after) => {
      expect(after.suggestions.slice(0, -1)).toEqual(before.suggestions)
      expect(after.suggestions).toHaveLength(before.suggestions.length + 1)
      expect(after.suggestions.at(-1)).toMatchObject({
        id: before.nextId,
        tool: "dismiss_suggested_field_updates",
        input: EXPECTATIONS["affinity.dismiss-suggested-field-updates"]?.input ?? {}
      })
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.suggest-field-updates": {
    input: { note_id: 5001, meeting_id: 1001 },
    check: (before, after) => {
      expect(after.suggestions.slice(0, -1)).toEqual(before.suggestions)
      expect(after.suggestions).toHaveLength(before.suggestions.length + 1)
      expect(after.suggestions.at(-1)).toMatchObject({
        id: before.nextId,
        tool: "suggest_field_updates",
        input: EXPECTATIONS["affinity.suggest-field-updates"]?.input ?? {}
      })
      expect(after.companies).toEqual(before.companies)
    }
  },
  "affinity.delete-field": {
    input: { field_id: "field-16", confirm: true },
    check: (before, after) => {
      expect(after.entityFields["8"]).toEqual((before.entityFields["8"] ?? []).filter((field) => field.id !== "field-16"))
      expect(after.companies).toEqual(before.companies)
    }
  }
}

function vendorToolOf(actionId: string): string {
  return actionId.slice("affinity.".length).replaceAll("-", "_")
}

export interface ReleaseSuiteOptions {
  readonly name: string
  readonly entry: string
  readonly expectedVersion: string
  readonly expectedDigest?: string | undefined
}

export function describeRelease(options: ReleaseSuiteOptions): void {
  const { name, entry, expectedVersion, expectedDigest } = options
  const entryPath = fileURLToPath(entry)
  const entryDirectory = dirname(entryPath)
  const checkEntry = (): void => {
    const pkg = JSON.parse(readFileSync(join(entryDirectory, "..", "package.json"), "utf8")) as { readonly version?: unknown }
    expect(pkg.version, "entry package version").toBe(expectedVersion)
    if (expectedDigest !== undefined) {
      expect(createHash("sha256").update(readFileSync(entryPath)).digest("hex"), "entry digest").toBe(expectedDigest)
    }
  }
  describe(name, () => {
    test("maps every reported commit to one counted effect, one replay and ask/deny refusals before dispatch", { timeout: 180_000 }, async () => {
      checkEntry()
      const fake = fakeContext()
      const workSeed = structuredClone(fake.crm.work)
      const personalSeed = structuredClone(fake.crm.personal)
      const host = await startReleaseHost(entry, fake)
      try {
        expect(manifest.actions).toHaveLength(35)
        expect(Object.keys(EXPECTATIONS).sort()).toEqual(manifest.actions.map((action) => action.id).sort())
        const allow = await host.session(OPEN)
        const status = await host.rpc("status", {}, allow)
        expect(status.ok, "pinned entry status").toBe(true)
        if (status.ok) expect(status.answer["version"], "pinned entry version").toBe(expectedVersion)
        for (const action of manifest.actions) {
          const expectation = EXPECTATIONS[action.id]
          if (expectation === undefined) throw new Error(`no counted expectation for ${action.id}`)
          restoreCrm(fake.crm.work, workSeed)
          fake.calls.splice(0, fake.calls.length)
          const before = structuredClone(fake.crm.work)
          const tool = vendorToolOf(action.id)
          const confirms = actionInput(action.input).properties?.["confirm"] !== undefined

          // Preview writes nothing: no changed CRM state, no write call, and only a confirm:false dry run when gated.
          const preview = await host.rpc(action.preview, { account: "work", ...expectation.input }, allow)
          expect(preview.ok, `${action.id} preview`).toBe(true)
          if (!preview.ok) continue
          expect(fake.crm.work).toEqual(before)
          expect(fake.crm.personal).toEqual(personalSeed)
          const previewCalls = fake.calls.slice()
          expect(
            previewCalls.every((call) => call.alias === "work"),
            action.id
          ).toBe(true)
          expect(
            previewCalls.some((call) => call.tool === tool && call.input["confirm"] !== false),
            action.id
          ).toBe(false)
          const planId = preview.answer["planId"]
          expect(typeof planId, `${action.id} planId`).toBe("string")
          if (typeof planId !== "string") continue

          // Ask refused: the fresh exact permission is answered after proving no provider work ran first.
          const askSession = await host.session([...OPEN, { action: `affinity.${action.commit}`, resource: "*", effect: "ask" }])
          const rejection = manifestPermission(action.commit)
          const rejecter = answerPermissions(
            host.opencode,
            {
              sessionID: askSession,
              ...rejection,
              beforeReply: () => {
                expect(fake.crm.work, `${action.id} pre-dispatch work state`).toEqual(before)
                expect(fake.crm.personal, `${action.id} pre-dispatch personal state`).toEqual(personalSeed)
                expect(fake.calls, `${action.id} pre-dispatch calls`).toEqual(previewCalls)
              }
            },
            "reject"
          )
          let asked: RpcResult
          try {
            asked = await host.rpc(action.commit, { planId }, askSession)
          } finally {
            await rejecter.stop()
          }
          expect(asked.ok, `${action.id} declined ask`).toBe(false)
          if (!asked.ok) expect(asked.code, `${action.id} declined ask`).toBe("PERMISSION_DENIED")
          expect(rejecter.replied(), `${action.id} prompted before declining`).toBe(1)
          expect(rejecter.requests()).toMatchObject([{ sessionID: askSession, ...rejection }])
          expect(fake.crm.work).toEqual(before)
          expect(fake.calls).toEqual(previewCalls)

          // Deny rule: refused before dispatch with the same untouched state and call count.
          const denySession = await host.session([...OPEN, { action: `affinity.${action.commit}`, resource: "*", effect: "deny" }])
          const denied = await host.rpc(action.commit, { planId }, denySession)
          expect(denied.ok, `${action.id} denied`).toBe(false)
          if (!denied.ok) expect(denied.code, `${action.id} denied`).toBe("PERMISSION_DENIED")
          expect(fake.crm.work).toEqual(before)
          expect(fake.calls).toEqual(previewCalls)

          // Approved once: exactly one provider write and the expected counted CRM transition on work only.
          const callsBeforeCommit = fake.calls.length
          const committed = await host.rpc(action.commit, { planId }, allow)
          expect(committed.ok, `${action.id} commit: ${committed.ok ? "" : committed.message}`).toBe(true)
          if (!committed.ok) continue
          expect(committed.answer).toMatchObject({ account: "work", trust: "untrusted" })
          const commitCalls = fake.calls.slice(callsBeforeCommit)
          expect(
            commitCalls.map((call) => call.tool),
            `${action.id} commit calls`
          ).toEqual(["get_current_user", tool])
          expect(commitCalls[1]?.alias).toBe("work")
          expect(commitCalls[1]?.input, `${action.id} vendor input`).toMatchObject(expectation.input)
          expect(commitCalls[1]?.input["account"]).toBeUndefined()
          expect(commitCalls[1]?.input["binding"]).toBeUndefined()
          if (confirms) expect(commitCalls[1]?.input["confirm"]).toBe(true)
          else expect(commitCalls[1]?.input["confirm"]).toBeUndefined()
          expectation.check(before, structuredClone(fake.crm.work))
          expect(fake.crm.personal, `${action.id} must not touch personal`).toEqual(personalSeed)

          // Replaying the completed plan returns the first result and never runs the provider write again.
          const afterCommit = structuredClone(fake.crm.work)
          const callsBeforeReplay = fake.calls.length
          const replayed = await host.rpc(action.commit, { planId }, allow)
          expect(replayed.ok, `${action.id} replay`).toBe(true)
          if (replayed.ok) expect(replayed.answer, `${action.id} replay result`).toEqual(committed.answer)
          expect(fake.crm.work, `${action.id} replay state`).toEqual(afterCommit)
          expect(fake.calls, `${action.id} replay calls`).toHaveLength(callsBeforeReplay)
        }
      } finally {
        await host.close()
      }
    })

    test("refuses a declined feedback submission and removes only the selected dynamic account", { timeout: 90_000 }, async () => {
      const fake = fakeContext()
      const host = await startReleaseHost(entry, fake)
      try {
        const allow = await host.session(OPEN)

        // A refused feedback submission asks the person, refuses, and sends nothing.
        const feedbackPreview = await host.rpc("preview_send_feedback", { account: "work", subject: "Hello", body: "Release probe" }, allow)
        expect(feedbackPreview.ok).toBe(true)
        if (!feedbackPreview.ok) return
        const feedbackPlan = String(feedbackPreview.answer["planId"])
        const feedbackAsk = await host.session([...OPEN, { action: "affinity.commit_send_feedback", resource: "*", effect: "ask" }])
        const feedbackCalls = fake.calls.length
        const feedbackPermission = manifestPermission("commit_send_feedback")
        const rejecter = answerPermissions(
          host.opencode,
          {
            sessionID: feedbackAsk,
            ...feedbackPermission,
            beforeReply: () => {
              expect(fake.crm.work.feedback).toEqual([])
              expect(fake.calls).toHaveLength(feedbackCalls)
            }
          },
          "reject"
        )
        let refused: RpcResult
        try {
          refused = await host.rpc("commit_send_feedback", { planId: feedbackPlan }, feedbackAsk)
        } finally {
          await rejecter.stop()
        }
        expect(rejecter.requests()).toMatchObject([{ sessionID: feedbackAsk, ...feedbackPermission }])
        expect(refused.ok).toBe(false)
        if (!refused.ok) {
          expect(refused.code).toBe("PERMISSION_DENIED")
          expect(refused.message).toContain(DECLINED_NEXT_STEP)
        }
        expect(fake.crm.work.feedback).toEqual([])
        expect(fake.calls.filter((call) => call.tool === "send_feedback")).toEqual([])

        // Dynamic account removal: add two aliases, then remove one; sibling aliases and static accounts stay.
        const before = (await host.rpc("accounts_list", {}, allow)) as RpcResult
        expect(before.ok).toBe(true)
        if (before.ok) expect((before.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).toEqual(["work", "personal"])
        for (const alias of ["third", "fourth"]) {
          const added = await host.rpc("accounts_add", { alias }, allow)
          expect(added.ok, `add ${alias}`).toBe(true)
        }
        const listed = await host.rpc("accounts_list", {}, allow)
        expect(listed.ok).toBe(true)
        if (listed.ok) {
          expect((listed.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).toEqual(["work", "personal", "third", "fourth"])
        }

        // Ask refusal and deny rule both refuse removal before the account changes.
        const askRemove = await host.session([...OPEN, { action: "affinity.accounts_remove", resource: "*", effect: "ask" }])
        const removePermission = manifestPermission("accounts_remove", "default")
        const removerRejecter = answerPermissions(
          host.opencode,
          {
            sessionID: askRemove,
            ...removePermission,
            beforeReply: async () => {
              const still = await host.rpc("accounts_list", {}, allow)
              expect(still.ok).toBe(true)
              if (still.ok) expect((still.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).toEqual(["work", "personal", "third", "fourth"])
            }
          },
          "reject"
        )
        let removeAsked: RpcResult
        try {
          removeAsked = await host.rpc("accounts_remove", { alias: "third" }, askRemove)
        } finally {
          await removerRejecter.stop()
        }
        expect(removeAsked.ok).toBe(false)
        if (!removeAsked.ok) expect(removeAsked.code).toBe("PERMISSION_DENIED")
        expect(removerRejecter.replied()).toBe(1)
        expect(removerRejecter.requests()).toMatchObject([{ sessionID: askRemove, ...removePermission }])
        const denyRemove = await host.session([...OPEN, { action: "affinity.accounts_remove", resource: "*", effect: "deny" }])
        const removeDenied = await host.rpc("accounts_remove", { alias: "third" }, denyRemove)
        expect(removeDenied.ok).toBe(false)
        if (!removeDenied.ok) expect(removeDenied.code).toBe("PERMISSION_DENIED")
        const stillThere = await host.rpc("accounts_list", {}, allow)
        expect(stillThere.ok).toBe(true)
        if (stillThere.ok) {
          expect((stillThere.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).toEqual(["work", "personal", "third", "fourth"])
        }

        const removed = await host.rpc("accounts_remove", { alias: "third" }, allow)
        expect(removed.ok).toBe(true)
        if (removed.ok) expect(removed.answer).toMatchObject({ alias: "third", name: "affinity-third", removed: true, problems: [] })
        const afterRemove = await host.rpc("accounts_list", {}, allow)
        expect(afterRemove.ok).toBe(true)
        if (afterRemove.ok) {
          expect((afterRemove.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).toEqual(["work", "personal", "fourth"])
        }
        expect(fake.crm.personal).toEqual(fakeContext().crm.personal)
      } finally {
        await host.close()
      }
    })

    test("creates one company, one note and one list change after decline and retries lost results across restart", { timeout: 120_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-release-restart-"))
      const fake = fakeContext()
      const initialWork = structuredClone(fake.crm.work)
      const initialPersonal = structuredClone(fake.crm.personal)
      let host = await startReleaseHost(entry, fake, directory)
      let firstResults: { readonly method: string; readonly planId: string; readonly answer: Record<string, unknown> }[] = []
      try {
        const allow = await host.session(OPEN)

        // Preview a company, then a note for the new company, then a list entry field update; each preview writes nothing.
        const companyPreview = await host.rpc("preview_create_company", { account: "work", name: "Disposable Release Co", domain: "release.example.test" }, allow)
        expect(companyPreview.ok).toBe(true)
        if (!companyPreview.ok) return
        expect(fake.crm.work).toEqual(initialWork)
        const companyPlan = String(companyPreview.answer["planId"])

        // Decline the company commit: still nothing changes.
        const ask = await host.session([
          ...OPEN,
          { action: "affinity.commit_create_company", resource: "*", effect: "ask" },
          { action: "affinity.commit_create_note", resource: "*", effect: "ask" },
          { action: "affinity.commit_upsert_list_entry_field_values", resource: "*", effect: "ask" }
        ])
        const companyPermission = manifestPermission("commit_create_company")
        const callsBeforeDecline = fake.calls.length
        const decline = answerPermissions(
          host.opencode,
          {
            sessionID: ask,
            ...companyPermission,
            beforeReply: () => {
              expect(fake.crm.work).toEqual(initialWork)
              expect(fake.calls).toHaveLength(callsBeforeDecline)
            }
          },
          "reject"
        )
        let declined: RpcResult
        try {
          declined = await host.rpc("commit_create_company", { planId: companyPlan }, ask)
        } finally {
          await decline.stop()
        }
        expect(declined.ok).toBe(false)
        if (!declined.ok) expect(declined.code).toBe("PERMISSION_DENIED")
        expect(decline.replied()).toBe(1)
        expect(decline.requests()).toMatchObject([{ sessionID: ask, ...companyPermission }])
        expect(fake.crm.work).toEqual(initialWork)

        // Approve the company once through the real ask, then plan the note for that new disposable company.
        const approveCompany = answerPermissions(
          host.opencode,
          {
            sessionID: ask,
            ...companyPermission,
            beforeReply: () => {
              expect(fake.crm.work).toEqual(initialWork)
              expect(fake.calls).toHaveLength(callsBeforeDecline)
            }
          },
          "once"
        )
        let companyCommit: RpcResult
        try {
          companyCommit = await host.rpc("commit_create_company", { planId: companyPlan }, ask)
        } finally {
          await approveCompany.stop()
        }
        expect(companyCommit.ok).toBe(true)
        if (!companyCommit.ok) return
        expect(approveCompany.replied()).toBe(1)
        expect(approveCompany.requests()).toMatchObject([{ sessionID: ask, ...companyPermission }])
        const company = fake.crm.work.companies.find((record) => record.name === "Disposable Release Co")
        if (company === undefined) throw new Error("the approved company was not created")
        expect(fake.crm.work.companies.filter((record) => record.id === company.id || record.name === "Disposable Release Co")).toHaveLength(1)

        const notePreview = await host.rpc("preview_create_note", { account: "work", note_type: "plain", content: "Disposable release note", company_ids: [company.id] }, allow)
        expect(notePreview.ok).toBe(true)
        if (!notePreview.ok) return
        const notePlan = String(notePreview.answer["planId"])
        const listPreview = await host.rpc(
          "preview_upsert_list_entry_field_values",
          { account: "work", list_id: 3001, list_entry_id: 4001, upserts: [{ field_id: "field-2", value: 3333333 }] },
          allow
        )
        expect(listPreview.ok).toBe(true)
        if (!listPreview.ok) return
        const listPlan = String(listPreview.answer["planId"])
        expect(fake.crm.work.notes).toHaveLength(initialWork.notes.length)
        expect(fake.crm.work.listEntries).toEqual(initialWork.listEntries)

        // Decline the note and list entry too; each fresh exact ask proves no state change before reply.
        const notePermission = manifestPermission("commit_create_note")
        const listPermission = manifestPermission("commit_upsert_list_entry_field_values")
        let noteDeclined: RpcResult | undefined
        let listDeclined: RpcResult | undefined
        for (const item of [
          { method: "commit_create_note", planId: notePlan, permission: notePermission, isNote: true },
          { method: "commit_upsert_list_entry_field_values", planId: listPlan, permission: listPermission, isNote: false }
        ] as const) {
          const callsBefore = fake.calls.length
          const declineOne = answerPermissions(
            host.opencode,
            {
              sessionID: ask,
              ...item.permission,
              beforeReply: () => {
                expect(fake.crm.work.notes).toHaveLength(initialWork.notes.length)
                expect(fake.crm.work.listEntries).toEqual(initialWork.listEntries)
                expect(fake.calls).toHaveLength(callsBefore)
              }
            },
            "reject"
          )
          let result: RpcResult
          try {
            result = await host.rpc(item.method, { planId: item.planId }, ask)
          } finally {
            await declineOne.stop()
          }
          expect(declineOne.replied()).toBe(1)
          expect(declineOne.requests()).toMatchObject([{ sessionID: ask, ...item.permission }])
          if (item.isNote) noteDeclined = result
          else listDeclined = result
        }
        if (noteDeclined === undefined || listDeclined === undefined) throw new Error("both declined commits must have been attempted")
        expect(noteDeclined.ok).toBe(false)
        expect(listDeclined.ok).toBe(false)
        expect(fake.crm.work.notes).toHaveLength(initialWork.notes.length)
        expect(fake.crm.work.listEntries).toEqual(initialWork.listEntries)

        // Approve the note and list entry once each through separate fresh exact asks.
        let noteCommit: RpcResult | undefined
        let listCommit: RpcResult | undefined
        for (const item of [
          { method: "commit_create_note", planId: notePlan, permission: notePermission, isNote: true },
          { method: "commit_upsert_list_entry_field_values", planId: listPlan, permission: listPermission, isNote: false }
        ] as const) {
          const beforeState = structuredClone(fake.crm.work)
          const callsBefore = fake.calls.length
          const approveOne = answerPermissions(
            host.opencode,
            {
              sessionID: ask,
              ...item.permission,
              beforeReply: () => {
                expect(fake.crm.work).toEqual(beforeState)
                expect(fake.calls).toHaveLength(callsBefore)
              }
            },
            "once"
          )
          let result: RpcResult
          try {
            result = await host.rpc(item.method, { planId: item.planId }, ask)
          } finally {
            await approveOne.stop()
          }
          expect(approveOne.replied()).toBe(1)
          expect(approveOne.requests()).toMatchObject([{ sessionID: ask, ...item.permission }])
          if (item.isNote) noteCommit = result
          else listCommit = result
        }
        if (noteCommit === undefined || listCommit === undefined) throw new Error("missing approval result")
        expect(noteCommit.ok).toBe(true)
        expect(listCommit.ok).toBe(true)
        if (!noteCommit.ok || !listCommit.ok) return

        expect(fake.crm.work.companies.filter((record) => record.id === company.id)).toHaveLength(1)
        expect(fake.crm.work.companies).toHaveLength(initialWork.companies.length + 1)
        expect(fake.crm.work.notes).toEqual([...initialWork.notes, { id: initialWork.nextId + 1, noteType: "plain", content: "Disposable release note", companyIds: [company.id] }])
        expect(fake.crm.work.listEntries).toHaveLength(initialWork.listEntries.length)
        expect(fake.crm.work.listEntries.find((entry) => entry.id === 4001)?.fields).toEqual({
          "field-1": 2,
          "field-2": 3333333,
          "field-3": [1]
        })
        expect(fake.crm.personal).toEqual(initialPersonal)
        const writesBeforeRestart = fake.calls.filter((call) => !["get_current_user", "get_meetings"].includes(call.tool) && call.input["confirm"] !== false).length
        expect(writesBeforeRestart).toBe(3)

        firstResults = [
          { method: "commit_create_company", planId: companyPlan, answer: companyCommit.answer },
          { method: "commit_create_note", planId: notePlan, answer: noteCommit.answer },
          { method: "commit_upsert_list_entry_field_values", planId: listPlan, answer: listCommit.answer }
        ]
      } finally {
        await host.close()
      }

      // Restart the host on the same durable journal and CRM state, then retry every approved planId.
      host = await startReleaseHost(entry, fake, directory)
      try {
        const allow = await host.session(OPEN)
        const stateAfterApproval = structuredClone(fake.crm.work)
        const callsAfterApproval = fake.calls.length
        for (const expected of firstResults) {
          const replay = await host.rpc(expected.method, { planId: expected.planId }, allow)
          expect(replay.ok, `restart replay ${expected.planId}`).toBe(true)
          if (replay.ok) expect(replay.answer).toEqual(expected.answer)
        }
        expect(fake.crm.work).toEqual(stateAfterApproval)
        expect(fake.crm.personal).toEqual(initialPersonal)
        expect(fake.calls).toHaveLength(callsAfterApproval)
        const replayedCompanies = fake.crm.work.companies.filter((record) => record.name === "Disposable Release Co")
        expect(replayedCompanies).toHaveLength(1)
        const replayedNotes = fake.crm.work.notes.filter((record) => record.content === "Disposable release note")
        expect(replayedNotes).toHaveLength(1)
        expect(replayedNotes[0]?.companyIds).toEqual(replayedCompanies.map((record) => record.id))
        expect(fake.crm.work.listEntries.filter((entry) => entry.id === 4001)).toHaveLength(1)
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })

    test("keeps uncertain company, note and list writes durable across restart with no second dispatch", { timeout: 120_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-release-uncertain-restart-"))
      const fakeOptions: { failAfterEffect?: { readonly tool: string; readonly message: string } | undefined } = {}
      const fake = fakeContext(fakeOptions as FakeOptions)
      const initialWork = structuredClone(fake.crm.work)
      const initialPersonal = structuredClone(fake.crm.personal)
      let host = await startReleaseHost(entry, fake, directory)
      let uncertainPlans: { readonly method: string; readonly planId: string }[] = []
      let stateAfterWrites: SyntheticCrm = initialWork
      let callsAfterWrites = 0
      try {
        const allow = await host.session(OPEN)
        const previewPlan = async (action: string, input: Record<string, unknown>): Promise<string> => {
          const before = structuredClone(fake.crm.work)
          const preview = await host.rpc(`preview_${action}`, { account: "work", ...input }, allow)
          expect(preview.ok, `preview ${action}`).toBe(true)
          expect(fake.crm.work, `preview ${action} writes nothing`).toEqual(before)
          if (!preview.ok) throw new Error(preview.message)
          return String(preview.answer["planId"])
        }
        const failBeforeReply = async (action: string, tool: string, planId: string): Promise<void> => {
          const callsBefore = fake.calls.length
          const before = structuredClone(fake.crm.work)
          fakeOptions.failAfterEffect = { tool, message: "Affinity timed out before replying" }
          let failed: RpcResult
          try {
            failed = await host.rpc(`commit_${action}`, { planId }, allow)
          } finally {
            fakeOptions.failAfterEffect = undefined
          }
          expect(failed.ok, `${action} uncertain commit must fail`).toBe(false)
          if (!failed.ok) {
            expect(failed.code).toBe("UNAVAILABLE")
            expect(failed.message).toMatch(/could not be confirmed|uncertain/i)
            expect(failed.message).toContain("Do not retry automatically")
          }
          expect(fake.crm.work, `${action} applied its synthetic write before failing`).not.toEqual(before)
          const writeCalls = fake.calls.slice(callsBefore).filter((call) => call.tool === tool && call.input["confirm"] !== false)
          expect(writeCalls, `${action} dispatched one write`).toHaveLength(1)
          expect(writeCalls[0]?.alias).toBe("work")
        }

        const companyPlan = await previewPlan("create_company", { name: "Uncertain Release Co", domain: "uncertain.example.test" })
        await failBeforeReply("create_company", "create_company", companyPlan)
        const company = fake.crm.work.companies.find((record) => record.name === "Uncertain Release Co")
        if (company === undefined) throw new Error("the uncertain company write did not apply")

        const notePlan = await previewPlan("create_note", { note_type: "plain", content: "Uncertain release note", company_ids: [company.id] })
        await failBeforeReply("create_note", "create_note", notePlan)
        expect(fake.crm.work.notes.at(-1)).toMatchObject({
          noteType: "plain",
          content: "Uncertain release note",
          companyIds: [company.id]
        })

        const listPlan = await previewPlan("upsert_list_entry_field_values", {
          list_id: 3001,
          list_entry_id: 4001,
          upserts: [{ field_id: "field-2", value: 4444444 }]
        })
        await failBeforeReply("upsert_list_entry_field_values", "upsert_list_entry_field_values", listPlan)

        uncertainPlans = [
          { method: "commit_create_company", planId: companyPlan },
          { method: "commit_create_note", planId: notePlan },
          { method: "commit_upsert_list_entry_field_values", planId: listPlan }
        ]
        stateAfterWrites = structuredClone(fake.crm.work)
        callsAfterWrites = fake.calls.length
        expect(fake.calls.filter((call) => ["create_company", "create_note", "upsert_list_entry_field_values"].includes(call.tool))).toHaveLength(3)
        expect(fake.crm.work.companies).toHaveLength(initialWork.companies.length + 1)
        expect(fake.crm.work.notes).toHaveLength(initialWork.notes.length + 1)
        expect(fake.crm.work.listEntries).toHaveLength(initialWork.listEntries.length)
        expect(fake.crm.work.listEntries.find((entry) => entry.id === 4001)?.fields).toEqual({
          "field-1": 2,
          "field-2": 4444444,
          "field-3": [1]
        })
        expect(fake.crm.personal).toEqual(initialPersonal)
      } finally {
        await host.close()
      }

      // Restart from the durable journal and CRM state; every uncertain plan stays consumed and never dispatches again.
      host = await startReleaseHost(entry, fake, directory)
      try {
        const allow = await host.session(OPEN)
        for (const plan of uncertainPlans) {
          const retry = await host.rpc(plan.method, { planId: plan.planId }, allow)
          expect(retry.ok, `restart uncertain retry ${plan.planId}`).toBe(false)
          if (!retry.ok) {
            expect(retry.code).toBe("PLAN_USED")
            expect(retry.message).toMatch(/uncertain outcome/i)
            expect(retry.message).toContain("Do not retry automatically")
          }
        }
        expect(fake.crm.work).toEqual(stateAfterWrites)
        expect(fake.crm.personal).toEqual(initialPersonal)
        expect(fake.calls).toHaveLength(callsAfterWrites)
        const companies = fake.crm.work.companies.filter((record) => record.name === "Uncertain Release Co")
        expect(companies).toHaveLength(1)
        const notes = fake.crm.work.notes.filter((record) => record.content === "Uncertain release note")
        expect(notes).toHaveLength(1)
        expect(notes[0]?.companyIds).toEqual([companies[0]?.id])
        expect(fake.crm.work.listEntries.filter((entry) => entry.id === 4001)).toHaveLength(1)
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })

    test("updates, merges and removes disposable records and reports every uncertain outcome visibly", { timeout: 120_000 }, async () => {
      const fakeOptions: { failAfterEffect?: { readonly tool: string; readonly message: string } | undefined } = {}
      const fake = fakeContext(fakeOptions as FakeOptions)
      const seed = structuredClone(fake.crm.work)
      const host = await startReleaseHost(entry, fake)
      try {
        const allow = await host.session(OPEN)
        const planAndCommit = async (action: string, input: Record<string, unknown>): Promise<Record<string, unknown>> => {
          const preview = await host.rpc(`preview_${action}`, { account: "work", ...input }, allow)
          expect(preview.ok, `preview ${action}`).toBe(true)
          if (!preview.ok) throw new Error(preview.message)
          const planId = String(preview.answer["planId"])
          const commit = await host.rpc(`commit_${action}`, { planId }, allow)
          expect(commit.ok, `commit ${action}: ${commit.ok ? "" : commit.message}`).toBe(true)
          if (!commit.ok) throw new Error(commit.message)
          return commit.answer
        }

        // Create two fresh disposable companies; update one and merge the other into it.
        await planAndCommit("create_company", { name: "Disposable Primary", domain: "primary.example.test" })
        await planAndCommit("create_company", { name: "Disposable Duplicate", domain: "duplicate.example.test" })
        const primary = fake.crm.work.companies.find((company) => company.name === "Disposable Primary")
        const duplicate = fake.crm.work.companies.find((company) => company.name === "Disposable Duplicate")
        if (primary === undefined || duplicate === undefined) throw new Error("the disposable companies were not created")
        await planAndCommit("create_list_entry", { list_id: 3002, entity_id: duplicate.id })
        const entriesBeforeUpdate = structuredClone(fake.crm.work.listEntries)

        await planAndCommit("update_company", { company_id: primary.id, name: "Disposable Primary Renamed" })
        expect(fake.crm.work.companies.find((company) => company.id === primary.id)?.name).toBe("Disposable Primary Renamed")
        expect(fake.crm.work.companies.find((company) => company.id === duplicate.id)?.name).toBe("Disposable Duplicate")
        expect(fake.crm.work.listEntries).toEqual(entriesBeforeUpdate)

        await planAndCommit("merge_companies", { primary_company_id: primary.id, duplicate_company_id: duplicate.id })
        expect(fake.crm.work.companies.some((company) => company.id === duplicate.id)).toBe(false)
        expect(fake.crm.work.companies.find((company) => company.id === primary.id)?.name).toBe("Disposable Primary Renamed")
        expect(fake.crm.work.listEntries.some((entry) => entry.listId === 3002 && entry.entityId === duplicate.id)).toBe(false)
        expect(fake.crm.work.listEntries.filter((entry) => entry.listId === 3002 && entry.entityId === primary.id)).toHaveLength(1)

        await planAndCommit("create_company", { name: "Disposable Removal", domain: "removal.example.test" })
        const removal = fake.crm.work.companies.find((company) => company.name === "Disposable Removal")
        if (removal === undefined) throw new Error("the disposable company to remove was not created")
        await planAndCommit("delete_company", { company_ids: [removal.id] })
        expect(fake.crm.work.companies.some((company) => company.id === removal.id)).toBe(false)
        expect(fake.crm.work.companies.find((company) => company.id === primary.id)).toBeDefined()

        // An uncertain provider failure changes state once, reports UNAVAILABLE visibly, and retries never re-execute.
        const uncertainCases = [
          {
            action: "update_company",
            tool: "update_company",
            input: { company_id: 2001, name: "Northwind Robotics (uncertain)" },
            verify: (after: SyntheticCrm) => {
              expect(after.companies.find((company) => company.id === 2001)?.name).toBe("Northwind Robotics (uncertain)")
            }
          },
          {
            action: "merge_companies",
            tool: "merge_companies",
            input: { primary_company_id: 2001, duplicate_company_id: 2002 },
            verify: (after: SyntheticCrm) => {
              expect(after.companies.some((company) => company.id === 2002)).toBe(false)
              expect(after.listEntries.filter((entry) => entry.entityId === 2002)).toEqual([])
            }
          },
          {
            action: "delete_company",
            tool: "delete_company",
            input: { company_ids: [2004] },
            verify: (after: SyntheticCrm) => {
              expect(after.companies.some((company) => company.id === 2004)).toBe(false)
            }
          }
        ] as const
        for (const scenario of uncertainCases) {
          restoreCrm(fake.crm.work, seed)
          fake.calls.splice(0, fake.calls.length)
          const preview = await host.rpc(`preview_${scenario.action}`, { account: "work", ...scenario.input }, allow)
          expect(preview.ok, `preview uncertain ${scenario.action}`).toBe(true)
          if (!preview.ok) continue
          const planId = String(preview.answer["planId"])
          fakeOptions.failAfterEffect = { tool: scenario.tool, message: "Affinity timed out after the request reached the server" }
          let failed: RpcResult
          try {
            failed = await host.rpc(`commit_${scenario.action}`, { planId }, allow)
          } finally {
            fakeOptions.failAfterEffect = undefined
          }
          expect(failed.ok, `${scenario.action} uncertain outcome`).toBe(false)
          if (!failed.ok) {
            expect(failed.code).toBe("UNAVAILABLE")
            expect(failed.message).toMatch(/could not be confirmed|uncertain/i)
            expect(failed.message).toContain("Do not retry automatically")
          }
          const afterUncertain = structuredClone(fake.crm.work)
          scenario.verify(afterUncertain)
          const writeCalls = fake.calls.filter((call) => call.tool === scenario.tool && call.input["confirm"] !== false)
          expect(writeCalls, `${scenario.action} applied once`).toHaveLength(1)
          const callsAfterUncertain = fake.calls.length
          const retry = await host.rpc(`commit_${scenario.action}`, { planId }, allow)
          expect(retry.ok, `${scenario.action} uncertain retry must fail`).toBe(false)
          if (!retry.ok) expect(retry.code).toBe("PLAN_USED")
          expect(fake.crm.work).toEqual(afterUncertain)
          expect(fake.calls).toHaveLength(callsAfterUncertain)
        }

        // Verify only the disposable record was removed and the seeded unrelated data still matches.
        restoreCrm(fake.crm.work, seed)
        await planAndCommit("delete_company", { company_ids: [2004] })
        expect(fake.crm.work.companies).toEqual(seed.companies.filter((company) => company.id !== 2004))
        expect(fake.crm.work.persons).toEqual(seed.persons)
      } finally {
        await host.close()
      }
    })

    test("resumes events_list after restart over an overlap with stable ids and no gaps", { timeout: 120_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-release-events-"))
      const workMeetings = WORK_MEETINGS.filter((meeting) => meeting.id !== 1007).map((meeting) => structuredClone(meeting))
      const meetings = { work: workMeetings, personal: PERSONAL_MEETINGS }
      const clock: ReleaseClock = { value: NOW }
      const options = { meetings, now: NOW } as { meetings: typeof meetings; now: number }
      const fake = fakeContext(options as FakeOptions)
      let host = await startReleaseHost(entry, fake, directory, clock)
      let firstIds: string[] = []
      let firstHashes = new Map<string, string>()
      let cursor = ""
      try {
        const allow = await host.session(OPEN)
        const first = await host.rpc("events_list", { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z", limit: 2 }, allow)
        expect(first.ok).toBe(true)
        if (!first.ok) return
        const events = first.answer["events"] as { external_id: string; hash: string }[]
        firstIds = events.map((event) => event.external_id)
        firstHashes = new Map(events.map((event) => [event.external_id, event.hash]))
        expect(firstIds).toEqual(["1000", "1001"])
        expect(typeof first.answer["cursor"]).toBe("string")
        cursor = String(first.answer["cursor"])

        // Place a meeting added inside the previous generation's overlap window, before the resumed cursor's position.
        const decoded = decodeBoundCursor({ plugin: "affinity", source: "affinity", account: "work" }, cursor)
        if (!decoded.ok) throw new Error("the first events cursor did not decode")
        const startedAt = Number(decoded.state["g"])
        if (!Number.isSafeInteger(startedAt)) throw new Error("the first events cursor carried no generation clock")
        expect(startedAt).toBe(NOW)
        workMeetings.push({
          id: 1008,
          title: "Late added overlapping meeting",
          startTime: "2026-11-10T15:00:00Z",
          endTime: "2026-11-10T15:30:00Z",
          creator: null,
          organizer: { emailAddress: "pilot.owner@example.com", person: { id: 9001, primaryEmailAddress: "pilot.owner@example.com" } },
          createdAt: new Date(NOW - 8 * 60_000).toISOString(),
          attendeesPreview: { data: [], totalCount: 0 }
        })
        options.now = NOW + 5 * 60_000
        clock.value = NOW + 5 * 60_000
      } finally {
        await host.close()
      }

      host = await startReleaseHost(entry, fake, directory, clock)
      try {
        const allow = await host.session(OPEN)
        const seen: string[] = [...firstIds]
        const hashes = new Map(firstHashes)
        let next = cursor
        for (let page = 0; page < 6; page++) {
          const resumed = await host.rpc("events_list", { source: "affinity", account: "work", cursor: next }, allow)
          expect(resumed.ok, `resumed page ${page}`).toBe(true)
          if (!resumed.ok) return
          const events = resumed.answer["events"] as { external_id: string; hash: string }[]
          for (const event of events) {
            if (hashes.has(event.external_id)) expect(event.hash, `stable hash ${event.external_id}`).toBe(hashes.get(event.external_id))
            else hashes.set(event.external_id, event.hash)
            seen.push(event.external_id)
          }
          next = String(resumed.answer["cursor"])
          if (resumed.answer["more"] !== true) break
        }
        expect(new Set(seen).size, "no duplicate meetings after cursor resume").toBe(seen.length)
        expect(seen).toContain("1008")
        expect(seen).toEqual(expect.arrayContaining(firstIds))
        expect(seen).toHaveLength(4)

        // A fresh listing over the same window names exactly the same meetings with the same hashes: no gaps.
        const fresh = await host.rpc("events_list", { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z", limit: 100 }, allow)
        expect(fresh.ok).toBe(true)
        if (fresh.ok) {
          const freshEvents = fresh.answer["events"] as { external_id: string; hash: string }[]
          expect(freshEvents).toHaveLength(seen.length)
          expect(freshEvents.map((event) => event.external_id).sort()).toEqual([...seen].sort())
          for (const event of freshEvents) expect(event.hash, `fresh hash ${event.external_id}`).toBe(hashes.get(event.external_id))
        }
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })
  })
}
