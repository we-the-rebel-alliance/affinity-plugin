/**
 * Model-free packed host proof for the programmatic Affinity synthetic fixture.
 *
 * The fixture is driven through the real OpenCode 2.6.7 SDK host for both the pinned v0.0.10 released entry and the
 * current checkout control. Every action is previewed, declined, approved once, replayed after rejection and replayed
 * completed through the registered RPC doors on both actual distinct profiles, comparing exact ordered adapter traces,
 * complete public answers, effects and whole state. Every raw MCP mutation is driven through the loaded packed
 * candidate's registered permission gate and provider tool door on both profiles, declining, approving and declining a
 * replay without dispatch. Dynamic account add/refuse/remove persists across host reopen after every outcome, with
 * complete registrations and aliases. Event cursors are owner-bound, refuse substitution and cross-account reuse, and
 * continue from terminal persisted cursors across restarts against independent event hashes. No pinned conformance
 * worker is run.
 */
import { createHash } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type PermissionRule, toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { describe, expect, test } from "vitest"
import { manifest, version } from "../../src/manifest.ts"
import type { ProviderContext } from "../../src/provider/index.ts"
import { whoami } from "../conformance/fake.ts"
import {
  AFFINITY_FIXTURE_NOW,
  AFFINITY_PERSONAL_ACTION_INPUTS,
  AFFINITY_PERSONAL_RAW_ARGUMENTS,
  AFFINITY_RAW_MUTATION_ARGUMENTS,
  type AffinityAdapterObservation,
  affinitySyntheticFixture,
  createAffinityFixtureProvider,
  createAffinityFixtureState
} from "../conformance/synthetic-fixture.ts"
import { EXPECTED_WORK_EVENT_HASHES } from "../support/expected-events.ts"
import { EXPECTED_PERSONAL_EFFECTS } from "../support/expected-personal-effects.ts"
import { EXPECTED_PERSONAL_PREVIEW_CHANGES, EXPECTED_PREVIEW_CHANGES } from "../support/expected-preview-changes.ts"
import { EXPECTED_ACTION_REQUESTS, EXPECTED_PERSONAL_ACTION_REQUESTS, EXPECTED_PERSONAL_RAW_REQUESTS, EXPECTED_RAW_REQUESTS } from "../support/expected-requests.ts"
import { EXPECTED_ADAPTER_ANSWERS, EXPECTED_PERSONAL_ADAPTER_ANSWERS } from "../support/expected-responses.ts"
import { answerPermissions, manifestPermission, type ReleaseClock, type RpcResult, startModelFreeHost } from "../support/release.ts"
import { CONFIRM_TOOLS, validateFixtureActionInput, validateVendorRequest } from "../support/request-validation.ts"
import { canonicalJson, effectProblems, sameJson } from "../support/synthetic-effects.ts"

const OPEN: readonly PermissionRule[] = [{ action: "*", resource: "*", effect: "allow" }]
const PROFILES = ["work", "personal"] as const
type Profile = (typeof PROFILES)[number]
const toolOfAction = (actionId: string): string => actionId.slice("affinity.".length).replaceAll("-", "_")
const serverOf = (profile: Profile): string => (profile === "work" ? "affinity-work" : "affinity-personal")
const sha256 = (value: unknown): string => createHash("sha256").update(canonicalJson(value)).digest("hex")

const ENTRIES = [
  {
    name: "pinned v0.0.10 released entry",
    entry: new URL("../../fixtures/release-v0.0.10/dist/index.js", import.meta.url).href,
    expectedVersion: "0.0.10"
  },
  {
    name: "current checkout control",
    entry: new URL("../../dist/index.js", import.meta.url).href,
    expectedVersion: version
  }
] as const

function resetFixtureState(state: Record<string, unknown>): void {
  for (const key of Object.keys(state)) delete state[key]
  Object.assign(state, createAffinityFixtureState())
}

const attemptsCore = (
  attempts: readonly AffinityAdapterObservation[]
): readonly {
  readonly alias: string | undefined
  readonly account: string | undefined
  readonly contextAccount: string | undefined
  readonly method: string
  readonly server: string
  readonly arguments: Record<string, unknown>
  readonly ok: boolean
}[] =>
  attempts.map((entry) => ({
    alias: entry.alias,
    account: entry.account,
    contextAccount: entry.contextAccount,
    method: entry.method,
    server: entry.server,
    arguments: entry.arguments,
    ok: entry.ok
  }))

const hostObservation = (method: string, args: Record<string, unknown>, ok = true, profile: Profile = "work") => ({
  alias: profile,
  account: profile,
  contextAccount: profile,
  method,
  server: serverOf(profile),
  arguments: args,
  ok
})

const actionInputFor = (actionId: string, profile: Profile): Record<string, unknown> => {
  const action = manifest.actions.find((entry) => entry.id === actionId)
  if (action === undefined) throw new Error(`unknown action ${actionId}`)
  const input = profile === "work" ? affinitySyntheticFixture.inputs[action.preview] : AFFINITY_PERSONAL_ACTION_INPUTS[action.id]
  if (input === undefined) throw new Error(`the fixture has no ${profile} input for ${action.id}`)
  return structuredClone(input)
}

