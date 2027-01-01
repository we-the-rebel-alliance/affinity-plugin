/**
 * Model-free packed host proof for the programmatic Affinity synthetic fixture.
 *
 * The same fixture state, inputs and adapter are driven through the real OpenCode 2.6.7 SDK host for both the pinned
 * v0.0.10 released entry and the current checkout control. Queue activation is model-free (`resume: false`) and prompt
 * errors propagate. Every action input is independently validated, an undeclared argument is refused by the real
 * plugin, every preview, declined approval, approved ask→once commit and replay has its exact ordered adapter trace
 * compared with independently authored full requests and applied effects, and a persisted event cursor and dynamic
 * account removal with both complete original siblings are exercised. The pinned v0.8.3 worker is not run.
 */
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { PermissionRule } from "@we-the-rebel-alliance/plugin-contract/access"
import { describe, expect, test } from "vitest"
import { manifest, version } from "../../src/manifest.ts"
import {
  AFFINITY_FIXTURE_NOW,
  type AffinityAdapterObservation,
  affinitySyntheticFixture,
  createAffinityFixtureProvider,
  createAffinityFixtureState
} from "../conformance/synthetic-fixture.ts"
import { EXPECTED_PREVIEW_CHANGES } from "../support/expected-preview-changes.ts"
import { EXPECTED_ACTION_REQUESTS } from "../support/expected-requests.ts"
import { EXPECTED_ADAPTER_ANSWERS } from "../support/expected-responses.ts"
import { answerPermissions, type ReleaseClock, type RpcResult, startModelFreeHost } from "../support/release.ts"
import { CONFIRM_TOOLS, validateFixtureActionInput, validateVendorRequest } from "../support/request-validation.ts"
import { effectProblems, sameJson } from "../support/synthetic-effects.ts"

const OPEN: readonly PermissionRule[] = [{ action: "*", resource: "*", effect: "allow" }]
const toolOfAction = (actionId: string): string => actionId.slice("affinity.".length).replaceAll("-", "_")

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

const hostObservation = (method: string, args: Record<string, unknown>, ok = true) => ({
  alias: "work",
  account: "work",
  contextAccount: "work",
  method,
  server: "affinity-work",
  arguments: args,
  ok
})

