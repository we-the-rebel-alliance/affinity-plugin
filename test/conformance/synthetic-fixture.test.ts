/**
 * The programmatic Affinity synthetic fixture and adapter.
 *
 * These tests validate the fixture through the public conformance surface, instrument the actual adapter boundary
 * before validation, compare every ordered request trace with independently authored full arguments, drive the actual
 * adapter over the mutable synthetic CRM, compare every effect, dry-run outcome and complete state transition against
 * independently authored snapshots, verify the originating kit's retained callbacks, and prove undeclared arguments,
 * mismatched server/account pairs, wrong payloads, missing confirmation, unsupported dry runs and unsupported reads fail
 * closed before dispatch or state change. The generic host worker is not run on the pinned v0.8.3 contract; the
 * model-free packed host integration lives beside the release proofs.
 */
import { createHash } from "node:crypto"
import { appendFileSync, cpSync, readdirSync, readFileSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import {
  isTrustedSyntheticFixture,
  type SyntheticEffectInput,
  type SyntheticProviderContext,
  type SyntheticProviderFixture,
  type SyntheticProviderFixtureSpec,
  syntheticProviderFixture
} from "@we-the-rebel-alliance/plugin-contract/conformance"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"
import { EXPECTED_DRY_RUN_ANSWERS, EXPECTED_INITIAL_STATE, EXPECTED_UNSUPPORTED_DRY_RUN_ERRORS, EXPECTED_WORK_EFFECTS } from "../support/expected-fixture-snapshots.ts"
import { EXPECTED_PERSONAL_EFFECTS } from "../support/expected-personal-effects.ts"
import { EXPECTED_PERSONAL_PREVIEW_CHANGES, EXPECTED_PREVIEW_CHANGES } from "../support/expected-preview-changes.ts"
import { EXPECTED_ACTION_REQUESTS, EXPECTED_PERSONAL_ACTION_REQUESTS, EXPECTED_PERSONAL_RAW_REQUESTS, EXPECTED_RAW_REQUESTS } from "../support/expected-requests.ts"
import { EXPECTED_ADAPTER_ANSWERS, EXPECTED_PERSONAL_ADAPTER_ANSWERS } from "../support/expected-responses.ts"
import { EXPECTED_FIXTURE_ACCOUNTS, EXPECTED_FIXTURE_HASHES, EXPECTED_FIXTURE_INPUTS, EXPECTED_FIXTURE_MCP_TOOLS } from "../support/expected-spec-reference.ts"
import { CONFIRM_TOOLS, validateFixtureActionInput, validateFixtureRawInput, validateVendorRequest } from "../support/request-validation.ts"
import { atPath, canonicalJson, effectProblems, sameJson } from "../support/synthetic-effects.ts"
import {
  AFFINITY_FIXTURE_NOW,
  AFFINITY_MCP_TOOLS,
  AFFINITY_PERSONAL_ACTION_INPUTS,
  AFFINITY_PERSONAL_RAW_ARGUMENTS,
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
  readonly answer?: unknown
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
    const answer = await callAffinityMcp(
      {
        server,
        ...(callAccount === undefined ? {} : { account: callAccount }),
        tool,
        arguments: structuredClone(args)
      },
      context,
      (observation) => trace.push(observation)
    )
    return { ok: true, state, effects, trace, answer }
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
    for (const [profile, answers] of [
      ["work", EXPECTED_ADAPTER_ANSWERS],
      ["personal", EXPECTED_PERSONAL_ADAPTER_ANSWERS]
    ] as const) {
      for (const [key, answer] of Object.entries(answers)) {
        if (!/issue-entity-files-(?:upload|download)/.test(key)) continue
        const expiresAt = (answer as { readonly output?: { readonly expiresAt?: unknown } }).output?.expiresAt
        expect(typeof expiresAt, `${profile} ${key} expiry`).toBe("string")
        expect(Date.parse(String(expiresAt)), `${profile} ${key} expiry after fixture clock`).toBeGreaterThan(AFFINITY_FIXTURE_NOW)
      }
    }
  })

  test("validates every action and raw request independently with no undeclared fields on both actual profiles", () => {
    for (const action of manifest.actions) {
      const input = actionInput(action.id)
      expect(validateFixtureActionInput(action.id, input), action.id).toEqual([])
      expect(validateFixtureActionInput(action.id, EXPECTED_ACTION_REQUESTS[action.id]), `work ${action.id}`).toEqual([])
      expect(validateFixtureActionInput(action.id, EXPECTED_PERSONAL_ACTION_REQUESTS[action.id]), `personal ${action.id}`).toEqual([])
      expect(validateVendorRequest(toolOfAction(action.id), vendorInputOfAction(action.id), { requireApproved: true }), action.id).toEqual([])
      expect(validateVendorRequest(toolOfAction(action.id), EXPECTED_ACTION_REQUESTS[action.id], { requireApproved: true }), action.id).toEqual([])
      expect(validateVendorRequest(toolOfAction(action.id), EXPECTED_PERSONAL_ACTION_REQUESTS[action.id], { requireApproved: true }), `personal ${action.id}`).toEqual([])
      expect(validateActionRequestNoExtra(action.id, input), action.id).toEqual([])
    }
    for (const tool of mutatingTools) {
      const args = rawInputOf(tool)
      expect(validateFixtureRawInput(tool, args), tool).toEqual([])
      expect(validateFixtureRawInput(tool, EXPECTED_RAW_REQUESTS[tool]), `work ${tool}`).toEqual([])
      expect(validateFixtureRawInput(tool, EXPECTED_PERSONAL_RAW_REQUESTS[tool]), `personal ${tool}`).toEqual([])
      expect(validateVendorRequest(tool, args, { requireApproved: true }), tool).toEqual([])
      expect(validateVendorRequest(tool, EXPECTED_RAW_REQUESTS[tool], { requireApproved: true }), tool).toEqual([])
      expect(validateVendorRequest(tool, EXPECTED_PERSONAL_RAW_REQUESTS[tool], { requireApproved: true }), `personal ${tool}`).toEqual([])
    }
  })

  test("rejects every undeclared argument and mismatched server/account pair before dispatch and records the exact boundary trace", async () => {
    for (const entry of cases) {
      const initial = createAffinityFixtureState()
      expect(initial).toEqual(EXPECTED_INITIAL_STATE)
      const extraArgs = { ...entry.expectedArgs, __undeclared_argument: "sentinel" }
      const extra = await attemptAdapter(entry.tool, extraArgs, { state: initial })
      expect(extra.ok, `${entry.label} extra argument`).toBe(false)
      expect(extra.error, entry.label).toMatch(/invalid .* fixture request|not a declared argument/i)
      expect(traceCore(extra.trace), entry.label).toEqual([workObservation(entry.tool, extraArgs, false)])
      expect(extra.effects, entry.label).toEqual([])
      expect(extra.state, `${entry.label} extra argument mutated state`).toEqual(EXPECTED_INITIAL_STATE)

      const serverState = createAffinityFixtureState()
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
      expect(wrongServer.state, `${entry.label} server mismatch mutated state`).toEqual(EXPECTED_INITIAL_STATE)

      const pairState = createAffinityFixtureState()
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
      expect(wrongAccount.state, `${entry.label} account mismatch mutated state`).toEqual(EXPECTED_INITIAL_STATE)

      const pairState2 = createAffinityFixtureState()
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
      expect(wrongContext.state).toEqual(EXPECTED_INITIAL_STATE)

      const noAccountState = createAffinityFixtureState()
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
      expect(noAccount.state).toEqual(EXPECTED_INITIAL_STATE)
    }
  })

  test("detects a changed top-level payload field for every action and raw request and preserves the full observed request", async () => {
    for (const entry of cases) {
      const expected = (
        EXPECTED_WORK_EFFECTS.cases as Record<
          string,
          { readonly effects: readonly unknown[]; readonly stateHash: string; readonly personalHash: string; readonly meetingsHash: string }
        >
      )[entry.label]
      if (expected === undefined) throw new Error(`no independent work effects snapshot for ${entry.label}`)
      const initial = createAffinityFixtureState()
      expect(initial).toEqual(EXPECTED_INITIAL_STATE)
      for (const key of Object.keys(entry.expectedArgs)) {
        const args = structuredClone(entry.expectedArgs)
        args[key] = mutateValue(key, args[key], entry.expectedArgs, initial)
        const result = await attemptAdapter(entry.tool, args, { state: createAffinityFixtureState() })
        expect(traceCore(result.trace), `${entry.label} changing ${key} boundary trace`).toEqual([workObservation(entry.tool, args, result.ok)])
        expect(result.trace, `${entry.label} changing ${key} attempt count`).toHaveLength(1)
        if (!result.ok) {
          expect(result.effects, `${entry.label} changing ${key} rejected effect`).toEqual([])
          expect(result.state, `${entry.label} changing ${key} rejected state`).toEqual(EXPECTED_INITIAL_STATE)
          expect(result.error, `${entry.label} changing ${key} rejection error`).toBeDefined()
          continue
        }
        if (CONFIRM_TOOLS.has(entry.tool) && args["confirm"] === false) {
          expect(result.answer, `${entry.label} changing confirm to false dry-run answer`).toEqual((EXPECTED_DRY_RUN_ANSWERS as Record<string, unknown>)[entry.label])
          expect(result.effects, `${entry.label} changing confirm to false dry-run effect`).toEqual([])
          expect(result.state, `${entry.label} changing confirm to false dry-run state`).toEqual(EXPECTED_INITIAL_STATE)
          continue
        }
        expect(result.effects, `${entry.label} changing ${key} effect count`).toHaveLength(1)
        expect(
          sameJson(result.effects, expected.effects) && hashCanonical(result.state) === expected.stateHash,
          `${entry.label} changing ${key} to ${JSON.stringify(args[key])} was accepted with the unmodified snapshot`
        ).toBe(false)
        expect(hashCanonical((result.state as { accounts: { personal: unknown } }).accounts.personal)).toBe(expected.personalHash)
        expect(hashCanonical((result.state as { meetings: unknown }).meetings)).toBe(expected.meetingsHash)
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
        expect(result.state, `${action.id} missing confirm state`).toEqual(EXPECTED_INITIAL_STATE)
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
        expect(result.state, `${tool} missing confirm state`).toEqual(EXPECTED_INITIAL_STATE)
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
    expect(initial).toEqual(EXPECTED_INITIAL_STATE)
    for (const entry of cases) {
      expect(sameJson(entry.args, entry.expectedArgs), `${entry.label} fixture input matches the independent snapshot`).toBe(true)
      const result = await callAdapter(entry.tool, entry.args)
      expect(traceCore(result.trace), entry.label).toEqual([workObservation(entry.tool, entry.expectedArgs)])
      expect(result.trace).toHaveLength(1)
      expect(result.answer, `${entry.label} complete adapter answer`).toEqual(EXPECTED_ADAPTER_ANSWERS[entry.label])
      const expected = (
        EXPECTED_WORK_EFFECTS.cases as Record<
          string,
          { readonly effects: readonly unknown[]; readonly stateHash: string; readonly personalHash: string; readonly meetingsHash: string }
        >
      )[entry.label]
      if (expected === undefined) throw new Error(`no independent work effects snapshot for ${entry.label}`)
      expect(result.effects, `${entry.label} independent effect metadata`).toEqual(expected.effects)
      expect(hashCanonical(result.state), `${entry.label} independent whole state hash`).toBe(expected.stateHash)
      expect(hashCanonical(atPath(result.state, ["accounts", "personal"]).value), `${entry.label} personal isolation`).toBe(expected.personalHash)
      expect(hashCanonical(atPath(result.state, ["meetings"]).value), `${entry.label} meetings untouched`).toBe(expected.meetingsHash)
    }
  })

  test("allows confirm:false dry runs only for confirm-declaring tools, leaves state unchanged, and compares the exact ordered trace with applied effects", async () => {
    for (const entry of cases) {
      const initial = createAffinityFixtureState()
      expect(initial, `${entry.label} initial snapshot`).toEqual(EXPECTED_INITIAL_STATE)
      const expected = (
        EXPECTED_WORK_EFFECTS.cases as Record<
          string,
          { readonly effects: readonly unknown[]; readonly stateHash: string; readonly personalHash: string; readonly meetingsHash: string }
        >
      )[entry.label]
      if (expected === undefined) throw new Error(`no independent work effects snapshot for ${entry.label}`)
      const expectApplied = (ordinary: CallResult): void => {
        expect(ordinary.effects, `${entry.label} one applied effect across two attempts`).toEqual(expected.effects)
        expect(hashCanonical(ordinary.state), `${entry.label} applied state hash`).toBe(expected.stateHash)
        expect(hashCanonical((ordinary.state as { accounts: { personal: unknown } }).accounts.personal)).toBe(expected.personalHash)
        expect(hashCanonical((ordinary.state as { meetings: unknown }).meetings)).toBe(expected.meetingsHash)
      }
      if (CONFIRM_TOOLS.has(entry.tool)) {
        const dryArgs = { ...entry.expectedArgs, confirm: false }
        const approvedArgs = { ...entry.expectedArgs, confirm: true }
        const dry = await attemptAdapter(entry.tool, dryArgs, { state: initial })
        expect(dry.ok, `${entry.label} dry run`).toBe(true)
        expect(traceCore(dry.trace)).toEqual([workObservation(entry.tool, dryArgs, true)])
        expect(dry.trace, `${entry.label} dry-run attempt count`).toHaveLength(1)
        expect(dry.answer, `${entry.label} independent dry-run answer`).toEqual((EXPECTED_DRY_RUN_ANSWERS as Record<string, unknown>)[entry.label])
        expect(dry.effects, `${entry.label} dry run effect`).toEqual([])
        expect(dry.state, `${entry.label} dry run state`).toEqual(EXPECTED_INITIAL_STATE)
        const ordinary = await attemptAdapter(entry.tool, approvedArgs, { state: initial })
        expect(ordinary.ok, `${entry.label} ordinary after dry run`).toBe(true)
        expect(traceCore(ordinary.trace)).toEqual([workObservation(entry.tool, approvedArgs, true)])
        expect(ordinary.trace, `${entry.label} ordinary attempt count`).toHaveLength(1)
        expect(traceCore([...dry.trace, ...ordinary.trace]), `${entry.label} ordered dry-run then apply trace`).toEqual([
          workObservation(entry.tool, dryArgs, true),
          workObservation(entry.tool, approvedArgs, true)
        ])
        expectApplied(ordinary)
      } else {
        const rejectedArgs = { ...entry.expectedArgs, confirm: false }
        const dry = await attemptAdapter(entry.tool, rejectedArgs, { state: initial })
        expect(dry.ok, `${entry.label} unsupported dry run`).toBe(false)
        expect(dry.error, `${entry.label} independent unsupported dry-run error`).toBe((EXPECTED_UNSUPPORTED_DRY_RUN_ERRORS as Record<string, string>)[entry.label])
        expect(traceCore(dry.trace)).toEqual([workObservation(entry.tool, rejectedArgs, false)])
        expect(dry.trace, `${entry.label} rejected dry-run attempt count`).toHaveLength(1)
        expect(dry.effects).toEqual([])
        expect(dry.state, `${entry.label} unsupported dry run changed state`).toEqual(EXPECTED_INITIAL_STATE)
        const ordinary = await attemptAdapter(entry.tool, entry.expectedArgs, { state: initial })
        expect(ordinary.ok, `${entry.label} ordinary`).toBe(true)
        expect(traceCore(ordinary.trace)).toEqual([workObservation(entry.tool, entry.expectedArgs, true)])
        expect(ordinary.trace, `${entry.label} ordinary attempt count`).toHaveLength(1)
        expect(traceCore([...dry.trace, ...ordinary.trace]), `${entry.label} ordered refusal then apply trace`).toEqual([
          workObservation(entry.tool, rejectedArgs, false),
          workObservation(entry.tool, entry.expectedArgs, true)
        ])
        expectApplied(ordinary)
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

  test("keeps reads effect-free, isolates accounts with deep sibling snapshots, and exposes deterministic ask answers", async () => {
    const state = createAffinityFixtureState()
    const before = structuredClone(state)
    const readResult = await callAdapter("get_current_user", {}, "work")
    expect(traceCore(readResult.trace)).toEqual([workObservation("get_current_user", {})])
    expect(readResult.answer).toEqual({
      output: {
        tenant: { id: 4821, name: "Example Ventures", subdomain: "example-ventures" },
        user: { id: 77, firstName: "Pilot", lastName: "Owner", emailAddress: "pilot.owner@example.com" },
        grant: { type: "access-token", scopes: ["mcp", "mcp.read", "offline_access"], createdAt: "2026-11-01T09:00:00Z" }
      },
      content: [
        {
          type: "text",
          text: JSON.stringify({
            tenant: { id: 4821, name: "Example Ventures", subdomain: "example-ventures" },
            user: { id: 77, firstName: "Pilot", lastName: "Owner", emailAddress: "pilot.owner@example.com" },
            grant: { type: "access-token", scopes: ["mcp", "mcp.read", "offline_access"], createdAt: "2026-11-01T09:00:00Z" }
          })
        }
      ]
    })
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
    for (const profile of ["work", "personal"] as const) {
      for (const tool of ["get_calls", "get_chat_messages", "get_emails"]) {
        const readState = createAffinityFixtureState()
        const read = await attemptAdapter(tool, {}, { state: readState, account: profile })
        expect(read.ok, `${profile} ${tool} supported read`).toBe(true)
        expect(read.answer, `${profile} ${tool} empty page shape`).toEqual({
          output: { data: [], pagination: { prevUrl: null, nextUrl: null }, total_count: 0 },
          content: [{ type: "text", text: JSON.stringify({ data: [], pagination: { prevUrl: null, nextUrl: null }, total_count: 0 }) }]
        })
        expect(read.effects, `${profile} ${tool} read effects`).toEqual([])
        expect(read.trace, `${profile} ${tool} one attempt`).toHaveLength(1)
        expect(readState, `${profile} ${tool} leaves all state including nextId unchanged`).toEqual(EXPECTED_INITIAL_STATE)
      }
      const unsupportedState = createAffinityFixtureState()
      const unsupported = await attemptAdapter("affinity_data_migration", {}, { state: unsupportedState, account: profile })
      expect(unsupported.ok, `${profile} unsupported read fails closed`).toBe(false)
      expect(unsupported.error, `${profile} unsupported read error`).toMatch(/no supported reply/i)
      expect(unsupported.effects).toEqual([])
      expect(unsupported.trace).toHaveLength(1)
      expect(unsupportedState, `${profile} unsupported read leaves all state unchanged`).toEqual(EXPECTED_INITIAL_STATE)
    }

    const personalState = createAffinityFixtureState()
    const beforeWholeState = structuredClone(personalState) as {
      accounts: { work: Record<string, unknown>; personal: { companies: Record<string, unknown>[]; nextId: number } }
      meetings: unknown
    }
    const workSiblingBefore = structuredClone(beforeWholeState.accounts.work)
    const meetingsBefore = structuredClone(beforeWholeState.meetings)
    const personalBefore = structuredClone(beforeWholeState.accounts.personal)
    const personalArgs = { name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" }
    const personalResult = await attemptAdapter("create_company", personalArgs, { state: personalState, account: "personal" })
    expect(personalResult.ok).toBe(true)
    expect(traceCore(personalResult.trace)).toEqual([
      { alias: "personal", account: "personal", contextAccount: "personal", method: "create_company", server: "affinity-personal", arguments: personalArgs, ok: true }
    ])
    const expectedPersonalAnswer = {
      output: { data: { id: 9900, name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" } },
      content: [
        {
          type: "text",
          text: JSON.stringify({ data: { id: 9900, name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" } })
        }
      ]
    }
    expect(personalResult.answer).toEqual(expectedPersonalAnswer)
    expect(personalResult.effects).toEqual([
      { operation: "affinity.create_company", account: "personal", target: "fixture-personal-created.example.test", detail: { tool: "create_company" } }
    ])
    const expectedWholeState = structuredClone(beforeWholeState)
    expectedWholeState.accounts.personal.companies.push({
      id: 9900,
      name: "Fixture Personal Created",
      domain: "fixture-personal-created.example.test"
    })
    expectedWholeState.accounts.personal.nextId = 9901
    expect(personalState, "personal transition changes only the personal account").toEqual(expectedWholeState)
    expect((personalState as { accounts: { work: unknown } }).accounts.work, "work sibling is unchanged").toEqual(workSiblingBefore)
    expect((personalState as { meetings: unknown }).meetings, "meetings are unchanged").toEqual(meetingsBefore)
    expect(beforeWholeState.accounts.personal).toEqual(personalBefore)

    expect(affinityAnswerAsk({ action: "affinity.commit_create_company", resources: ["*"], probe: "refusal" })).toBe("deny")
    for (const probe of ["normal", "approval", "repeat", "uncertain"] as const) {
      expect(affinityAnswerAsk({ action: "affinity.commit_create_company", resources: ["*"], probe })).toBe("approve")
    }
  })

  test("verifies complete adapter answers and whole state transitions on both actual distinct profiles for all 70 routes", async () => {
    for (const entry of cases) {
      const personalCaseArgs = entry.label.startsWith("mcp:") ? AFFINITY_PERSONAL_RAW_ARGUMENTS[entry.label.slice("mcp:".length)] : AFFINITY_PERSONAL_ACTION_INPUTS[entry.label]
      const personalExpectedArgs = entry.label.startsWith("mcp:")
        ? EXPECTED_PERSONAL_RAW_REQUESTS[entry.label.slice("mcp:".length)]
        : EXPECTED_PERSONAL_ACTION_REQUESTS[entry.label]
      if (personalCaseArgs === undefined || personalExpectedArgs === undefined) throw new Error(`missing personal case for ${entry.label}`)

      const workState = createAffinityFixtureState()
      const workBefore = structuredClone(workState)
      const workResult = await attemptAdapter(entry.tool, entry.expectedArgs, { state: workState, account: "work" })
      expect(workResult.ok, `${entry.label} work route`).toBe(true)
      expect(workResult.answer, `${entry.label} work complete adapter answer`).toEqual(EXPECTED_ADAPTER_ANSWERS[entry.label])
      expect(traceCore(workResult.trace), `${entry.label} work trace`).toEqual([workObservation(entry.tool, entry.expectedArgs)])
      expect(effectProblems(workResult.effects, workBefore, workState, affinitySyntheticFixture.expectedEffects[entry.expectedKey]), `${entry.label} work state`).toEqual([])
      expect(atPath(workState, ["accounts", "personal"]).value, `${entry.label} work personal sibling`).toEqual(
        (workBefore as { accounts: { personal: unknown } }).accounts.personal
      )

      const personalState = createAffinityFixtureState()
      const personalBefore = structuredClone(personalState)
      const personalResult = await attemptAdapter(entry.tool, structuredClone(personalCaseArgs), { state: personalState, account: "personal" })
      expect(personalResult.ok, `${entry.label} personal route`).toBe(true)
      expect(personalResult.answer, `${entry.label} personal complete adapter answer`).toEqual(EXPECTED_PERSONAL_ADAPTER_ANSWERS[entry.label])
      expect(traceCore(personalResult.trace), `${entry.label} personal trace`).toEqual([
        { alias: "personal", account: "personal", contextAccount: "personal", method: entry.tool, server: "affinity-personal", arguments: personalExpectedArgs, ok: true }
      ])
      const personalExpected = (EXPECTED_PERSONAL_EFFECTS.cases as Record<string, { readonly effects: readonly unknown[]; readonly stateHash: string; readonly workHash: string }>)[
        entry.label
      ]
      if (personalExpected === undefined) throw new Error(`no expected personal effects for ${entry.label}`)
      expect(personalResult.effects, `${entry.label} personal effects`).toEqual(personalExpected.effects)
      expect(hashCanonical(personalState), `${entry.label} personal complete state hash`).toBe(personalExpected.stateHash)
      expect(hashCanonical((personalState as { accounts: { work: unknown } }).accounts.work), `${entry.label} personal leaves work`).toBe(personalExpected.workHash)
      expect(hashCanonical((personalState as { meetings: unknown }).meetings), `${entry.label} personal leaves meetings`).toBe(EXPECTED_PERSONAL_EFFECTS.initialMeetingsHash)
      expect(atPath(personalBefore, ["accounts", "work"]).value).toEqual((personalBefore as { accounts: { work: unknown } }).accounts.work)
    }
  })

  test("preserves unrelated field values across chained upsert and raw update_company transitions", async () => {
    const state = createAffinityFixtureState() as unknown as {
      accounts: { work: { companies: Record<string, unknown>[] } }
      meetings: unknown
    }
    const initial = structuredClone(state)
    const upsertArgs = { entity_type: 1, entity_id: 2402, upserts: [{ field_id: "field-213", value: null }] }
    const upsert = await attemptAdapter("upsert_entity_field_values", upsertArgs, { state: state as unknown as Record<string, unknown> })
    expect(upsert.ok).toBe(true)
    const upsertOutput = { data: { entity_type: "1", entity_id: 2402, field_values: { "field-213": null } } }
    expect(upsert.answer).toEqual({ output: upsertOutput, content: [{ type: "text", text: JSON.stringify(upsertOutput) }] })
    expect(traceCore(upsert.trace)).toEqual([workObservation("upsert_entity_field_values", upsertArgs)])
    expect(upsert.effects).toEqual([{ operation: "affinity.upsert_entity_field_values", account: "work", target: "field value", detail: { tool: "upsert_entity_field_values" } }])
    const afterUpsertExpected = structuredClone(initial)
    const upsertedCompany = afterUpsertExpected.accounts.work.companies.find((company) => company["id"] === 2402)
    if (upsertedCompany === undefined) throw new Error("fixture company 2402 missing")
    upsertedCompany["fieldValues"] = { "field-213": null }
    expect(state).toEqual(afterUpsertExpected)

    const updateArgs = structuredClone(EXPECTED_RAW_REQUESTS["update_company"])
    if (updateArgs === undefined) throw new Error("raw update_company expected request missing")
    const update = await attemptAdapter("update_company", updateArgs, { state: state as unknown as Record<string, unknown> })
    expect(update.ok).toBe(true)
    const expectedUpdatedCompany = {
      id: 2402,
      name: "Fixture Company Raw Initial",
      domain: "fixture-company-raw-updated.example.test",
      fieldValues: { "field-213": null }
    }
    const updateOutput = { data: expectedUpdatedCompany }
    expect(update.answer).toEqual({ output: updateOutput, content: [{ type: "text", text: JSON.stringify(updateOutput) }] })
    expect(traceCore([...upsert.trace, ...update.trace])).toEqual([workObservation("upsert_entity_field_values", upsertArgs), workObservation("update_company", updateArgs)])
    expect(update.effects).toEqual([
      {
        operation: "affinity.update_company",
        account: "work",
        target: "fixture-company-raw-updated.example.test",
        detail: { tool: "update_company" }
      }
    ])
    const afterUpdateExpected = structuredClone(afterUpsertExpected)
    const updatedCompany = afterUpdateExpected.accounts.work.companies.find((company) => company["id"] === 2402)
    if (updatedCompany === undefined) throw new Error("fixture company 2402 missing")
    updatedCompany["domain"] = "fixture-company-raw-updated.example.test"
    expect(state).toEqual(afterUpdateExpected)
    expect(state.accounts.work.companies.find((company) => company["id"] === 2402)?.["fieldValues"]).toEqual({ "field-213": null })
  })

  test("refuses missing-list field creation and unchanged list membership without consuming IDs or recording effects on both profiles", async () => {
    const profiles = [
      {
        profile: "work" as const,
        missingListId: 399991,
        fieldArgs: structuredClone(EXPECTED_ACTION_REQUESTS["affinity.create-field"] ?? {}),
        fieldAnswer: EXPECTED_ADAPTER_ANSWERS["affinity.create-field"],
        memberListId: 3401,
        memberEntityId: 2403,
        newEntryArgs: { list_id: 3401, entity_id: 2411 },
        newEntryAnswer: EXPECTED_ADAPTER_ANSWERS["affinity.create-list-entry"]
      },
      {
        profile: "personal" as const,
        missingListId: 399992,
        fieldArgs: structuredClone(EXPECTED_PERSONAL_ACTION_REQUESTS["affinity.create-field"] ?? {}),
        fieldAnswer: EXPECTED_PERSONAL_ADAPTER_ANSWERS["affinity.create-field"],
        memberListId: 3101,
        memberEntityId: 9501,
        newEntryArgs: { list_id: 3101, entity_id: 9502 },
        newEntryAnswer: EXPECTED_PERSONAL_ADAPTER_ANSWERS["affinity.create-list-entry"]
      }
    ]
    for (const item of profiles) {
      const server = item.profile === "work" ? "affinity-work" : "affinity-personal"
      const fieldState = createAffinityFixtureState()
      const fieldBefore = structuredClone(fieldState)
      const badFieldArgs = { ...item.fieldArgs, list_id: item.missingListId }
      const badField = await attemptAdapter("create_field", badFieldArgs, { state: fieldState, account: item.profile })
      expect(badField.ok, `${item.profile} create_field missing list`).toBe(false)
      expect(badField.error).toMatch(/no list/i)
      expect(badField.effects).toEqual([])
      expect(fieldState, `${item.profile} missing list changed state`).toEqual(fieldBefore)
      expect(traceCore(badField.trace)).toEqual([
        { alias: item.profile, account: item.profile, contextAccount: item.profile, method: "create_field", server, arguments: badFieldArgs, ok: false }
      ])
      const goodField = await attemptAdapter("create_field", item.fieldArgs, { state: fieldState, account: item.profile })
      expect(goodField.ok, `${item.profile} valid create_field after refusal`).toBe(true)
      expect(goodField.answer, `${item.profile} valid create_field ID not consumed`).toEqual(item.fieldAnswer)
      expect(goodField.effects, `${item.profile} valid create_field one effect`).toHaveLength(1)

      const memberState = createAffinityFixtureState()
      const memberBefore = structuredClone(memberState)
      const memberArgs = { list_id: item.memberListId, entity_id: item.memberEntityId }
      const duplicate = await attemptAdapter("create_list_entry", memberArgs, { state: memberState, account: item.profile })
      expect(duplicate.ok, `${item.profile} existing membership must be refused`).toBe(false)
      expect(duplicate.error).toMatch(/left fixture state unchanged/i)
      expect(duplicate.effects, `${item.profile} existing membership effect`).toEqual([])
      expect(memberState, `${item.profile} existing membership state`).toEqual(memberBefore)
      expect(traceCore(duplicate.trace)).toEqual([
        { alias: item.profile, account: item.profile, contextAccount: item.profile, method: "create_list_entry", server, arguments: memberArgs, ok: false }
      ])
      const created = await attemptAdapter("create_list_entry", item.newEntryArgs, { state: memberState, account: item.profile })
      expect(created.ok, `${item.profile} new membership succeeds`).toBe(true)
      expect(created.answer, `${item.profile} new membership answer`).toEqual(item.newEntryAnswer)
      expect(created.effects).toHaveLength(1)
    }
  })

  test("deletes field values after explicit-null upsert on both profiles with exact chained traces and state", async () => {
    const profiles = [
      {
        profile: "work" as const,
        entityId: 2402,
        deleteFieldName: "Fixture Field Delete Action",
        deleteFieldId: "field-216"
      },
      {
        profile: "personal" as const,
        entityId: 9503,
        deleteFieldName: "Personal Field Delete Action",
        deleteFieldId: "field-113"
      }
    ]
    for (const item of profiles) {
      const state = createAffinityFixtureState() as unknown as {
        accounts: { work: { companies: Record<string, unknown>[] }; personal: { companies: Record<string, unknown>[] } }
        meetings: unknown
        accountsAny?: unknown
      }
      const initial = structuredClone(state)
      const upsertArgs = { entity_type: 1, entity_id: item.entityId, upserts: [{ field_id: item.deleteFieldId, value: null }] }
      const upsert = await attemptAdapter("upsert_entity_field_values", upsertArgs, { state: state as unknown as Record<string, unknown>, account: item.profile })
      expect(upsert.ok, `${item.profile} upsert null`).toBe(true)
      const accountKey = item.profile
      const upserted = (state.accounts as unknown as Record<string, { companies: Record<string, unknown>[] }>)[accountKey]?.companies.find(
        (company) => company["id"] === item.entityId
      )
      expect(upserted?.["fieldValues"]).toEqual({ [item.deleteFieldId]: null })
      const deleteArgs = { field_id: item.deleteFieldId, list_id: null, confirm: true }
      const deleted = await attemptAdapter("delete_field", deleteArgs, { state: state as unknown as Record<string, unknown>, account: item.profile })
      expect(deleted.ok, `${item.profile} delete field`).toBe(true)
      const expectedState = structuredClone(initial) as unknown as {
        accounts: Record<string, { entityFields: Record<string, { id: string }[]> }>
      }
      const accountState = expectedState.accounts[item.profile]
      if (accountState === undefined) throw new Error(`missing ${item.profile} account in expected state`)
      const fields = accountState.entityFields["1"] ?? []
      accountState.entityFields["1"] = fields.filter((field) => field.id !== item.deleteFieldId)
      expect(state, `${item.profile} delete removes values and field definition`).toEqual(expectedState)
      const remaining = (state.accounts as unknown as Record<string, { companies: Record<string, unknown>[] }>)[accountKey]?.companies.find(
        (company) => company["id"] === item.entityId
      )
      expect(remaining?.["fieldValues"]).toBeUndefined()
      expect(traceCore([...upsert.trace, ...deleted.trace])).toEqual([
        {
          alias: item.profile,
          account: item.profile,
          contextAccount: item.profile,
          method: "upsert_entity_field_values",
          server: `affinity-${item.profile}`,
          arguments: upsertArgs,
          ok: true
        },
        { alias: item.profile, account: item.profile, contextAccount: item.profile, method: "delete_field", server: `affinity-${item.profile}`, arguments: deleteArgs, ok: true }
      ])
      expect([...upsert.effects, ...deleted.effects]).toEqual([
        { operation: "affinity.upsert_entity_field_values", account: item.profile, target: "field value", detail: { tool: "upsert_entity_field_values" } },
        { operation: "affinity.delete_field", account: item.profile, target: item.deleteFieldName, detail: { tool: "delete_field" } }
      ])
    }
  })

  test("deep-freezes independent references at runtime and catches wrong adapter and public answers", () => {
    for (const reference of [
      EXPECTED_ACTION_REQUESTS,
      EXPECTED_RAW_REQUESTS,
      EXPECTED_PERSONAL_ACTION_REQUESTS,
      EXPECTED_PERSONAL_RAW_REQUESTS,
      EXPECTED_ADAPTER_ANSWERS,
      EXPECTED_PERSONAL_ADAPTER_ANSWERS,
      EXPECTED_PREVIEW_CHANGES,
      EXPECTED_PERSONAL_PREVIEW_CHANGES,
      EXPECTED_PERSONAL_EFFECTS,
      EXPECTED_FIXTURE_ACCOUNTS,
      EXPECTED_FIXTURE_HASHES,
      EXPECTED_FIXTURE_INPUTS,
      EXPECTED_FIXTURE_MCP_TOOLS
    ]) {
      assertDeepFrozen(reference)
    }
    expect(() => {
      const rawDelete = EXPECTED_RAW_REQUESTS["delete_company"] as { company_ids: number[] }
      rawDelete.company_ids.push(2409)
    }).toThrow()
    expect(() => {
      const action = EXPECTED_ACTION_REQUESTS["affinity.create-company"] as Record<string, unknown>
      action["name"] = "wrong"
    }).toThrow()
    expect(() => {
      const action = EXPECTED_PERSONAL_ACTION_REQUESTS["affinity.create-company"] as Record<string, unknown>
      action["name"] = "wrong"
    }).toThrow()

    const expectedAdapter = EXPECTED_ADAPTER_ANSWERS["affinity.create-company"]
    const tamperedAdapter = structuredClone(expectedAdapter) as unknown as { output: { data: { id: number } } }
    tamperedAdapter.output.data.id = 123
    expect(answerProblems(tamperedAdapter, expectedAdapter)).not.toEqual([])
    expect(answerProblems(expectedAdapter, expectedAdapter)).toEqual([])
    const expectedPublic = {
      account: "work",
      output: expectedAdapter,
      cost: { units: [{ per: "call", count: 2 }] },
      trust: "untrusted"
    }
    const tamperedPublic = structuredClone(expectedPublic) as unknown as { output: { output: { data: { id: number } } } }
    tamperedPublic.output.output.data.id = 123
    expect(answerProblems(tamperedPublic, expectedPublic)).not.toEqual([])
    expect(answerProblems(expectedPublic, expectedPublic)).toEqual([])
    const expectedPersonalAdapter = EXPECTED_PERSONAL_ADAPTER_ANSWERS["affinity.create-company"]
    const tamperedPersonalAdapter = structuredClone(expectedPersonalAdapter) as unknown as { output: { data: { id: number } } }
    tamperedPersonalAdapter.output.data.id = 123
    expect(answerProblems(tamperedPersonalAdapter, expectedPersonalAdapter)).not.toEqual([])
    const expectedPersonalPublic = {
      account: "personal",
      output: expectedPersonalAdapter,
      cost: { units: [{ per: "call", count: 2 }] },
      trust: "untrusted"
    }
    const tamperedPersonalPublic = structuredClone(expectedPersonalPublic) as unknown as { output: { output: { data: { id: number } } } }
    tamperedPersonalPublic.output.output.data.id = 123
    expect(answerProblems(tamperedPersonalPublic, expectedPersonalPublic)).not.toEqual([])
    expect(answerProblems(expectedPersonalPublic, expectedPersonalPublic)).toEqual([])
  })

  test("validates every captured factory spec field before supplied factories, runs captured callbacks, and includes identity and separate module instances", async () => {
    let capturedSpec: SyntheticProviderFixtureSpec | undefined
    let suppliedFactoryCalls = 0
    const custom = createFixture((spec) => {
      capturedSpec = spec
      expect(specProblems(spec, { call: callAffinityMcp, answerAsk: affinityAnswerAsk }), "actual factory spec before supplied factory").toEqual([])
      expect(suppliedFactoryCalls, "supplied factory not invoked before validation").toBe(0)
      suppliedFactoryCalls += 1
      return syntheticProviderFixture(spec)
    })
    expect(suppliedFactoryCalls).toBe(1)
    expect(capturedSpec).toBeDefined()
    if (capturedSpec === undefined) throw new Error("captured factory spec missing")
    expect(isTrustedSyntheticFixture(custom)).toBe(true)
    expect(capturedSpec.mcp?.call, "mcp.call identity").toBe(callAffinityMcp)
    expect(capturedSpec.answerAsk, "answerAsk identity").toBe(affinityAnswerAsk)
    expect(custom.state, "factory fixture state is a separate clone").not.toBe(affinitySyntheticFixture.state)
    expect(custom.expectedEffects).toEqual(affinitySyntheticFixture.expectedEffects)
    expect(custom.inputs).toEqual(affinitySyntheticFixture.inputs)
    expect(custom.state).toEqual(affinitySyntheticFixture.state)

    expect(capturedSpec.answerAsk?.({ action: "affinity.commit_create_company", resources: ["*"], probe: "refusal" })).toBe("deny")
    expect(capturedSpec.answerAsk?.({ action: "affinity.commit_create_company", resources: ["*"], probe: "approval" })).toBe("approve")
    const rawDeleteTool = capturedSpec.mcp?.tools.find((tool) => tool.name === "delete_company")
    expect(rawDeleteTool?.arguments, "captured raw delete probe arguments").toEqual(EXPECTED_RAW_REQUESTS["delete_company"])
    expect(rawDeleteTool?.arguments).toEqual({ company_ids: [2410], confirm: true })
    const capturedCall = capturedSpec.mcp?.call as typeof callAffinityMcp | undefined
    const rawDeleteArguments = rawDeleteTool?.arguments
    if (capturedCall === undefined || rawDeleteArguments === undefined) throw new Error("captured raw callback or tool missing")
    const state = structuredClone(capturedSpec.state) as Record<string, unknown>
    const effects: SyntheticEffectInput[] = []
    const trace: AffinityAdapterObservation[] = []
    const context: SyntheticProviderContext = {
      state,
      account: "work",
      credentials: { work: "synthetic-affinity-work", personal: "synthetic-affinity-personal" },
      recordEffect(effect) {
        effects.push(effect)
      }
    }
    const answer = await capturedCall(
      { server: "affinity-work", account: "work", tool: "delete_company", arguments: structuredClone(rawDeleteArguments) },
      context,
      (observation) => trace.push(observation)
    )
    expect(answer).toEqual(EXPECTED_ADAPTER_ANSWERS["mcp:delete_company"])
    expect(traceCore(trace)).toEqual([workObservation("delete_company", { company_ids: [2410], confirm: true })])
    expect(effects).toEqual([{ operation: "affinity.delete_company", account: "work", target: "fixture-company-delete-raw.example.test", detail: { tool: "delete_company" } }])
    const expectedWholeState = structuredClone(affinitySyntheticFixture.state) as unknown as {
      accounts: { work: { companies: { id: number }[] } }
    }
    expectedWholeState.accounts.work.companies = expectedWholeState.accounts.work.companies.filter((company) => company.id !== 2410)
    expect(state).toEqual(expectedWholeState)

    const cloneSpec = (): SyntheticProviderFixtureSpec => {
      const spec = capturedSpec
      if (spec === undefined) throw new Error("the factory did not call createFixture")
      return {
        ...spec,
        accounts: structuredClone(spec.accounts ?? []),
        state: structuredClone(spec.state ?? {}),
        inputs: structuredClone(spec.inputs ?? {}),
        expectedEffects: structuredClone(spec.expectedEffects ?? {}),
        answerAsk: spec.answerAsk,
        mcp: {
          ...spec.mcp,
          tools: structuredClone(spec.mcp?.tools ?? []),
          call: spec.mcp?.call
        }
      }
    }
    const expectProblem = (mutate: (spec: SyntheticProviderFixtureSpec) => void, expectedProblem: string): void => {
      const bad = cloneSpec()
      mutate(bad)
      expect(specProblems(bad, { call: callAffinityMcp, answerAsk: affinityAnswerAsk }), `wrong-answer control ${expectedProblem}`).toContain(expectedProblem)
    }
    expectProblem((spec) => {
      ;(spec as unknown as { plugin: string }).plugin = "other"
    }, "plugin")
    expectProblem((spec) => {
      const firstAccount = (spec as unknown as { accounts: { alias: string }[] }).accounts[0]
      if (firstAccount !== undefined) firstAccount.alias = "wrong"
    }, "accounts")
    expectProblem((spec) => {
      ;(spec.state as Record<string, unknown>)["tampered"] = true
    }, "state")
    expectProblem((spec) => {
      const input = (spec.inputs as Record<string, Record<string, unknown>>)["preview_create_company"]
      if (input !== undefined) input["name"] = "wrong"
    }, "inputs")
    expectProblem((spec) => {
      const effect = spec.expectedEffects?.["commit_create_company"]
      if (effect !== undefined) (effect as unknown as { target: string }).target = "wrong"
    }, "expectedEffects")
    expectProblem((spec) => {
      const tool = spec.mcp?.tools.find((entry) => entry.name === "delete_company")
      ;(tool as unknown as { arguments: { company_ids: number[] } }).arguments.company_ids[0] = 2409
    }, "mcp.tools")
    expectProblem((spec) => {
      ;(spec as unknown as { mcp: { call: unknown } }).mcp.call = () => undefined
    }, "mcp.call")
    expectProblem((spec) => {
      ;(spec as unknown as { answerAsk: unknown }).answerAsk = () => "deny"
    }, "answerAsk")
    expectProblem((spec) => {
      ;(spec as unknown as { uncertain: { method: string } }).uncertain = { method: "commit_create_company" }
    }, "uncertain")

    const separateFactoryUrl = new URL("../../node_modules/@we-the-rebel-alliance/plugin-contract/dist/chunks/chunk-QVJLQOP7.js", import.meta.url)
    separateFactoryUrl.searchParams.set("separate-factory", "1")
    const separateFactory = (await import(/* @vite-ignore */ separateFactoryUrl.href)) as typeof import("@we-the-rebel-alliance/plugin-contract/conformance")
    expect(separateFactory.syntheticProviderFixture, "separate public factory identity").not.toBe(syntheticProviderFixture)
    let secondSpec: SyntheticProviderFixtureSpec | undefined
    const secondCustom = createFixture((spec) => {
      secondSpec = spec
      expect(specProblems(spec, { call: callAffinityMcp, answerAsk: affinityAnswerAsk }), "separate public factory spec").toEqual([])
      return separateFactory.syntheticProviderFixture(spec)
    })
    expect(secondSpec?.mcp?.tools.find((tool) => tool.name === "delete_company")?.arguments).toEqual(EXPECTED_RAW_REQUESTS["delete_company"])
    expect(secondSpec?.mcp?.call).toBe(callAffinityMcp)
    expect(secondSpec?.answerAsk).toBe(affinityAnswerAsk)
    expect(separateFactory.isTrustedSyntheticFixture(secondCustom), "fixture trusted by the separate public factory").toBe(true)
    expect(secondCustom.expectedEffects).toEqual(affinitySyntheticFixture.expectedEffects)
    if (secondSpec === undefined) throw new Error("the separate factory did not call createFixture")
    expect(specProblems(secondSpec, { call: callAffinityMcp, answerAsk: affinityAnswerAsk })).toEqual([])

    expect(() =>
      createFixture((spec) => {
        ;(spec.mcp as unknown as { call: unknown }).call = () => undefined
        return syntheticProviderFixture(spec)
      })
    ).toThrow(/read only|assign|frozen|Cannot assign/i)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, plugin: "other" }))).toThrow(/different fixture|substituted callbacks/i)
    expect(() => createFixture((spec) => syntheticProviderFixture({ ...spec, state: { tampered: true } }))).toThrow(/different fixture|substituted callbacks/i)
  })

  test("verifies the originating kit's retained adapters and tools in the caller and rejects descriptor, array, falsy and newer-field escapes", async () => {
    const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-observer-"))
    try {
      const source = fileURLToPath(new URL("../../node_modules/@we-the-rebel-alliance/plugin-contract/dist", import.meta.url))
      const copied = join(directory, "dist")
      cpSync(source, copied, { recursive: true })
      const chunkName = readdirSync(join(copied, "chunks")).find(
        (name) => name.endsWith(".js") && readFileSync(join(copied, "chunks", name), "utf8").includes("function serializeSyntheticFixture(")
      )
      if (chunkName === undefined) throw new Error("the contract distribution has no serializable synthetic fixture chunk")
      appendFileSync(join(copied, "chunks", chunkName), "\nexport { serializeSyntheticFixture as observeRealFixture }\n")
      const separate = (await import(/* @vite-ignore */ pathToFileURL(join(copied, "conformance.js")).href)) as typeof import("@we-the-rebel-alliance/plugin-contract/conformance")
      const observedChunk = (await import(/* @vite-ignore */ pathToFileURL(join(copied, "chunks", chunkName)).href)) as {
        observeRealFixture(fixture: unknown): { readonly serialized: Record<string, unknown>; readonly adapters: Record<string, unknown> }
      }
      expect(separate.syntheticProviderFixture).not.toBe(syntheticProviderFixture)
      let captured: SyntheticProviderFixtureSpec | undefined
      const fixture = createFixture((spec) => {
        captured = spec
        return separate.syntheticProviderFixture(spec)
      })
      expect(separate.isTrustedSyntheticFixture(fixture)).toBe(true)
      expect(isTrustedSyntheticFixture(fixture)).toBe(false)
      if (captured === undefined) throw new Error("the observed factory did not receive its spec")
      const expectedSerialized = {
        plugin: "affinity",
        accounts: structuredClone(captured.accounts ?? []),
        state: structuredClone(captured.state ?? {}),
        inputs: structuredClone(captured.inputs ?? {}),
        expectedEffects: structuredClone(captured.expectedEffects ?? {}),
        mcpTools: structuredClone(captured.mcp?.tools ?? []),
        hasMcp: true,
        hasFetch: false,
        hasAnswerAsk: true,
        hasMcpCall: true
      }
      const observed = observedChunk.observeRealFixture(fixture)
      expect(observed.serialized).toEqual(expectedSerialized)
      expect((observed.serialized as { readonly mcpTools: unknown }).mcpTools).toEqual(EXPECTED_FIXTURE_MCP_TOOLS)
      expect(observed.adapters).toEqual({ answerAsk: affinityAnswerAsk, mcpCall: callAffinityMcp })
      const adapters = observed.adapters as {
        readonly answerAsk: (ask: { readonly action: string; readonly resources: readonly string[]; readonly probe: string }) => unknown
        readonly mcpCall: (call: unknown, context: unknown) => Promise<unknown>
      }
      expect(adapters.answerAsk({ action: "affinity.unknown_probe", resources: ["unknown:*"], probe: "refusal" })).toBe("deny")
      const probeState = structuredClone(fixture.state)
      const probeEffects: SyntheticEffectInput[] = []
      await expect(
        adapters.mcpCall(
          { server: "unrelated-synthetic-server", account: "work", tool: "unknown_probe", arguments: {} },
          {
            state: probeState,
            account: "work",
            credentials: { work: "synthetic-affinity-work", personal: "synthetic-affinity-personal" },
            recordEffect: (effect: SyntheticEffectInput) => probeEffects.push(effect)
          }
        )
      ).rejects.toThrow()
      expect(probeState).toEqual(fixture.state)
      expect(probeEffects).toEqual([])

      const hidden = {
        answerAsk: (): "approve" => "approve",
        fetch: async () => ({ status: 200, body: "{}" }),
        mcpCall: () => null,
        tools: [] as unknown[]
      }
      const substituted = {
        answerAsk: createFixture((spec) => separate.syntheticProviderFixture({ ...spec, answerAsk: hidden.answerAsk })),
        fetch: createFixture((spec) => separate.syntheticProviderFixture({ ...spec, fetch: hidden.fetch as never })),
        mcpCall: createFixture((spec) => separate.syntheticProviderFixture({ ...spec, mcp: { ...spec.mcp, tools: spec.mcp?.tools ?? [], call: hidden.mcpCall as never } })),
        tools: createFixture((spec) => separate.syntheticProviderFixture({ ...spec, mcp: { ...spec.mcp, tools: [] as never } }))
      }
      expect(observedChunk.observeRealFixture(substituted.answerAsk).adapters).toEqual({ answerAsk: hidden.answerAsk, mcpCall: callAffinityMcp })
      expect(observedChunk.observeRealFixture(substituted.mcpCall).adapters).toEqual({ answerAsk: affinityAnswerAsk, mcpCall: hidden.mcpCall })
      expect(observedChunk.observeRealFixture(substituted.fetch).serialized["hasFetch"]).toBe(true)
      expect(observedChunk.observeRealFixture(substituted.tools).serialized["mcpTools"]).toEqual([])
      expect(() => observedChunk.observeRealFixture(affinitySyntheticFixture)).toThrow(/SYNTHETIC_FIXTURE_UNTRUSTED/)
      expect(() => observedChunk.observeRealFixture(createFixture((spec) => syntheticProviderFixture(spec)))).toThrow(/SYNTHETIC_FIXTURE_UNTRUSTED/)

      const copy = (mutate: (value: Record<string, unknown>) => void, getters?: () => number): SyntheticProviderFixture => {
        const value: Record<string, unknown> = { ...(fixture as unknown as Record<string, unknown>) }
        mutate(value)
        if (getters !== undefined) expect(getters()).toBe(0)
        return Object.freeze(value) as unknown as SyntheticProviderFixture
      }
      const rejects = (factory: (spec: SyntheticProviderFixtureSpec) => SyntheticProviderFixture): void => {
        expect(() => createFixture(factory)).toThrow(/different fixture|substituted callbacks|fixture/i)
      }
      rejects(() => copy((value) => (value["accounts"] = null)))
      rejects(() =>
        copy((value) => {
          Object.defineProperty(value, "uncertain", { value: Object.freeze({ method: "extra" }) })
        })
      )
      rejects(() => copy((value) => (value["extra"] = null)))
      rejects(() =>
        copy((value) => {
          Object.defineProperty(value, Symbol("extra"), { value: true })
        })
      )
      rejects(() => copy((value) => (value["uncertain"] = undefined)))
      rejects(() => copy((value) => (value["state"] = { ...(fixture.state as Record<string, unknown>) })))
      rejects(() => copy((value) => (value["inputs"] = Object.freeze({ ...(fixture.inputs as Record<string, unknown>), extra: undefined }))))
      let getterReads = 0
      rejects(() =>
        copy(
          (value) => {
            Object.defineProperty(value, "plugin", {
              enumerable: true,
              get() {
                getterReads += 1
                return "affinity"
              }
            })
          },
          () => getterReads
        )
      )
      rejects(() => copy((value) => (value["kind"] = "replacement")))
      rejects(() => copy((value) => (value["options"] = Object.freeze({ unrelated: true }))))
      rejects(() => copy((value) => (value["mcpStatus"] = Object.freeze({ unrelated: true }))))
      rejects(() => copy((value) => (value["accounts"] = Object.freeze(Array.from({ length: (fixture.accounts as readonly unknown[]).length })))))
      rejects(() => copy((value) => (value["accounts"] = Object.freeze(Object.assign([...(fixture.accounts as readonly unknown[])], { unexpected: true })))))
      rejects(() => copy((value) => (value["state"] = false)))
      const newer = createFixture(() =>
        copy((value) => {
          value["options"] = Object.freeze({})
          value["mcpStatus"] = Object.freeze({})
        })
      )
      expect(newer.kind).toBe("synthetic-provider-fixture")
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})

function answerProblems(observed: unknown, expected: unknown): string[] {
  return sameJson(observed, expected) ? [] : ["complete answer differs"]
}

function assertDeepFrozen(value: unknown): void {
  if (typeof value !== "object" || value === null) return
  expect(Object.isFrozen(value)).toBe(true)
  for (const item of Object.values(value as Record<string, unknown>)) assertDeepFrozen(item)
}

function specProblems(spec: SyntheticProviderFixtureSpec, callbacks: { readonly call?: unknown; readonly answerAsk?: unknown }): string[] {
  const problems: string[] = []
  if (spec.plugin !== "affinity") problems.push("plugin")
  if (!sameJson(spec.accounts ?? [], EXPECTED_FIXTURE_ACCOUNTS)) problems.push("accounts")
  if (
    createHash("sha256")
      .update(canonicalJson(spec.state ?? {}))
      .digest("hex") !== EXPECTED_FIXTURE_HASHES.state
  )
    problems.push("state")
  if (!sameJson(spec.inputs ?? {}, EXPECTED_FIXTURE_INPUTS)) problems.push("inputs")
  if (
    createHash("sha256")
      .update(canonicalJson(spec.expectedEffects ?? {}))
      .digest("hex") !== EXPECTED_FIXTURE_HASHES.expectedEffects
  ) {
    problems.push("expectedEffects")
  }
  if (!sameJson(spec.mcp?.tools ?? [], EXPECTED_FIXTURE_MCP_TOOLS)) problems.push("mcp.tools")
  if (spec.mcp?.call !== callbacks.call) problems.push("mcp.call")
  if (spec.answerAsk !== callbacks.answerAsk) problems.push("answerAsk")
  if (!sameJson((spec as unknown as { readonly options?: unknown }).options ?? {}, {})) problems.push("options")
  if (!sameJson((spec as unknown as { readonly mcpStatus?: unknown }).mcpStatus ?? {}, {})) problems.push("mcpStatus")
  if (spec.uncertain !== undefined) problems.push("uncertain")
  return problems
}

function hashCanonical(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value)).digest("hex")
}

function validateActionRequestNoExtra(actionId: string, input: unknown): string[] {
  const action = manifest.actions.find((entry) => entry.id === actionId)
  if (action === undefined) return ["unknown action"]
  const copy = structuredClone(input) as Record<string, unknown>
  delete copy["account"]
  return validateFixtureActionInput(actionId, copy)
}