const expectedActionFor = (actionId: string, profile: Profile): Record<string, unknown> => {
  const expected = profile === "work" ? EXPECTED_ACTION_REQUESTS[actionId] : EXPECTED_PERSONAL_ACTION_REQUESTS[actionId]
  if (expected === undefined) throw new Error(`no ${profile} independent expected request for ${actionId}`)
  return structuredClone(expected)
}

const expectedAnswerFor = (key: string, profile: Profile): unknown => {
  const expected = profile === "work" ? EXPECTED_ADAPTER_ANSWERS[key] : EXPECTED_PERSONAL_ADAPTER_ANSWERS[key]
  if (expected === undefined) throw new Error(`no ${profile} independent expected answer for ${key}`)
  return expected
}

const expectedPreviewChangesFor = (actionId: string, profile: Profile, version: string): readonly string[] | undefined => {
  const expected = profile === "work" ? EXPECTED_PREVIEW_CHANGES[actionId] : EXPECTED_PERSONAL_PREVIEW_CHANGES[actionId]
  return version === "0.0.10" ? expected?.map((line) => line.replace("organisation's", "organization's")) : expected
}

function publicAnswerProblems(observed: unknown, expectedAdapterAnswer: unknown, expectedAccount: Profile): string[] {
  const problems: string[] = []
  if (typeof observed !== "object" || observed === null || Array.isArray(observed)) return ["public answer is not an object"]
  const record = observed as Record<string, unknown>
  if (JSON.stringify(Object.keys(record).sort()) !== JSON.stringify(["account", "cost", "output", "trust"])) problems.push("public answer keys differ")
  if (record["account"] !== expectedAccount) problems.push("public answer account differs")
  if (!sameJson(record["cost"], { units: [{ per: "call", count: 2 }] })) problems.push("public answer cost differs")
  if (record["trust"] !== "untrusted") problems.push("public answer trust differs")
  const output = record["output"]
  const expectedOutput = typeof expectedAdapterAnswer === "object" && expectedAdapterAnswer !== null ? (expectedAdapterAnswer as { output?: unknown }).output : undefined
  if (typeof output !== "object" || output === null || Array.isArray(output)) return [...problems, "public answer output is not an object"]
  const heldOutput = output as Record<string, unknown>
  if (JSON.stringify(Object.keys(heldOutput).sort()) !== JSON.stringify(["content", "output"])) problems.push("public answer output keys differ")
  if (!sameJson(heldOutput["output"], expectedOutput)) problems.push("public answer output data differs")
  const content = heldOutput["content"]
  if (!Array.isArray(content) || content.length !== 1) {
    problems.push("public answer content shape differs")
  } else {
    const part = content[0]
    if (typeof part !== "object" || part === null || Array.isArray(part)) {
      problems.push("public answer content part differs")
    } else {
      const heldPart = part as Record<string, unknown>
      if (JSON.stringify(Object.keys(heldPart).sort()) !== JSON.stringify(["text", "type"])) problems.push("public answer content keys differ")
      if (heldPart["type"] !== "text") problems.push("public answer content type differs")
      if (typeof heldPart["text"] !== "string") {
        problems.push("public answer content text differs")
      } else {
        try {
          const parsed = JSON.parse(heldPart["text"]) as unknown
          if (!sameJson(parsed, expectedOutput)) problems.push("public answer content JSON differs")
          if (JSON.stringify(parsed) !== heldPart["text"]) problems.push("public answer content text is not canonical JSON")
        } catch {
          problems.push("public answer content text is not JSON")
        }
      }
    }
  }
  return problems
}

function swappedOwnerProvider(base: ProviderContext): ProviderContext {
  const swapped = whoami(4821, "Example Ventures", 99, "Swapped", "Owner", "swapped.owner@example.com", ["mcp", "mcp.read", "offline_access"])
  return {
    tool: {
      list: async () =>
        (await base.tool.list()).map((tool) =>
          tool.id.endsWith("_get_current_user")
            ? {
                ...tool,
                async execute() {
                  return { output: swapped, content: [{ type: "text", text: JSON.stringify(swapped) }] }
                }
              }
            : tool
        )
    },
    mcp: base.mcp
  }
}

describe("the synthetic fixture's independent request validation", () => {
  test("accepts every declared action input and every raw mutation argument on both profiles with no undeclared fields", () => {
    for (const action of manifest.actions) {
      for (const profile of PROFILES) {
        const input = actionInputFor(action.id, profile)
        expect(validateFixtureActionInput(action.id, input), `${profile} ${action.id}`).toEqual([])
        expect(validateVendorRequest(toolOfAction(action.id), expectedActionFor(action.id, profile), { requireApproved: true }), `${profile} ${action.id}`).toEqual([])
      }
    }
    for (const tool of Object.keys(EXPECTED_RAW_REQUESTS).sort()) {
      for (const profile of PROFILES) {
        const expected = profile === "work" ? EXPECTED_RAW_REQUESTS[tool] : EXPECTED_PERSONAL_RAW_REQUESTS[tool]
        const input = profile === "work" ? AFFINITY_RAW_MUTATION_ARGUMENTS : AFFINITY_PERSONAL_RAW_ARGUMENTS
        expect(validateVendorRequest(tool, expected, { requireApproved: true }), `${profile} ${tool}`).toEqual([])
        expect(validateVendorRequest(tool, input[tool], { requireApproved: true }), `${profile} ${tool}`).toEqual([])
      }
    }
  })
})

