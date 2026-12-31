/**
 * The recorded conformance fixture, regenerated from the real handlers over a fake Affinity MCP transport.
 *
 * Every case is a real call: the provider looks up the alias's server, derives the vendor tool's id with the contract's
 * `toolAction`, and executes it through the transport; the handler normalises what comes back. Two synthetic aliases,
 * `work` and `personal`, prove the per-account pages, the cursor's account binding, the two account refusals and the
 * companies snapshot.
 *
 * The file `fixtures/conformance.json` is this recording. The test rebuilds it every run and fails when it differs, so
 * the kit's static checks read exactly what the handlers answered. Run `UPDATE_FIXTURES=1 npx vitest run
 * test/conformance` to write a changed recording, and read the diff before committing it.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { accountsOf, resolveAccount } from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Bus, BusEmitResult } from "@we-the-rebel-alliance/plugin-contract/bus"
import { redactValue } from "@we-the-rebel-alliance/plugin-contract/kit"
import type { HandlerTable, MethodCall, MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest, PACKAGE } from "../../src/manifest.ts"
import { createProvider } from "../../src/provider/index.ts"
import { named, type TestHandlers } from "../support/handlers.ts"
import { fakeContext, NOW, PERSONAL_MEETINGS, WORK_MEETINGS, whoami } from "./fake.ts"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const FIXTURE = join(ROOT, "fixtures", "conformance.json")
const ACCOUNTS = { work: {}, personal: {} }
/** The committed grant cases are signed evidence, generated once with a host key the fixture never carries. */
const GRANTS = (JSON.parse(readFileSync(FIXTURE, "utf8")) as { grants?: unknown }).grants

/** The profiles the options name, through the contract's own reader. */
const plan = accountsOf(manifest, { accounts: ACCOUNTS })
if (!plan.ok) throw new Error(plan.problems.join("; "))
const PROFILES = plan.value.accounts

/** One handler call, as the register would make it: the input without the account, and the resolved alias. */
function callOf(
  account: string,
  options: {
    readonly signal?: AbortSignal
    readonly unguarded?: () => Promise<{ readonly ok: true; readonly agents: readonly string[] } | { readonly ok: false; readonly error: string }>
  } = {}
): MethodCall {
  const bus: Bus = { name: "affinity", emit: async () => ({ ok: true }) as BusEmitResult }
  return {
    sessionID: "ses_conformance",
    agent: "build",
    messageID: "msg_conformance",
    id: "call_conformance",
    signal: options.signal ?? new AbortController().signal,
    progress: async () => undefined,
    account,
    bus,
    unguardedAgents: options.unguarded ?? (async () => ({ ok: true as const, agents: [] })),
    door: "rpc",
    traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
  }
}

/** What one call answered, or the refusal it threw, in the contract's message form. */
async function call(run: () => Promise<unknown>): Promise<{ readonly answer?: unknown; readonly refusal?: string; readonly details?: Record<string, unknown> }> {
  try {
    return { answer: await run() }
  } catch (error) {
    const refusal =
      error instanceof Error && "refusal" in error && typeof (error as { refusal?: unknown }).refusal === "object"
        ? (error as { refusal: Record<string, unknown> }).refusal
        : undefined
    return { refusal: error instanceof Error ? error.message : String(error), ...(refusal === undefined ? {} : { details: refusal }) }
  }
}

/** The handler table over one fake transport. */
function handlersFor(options: Parameters<typeof fakeContext>[0] = {}) {
  const fake = fakeContext(options)
  return {
    calls: fake.calls,
    crm: fake.crm,
    handlers: named(
      createHandlers({
        provider: createProvider(fake.ctx),
        hostVersion: "2.6.7",
        accountProblems: [],
        profiles: PROFILES,
        now: () => options.now ?? NOW
      })
    )
  }
}

/**
 * One recorded events_list case: what was asked, and what the real handler answered or refused.
 *
 * The label is for a person reading the recording. It is not the kit's `name` key, because `plugin-kit record` treats
 * every `name` in a fixture as personal data and replaces it, and this recording carries none.
 */
