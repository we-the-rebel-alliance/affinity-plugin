/**
 * The programmatic Affinity synthetic fixture and adapter.
 *
 * These tests validate the fixture through the public conformance surface, instrument the actual adapter boundary
 * before validation, compare every ordered request trace with independently authored full arguments, drive the actual
 * adapter over the mutable synthetic CRM, compare every effect and complete state transition against the independently
 * declared expectations, and prove undeclared arguments, mismatched server/account pairs, wrong payloads, missing
 * confirmation and unsupported dry runs are detected before dispatch. The generic host worker is not run on the pinned
 * v0.8.3 contract; the model-free packed host integration lives beside the release proofs.
 */
import { isTrustedSyntheticFixture, type SyntheticEffectInput, type SyntheticProviderContext, syntheticProviderFixture } from "@we-the-rebel-alliance/plugin-contract/conformance"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"
import { EXPECTED_ACTION_REQUESTS, EXPECTED_RAW_REQUESTS } from "../support/expected-requests.ts"
import { CONFIRM_TOOLS, validateFixtureActionInput, validateFixtureRawInput, validateVendorRequest } from "../support/request-validation.ts"
import { atPath, effectProblems, sameJson } from "../support/synthetic-effects.ts"
import {
  AFFINITY_FIXTURE_NOW,
  AFFINITY_MCP_TOOLS,
  AFFINITY_RAW_MUTATION_ARGUMENTS,
  type AffinityAdapterObservation,
  affinityAnswerAsk,
  affinitySyntheticFixture,
  callAffinityMcp,
  createAffinityFixtureState,
  createFixture
} from "./synthetic-fixture.ts"

interface CallResult {
  readonly state: Record<string, unknown>
  readonly effects: SyntheticEffectInput[]
  readonly trace: AffinityAdapterObservation[]
}

interface AttemptResult extends CallResult {
  readonly ok: boolean
  readonly error?: string | undefined
}

const toolOfAction = (actionId: string): string => actionId.slice("affinity.".length).replaceAll("-", "_")

const mutatingTools = Object.entries(manifest.methods)
  .filter(([method, item]) => method.startsWith("mcp:") && item.class !== "read")
  .map(([method]) => method.slice("mcp:".length))
  .sort()

const actionInput = (actionId: string): Record<string, unknown> => {
  const action = manifest.actions.find((entry) => entry.id === actionId)
  if (action === undefined) throw new Error(`unknown action ${actionId}`)
  const input = affinitySyntheticFixture.inputs[action.preview]
  if (input === undefined) throw new Error(`no input for ${action.id}`)
  return structuredClone(input)
}

const vendorInputOfAction = (actionId: string): Record<string, unknown> => {
  const input = actionInput(actionId)
  delete input["account"]
  const tool = toolOfAction(actionId)
  if (CONFIRM_TOOLS.has(tool)) input["confirm"] = true
  return input
}

const rawInputOf = (tool: string): Record<string, unknown> => {
  const input = AFFINITY_RAW_MUTATION_ARGUMENTS[tool]
  if (input === undefined) throw new Error(`no raw arguments for ${tool}`)
  return structuredClone(input)
}

interface FixtureCase {
  readonly label: string
  readonly expectedKey: string
  readonly tool: string
  readonly args: Record<string, unknown>
  readonly expectedArgs: Record<string, unknown>
}

const cases: readonly FixtureCase[] = [
  ...manifest.actions.map((action) => ({
    label: action.id,
    expectedKey: action.commit,
    tool: toolOfAction(action.id),
    args: vendorInputOfAction(action.id),
    expectedArgs: structuredClone(EXPECTED_ACTION_REQUESTS[action.id] ?? {})
  })),
  ...mutatingTools.map((tool) => ({
    label: `mcp:${tool}`,
    expectedKey: `mcp:${tool}`,
    tool,
    args: rawInputOf(tool),
    expectedArgs: structuredClone(EXPECTED_RAW_REQUESTS[tool] ?? {})
  }))
]

const traceCore = (
  trace: readonly AffinityAdapterObservation[]
): readonly {
  readonly alias: string | undefined
  readonly account: string | undefined
  readonly contextAccount: string | undefined
  readonly method: string
  readonly server: string
  readonly arguments: Record<string, unknown>
  readonly ok: boolean
}[] =>
  trace.map((entry) => ({
    alias: entry.alias,
    account: entry.account,
    contextAccount: entry.contextAccount,
    method: entry.method,
    server: entry.server,
    arguments: entry.arguments,
    ok: entry.ok
  }))

const workObservation = (method: string, args: Record<string, unknown>, ok = true) => ({
  alias: "work",
  account: "work",
  contextAccount: "work",
  method,
  server: "affinity-work",
  arguments: args,
  ok
})