for (const candidate of ENTRIES) {
  describe(`the synthetic fixture on ${candidate.name}`, () => {
    test("drives every action on both actual distinct profiles through registered RPC doors with exact trace, public answers, effects and whole state", {
      timeout: 300_000
    }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-actions-"))
      const clock: ReleaseClock = { value: AFFINITY_FIXTURE_NOW }
      const provider = createAffinityFixtureProvider()
      const options = {
        access: "all",
        accounts: Object.fromEntries(affinitySyntheticFixture.accounts.map((account) => [account.alias, account.profile ?? {}]))
      }
      const resetProvider = (): void => {
        resetFixtureState(provider.state)
        provider.effects.splice(0, provider.effects.length)
        provider.attempts.splice(0, provider.attempts.length)
      }
      const host = await startModelFreeHost({
        entry: candidate.entry,
        provider: provider.ctx,
        options,
        directory,
        clock,
        activation: "activate the synthetic fixture host"
      })
      try {
        const allow = await host.session(OPEN)
        const status = await host.rpc("status", {}, allow)
        expect(status.ok).toBe(true)
        if (status.ok) expect(status.answer["version"]).toBe(candidate.expectedVersion)

        for (const profile of PROFILES) {
          for (const action of manifest.actions) {
            resetProvider()
            const input = actionInputFor(action.id, profile)
            const expectedInput = expectedActionFor(action.id, profile)
            expect(validateFixtureActionInput(action.id, input), `${candidate.name} ${profile} ${action.id} validation`).toEqual([])
            const before = structuredClone(provider.state)
            const tool = toolOfAction(action.id)

            const invalidPreview = await host.rpc(action.preview, { account: profile, ...input, __undeclared_argument: "sentinel" }, allow)
            expect(invalidPreview.ok, `${candidate.name} ${profile} ${action.id} undeclared argument preview`).toBe(false)
            if (!invalidPreview.ok) {
              expect(`${invalidPreview.code} ${invalidPreview.message}`, `${profile} ${action.id} undeclared refusal`).toMatch(
                /INPUT_INVALID|breaks its schema|declared argument|unrecognized|unexpected/i
              )
            }
            expect(provider.state, `${profile} ${action.id} invalid preview state`).toEqual(before)
            expect(provider.effects, `${profile} ${action.id} invalid preview effects`).toEqual([])
            expect(provider.attempts, `${profile} ${action.id} invalid preview attempts`).toEqual([])

            const previewExpectedTrace = [hostObservation("get_current_user", {}, true, profile)]
            if (CONFIRM_TOOLS.has(tool)) previewExpectedTrace.push(hostObservation(tool, { ...expectedInput, confirm: false }, true, profile))
            const preview = await host.rpc(action.preview, { account: profile, ...input }, allow)
            expect(preview.ok, `${candidate.name} ${profile} ${action.id} preview`).toBe(true)
            if (!preview.ok) continue
            expect(provider.state, `${profile} ${action.id} preview state`).toEqual(before)
            expect(provider.effects, `${profile} ${action.id} preview effects`).toEqual([])
            expect(attemptsCore(provider.attempts), `${candidate.name} ${profile} ${action.id} preview trace`).toEqual(previewExpectedTrace)
            expect(preview.answer, `${candidate.name} ${profile} ${action.id} complete public preview answer`).toEqual({
              planId: expect.any(String),
              method: action.commit,
              output: { account: profile, ...expectedInput },
              changes: expectedPreviewChangesFor(action.id, profile, candidate.expectedVersion),
              cost: { units: [{ per: "call", count: CONFIRM_TOOLS.has(tool) ? 2 : 1 }] },
              trust: "untrusted"
            })
            const planId = String(preview.answer["planId"])
            const permission = manifestPermission(action.commit, profile)

            const askSession = await host.session([...OPEN, { action: `affinity.${action.commit}`, resource: "*", effect: "ask" }])
            const rejecter = answerPermissions(
              host.opencode,
              {
                sessionID: askSession,
                ...permission,
                beforeReply: () => {
                  expect(provider.state, `${profile} ${action.id} pre-dispatch state`).toEqual(before)
                  expect(provider.effects, `${profile} ${action.id} pre-dispatch effects`).toEqual([])
                  expect(attemptsCore(provider.attempts), `${profile} ${action.id} pre-dispatch trace`).toEqual(previewExpectedTrace)
                }
              },
              "reject"
            )
            let rejected: RpcResult
            try {
              rejected = await host.rpc(action.commit, { planId }, askSession)
            } finally {
              await rejecter.stop()
            }
            expect(rejected.ok, `${profile} ${action.id} declined ask`).toBe(false)
            if (!rejected.ok) expect(rejected.code, `${profile} ${action.id} declined code`).toBe("PERMISSION_DENIED")
            expect(rejecter.replied(), `${profile} ${action.id} declined prompt count`).toBe(1)
            expect(rejecter.requests()).toMatchObject([{ sessionID: askSession, ...permission }])
            expect(provider.state).toEqual(before)
            expect(provider.effects).toEqual([])
            expect(attemptsCore(provider.attempts)).toEqual(previewExpectedTrace)

            const approver = answerPermissions(
              host.opencode,
              {
                sessionID: askSession,
                ...permission,
                beforeReply: () => {
                  expect(provider.state, `${profile} ${action.id} pre-approval state`).toEqual(before)
                  expect(provider.effects, `${profile} ${action.id} pre-approval effects`).toEqual([])
                  expect(attemptsCore(provider.attempts), `${profile} ${action.id} pre-approval trace`).toEqual(previewExpectedTrace)
                }
              },
              "once"
            )
            let commit: RpcResult
            try {
              commit = await host.rpc(action.commit, { planId }, askSession)
            } finally {
              await approver.stop()
            }
            expect(commit.ok, `${candidate.name} ${profile} ${action.id} commit: ${commit.ok ? "" : commit.message}`).toBe(true)
            if (!commit.ok) continue
            expect(approver.replied(), `${profile} ${action.id} approved prompt count`).toBe(1)
            expect(approver.requests()).toMatchObject([{ sessionID: askSession, ...permission }])
            const commitExpectedTrace = [hostObservation("get_current_user", {}, true, profile), hostObservation(tool, expectedInput, true, profile)]
            expect(attemptsCore(provider.attempts), `${candidate.name} ${profile} ${action.id} preview+commit trace`).toEqual([...previewExpectedTrace, ...commitExpectedTrace])
            expect(provider.effects, `${profile} ${action.id} applied effect count`).toHaveLength(1)
            expect(provider.effects[0]?.tool).toBe(tool)
            expect(provider.effects[0]?.account).toBe(profile)
            expect(provider.effects[0]?.arguments).toEqual(expectedInput)
            expect(validateVendorRequest(tool, provider.effects[0]?.arguments ?? {}, { requireApproved: true })).toEqual([])
            const expectedAdapterAnswer = expectedAnswerFor(action.id, profile)
            expect(publicAnswerProblems(commit.answer, expectedAdapterAnswer, profile), `${candidate.name} ${profile} ${action.id} public commit answer`).toEqual([])
            if (profile === "work") {
              expect(
                effectProblems(
                  provider.effects.map((entry) => entry.effect),
                  before,
                  provider.state,
                  affinitySyntheticFixture.expectedEffects[action.commit]
                ),
                `${candidate.name} work ${action.id} effects and complete state`
              ).toEqual([])
              expect(sha256((provider.state as { accounts: { personal: unknown } }).accounts.personal)).toBe(EXPECTED_PERSONAL_EFFECTS.initialPersonalHash)
            } else {
              const expectedPersonal = (EXPECTED_PERSONAL_EFFECTS.cases as Record<string, { readonly effects: readonly unknown[]; readonly stateHash: string }>)[action.id]
              if (expectedPersonal === undefined) throw new Error(`no expected personal effects for ${action.id}`)
              expect(provider.effects.map((entry) => entry.effect)).toEqual(expectedPersonal.effects)
              expect(sha256(provider.state), `${profile} ${action.id} complete state hash`).toBe(expectedPersonal.stateHash)
              expect(sha256((provider.state as { accounts: { work: unknown } }).accounts.work)).toBe(EXPECTED_PERSONAL_EFFECTS.initialWorkHash)
              expect(sha256((provider.state as { meetings: unknown }).meetings)).toBe(EXPECTED_PERSONAL_EFFECTS.initialMeetingsHash)
            }
            const afterCommit = structuredClone(provider.state)
            const effectCount = provider.effects.length
            const attemptCount = provider.attempts.length

            const replayRejecter = answerPermissions(
              host.opencode,
              {
                sessionID: askSession,
                ...permission,
                beforeReply: () => {
                  expect(provider.state).toEqual(afterCommit)
                  expect(provider.effects).toHaveLength(effectCount)
                  expect(provider.attempts).toHaveLength(attemptCount)
                }
              },
              "reject"
            )
            let refusedReplay: RpcResult
            try {
              refusedReplay = await host.rpc(action.commit, { planId }, askSession)
            } finally {
              await replayRejecter.stop()
            }
            expect(refusedReplay.ok, `${profile} ${action.id} rejected replay`).toBe(false)
            if (!refusedReplay.ok) expect(refusedReplay.code).toBe("PERMISSION_DENIED")
            expect(replayRejecter.replied()).toBe(1)
            expect(provider.state).toEqual(afterCommit)
            expect(provider.effects).toHaveLength(effectCount)
            expect(provider.attempts).toHaveLength(attemptCount)

            const replay = await host.rpc(action.commit, { planId }, allow)
            expect(replay.ok, `${candidate.name} ${profile} ${action.id} replay`).toBe(true)
            if (replay.ok) expect(publicAnswerProblems(replay.answer, expectedAdapterAnswer, profile), `${profile} ${action.id} replay answer`).toEqual([])
            expect(provider.state).toEqual(afterCommit)
            expect(provider.effects).toHaveLength(effectCount)
            expect(provider.attempts).toHaveLength(attemptCount)
          }
        }
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })

    test("drives every raw MCP mutation through the loaded packed candidate's registered permission gate and provider tool door on both actual profiles", {
      timeout: 300_000
    }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-raw-"))
      const clock: ReleaseClock = { value: AFFINITY_FIXTURE_NOW }
      const provider = createAffinityFixtureProvider()
      const options = {
        access: "all",
        accounts: Object.fromEntries(affinitySyntheticFixture.accounts.map((account) => [account.alias, account.profile ?? {}]))
      }
      const tools = await provider.ctx.tool.list()
      const expectedIds = Object.keys(manifest.methods)
        .filter((method) => method.startsWith("mcp:"))
        .flatMap((method) => PROFILES.map((profile) => toolAction(serverOf(profile), method.slice("mcp:".length))))
        .sort()
      expect(tools.map((tool) => tool.id).sort()).toEqual(expectedIds)
      const resetProvider = (): void => {
        resetFixtureState(provider.state)
        provider.effects.splice(0, provider.effects.length)
        provider.attempts.splice(0, provider.attempts.length)
      }
      const host = await startModelFreeHost({
        entry: candidate.entry,
        provider: provider.ctx,
        options,
        directory,
        clock,
        activation: "activate the synthetic fixture raw tool host"
      })
      try {
        const statusSession = await host.session(OPEN)
        const status = await host.rpc("status", {}, statusSession)
        expect(status.ok).toBe(true)
        if (status.ok) expect(status.answer["version"]).toBe(candidate.expectedVersion)

        for (const profile of PROFILES) {
          for (const toolName of Object.keys(EXPECTED_RAW_REQUESTS).sort()) {
            const args = profile === "work" ? structuredClone(EXPECTED_RAW_REQUESTS[toolName]) : structuredClone(EXPECTED_PERSONAL_RAW_REQUESTS[toolName])
            if (args === undefined) throw new Error(`no ${profile} expected raw arguments for ${toolName}`)
            const server = serverOf(profile)
            const rawAction = toolAction(server, toolName)
            const expectedTrace = [hostObservation(toolName, args, true, profile)]

            const expectApplied = (): void => {
              expect(attemptsCore(provider.attempts), `${profile} mcp:${toolName} registered trace`).toEqual(expectedTrace)
              expect(provider.effects).toHaveLength(1)
              expect(provider.effects[0]?.tool).toBe(toolName)
              expect(provider.effects[0]?.account).toBe(profile)
              expect(provider.effects[0]?.arguments).toEqual(args)
            }

            // Declined fresh ask: the packed host's permission gate refuses before the provider tool runs.
            resetProvider()
            const declinedBefore = structuredClone(provider.state)
            const declineSession = await host.session([{ action: rawAction, resource: "*", effect: "ask" }])
            const decliner = answerPermissions(
              host.opencode,
              {
                sessionID: declineSession,
                action: rawAction,
                resources: ["*"],
                beforeReply: () => {
                  expect(provider.state, `${profile} mcp:${toolName} decline pre-dispatch state`).toEqual(declinedBefore)
                  expect(provider.attempts, `${profile} mcp:${toolName} decline pre-dispatch attempts`).toEqual([])
                  expect(provider.effects, `${profile} mcp:${toolName} decline pre-dispatch effects`).toEqual([])
                }
              },
              "reject"
            )
            let declined: RpcResult
            try {
              declined = await host.callMcp(declineSession, server, toolName, args)
            } finally {
              await decliner.stop()
            }
            expect(declined.ok, `${profile} mcp:${toolName} declined ask`).toBe(false)
            if (!declined.ok) expect(declined.code).toBe("PERMISSION_DENIED")
            expect(decliner.replied()).toBe(1)
            expect(decliner.requests()).toMatchObject([{ sessionID: declineSession, action: rawAction, resources: ["*"] }])
            expect(provider.state, `${profile} mcp:${toolName} declined state`).toEqual(declinedBefore)
            expect(provider.attempts, `${profile} mcp:${toolName} declined attempts`).toEqual([])
            expect(provider.effects, `${profile} mcp:${toolName} declined effects`).toEqual([])

            // Approved fresh ask: the packed host permits one call, and the provider tool applies one exact mutation.
            resetProvider()
            const before = structuredClone(provider.state)
            const approveSession = await host.session([{ action: rawAction, resource: "*", effect: "ask" }])
            const approver = answerPermissions(
              host.opencode,
              {
                sessionID: approveSession,
                action: rawAction,
                resources: ["*"],
                beforeReply: () => {
                  expect(provider.state, `${profile} mcp:${toolName} approve pre-dispatch state`).toEqual(before)
                  expect(provider.attempts, `${profile} mcp:${toolName} approve pre-dispatch attempts`).toEqual([])
                  expect(provider.effects, `${profile} mcp:${toolName} approve pre-dispatch effects`).toEqual([])
                }
              },
              "once"
            )
            let approved: RpcResult
            try {
              approved = await host.callMcp(approveSession, server, toolName, args)
            } finally {
              await approver.stop()
            }
            expect(approved.ok, `${candidate.name} ${profile} mcp:${toolName} approved call: ${approved.ok ? "" : approved.message}`).toBe(true)
            if (!approved.ok) continue
            expect(approver.replied(), `${profile} mcp:${toolName} approved prompt count`).toBe(1)
            expect(approver.requests()).toMatchObject([{ sessionID: approveSession, action: rawAction, resources: ["*"] }])
            expect(approved.answer, `${profile} mcp:${toolName} complete registered answer`).toEqual(expectedAnswerFor(`mcp:${toolName}`, profile))
            expectApplied()
            if (profile === "work") {
              expect(
                effectProblems(
                  provider.effects.map((entry) => entry.effect),
                  before,
                  provider.state,
                  affinitySyntheticFixture.expectedEffects[`mcp:${toolName}`]
                )
              ).toEqual([])
              expect(sha256((provider.state as { accounts: { personal: unknown } }).accounts.personal)).toBe(EXPECTED_PERSONAL_EFFECTS.initialPersonalHash)
            } else {
              const expectedPersonal = (EXPECTED_PERSONAL_EFFECTS.cases as Record<string, { readonly effects: readonly unknown[]; readonly stateHash: string }>)[`mcp:${toolName}`]
              if (expectedPersonal === undefined) throw new Error(`no expected personal effects for mcp:${toolName}`)
              expect(provider.effects.map((entry) => entry.effect)).toEqual(expectedPersonal.effects)
              expect(sha256(provider.state)).toBe(expectedPersonal.stateHash)
              expect(sha256((provider.state as { accounts: { work: unknown } }).accounts.work)).toBe(EXPECTED_PERSONAL_EFFECTS.initialWorkHash)
              expect(sha256((provider.state as { meetings: unknown }).meetings)).toBe(EXPECTED_PERSONAL_EFFECTS.initialMeetingsHash)
            }
            const afterApprovedState = structuredClone(provider.state)
            const approvedAttempts = structuredClone(provider.attempts)
            const approvedEffects = structuredClone(provider.effects)

            // Replayed call with a declined fresh ask: no cached approval and no second provider attempt or effect.
            const replaySession = await host.session([{ action: rawAction, resource: "*", effect: "ask" }])
            const replayDecliner = answerPermissions(
              host.opencode,
              {
                sessionID: replaySession,
                action: rawAction,
                resources: ["*"],
                beforeReply: () => {
                  expect(provider.state, `${profile} mcp:${toolName} replay pre-dispatch state`).toEqual(afterApprovedState)
                  expect(provider.attempts, `${profile} mcp:${toolName} replay pre-dispatch attempts`).toEqual(approvedAttempts)
                  expect(provider.effects, `${profile} mcp:${toolName} replay pre-dispatch effects`).toEqual(approvedEffects)
                }
              },
              "reject"
            )
            let replayed: RpcResult
            try {
              replayed = await host.callMcp(replaySession, server, toolName, args)
            } finally {
              await replayDecliner.stop()
            }
            expect(replayed.ok, `${profile} mcp:${toolName} replayed declined ask`).toBe(false)
            if (!replayed.ok) expect(replayed.code).toBe("PERMISSION_DENIED")
            expect(replayDecliner.replied()).toBe(1)
            expect(provider.state).toEqual(afterApprovedState)
            expect(provider.attempts).toEqual(approvedAttempts)
            expect(provider.effects).toEqual(approvedEffects)
          }
        }
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })

    test("persists dynamic account add, refusal and removal across host reopen with complete registrations and aliases", { timeout: 180_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-accounts-"))
      const provider = createAffinityFixtureProvider()
      const options = {
        access: "all",
        accounts: Object.fromEntries(affinitySyntheticFixture.accounts.map((account) => [account.alias, account.profile ?? {}]))
      }
      const clock: ReleaseClock = { value: AFFINITY_FIXTURE_NOW }
      const start = () =>
        startModelFreeHost({ entry: candidate.entry, provider: provider.ctx, options, directory, clock, activation: "activate the synthetic fixture accounts host" })
      const addInput = affinitySyntheticFixture.inputs["accounts_add"]
      const removeInput = affinitySyntheticFixture.inputs["accounts_remove"]
      if (addInput === undefined || removeInput === undefined) throw new Error("the fixture has no account inputs")
      expect(addInput).toEqual({ alias: "fixturetemp" })
      expect(removeInput).toEqual(addInput)
      type Persisted = {
        readonly aliases: readonly string[]
        readonly accounts: unknown
        readonly servers: readonly { readonly name: string; readonly config: unknown }[]
      }
      const capture = async (target: Awaited<ReturnType<typeof start>>, session: string): Promise<Persisted> => {
        const listed = await target.rpc("accounts_list", {}, session)
        expect(listed.ok).toBe(true)
        if (!listed.ok) throw new Error(`accounts_list failed: ${listed.message}`)
        const accounts = structuredClone(listed.answer["accounts"])
        const aliases = (accounts as { readonly account: string }[]).map((entry) => entry.account)
        return { aliases, accounts, servers: structuredClone(target.mcpServers()) }
      }
      let host = await start()
      let allow = await host.session(OPEN)
      const initial = await capture(host, allow)
      try {
        expect(initial.aliases).toEqual(["work", "personal"])
        expect(initial.servers.map((server) => server.name)).toEqual(["affinity-personal", "affinity-work"])
        for (const entry of initial.accounts as { readonly account: string; readonly server: string; readonly active: boolean }[]) {
          expect(entry.server).toBe(serverOf(entry.account as Profile))
          expect(entry.active).toBe(true)
        }
        const added = await host.rpc("accounts_add", addInput, allow)
        expect(added.ok).toBe(true)
        const addedState = await capture(host, allow)
        expect(addedState.aliases).toEqual(["work", "personal", "fixturetemp"])
        expect((addedState.accounts as { readonly account: string }[]).slice(0, 2)).toEqual(initial.accounts as { readonly account: string }[])
        expect(addedState.servers.map((server) => server.name)).toEqual(["affinity-fixturetemp", "affinity-personal", "affinity-work"])
        expect(addedState.servers.filter((server) => server.name !== "affinity-fixturetemp")).toEqual(initial.servers)
        expect(addedState.servers.find((server) => server.name === "affinity-fixturetemp")?.config).toBeDefined()
        const dynamicEntry = (addedState.accounts as { readonly account: string; readonly server: string; readonly active: boolean }[]).find(
          (entry) => entry.account === "fixturetemp"
        )
        expect(dynamicEntry).toMatchObject({ account: "fixturetemp", server: "affinity-fixturetemp" })

        const reopen = async (expected: Persisted): Promise<void> => {
          await host.close()
          host = await start()
          allow = await host.session(OPEN)
          expect(await capture(host, allow), "persisted accounts and complete registrations after reopen").toEqual(expected)
        }

        await reopen(addedState)

        const duplicate = await host.rpc("accounts_add", addInput, allow)
        expect(duplicate.ok, "duplicate dynamic add is refused").toBe(false)
        if (!duplicate.ok) expect(duplicate.code).toBe("INPUT_INVALID")
        expect(await capture(host, allow), "refused duplicate add changes nothing").toEqual(addedState)
        await reopen(addedState)

        const staticRemove = await host.rpc("accounts_remove", { alias: "work" }, allow)
        expect(staticRemove.ok, "removing a static account is refused").toBe(false)
        if (!staticRemove.ok) expect(staticRemove.code).toBe("INPUT_INVALID")
        expect(await capture(host, allow), "refused static remove changes nothing").toEqual(addedState)
        await reopen(addedState)

        const removeAsk = await host.session([...OPEN, { action: "affinity.accounts_remove", resource: "*", effect: "ask" }])
        const removePermission = manifestPermission("accounts_remove", "default")
        const removeRejecter = answerPermissions(
          host.opencode,
          {
            sessionID: removeAsk,
            ...removePermission,
            beforeReply: async () => {
              expect(await capture(host, allow), "pre-dispatch declined remove keeps persisted accounts").toEqual(addedState)
            }
          },
          "reject"
        )
        let refusedRemove: RpcResult
        try {
          refusedRemove = await host.rpc("accounts_remove", removeInput, removeAsk)
        } finally {
          await removeRejecter.stop()
        }
        expect(refusedRemove.ok).toBe(false)
        if (!refusedRemove.ok) expect(refusedRemove.code).toBe("PERMISSION_DENIED")
        expect(removeRejecter.replied()).toBe(1)
        expect(removeRejecter.requests()).toMatchObject([{ sessionID: removeAsk, ...removePermission }])
        expect(await capture(host, allow), "declined remove keeps persisted accounts and registrations").toEqual(addedState)
        await reopen(addedState)

        const removed = await host.rpc("accounts_remove", removeInput, allow)
        expect(removed.ok).toBe(true)
        if (removed.ok) expect(removed.answer).toMatchObject({ alias: "fixturetemp", removed: true, problems: [] })
        expect(await capture(host, allow), "removed alias restores original accounts and registrations").toEqual(initial)
        await reopen(initial)

        const missing = await host.rpc("accounts_remove", removeInput, allow)
        expect(missing.ok, "removing the absent alias after reopen is refused").toBe(false)
        if (!missing.ok) expect(["ACCOUNT_UNKNOWN", "INPUT_INVALID"]).toContain(missing.code)
        expect(await capture(host, allow), "refused absent remove changes nothing").toEqual(initial)
        await reopen(initial)
        expect(provider.effects).toEqual([])
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })

    test("continues persisted event cursors to terminal pages across restarts and refuses owner substitution or cross-account reuse", { timeout: 180_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-events-"))
      const options = {
        access: "all",
        accounts: Object.fromEntries(affinitySyntheticFixture.accounts.map((account) => [account.alias, account.profile ?? {}]))
      }
      const clock: ReleaseClock = { value: AFFINITY_FIXTURE_NOW }
      const eventsInput = affinitySyntheticFixture.inputs["events_list"]
      if (eventsInput === undefined) throw new Error("the fixture has no events input")
      const provider = createAffinityFixtureProvider()
      const start = (providerContext: ProviderContext = provider.ctx) =>
        startModelFreeHost({
          entry: candidate.entry,
          provider: providerContext,
          options,
          directory,
          clock,
          activation: "activate the synthetic fixture events host"
        })
      let host = await start()
      let firstCursor = ""
      try {
        const allow = await host.session(OPEN)
        const first = await host.rpc("events_list", { account: "work", ...eventsInput, limit: 1 }, allow)
        expect(first.ok).toBe(true)
        if (!first.ok) return
        const events = first.answer["events"] as { external_id: string; hash: string }[]
        expect(events.map((event) => event.external_id)).toEqual(["1100"])
        expect(events[0]?.hash).toBe(EXPECTED_WORK_EVENT_HASHES["1100"])
        expect(typeof first.answer["cursor"]).toBe("string")
        firstCursor = String(first.answer["cursor"])
      } finally {
        await host.close()
      }

      host = await start(swappedOwnerProvider(provider.ctx))
      try {
        const allow = await host.session(OPEN)
        const substituted = await host.rpc("events_list", { account: "work", cursor: firstCursor }, allow)
        expect(substituted.ok, "owner substitution refuses the persisted first cursor").toBe(false)
        if (!substituted.ok) expect(substituted.code).toBe("CURSOR_INVALID")
      } finally {
        await host.close()
      }

      let terminalCursor = ""
      host = await start()
      try {
        const allow = await host.session(OPEN)
        const crossed = await host.rpc("events_list", { account: "personal", cursor: firstCursor }, allow)
        expect(crossed.ok, "cross-account first-cursor reuse is refused").toBe(false)
        if (!crossed.ok) expect(crossed.code).toBe("CURSOR_INVALID")
        const resumed = await host.rpc("events_list", { account: "work", cursor: firstCursor }, allow)
        expect(resumed.ok, `${candidate.name} cursor resume`).toBe(true)
        if (!resumed.ok) return
        const events = resumed.answer["events"] as { external_id: string; hash: string }[]
        expect(events.map((event) => event.external_id)).toEqual(["1101"])
        expect(events[0]?.hash).toBe(EXPECTED_WORK_EVENT_HASHES["1101"])
        expect(typeof resumed.answer["cursor"]).toBe("string")
        terminalCursor = String(resumed.answer["cursor"])
        expect(terminalCursor).not.toBe(firstCursor)
        const crossedTerminal = await host.rpc("events_list", { account: "personal", cursor: terminalCursor }, allow)
        expect(crossedTerminal.ok, "cross-account terminal-cursor reuse is refused").toBe(false)
        if (!crossedTerminal.ok) expect(crossedTerminal.code).toBe("CURSOR_INVALID")
      } finally {
        await host.close()
      }

      host = await start(swappedOwnerProvider(provider.ctx))
      try {
        const allow = await host.session(OPEN)
        const substitutedTerminal = await host.rpc("events_list", { account: "work", cursor: terminalCursor }, allow)
        expect(substitutedTerminal.ok, "owner substitution refuses the terminal cursor").toBe(false)
        if (!substitutedTerminal.ok) expect(substitutedTerminal.code).toBe("CURSOR_INVALID")
      } finally {
        await host.close()
      }

      host = await start()
      try {
        const allow = await host.session(OPEN)
        const terminal = await host.rpc("events_list", { account: "work", cursor: terminalCursor }, allow)
        expect(terminal.ok, `${candidate.name} terminal cursor continuation`).toBe(true)
        if (!terminal.ok) return
        expect(terminal.answer["events"]).toEqual([])
        expect(typeof terminal.answer["cursor"]).toBe("string")
        const repeated = await host.rpc("events_list", { account: "work", cursor: terminalCursor }, allow)
        expect(repeated.ok).toBe(true)
        if (repeated.ok) expect(repeated.answer["events"]).toEqual([])
        const fresh = await host.rpc("events_list", { account: "work", ...eventsInput, limit: 100 }, allow)
        expect(fresh.ok).toBe(true)
        if (fresh.ok) {
          const freshEvents = fresh.answer["events"] as { external_id: string; hash: string }[]
          expect(freshEvents.map((event) => event.external_id)).toEqual(["1100", "1101"])
          for (const event of freshEvents) expect(event.hash).toBe(EXPECTED_WORK_EVENT_HASHES[event.external_id as keyof typeof EXPECTED_WORK_EVENT_HASHES])
        }
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })
  })
}
