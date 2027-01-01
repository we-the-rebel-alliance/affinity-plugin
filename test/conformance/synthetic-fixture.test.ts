/**
 * The programmatic Affinity synthetic fixture and adapter.
 *
 * These tests validate the fixture through the public conformance surface, drive the actual adapter over the mutable
 * synthetic CRM, compare every effect and complete state transition against the independently declared expectations,
 * and prove the negative controls catch missing, duplicate, declined, wrong-account and wrong-state answers. The
 * generic host worker is not run on the pinned v0.8.3 contract; the model-free packed host integration lives beside
 * the release proofs.
 */
import { isTrustedSyntheticFixture, type SyntheticEffectInput, type SyntheticProviderContext } from "@we-the-rebel-alliance/plugin-contract/conformance"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"
import { atPath, effectProblems, sameJson } from "../support/synthetic-effects.ts"
import {
  AFFINITY_FIXTURE_NOW,
  AFFINITY_MCP_TOOLS,
  AFFINITY_RAW_MUTATION_ARGUMENTS,
  affinityAnswerAsk,
  affinitySyntheticFixture,
  callAffinityMcp,
  createAffinityFixtureState
} from "./synthetic-fixture.ts"

interface CallResult {
  readonly state: Record<string, unknown>
  readonly effects: SyntheticEffectInput[]
}

async function callAdapter(
  tool: string,
  args: Record<string, unknown>,
  account: "work" | "personal" = "work",
  state: Record<string, unknown> = createAffinityFixtureState()
): Promise<CallResult> {
  const effects: SyntheticEffectInput[] = []
  const context: SyntheticProviderContext = {
    state,
    account,
    credentials: { work: "synthetic-affinity-work", personal: "synthetic-affinity-personal" },
    recordEffect(input) {
      effects.push(input)
    }
  }
  await callAffinityMcp({ server: account === "work" ? "affinity-work" : "affinity-personal", account, tool, arguments: structuredClone(args) }, context)
  return { state, effects }
}

const confirmGated = manifest.actions.filter((action) => {
  const properties = (action.input as { properties?: Record<string, unknown> }).properties
  return properties?.["confirm"] !== undefined
})