async function attemptAdapter(
  tool: string,
  args: Record<string, unknown>,
  options: {
    readonly state?: Record<string, unknown>
    readonly account?: "work" | "personal"
    readonly server?: string
    readonly callAccount?: string | undefined
    readonly contextAccount?: "work" | "personal" | undefined
  } = {}
): Promise<AttemptResult> {
  const state = options.state ?? createAffinityFixtureState()
  const account = options.account ?? "work"
  const effects: SyntheticEffectInput[] = []
  const trace: AffinityAdapterObservation[] = []
  const contextAccount = Object.hasOwn(options, "contextAccount") ? options.contextAccount : account
  const callAccount = Object.hasOwn(options, "callAccount") ? options.callAccount : account
  const server = Object.hasOwn(options, "server") ? (options.server as string) : account === "work" ? "affinity-work" : "affinity-personal"
  const context: SyntheticProviderContext = {
    state,
    ...(contextAccount === undefined ? {} : { account: contextAccount }),
    credentials: { work: "synthetic-affinity-work", personal: "synthetic-affinity-personal" },
    recordEffect(input) {
      effects.push(input)
    }
  }
  try {
    await callAffinityMcp(
      {
        server,
        ...(callAccount === undefined ? {} : { account: callAccount }),
        tool,
        arguments: structuredClone(args)
      },
      context,
      (observation) => trace.push(observation)
    )
    return { ok: true, state, effects, trace }
  } catch (error) {
    return { ok: false, state, effects, trace, error: error instanceof Error ? error.message : String(error) }
  }
}

async function callAdapter(tool: string, args: Record<string, unknown>, account: "work" | "personal" = "work"): Promise<CallResult> {
  const result = await attemptAdapter(tool, args, { account })
  if (!result.ok) throw new Error(result.error)
  return result
}

const mutateString = (key: string, value: string, before: Record<string, unknown>): string => {
  if (key === "content_type") return "application/octet-stream"
  if (key === "note_url") return "https://example.test/mutated-note"
  if (key === "first_name") return `${value}-Mutated`
  if (key === "field_id") {
    const parts = before as {
      readonly accounts: {
        readonly work: { readonly entityFields: Record<string, { id: string }[]>; readonly lists: { fields: { id: string }[] }[] }
      }
    }
    const ids = [
      ...Object.values(parts.accounts.work.entityFields).flatMap((fields) => fields.map((field) => field.id)),
      ...parts.accounts.work.lists.flatMap((list) => list.fields.map((field) => field.id))
    ]
    return ids.find((id) => id !== value) ?? `${value}-mutated`
  }
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    const last = value.at(-1) === "1" ? "2" : "1"
    return `${value.slice(0, -1)}${last}`
  }
  if (key === "value_type") return value === "number" ? "text" : "number"
  if (key === "option_type") return value === "ranked-dropdown" ? "dropdown" : "ranked-dropdown"
  if (key === "interaction_type") return value === "call" ? "email" : "call"
  if (key === "note_type") return value === "html" ? "plain" : "html"
  if (key === "reminder_type") return value === "recurring" ? "one-time" : "recurring"
  return `${value}-mutated`
}

const mutateNumber = (key: string, value: number, args: Record<string, unknown>, before: Record<string, unknown>): number => {
  const crm = (
    before as {
      readonly accounts: {
        readonly work: {
          readonly companies: { id: number }[]
          readonly persons: { id: number }[]
          readonly opportunities: { id: number }[]
          readonly notes: { id: number }[]
          readonly reminders: { id: number }[]
          readonly lists: { id: number; fields: { id: string; dropdownOptions?: { id: number }[] }[] }[]
          readonly listEntries: { id: number; listId: number }[]
        }
      }
    }
  ).accounts.work
  if (key === "entity_type") return value === 8 ? 1 : 8
  if (key === "primary_person_id" || key === "duplicate_person_id" || key === "person_id") {
    const other = crm.persons.map((person) => person.id).find((id) => id !== value && id !== args["duplicate_person_id"])
    return other ?? value + 1
  }
  if (key === "primary_company_id" || key === "duplicate_company_id" || key === "company_id") {
    const other = crm.companies.map((company) => company.id).find((id) => id !== value && id !== args["duplicate_company_id"])
    return other ?? value + 1
  }
  if (key === "entity_id") return crm.companies.map((company) => company.id).find((id) => id !== value) ?? value + 1
  if (key === "list_id") return crm.lists.map((list) => list.id).find((id) => id !== value) ?? value + 1
  if (key === "list_entry_id") return crm.listEntries.map((entry) => entry.id).find((id) => id !== value) ?? value + 1
  if (key === "dropdown_option_id") {
    const list = crm.lists.find((entry) => entry.id === args["list_id"])
    const field = list?.fields.find((entry) => entry.id === args["field_id"])
    return field?.dropdownOptions?.map((option) => option.id).find((id) => id !== value) ?? value + 1
  }
  if (key === "note_id") return crm.notes.map((note) => note.id).find((id) => id !== value) ?? value + 1
  if (key === "opportunity_id") return crm.opportunities.map((item) => item.id).find((id) => id !== value) ?? value + 1
  if (key === "reminder_id") return crm.reminders.map((item) => item.id).find((id) => id !== value) ?? value + 1
  return value + 1
}