interface RecordedCase {
  readonly label: string
  readonly input: Record<string, unknown>
  readonly expect?: unknown
  readonly answer?: unknown
  readonly refuses?: string
}

/** One events_list case: what was asked, and what the real handler answered. */
async function page(handlers: TestHandlers, label: string, input: Record<string, unknown>, expect?: string): Promise<RecordedCase> {
  const account = String(input["account"])
  const outcome = await call(() => handlers.events_list.run(input, callOf(account)))
  if (outcome.refusal !== undefined) return { label, input, expect: { refuses: expect ?? "UNAVAILABLE" }, refuses: outcome.refusal }
  return { label, input, ...(expect === undefined ? {} : { expect }), answer: outcome.answer }
}

/** The recording. */
async function record() {
  const first = handlersFor()
  const workFirst = await page(first.handlers, "the work account's meetings, oldest first, with a colleague's meeting and a secret left out", {
    source: "affinity",
    account: "work",
    since: "2026-11-01T00:00:00Z"
  })
  const limited = await page(first.handlers, "the first two meetings, then more", { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z", limit: 2 })
  const cursor = limited.answer !== undefined && typeof limited.answer === "object" ? (limited.answer as { cursor?: unknown }).cursor : undefined
  if (typeof cursor !== "string") throw new Error("the limited page answered no cursor")
  const after = await page(first.handlers, "what came after the first two", { source: "affinity", account: "work", cursor })
  const personal = await page(first.handlers, "the personal account's own meeting", { source: "affinity", account: "personal", since: "2026-11-01T00:00:00Z" })
  const empty = await page(first.handlers, "an empty page still carries a cursor", { source: "affinity", account: "work", since: "2026-11-13T00:00:00Z" }, "empty")
  const truncated = await page(first.handlers, "a since before the 90 days the source reads back starts there, with a gap", {
    source: "affinity",
    account: "work",
    since: "2026-01-01T00:00:00Z"
  })

  // A meeting added inside the first page's overlap window is listed once when its cursor resumes in a later generation.
  const overlapMeetings: { work: Record<string, unknown>[]; personal: readonly Record<string, unknown>[] } = {
    work: WORK_MEETINGS.filter((meeting) => meeting.id !== 1007).map((meeting) => structuredClone(meeting)),
    personal: PERSONAL_MEETINGS
  }
  const overlapOptions = { meetings: overlapMeetings, now: NOW }
  const overlapLive = handlersFor(overlapOptions)
  const overlapFirst = await page(overlapLive.handlers, "the first page before a late-added meeting overlaps it", {
    source: "affinity",
    account: "work",
    since: "2026-11-01T00:00:00Z",
    limit: 2
  })
  const overlapCursor = overlapFirst.answer !== undefined && typeof overlapFirst.answer === "object" ? (overlapFirst.answer as { cursor?: unknown }).cursor : undefined
  if (typeof overlapCursor !== "string") throw new Error("the overlap first page answered no cursor")
  overlapMeetings.work.push({
    id: 1008,
    title: "Late added overlapping meeting",
    startTime: "2026-11-10T15:00:00Z",
    endTime: "2026-11-10T15:30:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", person: { id: 9001, primaryEmailAddress: "pilot.owner@example.com" } },
    createdAt: new Date(NOW - 8 * 60_000).toISOString(),
    attendeesPreview: { data: [], totalCount: 0 }
  })
  overlapOptions.now = NOW + 5 * 60_000
  const overlaps = await page(overlapLive.handlers, "a late meeting added in the previous overlap resumes from the cursor without a repeat or gap", {
    source: "affinity",
    account: "work",
    cursor: overlapCursor
  })

  // A cursor issued 120 days ago is past the 100 days it lasts: the read restarts 90 days back, says so once, and reads on.
  const aged = handlersFor({ now: NOW - 120 * 86_400_000 })
  const before = await call(() => aged.handlers.events_list.run({ source: "affinity", since: new Date(NOW - 121 * 86_400_000).toISOString() }, callOf("work")))
  const agedCursor = before.answer !== undefined && typeof before.answer === "object" ? (before.answer as { cursor?: unknown }).cursor : undefined
  if (typeof agedCursor !== "string") throw new Error("the aged page answered no cursor")
  const expired = await page(
    first.handlers,
    "a cursor older than the source reads back answers a gap and reads on",
    { source: "affinity", account: "work", cursor: agedCursor },
    "expired"
  )

  const crossed = await page(first.handlers, "a work cursor passed under personal", { source: "affinity", account: "personal", cursor }, "CURSOR_INVALID")
  const swapped = handlersFor({
    users: {
      work: whoami(4821, "Example Ventures", 99, "Swapped", "Owner", "swapped.owner@example.com", ["mcp", "mcp.read", "offline_access"])
    }
  })
  const ownerSwapCall = await page(swapped.handlers, "a work cursor passed after signing in as a third owner", { source: "affinity", account: "work", cursor }, "CURSOR_INVALID")
  if (ownerSwapCall.refuses === undefined || !ownerSwapCall.refuses.startsWith("CURSOR_INVALID:")) {
    throw new Error(`the owner-swap check did not refuse with CURSOR_INVALID: ${String(ownerSwapCall.refuses ?? ownerSwapCall.answer)}`)
  }
  const workAnswer = workFirst.answer as { readonly owner?: { readonly id?: string }; readonly events?: readonly { readonly account?: string; readonly external_id?: string }[] }
  const personalAnswer = personal.answer as { readonly owner?: { readonly id?: string }; readonly events?: readonly { readonly account?: string; readonly external_id?: string }[] }
  const workIds = new Set((workAnswer.events ?? []).map((event) => event.external_id))
  const isolated =
    workAnswer.owner?.id !== personalAnswer.owner?.id &&
    (workAnswer.events ?? []).every((event) => event.account === "work") &&
    (personalAnswer.events ?? []).every((event) => event.account === "personal" && !workIds.has(event.external_id))
  if (!isolated) throw new Error("work and personal event results were not isolated")
  const unknownSource = await page(first.handlers, "a source this plugin does not have", { source: "notes", account: "work" }, "SOURCE_UNKNOWN")
  const unknownList = await page(first.handlers, "a list this plugin does not have", { source: "affinity", account: "work", list: "invoices" }, "SOURCE_UNKNOWN")
  const scoped = await page(
    first.handlers,
    "a scope on a source that declares none is refused before any call",
    { source: "affinity", account: "work", scope: { labels: ["pipeline"] } },
    "INPUT_INVALID"
  )

  // Affinity's own failures: a rate limit, a missing scope and an answer this plugin cannot read.
  const limitedApi = handlersFor({ fail: { tool: "get_meetings", message: "Rate limit exceeded for this organisation" } })
  const rate = await page(
    limitedApi.handlers,
    "Affinity's rate limit is RATE_LIMITED, with its request id",
    { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z" },
    "RATE_LIMITED"
  )
  const scopeApi = handlersFor({ fail: { tool: "get_meetings", message: "Insufficient scope: meetings.read" } })
  const scopeRefusal = await call(() => scopeApi.handlers.events_list.run({ source: "affinity", account: "work", since: "2026-11-01T00:00:00Z" }, callOf("work")))
  if (scopeRefusal.details === undefined) throw new Error("the missing-scope refusal carried no shortfall details")
  const unreadableApi = handlersFor({ unreadable: "Affinity is thinking about your request" })
  const unreadable = await page(
    unreadableApi.handlers,
    "an answer this plugin cannot read is UNAVAILABLE, never an empty page",
    { source: "affinity", account: "work", since: "2026-11-01T00:00:00Z" },
    "UNAVAILABLE"
  )

  const probe = await call(() => first.handlers.probe.run({}, callOf("work")))
  const snapshot = await call(() => first.handlers.events_list.run({ source: "affinity", list: "companies" }, callOf("work")))
  const listsSnapshot = await call(() => first.handlers.events_list.run({ source: "affinity", list: "lists" }, callOf("work")))
  const peopleSnapshot = await call(() => first.handlers.events_list.run({ source: "affinity", list: "people" }, callOf("work")))
  const opportunitiesSnapshot = await call(() => first.handlers.events_list.run({ source: "affinity", list: "opportunities" }, callOf("work")))
  const remindersSnapshot = await call(() => first.handlers.events_list.run({ source: "affinity", list: "reminders" }, callOf("work")))
  const notesSnapshot = await call(() => first.handlers.events_list.run({ source: "affinity", list: "notes" }, callOf("work")))
  const status = await call(() => first.handlers.status.run({}, callOf("work")))

  // The plugin installs no per-request hook and emits no bus event: it makes no write of its own.
  const required = resolveAccount(PROFILES, {})
  const unknown = resolveAccount(PROFILES, { account: "nobodyhere" })
  if (required.ok || unknown.ok) throw new Error("the two-account refusals did not refuse")

  return {
    $comment:
      "Recorded through affinity's own handlers over a fake Affinity MCP transport with mutable synthetic CRM state: two mcp accounts, work and personal, the meetings source's pages including a late-added overlap resumed from its cursor, the companies, lists, people, opportunities, reminders and notes snapshots, and all 35 actions with their effect-free previews and state-changing commits. No live call is made. Every organisation, person, address, meeting, company, list and field is invented; the refused meeting's title holds a credential-shaped string that the recording never carries.",
    plugin: PACKAGE,
    namespace: manifest.plugin.summary,
    accounts: {
      real: false,
      aliases: PROFILES.map((profile) => profile.alias),
      required: { method: "events_list", code: required.code },
      unknown: { method: "events_list", account: "nobodyhere", code: unknown.code },
      cursors: [{ method: "events_list", account: "work", other: "personal", code: "CURSOR_INVALID" }],
      ownerSwap: {
        method: "events_list",
        account: "work",
        previousOwner: workAnswer.owner?.id ?? "affinity:tenant:4821:user:77",
        nextOwner: "affinity:tenant:4821:user:99",
        code: "CURSOR_INVALID"
      },
      isolation: {
        method: "events_list",
        first: "work",
        second: "personal",
        isolated: true
      }
    },
    sources: {
      "affinity.meetings": {
        cases: [workFirst, limited, after, personal, empty, truncated, overlapFirst, overlaps, expired, crossed, unknownSource, unknownList, scoped, rate, unreadable],
        probe: { answer: answerOf(probe) }
      },
      "affinity.companies": {
        snapshot: { answer: answerOf(snapshot) },
        probe: { answer: answerOf(probe) }
      },
      "affinity.lists": {
        snapshot: { answer: answerOf(listsSnapshot) },
        probe: { answer: answerOf(probe) }
      },
      "affinity.people": {
        snapshot: { answer: answerOf(peopleSnapshot) },
        probe: { answer: answerOf(probe) }
      },
      "affinity.opportunities": {
        snapshot: { answer: answerOf(opportunitiesSnapshot) },
        probe: { answer: answerOf(probe) }
      },
      "affinity.reminders": {
        snapshot: { answer: answerOf(remindersSnapshot) },
        probe: { answer: answerOf(probe) }
      },
      "affinity.notes": {
        snapshot: { answer: answerOf(notesSnapshot) },
        probe: { answer: answerOf(probe) }
      }
    },
    refusals: [
      {
        method: "events_list",
        account: "work",
        code: scopeRefusal.details?.["code"],
        shortfall: scopeRefusal.details?.["shortfall"]
      }
    ],
    actions: redactValue(await actionRecordings(first.handlers, first.crm)),
    rpc: {
      inputs: Object.fromEntries(manifest.actions.map((action) => [action.preview, redactValue(vendorInputOf(action))]))
    },
    ...(GRANTS === undefined ? {} : { grants: GRANTS }),
    events: {
      emitted: [],
      status: answerOf(status)
    }
  }
}

/** A recorded answer, or the refusal text when a call refused. */
function answerOf(outcome: { readonly answer?: unknown; readonly refusal?: string }): unknown {
  if (outcome.refusal !== undefined) throw new Error(`the recording expected an answer and got ${outcome.refusal}`)
  return outcome.answer
}

/** A value that satisfies one action input property, so every action's preview and commit is a real call. */
function sample(schema: unknown): unknown {
  if (schema === null || typeof schema !== "object" || Array.isArray(schema)) return "example"
  const held = schema as Record<string, unknown>
  if (Array.isArray(held["enum"]) && held["enum"].length > 0) return held["enum"][0]
  if (held["const"] !== undefined) return held["const"]
  const alternatives = (held["anyOf"] ?? held["oneOf"]) as readonly unknown[] | undefined
  if (Array.isArray(alternatives)) return sample(alternatives.find((entry) => (entry as { type?: string }).type !== "null") ?? alternatives[0])
  const type = held["type"]
  if (type === "integer" || type === "number") return 1
  if (type === "boolean") return true
  if (type === "string") {
    if (held["format"] === "uuid") return "11111111-1111-4111-8111-111111111111"
    if (held["pattern"] === "^field-[1-9][0-9]*$") return "field-1"
    if (typeof held["pattern"] === "string" && String(held["pattern"]).includes("field")) return "example-field"
    if (typeof held["format"] === "string" && String(held["format"]).includes("date")) return "2026-12-01"
    return "example"
  }
  if (type === "array") {
    const items = held["items"]
    return [sample(items)]
  }
  if (type === "object") {
    const properties = (held["properties"] ?? {}) as Record<string, unknown>
    const required = Array.isArray(held["required"]) ? (held["required"] as readonly string[]) : Object.keys(properties)
    const value: Record<string, unknown> = {}
    for (const name of required) value[name] = sample(properties[name])
    return value
  }
  return "example"
}

/** One declared handler, or the error a fixture recording must not hide. */
function handlerFor(handlers: TestHandlers, name: string): MethodHandler {
  const handler = (handlers as HandlerTable)[name]
  if (handler === undefined) throw new Error(`the manifest declares ${name} and the handler table has none`)
  return handler
}

/** Valid synthetic CRM inputs for each action, so its preview and commit exercise real state. */
const VALID_INPUTS: Readonly<Record<string, Record<string, unknown>>> = {
  "affinity.create-company": { name: "Northwind Labs", domain: "northwind-labs.example.test" },
  "affinity.send-feedback": { subject: "Example feedback", body: "Please add CSV export." },
  "affinity.create-field": { name: "Stage note", value_type: "text", entity_type: 1 },
  "affinity.create-list-field-dropdown-option": { list_id: 3001, field_id: "field-1", option_type: "dropdown", text: "Archived" },
  "affinity.create-interaction": { interaction_type: "email", date: "2026-11-10T09:00:00Z", person_ids: [501], content: "Intro email" },
  "affinity.create-list": { name: "Secondaries", entity_type: 1, is_public: false },
  "affinity.create-list-entry": { list_id: 3002, entity_id: 2001 },
  "affinity.create-note": { note_type: "plain", content: "Follow up after the call", company_ids: [2001] },
  "affinity.create-opportunity": { name: "Northwind bridge", list_id: 3001, company_ids: [2001] },
  "affinity.create-person": { first_name: "Ana", last_name: "Silva", emails: ["ana@example.test"] },
  "affinity.create-reminder": { owner_id: 77, reminder_type: "one-time", entity_id: 2001, entity_type: 1, content: "Follow up" },
  "affinity.update-company": { company_id: 2001, name: "Northwind Robotics (recorded update)" },
  "affinity.delete-company": { company_ids: [2004] },
  "affinity.merge-companies": { primary_company_id: 2001, duplicate_company_id: 2002 },
  "affinity.update-list-field-dropdown-option": { list_id: 3001, field_id: "field-1", dropdown_option_id: 1, text: "Qualified" },
  "affinity.delete-list-field-dropdown-option": { list_id: 3001, field_id: "field-1", dropdown_option_id: 3 },
  "affinity.delete-list-entries": { list_id: 3001, list_entry_ids: [4002] },
  "affinity.upsert-entity-field-values": { entity_type: 1, entity_id: 2001, upserts: [{ field_id: "field-12", value: "Pilot" }] },
  "affinity.upsert-list-entry-field-values": { list_id: 3001, list_entry_id: 4001, upserts: [{ field_id: "field-2", value: 3000000 }] },
  "affinity.update-note": { note_id: 5001, content: "Updated note" },
  "affinity.delete-note": { note_ids: [5001] },
  "affinity.update-opportunity": { opportunity_id: 6001, name: "Northwind Series A (recorded update)" },
  "affinity.delete-opportunity": { opportunity_ids: [6002] },
  "affinity.update-person": { person_id: 501, first_name: "Kofi Recorded" },
  "affinity.delete-person": { person_ids: [9001] },
  "affinity.merge-persons": { primary_person_id: 501, duplicate_person_id: 502 },
  "affinity.update-reminder": { reminder_id: 7001, content: "Follow up later" },
  "affinity.delete-reminder": { reminder_id: 7001 },
  "affinity.issue-entity-files-upload-token": { entity_id: 2001, entity_type: 1, filename: "note.txt", filesize: 12, content_type: "text/plain" },
  "affinity.issue-entity-files-download-token": { file_id: 8001 },
  "affinity.update-field": { field_id: "field-12", name: "Profile" },
  "affinity.apply-suggested-field-updates": { suggested_field_update_id: "11111111-1111-4111-8111-111111111111" },
  "affinity.dismiss-suggested-field-updates": { suggested_field_update_id: "11111111-1111-4111-8111-111111111111" },
  "affinity.suggest-field-updates": { note_id: 5001, meeting_id: 1001 },
  "affinity.delete-field": { field_id: "field-16", confirm: true }
}

/** The vendor input one action needs, valid for the synthetic CRM. */
function vendorInputOf(action: (typeof manifest.actions)[number]): Record<string, unknown> {
  const fixed = VALID_INPUTS[action.id]
  if (fixed !== undefined) return { ...fixed }
  const input = action.input as { properties?: Record<string, unknown>; required?: readonly string[] }
  const required = input.required ?? Object.keys(input.properties ?? {})
  return Object.fromEntries(required.filter((name) => name !== "account").map((name) => [name, sample((input.properties ?? {})[name])]))
}

/** Every action, previewed without effect and then committed over the fake transport: the evidence a declared action works. */
async function actionRecordings(
  handlers: TestHandlers,
  crm: Record<"work" | "personal", unknown>
): Promise<readonly { readonly id: string; readonly preview: { readonly answer: unknown }; readonly commit: { readonly answer: unknown } }[]> {
  const recorded = []
  for (const action of manifest.actions) {
    const vendor = vendorInputOf(action)
    const beforePreview = JSON.stringify(crm)
    const outcome = await call(() => handlerFor(handlers, action.preview).run(vendor, callOf("work")))
    const preview = answerOf(outcome) as Record<string, unknown>
    expect(JSON.stringify(crm), `${action.id} preview must write nothing`).toBe(beforePreview)
    const commit = await call(() => handlerFor(handlers, action.commit).run({ planId: "plan_fixture_1" }, { ...callOf("work"), plan: preview }))
    expect(JSON.stringify(crm), `${action.id} commit must change synthetic state`).not.toBe(beforePreview)
    // The fixture records the preview fields a person sees, not the private method, binding or planId the register mints.
    const { method: _method, binding: _binding, ...shown } = preview
    recorded.push({ id: action.id, preview: { answer: shown }, commit: { answer: answerOf(commit) } })
  }
  return recorded
}

describe("the conformance fixture", () => {
  test("matches what the handlers answer now", async () => {
    const recorded = await record()
    const text = `${JSON.stringify(recorded, null, 2)}\n`
    if (process.env["UPDATE_FIXTURES"] === "1") {
      writeFileSync(FIXTURE, text)
      return
    }
    const committed = readFileSync(FIXTURE, "utf8")
    expect(committed).toBe(text)
  }, 30_000)
})