const mutatingTools = Object.entries(manifest.methods)
  .filter(([method, item]) => method.startsWith("mcp:") && item.class !== "read")
  .map(([method]) => method.slice("mcp:".length))
  .sort()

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
      expect(affinitySyntheticFixture.expectedEffects[action.commit]?.account).toBe("work")
      expect(affinitySyntheticFixture.expectedEffects[action.commit]?.operation).toBe(`affinity.${action.id.slice("affinity.".length).replaceAll("-", "_")}`)
      expect(affinitySyntheticFixture.expectedEffects[action.commit]?.target).not.toBe("")
    }
    for (const tool of mutatingTools) {
      const expected = affinitySyntheticFixture.expectedEffects[`mcp:${tool}`]
      expect(expected, tool).toBeDefined()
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

  test("drives the actual adapter for every action commit and raw MCP mutation with exact effects and state", async () => {
    const initial = createAffinityFixtureState()
    const personalInitial = atPath(initial, ["accounts", "personal"]).value
    for (const action of manifest.actions) {
      const tool = action.id.slice("affinity.".length).replaceAll("-", "_")
      const input = affinitySyntheticFixture.inputs[action.preview]
      if (input === undefined) throw new Error(`no input for ${action.id}`)
      const result = await callAdapter(tool, input)
      const expected = affinitySyntheticFixture.expectedEffects[action.commit]
      expect(effectProblems(result.effects, initial, result.state, expected), action.id).toEqual([])
      expect(atPath(result.state, ["accounts", "personal"]).value, `${action.id} personal isolation`).toEqual(personalInitial)
      expect(atPath(result.state, ["meetings"]).value, `${action.id} meetings untouched`).toEqual(atPath(initial, ["meetings"]).value)
    }
    for (const tool of mutatingTools) {
      const args = AFFINITY_RAW_MUTATION_ARGUMENTS[tool]
      if (args === undefined) throw new Error(`no raw arguments for ${tool}`)
      const result = await callAdapter(tool, args)
      const expected = affinitySyntheticFixture.expectedEffects[`mcp:${tool}`]
      expect(effectProblems(result.effects, initial, result.state, expected), `mcp:${tool}`).toEqual([])
      expect(atPath(result.state, ["accounts", "personal"]).value, `mcp:${tool} personal isolation`).toEqual(personalInitial)
    }
  })

  test("keeps confirmation dry runs and reads effect-free, and isolates accounts", async () => {
    for (const action of confirmGated) {
      const tool = action.id.slice("affinity.".length).replaceAll("-", "_")
      const input = affinitySyntheticFixture.inputs[action.preview]
      if (input === undefined) throw new Error(`no input for ${action.id}`)
      const state = createAffinityFixtureState()
      const before = structuredClone(state)
      const result = await callAdapter(tool, { ...input, confirm: false }, "work", state)
      expect(result.effects, `${action.id} dry run`).toEqual([])
      expect(result.state, `${action.id} dry run state`).toEqual(before)
    }
    const state = createAffinityFixtureState()
    const before = structuredClone(state)
    const readResult = await callAdapter("get_current_user", {}, "work", state)
    expect(readResult.effects).toEqual([])
    expect(readResult.state).toEqual(before)
    const meetingsResult = await callAdapter("get_meetings", { filter_expr: "startTime>=2026-11-01T00:00:00Z & startTime<=2026-12-15T00:00:00Z", limit: 100 }, "work", state)
    expect(meetingsResult.effects).toEqual([])
    expect(meetingsResult.state).toEqual(before)

    const personalState = createAffinityFixtureState()
    const workBefore = atPath(personalState, ["accounts", "work"]).value
    const personalResult = await callAdapter("create_company", { name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" }, "personal", personalState)
    expect(personalResult.effects).toEqual([
      { operation: "affinity.create_company", account: "personal", target: "fixture-personal-created.example.test", detail: { tool: "create_company" } }
    ])
    expect(atPath(personalResult.state, ["accounts", "work"]).value).toEqual(workBefore)
    expect(atPath(personalResult.state, ["accounts", "personal", "companies"]).value).toEqual([
      { id: 9501, name: "Fixture Personal Company", domain: "fixture-personal-company.example.test" },
      { id: 9500, name: "Fixture Personal Created", domain: "fixture-personal-created.example.test" }
    ])
    expect(atPath(personalResult.state, ["accounts", "personal", "nextId"]).value as number).toBe(9501)

    const mismatchState = createAffinityFixtureState()
    const mismatchBefore = structuredClone(mismatchState)
    const mismatchEffects: SyntheticEffectInput[] = []
    await expect(
      callAffinityMcp(
        { server: "affinity-work", account: "work", tool: "create_company", arguments: { name: "Wrong", domain: "wrong.example.test" } },
        {
          state: mismatchState,
          account: "personal",
          credentials: {},
          recordEffect(input) {
            mismatchEffects.push(input)
          }
        }
      )
    ).rejects.toThrow(/does not match active account/)
    expect(mismatchEffects).toEqual([])
    expect(mismatchState).toEqual(mismatchBefore)
  })

  test("exposes deterministic ask answers and catches wrong-answer controls", async () => {
    expect(affinityAnswerAsk({ action: "affinity.commit_create_company", resources: ["*"], probe: "refusal" })).toBe("deny")
    for (const probe of ["normal", "approval", "repeat", "uncertain"] as const) {
      expect(affinityAnswerAsk({ action: "affinity.commit_create_company", resources: ["*"], probe })).toBe("approve")
    }

    const initial = createAffinityFixtureState()
    const action = manifest.actions.find((entry) => entry.id === "affinity.create-company")
    if (action === undefined) throw new Error("create-company action missing")
    const input = affinitySyntheticFixture.inputs[action.preview]!
    const result = await callAdapter("create_company", input)
    const expected = affinitySyntheticFixture.expectedEffects[action.commit]!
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
    const declined = await callAdapter("delete_company", { ...affinitySyntheticFixture.inputs["preview_delete_company"]!, confirm: false })
    expect(effectProblems(declined.effects, initial, declined.state, affinitySyntheticFixture.expectedEffects["commit_delete_company"]).join(" ")).toContain("not exactly one")
  })
})