const mutateArray = (key: string, value: unknown[], args: Record<string, unknown>, before: Record<string, unknown>): unknown[] => {
  if (key === "emails") return ["mutated@example.test"]
  if (key === "fields")
    return value.map((entry, index) => (index === 0 && typeof entry === "object" && entry !== null ? { ...(entry as Record<string, unknown>), data: "mutated" } : entry))
  if (key === "upserts") {
    return value.map((entry, index) => {
      if (index !== 0 || typeof entry !== "object" || entry === null) return entry
      const held = entry as Record<string, unknown>
      return { ...held, value: typeof held["value"] === "string" ? `${held["value"]}-mutated` : "mutated" }
    })
  }
  const first = value[0]
  if (typeof first === "number") {
    const singular =
      key === "company_ids"
        ? "company_id"
        : key === "person_ids"
          ? "person_id"
          : key === "list_entry_ids"
            ? "list_entry_id"
            : key === "note_ids"
              ? "note_id"
              : key === "opportunity_ids"
                ? "opportunity_id"
                : key
    const changed = mutateNumber(singular, first, args, before)
    return [changed, ...value.slice(1)]
  }
  return ["mutated", ...value.slice(1)]
}

const mutateValue = (key: string, value: unknown, args: Record<string, unknown>, before: Record<string, unknown>): unknown => {
  if (typeof value === "string") return mutateString(key, value, before)
  if (typeof value === "number") return mutateNumber(key, value, args, before)
  if (typeof value === "boolean") return !value
  if (Array.isArray(value)) return mutateArray(key, value, args, before)
  if (value === null) {
    if (key === "list_id" || key === "is_required" || key === "description" || key === "accept" || key === "reject" || key === "edits")
      return key === "is_required" ? true : "mutated"
    if (key === "note_id" || key === "meeting_id") return 1
    return "mutated"
  }
  return "mutated"
}