function publicAnswerProblems(observed: unknown, expectedAdapterAnswer: unknown, expectedAccount = "work"): string[] {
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

describe("the synthetic fixture's independent request validation", () => {
  test("accepts every declared action input and every raw mutation argument with no undeclared fields", () => {
    for (const action of manifest.actions) {
      const input = affinitySyntheticFixture.inputs[action.preview]
      if (input === undefined) throw new Error(`the fixture has no input for ${action.id}`)
      expect(validateFixtureActionInput(action.id, input), action.id).toEqual([])
      expect(validateVendorRequest(toolOfAction(action.id), EXPECTED_ACTION_REQUESTS[action.id], { requireApproved: true }), action.id).toEqual([])
    }
  })
})

for (const candidate of ENTRIES) {
  describe(`the synthetic fixture on ${candidate.name}`, () => {
    test("drives every action, exact ordered adapter trace, declined and approved ask, replay, account removal and persisted cursor", { timeout: 300_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-host-"))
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
      let host = await startModelFreeHost({
        entry: candidate.entry,
        provider: provider.ctx,
        options,
        directory,
        clock,
        activation: "activate the synthetic fixture host"
      })
      let cursor = ""
      const firstIds: string[] = []
      const firstHashes = new Map<string, string>()
      try {
        const allow = await host.session(OPEN)
        const status = await host.rpc("status", {}, allow)
        expect(status.ok).toBe(true)
        if (status.ok) expect(status.answer["version"]).toBe(candidate.expectedVersion)

        for (const action of manifest.actions) {
          resetProvider()
          const input = affinitySyntheticFixture.inputs[action.preview]
          if (input === undefined) throw new Error(`the fixture has no input for ${action.id}`)
          const expectedInput = EXPECTED_ACTION_REQUESTS[action.id]
          if (expectedInput === undefined) throw new Error(`no independent expected request for ${action.id}`)
          expect(validateFixtureActionInput(action.id, input), `${candidate.name} ${action.id} independent validation`).toEqual([])
          const before = structuredClone(provider.state)
          const tool = toolOfAction(action.id)

          const invalidPreview = await host.rpc(action.preview, { account: "work", ...input, __undeclared_argument: "sentinel" }, allow)
          expect(invalidPreview.ok, `${candidate.name} ${action.id} undeclared argument preview`).toBe(false)
          if (!invalidPreview.ok) {
            expect(`${invalidPreview.code} ${invalidPreview.message}`, `${candidate.name} ${action.id} undeclared argument refusal`).toMatch(
              /INPUT_INVALID|breaks its schema|declared argument|unrecognized|unexpected/i
            )
          }
          expect(provider.state, `${action.id} invalid preview wrote state`).toEqual(before)
          expect(provider.effects, `${action.id} invalid preview recorded an effect`).toEqual([])
          expect(provider.attempts, `${action.id} invalid preview reached provider`).toEqual([])

          const previewExpectedTrace = [hostObservation("get_current_user", {})]
          if (CONFIRM_TOOLS.has(tool)) previewExpectedTrace.push(hostObservation(tool, { ...expectedInput, confirm: false }))
          const preview = await host.rpc(action.preview, { account: "work", ...input }, allow)
          expect(preview.ok, `${candidate.name} ${action.id} preview`).toBe(true)
          if (!preview.ok) continue
          expect(provider.state, `${action.id} preview wrote state`).toEqual(before)
          expect(provider.effects, `${action.id} preview recorded an effect`).toEqual([])
          expect(attemptsCore(provider.attempts), `${candidate.name} ${action.id} preview exact ordered trace`).toEqual(previewExpectedTrace)
          expect(preview.answer, `${candidate.name} ${action.id} complete public preview answer`).toEqual({
            planId: expect.any(String),
            method: action.commit,
            output: { account: "work", ...expectedInput },
            changes:
              candidate.expectedVersion === "0.0.10"
                ? EXPECTED_PREVIEW_CHANGES[action.id]?.map((line) => line.replace("organisation's", "organization's"))
                : EXPECTED_PREVIEW_CHANGES[action.id],
            cost: { units: [{ per: "call", count: CONFIRM_TOOLS.has(tool) ? 2 : 1 }] },
            trust: "untrusted"
          })
          const planId = String(preview.answer["planId"])

          const askSession = await host.session([...OPEN, { action: `affinity.${action.commit}`, resource: "*", effect: "ask" }])
          const rejecter = answerPermissions(host.opencode, askSession, "reject")
          let rejected: RpcResult
          try {
            rejected = await host.rpc(action.commit, { planId }, askSession)
          } finally {
            await rejecter.stop()
          }
          expect(rejected.ok, `${candidate.name} ${action.id} declined ask`).toBe(false)
          if (!rejected.ok) expect(rejected.code, `${candidate.name} ${action.id} declined ask code`).toBe("PERMISSION_DENIED")
          expect(rejecter.replied(), `${candidate.name} ${action.id} declined prompt count`).toBe(1)
          expect(provider.state, `${action.id} declined ask wrote state`).toEqual(before)
          expect(provider.effects, `${action.id} declined ask recorded an effect`).toEqual([])
          expect(attemptsCore(provider.attempts), `${action.id} declined ask exact ordered trace`).toEqual(previewExpectedTrace)

          const approver = answerPermissions(host.opencode, askSession, "once")
          let commit: RpcResult
          try {
            commit = await host.rpc(action.commit, { planId }, askSession)
          } finally {
            await approver.stop()
          }
          expect(commit.ok, `${candidate.name} ${action.id} commit: ${commit.ok ? "" : commit.message}`).toBe(true)
          if (!commit.ok) continue
          expect(approver.replied(), `${action.id} approved prompt count`).toBe(1)
          const commitExpectedTrace = [hostObservation("get_current_user", {}), hostObservation(tool, expectedInput)]
          expect(attemptsCore(provider.attempts), `${candidate.name} ${action.id} preview+commit exact ordered trace`).toEqual([...previewExpectedTrace, ...commitExpectedTrace])
          expect(provider.effects, `${action.id} applied effect count`).toHaveLength(1)
          expect(provider.effects[0]?.tool, `${action.id} applied effect method`).toBe(tool)
          expect(provider.effects[0]?.account, `${action.id} applied effect account`).toBe("work")
          expect(provider.effects[0]?.arguments, `${action.id} applied effect full arguments`).toEqual(expectedInput)
          expect(validateVendorRequest(tool, provider.effects[0]?.arguments ?? {}, { requireApproved: true }), `${action.id} applied request validation`).toEqual([])
          const expectedAdapterAnswer = EXPECTED_ADAPTER_ANSWERS[action.id]
          expect(publicAnswerProblems(commit.answer, expectedAdapterAnswer), `${candidate.name} ${action.id} complete public commit answer`).toEqual([])
          expect(
            effectProblems(
              provider.effects.map((entry) => entry.effect),
              before,
              provider.state,
              affinitySyntheticFixture.expectedEffects[action.commit]
            ),
            `${candidate.name} ${action.id} effects and complete state`
          ).toEqual([])
          const afterCommit = structuredClone(provider.state)
          const effectCount = provider.effects.length
          const attemptCount = provider.attempts.length

          const replayRejecter = answerPermissions(host.opencode, askSession, "reject")
          let refusedReplay: RpcResult
          try {
            refusedReplay = await host.rpc(action.commit, { planId }, askSession)
          } finally {
            await replayRejecter.stop()
          }
          expect(refusedReplay.ok, `${candidate.name} ${action.id} rejected replay`).toBe(false)
          if (!refusedReplay.ok) expect(refusedReplay.code).toBe("PERMISSION_DENIED")
          expect(replayRejecter.replied(), `${action.id} rejected replay prompt count`).toBe(1)
          expect(provider.state, `${action.id} rejected replay wrote state`).toEqual(afterCommit)
          expect(provider.effects, `${action.id} rejected replay recorded an effect`).toHaveLength(effectCount)
          expect(provider.attempts, `${action.id} rejected replay reached provider`).toHaveLength(attemptCount)

          const replay = await host.rpc(action.commit, { planId }, allow)
          expect(replay.ok, `${candidate.name} ${action.id} replay`).toBe(true)
          if (replay.ok) expect(publicAnswerProblems(replay.answer, expectedAdapterAnswer), `${candidate.name} ${action.id} replay independent public answer`).toEqual([])
          expect(provider.state, `${action.id} replay changed state`).toEqual(afterCommit)
          expect(provider.effects, `${action.id} replay dispatched again`).toHaveLength(effectCount)
          expect(provider.attempts, `${action.id} replay reached provider`).toHaveLength(attemptCount)
        }

        resetProvider()
        const addInput = affinitySyntheticFixture.inputs["accounts_add"]
        const removeInput = affinitySyntheticFixture.inputs["accounts_remove"]
        if (addInput === undefined || removeInput === undefined) throw new Error("the fixture has no account remove inputs")
        expect(addInput).toEqual({ alias: "fixturetemp" })
        expect(removeInput).toEqual(addInput)
        const aliasesOf = (result: RpcResult): string[] => {
          if (!result.ok) throw new Error(`accounts_list failed: ${result.message}`)
          return (result.answer["accounts"] as { account: string }[]).map((entry) => entry.account)
        }
        const beforeAccounts = await host.rpc("accounts_list", {}, allow)
        expect(beforeAccounts.ok).toBe(true)
        if (!beforeAccounts.ok) return
        expect(aliasesOf(beforeAccounts)).toEqual(["work", "personal"])
        expect(aliasesOf(beforeAccounts)).not.toContain(addInput["alias"])
        const originalAccounts = structuredClone(beforeAccounts.answer["accounts"])
        const added = await host.rpc("accounts_add", addInput, allow)
        expect(added.ok).toBe(true)
        const listed = await host.rpc("accounts_list", {}, allow)
        expect(listed.ok).toBe(true)
        expect(aliasesOf(listed)).toEqual(["work", "personal", "fixturetemp"])
        const removeAsk = await host.session([...OPEN, { action: "affinity.accounts_remove", resource: "*", effect: "ask" }])
        const removeRejecter = answerPermissions(host.opencode, removeAsk, "reject")
        let refusedRemove: RpcResult
        try {
          refusedRemove = await host.rpc("accounts_remove", removeInput, removeAsk)
        } finally {
          await removeRejecter.stop()
        }
        expect(refusedRemove.ok).toBe(false)
        if (!refusedRemove.ok) expect(refusedRemove.code).toBe("PERMISSION_DENIED")
        expect(removeRejecter.replied()).toBe(1)
        const stillListed = await host.rpc("accounts_list", {}, allow)
        expect(stillListed.ok).toBe(true)
        expect(aliasesOf(stillListed)).toEqual(["work", "personal", "fixturetemp"])
        expect(provider.effects).toEqual([])
        const removed = await host.rpc("accounts_remove", removeInput, allow)
        expect(removed.ok).toBe(true)
        if (removed.ok) expect(removed.answer).toMatchObject({ alias: "fixturetemp", removed: true, problems: [] })
        const listedAfter = await host.rpc("accounts_list", {}, allow)
        expect(listedAfter.ok).toBe(true)
        if (listedAfter.ok) {
          expect(aliasesOf(listedAfter)).toEqual(["work", "personal"])
          expect(listedAfter.answer["accounts"]).toEqual(originalAccounts)
        }
        expect(provider.effects).toEqual([])

        resetProvider()
        const eventsInput = affinitySyntheticFixture.inputs["events_list"]
        if (eventsInput === undefined) throw new Error("the fixture has no events input")
        const first = await host.rpc("events_list", { account: "work", ...eventsInput, limit: 1 }, allow)
        expect(first.ok).toBe(true)
        if (!first.ok) return
        const firstEvents = first.answer["events"] as { external_id: string; hash: string }[]
        expect(firstEvents.map((event) => event.external_id)).toEqual(["1100"])
        firstIds.push(...firstEvents.map((event) => event.external_id))
        for (const event of firstEvents) firstHashes.set(event.external_id, event.hash)
        expect(typeof first.answer["cursor"]).toBe("string")
        cursor = String(first.answer["cursor"])
      } finally {
        await host.close()
      }

      host = await startModelFreeHost({
        entry: candidate.entry,
        provider: provider.ctx,
        options,
        directory,
        clock,
        activation: "activate the synthetic fixture host again"
      })
      try {
        const allow = await host.session(OPEN)
        const resumed = await host.rpc("events_list", { account: "work", cursor }, allow)
        expect(resumed.ok, `${candidate.name} cursor resume`).toBe(true)
        if (resumed.ok) {
          const events = resumed.answer["events"] as { external_id: string; hash: string }[]
          expect(events.map((event) => event.external_id)).toEqual(["1101"])
          firstIds.push(...events.map((event) => event.external_id))
          for (const event of events) {
            const held = firstHashes.get(event.external_id)
            if (held === undefined) firstHashes.set(event.external_id, event.hash)
            else expect(event.hash).toBe(held)
          }
          const freshEventsInput = AFFINITY_FIXTURE_EVENTS()
          const fresh = await host.rpc("events_list", { account: "work", ...freshEventsInput, limit: 100 }, allow)
          expect(fresh.ok).toBe(true)
          if (fresh.ok) {
            const freshEvents = fresh.answer["events"] as { external_id: string; hash: string }[]
            expect(freshEvents.map((event) => event.external_id)).toEqual([...firstIds].sort())
            for (const event of freshEvents) {
              const held = firstHashes.get(event.external_id)
              if (held === undefined) firstHashes.set(event.external_id, event.hash)
              else expect(event.hash).toBe(held)
            }
            expect(new Set(firstIds).size).toBe(firstIds.length)
            expect(firstIds.sort()).toEqual(freshEvents.map((event) => event.external_id).sort())
          }
        }
      } finally {
        await host.close()
        await rm(directory, { recursive: true, force: true })
      }
    })
  })
}

function AFFINITY_FIXTURE_EVENTS(): Record<string, unknown> {
  const input = affinitySyntheticFixture.inputs["events_list"]
  if (input === undefined) throw new Error("the fixture has no events input")
  return { ...input }
}