describe("the programmatic Affinity syntheticProviderFixture", () => {
  test("is trusted, complete for all declared action and raw MCP mutation paths, and independently specified", () => {
    expect(isTrustedSyntheticFixture(affinitySyntheticFixture)).toBe(true)
    expect(affinitySyntheticFixture.plugin).toBe("affinity")
    expect(affinitySyntheticFixture.accounts.map((account) => account.alias)).toEqual(["work", "personal"])
    for (const account of affinitySyntheticFixture.accounts) expect(account.credential).toMatch(/^synthetic-/)
    expect(AFFINITY_FIXTURE_NOW).toBe(Date.parse("2026-12-15T12:00:00.000Z"))

    const commitMethods = manifest.actions.map((action) => action.commit).sort()
    expect(commitMethods).toHaveLength(35)
    expect(mutatingTools).toHaveLength(35)
    const effectKeys = Object.keys(affinitySyntheticFixture.expectedEffects).sort()
    expect(effectKeys).toEqual([...commitMethods, ...mutatingTools.map((tool) => `mcp:${tool}`)].sort())
    expect(effectKeys).toHaveLength(70)
    for (const action of manifest.actions) {
      expect(affinitySyntheticFixture.inputs[action.preview], action.id).toBeDefined()
      expect(EXPECTED_ACTION_REQUESTS[action.id], action.id).toBeDefined()
      expect(affinitySyntheticFixture.expectedEffects[action.commit]?.account).toBe("work")
      expect(affinitySyntheticFixture.expectedEffects[action.commit]?.operation).toBe(`affinity.${toolOfAction(action.id)}`)
      expect(affinitySyntheticFixture.expectedEffects[action.commit]?.target).not.toBe("")
    }
    for (const tool of mutatingTools) {
      const expected = affinitySyntheticFixture.expectedEffects[`mcp:${tool}`]
      expect(expected, tool).toBeDefined()
      expect(EXPECTED_RAW_REQUESTS[tool], tool).toBeDefined()
      expect(expected?.account).toBe("work")
      expect(expected?.operation).toBe(`affinity.${tool}`)
      expect(expected?.target).not.toBe("")
      expect(AFFINITY_RAW_MUTATION_ARGUMENTS[tool], tool).toBeDefined()
    }
    expect(Object.keys(affinitySyntheticFixture.inputs).sort()).toEqual(
      [...manifest.actions.map((action) => action.preview), "events_list", "probe", "accounts_add", "accounts_remove"].sort()
    )
    expect(affinitySyntheticFixture.inputs["accounts_add"]).toEqual({ alias: "fixturetemp" })
    expect(affinitySyntheticFixture.inputs["accounts_remove"]).toEqual({ alias: "fixturetemp" })
    const declaredMcp = Object.keys(manifest.methods)
      .filter((method) => method.startsWith("mcp:"))
      .map((method) => method.slice("mcp:".length))
      .sort()
    expect(AFFINITY_MCP_TOOLS.map((tool) => tool.name).sort()).toEqual(declaredMcp)
    expect(
      AFFINITY_MCP_TOOLS.filter((tool) => tool.mutating === true)
        .map((tool) => tool.name)
        .sort()
    ).toEqual(mutatingTools)
    expect(AFFINITY_MCP_TOOLS).toHaveLength(103)
    expect(
      Object.values(affinitySyntheticFixture.expectedEffects).every(
        (expected) => Object.hasOwn(expected.state, "before") !== Object.hasOwn(expected.state, "after") || !sameJson(expected.state["before"], expected.state["after"])
      )
    ).toBe(true)
  })

  test("validates every action and raw request independently with no undeclared fields", () => {
    for (const action of manifest.actions) {
      const input = actionInput(action.id)
      expect(validateFixtureActionInput(action.id, input), action.id).toEqual([])
      expect(validateFixtureActionInput(action.id, EXPECTED_ACTION_REQUESTS[action.id]), action.id).toEqual([])
      expect(validateVendorRequest(toolOfAction(action.id), vendorInputOfAction(action.id), { requireApproved: true }), action.id).toEqual([])
      expect(validateVendorRequest(toolOfAction(action.id), EXPECTED_ACTION_REQUESTS[action.id], { requireApproved: true }), action.id).toEqual([])
      expect(validateActionRequestNoExtra(action.id, input), action.id).toEqual([])
    }
    for (const tool of mutatingTools) {
      const args = rawInputOf(tool)
      expect(validateFixtureRawInput(tool, args), tool).toEqual([])
      expect(validateFixtureRawInput(tool, EXPECTED_RAW_REQUESTS[tool]), tool).toEqual([])
      expect(validateVendorRequest(tool, args, { requireApproved: true }), tool).toEqual([])
      expect(validateVendorRequest(tool, EXPECTED_RAW_REQUESTS[tool], { requireApproved: true }), tool).toEqual([])
    }
  })

  test("rejects every undeclared argument and mismatched server/account pair before dispatch and records the exact boundary trace", async () => {
    for (const entry of cases) {
      const initial = createAffinityFixtureState()
      const snapshot = structuredClone(initial)
      const extraArgs = { ...entry.expectedArgs, __undeclared_argument: "sentinel" }
      const extra = await attemptAdapter(entry.tool, extraArgs, { state: initial })
      expect(extra.ok, `${entry.label} extra argument`).toBe(false)
      expect(extra.error, entry.label).toMatch(/invalid .* fixture request|not a declared argument/i)
      expect(traceCore(extra.trace), entry.label).toEqual([workObservation(entry.tool, extraArgs, false)])
      expect(extra.effects, entry.label).toEqual([])
      expect(extra.state, `${entry.label} extra argument mutated state`).toEqual(snapshot)

      const serverState = createAffinityFixtureState()
      const serverSnapshot = structuredClone(serverState)
      const wrongServer = await attemptAdapter(entry.tool, entry.expectedArgs, {
        state: serverState,
        account: "work",
        callAccount: "work",
        contextAccount: "work",
        server: "affinity-personal"
      })
      expect(wrongServer.ok, `${entry.label} server mismatch`).toBe(false)
      expect(wrongServer.error, entry.label).toMatch(/server affinity-personal does not match account work/i)
      expect(traceCore(wrongServer.trace), entry.label).toEqual([
        { alias: "work", account: "work", contextAccount: "work", method: entry.tool, server: "affinity-personal", arguments: entry.expectedArgs, ok: false }
      ])
      expect(wrongServer.effects, entry.label).toEqual([])
      expect(wrongServer.state, `${entry.label} server mismatch mutated state`).toEqual(serverSnapshot)

      const pairState = createAffinityFixtureState()
      const pairSnapshot = structuredClone(pairState)
      const wrongAccount = await attemptAdapter(entry.tool, entry.expectedArgs, {
        state: pairState,
        account: "work",
        callAccount: "personal",
        contextAccount: "work",
        server: "affinity-personal"
      })
      expect(wrongAccount.ok, `${entry.label} account mismatch`).toBe(false)
      expect(wrongAccount.error, entry.label).toMatch(/does not match active account/i)
      expect(traceCore(wrongAccount.trace), entry.label).toEqual([
        { alias: "personal", account: "personal", contextAccount: "work", method: entry.tool, server: "affinity-personal", arguments: entry.expectedArgs, ok: false }
      ])
      expect(wrongAccount.effects, entry.label).toEqual([])
      expect(wrongAccount.state, `${entry.label} account mismatch mutated state`).toEqual(pairSnapshot)

      const pairState2 = createAffinityFixtureState()
      const pairSnapshot2 = structuredClone(pairState2)
      const wrongContext = await attemptAdapter(entry.tool, entry.expectedArgs, {
        state: pairState2,
        account: "work",
        callAccount: "work",
        contextAccount: "personal",
        server: "affinity-work"
      })
      expect(wrongContext.ok, `${entry.label} context account mismatch`).toBe(false)
      expect(wrongContext.error, entry.label).toMatch(/does not match active account/i)
      expect(traceCore(wrongContext.trace), entry.label).toEqual([
        { alias: "work", account: "work", contextAccount: "personal", method: entry.tool, server: "affinity-work", arguments: entry.expectedArgs, ok: false }
      ])
      expect(wrongContext.effects).toEqual([])
      expect(wrongContext.state).toEqual(pairSnapshot2)

      const noAccountState = createAffinityFixtureState()
      const noAccountSnapshot = structuredClone(noAccountState)
      const noAccount = await attemptAdapter(entry.tool, entry.expectedArgs, {
        state: noAccountState,
        account: "work",
        callAccount: undefined,
        contextAccount: undefined,
        server: "affinity-personal"
      })
      expect(noAccount.ok, `${entry.label} missing account with wrong server`).toBe(false)
      expect(noAccount.error).toMatch(/names no account|does not match account/i)
      expect(traceCore(noAccount.trace)).toEqual([
        { alias: undefined, account: undefined, contextAccount: undefined, method: entry.tool, server: "affinity-personal", arguments: entry.expectedArgs, ok: false }
      ])
      expect(noAccount.effects).toEqual([])
      expect(noAccount.state).toEqual(noAccountSnapshot)
    }
  })

  test("detects a changed top-level payload field for every action and raw request and preserves the full observed request", async () => {
    for (const entry of cases) {
      const initial = createAffinityFixtureState()
      const expected = affinitySyntheticFixture.expectedEffects[entry.expectedKey]
      for (const key of Object.keys(entry.expectedArgs)) {
        const args = structuredClone(entry.expectedArgs)
        args[key] = mutateValue(key, args[key], entry.expectedArgs, initial)
        const result = await attemptAdapter(entry.tool, args, { state: createAffinityFixtureState() })
        expect(traceCore(result.trace), `${entry.label} changing ${key} boundary trace`).toEqual([workObservation(entry.tool, args, result.ok)])
        if (!result.ok) continue
        const problems = effectProblems(result.effects, initial, result.state, expected)
        expect(problems.length, `${entry.label} changing ${key} to ${JSON.stringify(args[key])} was accepted`).toBeGreaterThan(0)
      }
    }
  })

  test("rejects missing required fields and missing confirmation for every fixture request and records the exact refusal trace", async () => {
    for (const action of manifest.actions) {
      const required = ((action.input as { readonly required?: readonly string[] }).required ?? []).filter((name) => name !== "account")
      for (const key of required) {
        const input = structuredClone(EXPECTED_ACTION_REQUESTS[action.id]) as Record<string, unknown>
        delete input[key]
        expect(validateFixtureActionInput(action.id, input), `${action.id} missing ${key}`).not.toEqual([])
      }
      const tool = toolOfAction(action.id)
      if (CONFIRM_TOOLS.has(tool)) {
        const input = structuredClone(EXPECTED_ACTION_REQUESTS[action.id]) as Record<string, unknown>
        delete input["confirm"]
        expect(validateFixtureActionInput(action.id, input), `${action.id} missing confirm`).not.toEqual([])
        const result = await attemptAdapter(tool, input)
        expect(result.ok, `${action.id} missing confirm`).toBe(false)
        expect(result.error).toMatch(/confirm/i)
        expect(result.effects).toEqual([])
        expect(traceCore(result.trace)).toEqual([workObservation(tool, input, false)])
      }
    }
    for (const tool of mutatingTools) {
      if (CONFIRM_TOOLS.has(tool)) {
        const args = structuredClone(EXPECTED_RAW_REQUESTS[tool]) as Record<string, unknown>
        delete args["confirm"]
        expect(validateFixtureRawInput(tool, args), `${tool} missing confirm`).not.toEqual([])
        const result = await attemptAdapter(tool, args)
        expect(result.ok, `${tool} missing confirm`).toBe(false)
        expect(result.error).toMatch(/confirm/i)
        expect(result.effects).toEqual([])
        expect(traceCore(result.trace)).toEqual([workObservation(tool, args, false)])
      }
      const original = EXPECTED_RAW_REQUESTS[tool]
      if (original === undefined) throw new Error(`no independent expected request for ${tool}`)
      for (const key of Object.keys(original)) {
        const missing = structuredClone(original) as Record<string, unknown>
        delete missing[key]
        const schema = validateFixtureRawInput(tool, missing)
        if ((schema.length === 0) !== (validateFixtureRawInput(tool, original).length === 0)) {
          expect(schema.length, `${tool} missing ${key}`).toBeGreaterThan(0)
        }
      }
    }
  })

  test("drives the actual adapter for every action commit and raw MCP mutation with the exact independent full request, effects and state", async () => {
    const initial = createAffinityFixtureState()
    const personalInitial = atPath(initial, ["accounts", "personal"]).value
    for (const entry of cases) {
      expect(sameJson(entry.args, entry.expectedArgs), `${entry.label} fixture input matches the independent snapshot`).toBe(true)
      const result = await callAdapter(entry.tool, entry.args)
      expect(traceCore(result.trace), entry.label).toEqual([workObservation(entry.tool, entry.expectedArgs)])
      const expected = affinitySyntheticFixture.expectedEffects[entry.expectedKey]
      expect(effectProblems(result.effects, initial, result.state, expected), entry.label).toEqual([])
      expect(atPath(result.state, ["accounts", "personal"]).value, `${entry.label} personal isolation`).toEqual(personalInitial)
      expect(atPath(result.state, ["meetings"]).value, `${entry.label} meetings untouched`).toEqual(atPath(initial, ["meetings"]).value)
    }
  })

  test("allows confirm:false dry runs only for confirm-declaring tools, leaves state unchanged, and compares the exact ordered trace with applied effects", async () => {
    for (const entry of cases) {
      const initial = createAffinityFixtureState()
      const expected = affinitySyntheticFixture.expectedEffects[entry.expectedKey]
      if (CONFIRM_TOOLS.has(entry.tool)) {
        const dryArgs = { ...entry.expectedArgs, confirm: false }
        const approvedArgs = { ...entry.expectedArgs, confirm: true }
        const dry = await attemptAdapter(entry.tool, dryArgs, { state: initial })
        expect(dry.ok, `${entry.label} dry run`).toBe(true)
        expect(traceCore(dry.trace)).toEqual([workObservation(entry.tool, dryArgs, true)])
        expect(dry.effects, `${entry.label} dry run effect`).toEqual([])
        expect(dry.state, `${entry.label} dry run state`).toEqual(initial)
        const beforeOrdinary = structuredClone(initial)
        const ordinary = await attemptAdapter(entry.tool, approvedArgs, { state: initial })
        expect(ordinary.ok, `${entry.label} ordinary after dry run`).toBe(true)
        expect(traceCore(ordinary.trace)).toEqual([workObservation(entry.tool, approvedArgs, true)])
        expect(traceCore([...dry.trace, ...ordinary.trace]), `${entry.label} ordered dry-run then apply trace`).toEqual([
          workObservation(entry.tool, dryArgs, true),
          workObservation(entry.tool, approvedArgs, true)
        ])
        expect(ordinary.effects, `${entry.label} one applied effect across two attempts`).toHaveLength(1)
        expect(effectProblems(ordinary.effects, beforeOrdinary, ordinary.state, expected), `${entry.label} after dry run`).toEqual([])
      } else {
        const rejectedArgs = { ...entry.expectedArgs, confirm: false }
        const dry = await attemptAdapter(entry.tool, rejectedArgs, { state: initial })
        expect(dry.ok, `${entry.label} unsupported dry run`).toBe(false)
        expect(dry.error, entry.label).toMatch(/confirm|not a declared argument/i)
        expect(traceCore(dry.trace)).toEqual([workObservation(entry.tool, rejectedArgs, false)])
        expect(dry.effects).toEqual([])
        expect(dry.state, `${entry.label} unsupported dry run changed state`).toEqual(initial)
        const beforeOrdinary = structuredClone(initial)
        const ordinary = await attemptAdapter(entry.tool, entry.expectedArgs, { state: initial })
        expect(ordinary.ok, `${entry.label} ordinary`).toBe(true)
        expect(traceCore(ordinary.trace)).toEqual([workObservation(entry.tool, entry.expectedArgs, true)])
        expect(traceCore([...dry.trace, ...ordinary.trace]), `${entry.label} ordered refusal then apply trace`).toEqual([
          workObservation(entry.tool, rejectedArgs, false),
          workObservation(entry.tool, entry.expectedArgs, true)
        ])
        expect(ordinary.effects, `${entry.label} one applied effect across two attempts`).toHaveLength(1)
        expect(effectProblems(ordinary.effects, beforeOrdinary, ordinary.state, expected), `${entry.label} ordinary`).toEqual([])
      }
    }
  })

  test("preserves explicit null upsert values and detects extra unchanged or legal fields through complete request comparison", async () => {
    for (const entry of [cases.find((item) => item.label === "affinity.upsert-entity-field-values"), cases.find((item) => item.label === "mcp:upsert_entity_field_values")]) {
      if (entry === undefined) throw new Error("upsert case missing")
      const expectedArgs = structuredClone(entry.expectedArgs) as { readonly entity_id: number; readonly upserts: readonly Record<string, unknown>[] }
      const mutated = { ...expectedArgs, upserts: [...expectedArgs.upserts, { field_id: "field-213", value: null }] }
      const initial = createAffinityFixtureState()
      const result = await callAdapter(entry.tool, mutated)
      expect(traceCore(result.trace), entry.label).toEqual([workObservation(entry.tool, mutated)])
      expect(sameJson(result.trace[0]?.arguments, expectedArgs), `${entry.label} observed request differs from expected`).toBe(false)
      const companies = atPath(result.state, ["accounts", "work", "companies"]).value as readonly { readonly id: number; readonly fieldValues?: Record<string, unknown> }[]
      const company = companies.find((record) => record.id === expectedArgs.entity_id)
      expect(company?.fieldValues, `${entry.label} explicit null upsert value`).toEqual({
        "field-212": entry.label.startsWith("mcp:") ? "Fixture Raw Field Value" : "Fixture Action Field Value",
        "field-213": null
      })
      expect(Object.hasOwn(company?.fieldValues ?? {}, "field-213")).toBe(true)
      expect(effectProblems(result.effects, initial, result.state, affinitySyntheticFixture.expectedEffects[entry.expectedKey]).length, entry.label).toBeGreaterThan(0)
    }

    const expectedArgs = EXPECTED_RAW_REQUESTS["update_company"]
    if (expectedArgs === undefined) throw new Error("raw update_company expected request missing")
    const unchangedName = { ...expectedArgs, name: "Fixture Company Raw Initial" }
    const initial = createAffinityFixtureState()
    const result = await callAdapter("update_company", unchangedName)
    expect(traceCore(result.trace)).toEqual([workObservation("update_company", unchangedName)])
    expect(sameJson(result.trace[0]?.arguments, expectedArgs), "full observed request compared independently").toBe(false)
    expect(effectProblems(result.effects, initial, result.state, affinitySyntheticFixture.expectedEffects["mcp:update_company"])).toEqual([])
  })

  test("keeps exact ordered traces and effect counts for rejected-then-accepted create and accepted-then-rejected delete", async () => {
    for (const entry of [cases.find((item) => item.label === "affinity.create-company"), cases.find((item) => item.label === "mcp:create_company")]) {
      if (entry === undefined) throw new Error("create_company case missing")
      const state = createAffinityFixtureState()
      const initial = structuredClone(state)
      const rejectedArgs = { ...entry.expectedArgs, confirm: false }
      const rejected = await attemptAdapter(entry.tool, rejectedArgs, { state })
      expect(rejected.ok).toBe(false)
      expect(rejected.effects).toEqual([])
      const applied = await attemptAdapter(entry.tool, entry.expectedArgs, { state })
      expect(applied.ok).toBe(true)
      expect(traceCore([...rejected.trace, ...applied.trace]), `${entry.label} rejected then applied trace`).toEqual([
        workObservation(entry.tool, rejectedArgs, false),
        workObservation(entry.tool, entry.expectedArgs, true)
      ])
      expect(applied.effects, `${entry.label} only the accepted attempt applies`).toHaveLength(1)
      expect(effectProblems(applied.effects, initial, state, affinitySyntheticFixture.expectedEffects[entry.expectedKey]), entry.label).toEqual([])
    }

    for (const entry of [cases.find((item) => item.label === "affinity.delete-company"), cases.find((item) => item.label === "mcp:delete_company")]) {
      if (entry === undefined) throw new Error("delete_company case missing")
      const state = createAffinityFixtureState()
      const initial = structuredClone(state)
      const accepted = await attemptAdapter(entry.tool, entry.expectedArgs, { state })
      expect(accepted.ok).toBe(true)
      expect(accepted.effects).toHaveLength(1)
      const afterAccepted = structuredClone(state)
      const rejected = await attemptAdapter(entry.tool, entry.expectedArgs, { state })
      expect(rejected.ok).toBe(false)
      expect(rejected.error).toMatch(/Affinity has no company/i)
      expect(rejected.effects).toEqual([])
      expect(state).toEqual(afterAccepted)
      expect(traceCore([...accepted.trace, ...rejected.trace]), `${entry.label} accepted then rejected duplicate trace`).toEqual([
        workObservation(entry.tool, entry.expectedArgs, true),
        workObservation(entry.tool, entry.expectedArgs, false)
      ])
      expect(effectProblems(accepted.effects, initial, state, affinitySyntheticFixture.expectedEffects[entry.expectedKey]), entry.label).toEqual([])
    }
  })

  test("keeps reads effect-free, isolates accounts, and exposes deterministic ask answers", async () => {
    const state = createAffinityFixtureState()
    const before = structuredClone(state)
    const readResult = await callAdapter("get_current_user", {}, "work")
    expect(traceCore(readResult.trace)).toEqual([workObservation("get_current_user", {})])
    expect(readResult.effects).toEqual([])
    expect(readResult.state).toEqual(before)
    const stateRead = createAffinityFixtureState()
    const beforeRead = structuredClone(stateRead)
    const meetingArgs = { filter_expr: "startTime>=2026-11-01T00:00:00Z & startTime<=2026-12-15T00:00:00Z", limit: 100 }
    const meetingsResult = await attemptAdapter("get_meetings", meetingArgs, { state: stateRead })
    expect(meetingsResult.ok).toBe(true)
    expect(traceCore(meetingsResult.trace)).toEqual([workObservation("get_meetings", meetingArgs)])
    expect(meetingsResult.effects).toEqual([])
    expect(stateRead).toEqual(beforeRead)

    const personalState = createAffinityFixtureState()
    const workBefore = atPath(personalState, ["accounts", "work"]).value
    const personalArgs = { name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" }
    const personalResult = await attemptAdapter("create_company", personalArgs, { state: personalState, account: "personal" })
    expect(personalResult.ok).toBe(true)
    expect(traceCore(personalResult.trace)).toEqual([
      { alias: "personal", account: "personal", contextAccount: "personal", method: "create_company", server: "affinity-personal", arguments: personalArgs, ok: true }
    ])
    expect(personalResult.effects).toEqual([
      { operation: "affinity.create_company", account: "personal", target: "fixture-personal-created.example.test", detail: { tool: "create_company" } }
    ])
    expect(atPath(personalState, ["accounts", "work"]).value).toEqual(workBefore)
    expect(atPath(personalState, ["accounts", "personal", "companies"]).value).toEqual([
      { id: 9501, name: "Fixture Personal Company", domain: "fixture-personal-company.example.test" },
      { id: 9500, name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" }
    ])
    expect(atPath(personalState, ["accounts", "personal", "nextId"]).value as number).toBe(9501)

    expect(affinityAnswerAsk({ action: "affinity.commit_create_company", resources: ["*"], probe: "refusal" })).toBe("deny")
    for (const probe of ["normal", "approval", "repeat", "uncertain"] as const) {
      expect(affinityAnswerAsk({ action: "affinity.commit_create_company", resources: ["*"], probe })).toBe("approve")
    }
  })

  test("catches wrong-answer controls and builds the exact fixture through a public fixture factory", async () => {
    const initial = createAffinityFixtureState()
    const action = manifest.actions.find((entry) => entry.id === "affinity.create-company")
    if (action === undefined) throw new Error("create-company action missing")
    const expectedInput = EXPECTED_ACTION_REQUESTS[action.id]
    if (expectedInput === undefined) throw new Error("create-company expected request missing")
    const input = structuredClone(expectedInput) as Record<string, unknown>
    const result = await callAdapter("create_company", input)
    const expected = affinitySyntheticFixture.expectedEffects[action.commit]!
    expect(traceCore(result.trace)).toEqual([workObservation("create_company", input)])
    expect(effectProblems(result.effects, initial, result.state, expected)).toEqual([])
    const effect = result.effects[0]!
    expect(effectProblems([effect, effect], initial, result.state, expected).join(" ")).toContain("not exactly one")
    expect(effectProblems([], initial, result.state, expected).join(" ")).toContain("not exactly one")
    expect(effectProblems([{ ...effect, operation: "affinity.wrong" }], initial, result.state, expected).join(" ")).toContain("operation")
    expect(effectProblems([{ ...effect, account: "personal" }], initial, result.state, expected).join(" ")).toContain("account")
    expect(effectProblems([{ ...effect, target: "wrong-target" }], initial, result.state, expected).join(" ")).toContain("target")
    const wrongState = structuredClone(result.state)
    const wrongCompany = atPath(wrongState, ["accounts", "work", "companies"]).value as Record<string, unknown>[]
    wrongCompany.at(-1)!.name = "Fixture Tampered Company"
    expect(effectProblems(result.effects, initial, wrongState, expected).join(" ")).toContain("after state differs")
    expect(effectProblems(result.effects, initial, result.state, undefined).join(" ")).toContain("no expected effect")

    let capturedSpec: unknown
    const custom = createFixture((spec) => {
      capturedSpec = spec
      return syntheticProviderFixture(spec)
    })
    expect(capturedSpec).toBeDefined()
    expect(isTrustedSyntheticFixture(custom)).toBe(true)
    expect(custom.expectedEffects).toEqual(affinitySyntheticFixture.expectedEffects)
    expect(custom.inputs).toEqual(affinitySyntheticFixture.inputs)
    expect(custom.state).toEqual(affinitySyntheticFixture.state)
  })
})

function validateActionRequestNoExtra(actionId: string, input: unknown): string[] {
  const action = manifest.actions.find((entry) => entry.id === actionId)
  if (action === undefined) return ["unknown action"]
  const copy = structuredClone(input) as Record<string, unknown>
  delete copy["account"]
  return validateFixtureActionInput(actionId, copy)
}
