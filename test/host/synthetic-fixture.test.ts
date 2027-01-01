/**
 * Model-free packed host proof for the programmatic Affinity synthetic fixture.
 *
 * The same fixture state, inputs and adapter are driven through the real OpenCode 2.6.7 SDK host for both the pinned
 * v0.0.10 released entry and the current checkout control. Queue activation is model-free (`resume: false`) and prompt
 * errors propagate. Every declared action input is independently validated before preview, an undeclared argument is
 * refused by the real plugin, every commit carries the exact full vendor request, and effects and state transitions are
 * compared against the declared expectations. Approval through the actual ask→once path, prompt counts, rejected and
 * completed replay, account removal with complete sibling lists, and a persisted event cursor over a fresh host
 * restart are exercised. The pinned v0.8.3 conformance worker is deliberately not run.
 */
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { PermissionRule } from "@we-the-rebel-alliance/plugin-contract/access"
import { describe, expect, test } from "vitest"
import { manifest, version } from "../../src/manifest.ts"
import { AFFINITY_FIXTURE_NOW, affinitySyntheticFixture, createAffinityFixtureProvider, createAffinityFixtureState } from "../conformance/synthetic-fixture.ts"
import { answerPermissions, type ReleaseClock, type RpcResult, startModelFreeHost } from "../support/release.ts"
import { CONFIRM_TOOLS, validateFixtureActionInput, validateVendorRequest } from "../support/request-validation.ts"
import { effectProblems } from "../support/synthetic-effects.ts"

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

describe("the synthetic fixture's independent request validation", () => {
  test("accepts every declared action input and every raw mutation argument with no undeclared fields", () => {
    for (const action of manifest.actions) {
      const input = affinitySyntheticFixture.inputs[action.preview]
      if (input === undefined) throw new Error(`the fixture has no input for ${action.id}`)
      expect(validateFixtureActionInput(action.id, input), action.id).toEqual([])
    }
  })
})

for (const candidate of ENTRIES) {
  describe(`the synthetic fixture on ${candidate.name}`, () => {
    test("drives every action, replay, ask count, account removal and persisted cursor through the model-free SDK host", { timeout: 300_000 }, async () => {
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
          expect(validateFixtureActionInput(action.id, input), `${candidate.name} ${action.id} independent validation`).toEqual([])
          const before = structuredClone(provider.state)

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

          const preview = await host.rpc(action.preview, { account: "work", ...input }, allow)
          expect(preview.ok, `${candidate.name} ${action.id} preview`).toBe(true)
          if (!preview.ok) continue
          expect(provider.state, `${action.id} preview wrote state`).toEqual(before)
          expect(provider.effects, `${action.id} preview recorded an effect`).toEqual([])
          const planId = String(preview.answer["planId"])
          const commit = await host.rpc(action.commit, { planId }, allow)
          expect(commit.ok, `${candidate.name} ${action.id} commit: ${commit.ok ? "" : commit.message}`).toBe(true)
          if (!commit.ok) continue
          const tool = toolOfAction(action.id)
          const expectedVendor = structuredClone(input) as Record<string, unknown>
          delete expectedVendor["account"]
          if (CONFIRM_TOOLS.has(tool)) expectedVendor["confirm"] = true
          const vendorAttempts = provider.attempts.filter((attempt) => attempt.tool === tool && attempt.account === "work")
          const commitAttempt = vendorAttempts.at(-1)
          expect(commitAttempt?.ok, `${candidate.name} ${action.id} provider attempt`).toBe(true)
          expect(commitAttempt?.server, `${action.id} provider server`).toBe("affinity-work")
          expect(commitAttempt?.arguments, `${action.id} full vendor request`).toEqual(expectedVendor)
          expect(validateVendorRequest(tool, commitAttempt?.arguments ?? {}, { requireApproved: true }), `${action.id} vendor validation`).toEqual([])
          expect(
            effectProblems(
              provider.effects.map((entry) => entry.effect),
              before,
              provider.state,
              affinitySyntheticFixture.expectedEffects[action.commit]
            ),
            `${candidate.name} ${action.id}`
          ).toEqual([])
          const afterCommit = structuredClone(provider.state)
          const effectCount = provider.effects.length
          const replay = await host.rpc(action.commit, { planId }, allow)
          expect(replay.ok, `${candidate.name} ${action.id} replay`).toBe(true)
          if (replay.ok) expect(replay.answer).toEqual(commit.answer)
          expect(provider.state, `${action.id} replay changed state`).toEqual(afterCommit)
          expect(provider.effects, `${action.id} replay dispatched again`).toHaveLength(effectCount)
        }

        // Approval through the actual ask path: refused first, then approved once, counted exactly, then rejected replay.
        resetProvider()
        const askInput = affinitySyntheticFixture.inputs["preview_create_company"]
        if (askInput === undefined) throw new Error("the fixture has no create-company input")
        const askPreview = await host.rpc("preview_create_company", { account: "work", ...askInput }, allow)
        expect(askPreview.ok).toBe(true)
        if (askPreview.ok) {
          const planId = String(askPreview.answer["planId"])
          const beforeAsk = structuredClone(provider.state)
          const askSession = await host.session([...OPEN, { action: "affinity.commit_create_company", resource: "*", effect: "ask" }])
          const rejectFirst = answerPermissions(host.opencode, askSession, "reject")
          let rejected: RpcResult
          try {
            rejected = await host.rpc("commit_create_company", { planId }, askSession)
          } finally {
            await rejectFirst.stop()
          }
          expect(rejected.ok).toBe(false)
          if (!rejected.ok) expect(rejected.code).toBe("PERMISSION_DENIED")
          expect(rejectFirst.replied()).toBe(1)
          expect(provider.state).toEqual(beforeAsk)
          expect(provider.effects).toEqual([])

          const approveOnce = answerPermissions(host.opencode, askSession, "once")
          let approved: RpcResult
          try {
            approved = await host.rpc("commit_create_company", { planId }, askSession)
          } finally {
            await approveOnce.stop()
          }
          expect(approved.ok).toBe(true)
          expect(approveOnce.replied()).toBe(1)
          expect(provider.effects).toHaveLength(1)
          expect(
            effectProblems(
              provider.effects.map((entry) => entry.effect),
              beforeAsk,
              provider.state,
              affinitySyntheticFixture.expectedEffects["commit_create_company"]
            )
          ).toEqual([])
          const afterApproved = structuredClone(provider.state)
          const approvedEffects = provider.effects.length
          const approvedAttempts = provider.attempts.length
          if (approved.ok) {
            const rejectReplaySession = await host.session([...OPEN, { action: "affinity.commit_create_company", resource: "*", effect: "ask" }])
            const rejectReplay = answerPermissions(host.opencode, rejectReplaySession, "reject")
            let refusedReplay: RpcResult
            try {
              refusedReplay = await host.rpc("commit_create_company", { planId }, rejectReplaySession)
            } finally {
              await rejectReplay.stop()
            }
            expect(refusedReplay.ok).toBe(false)
            if (!refusedReplay.ok) expect(refusedReplay.code).toBe("PERMISSION_DENIED")
            expect(rejectReplay.replied()).toBe(1)
            expect(provider.state).toEqual(afterApproved)
            expect(provider.effects).toHaveLength(approvedEffects)
            expect(provider.attempts).toHaveLength(approvedAttempts)

            const allowedReplay = await host.rpc("commit_create_company", { planId }, allow)
            expect(allowedReplay.ok).toBe(true)
            if (allowedReplay.ok) expect(allowedReplay.answer).toEqual(approved.answer)
            expect(provider.state).toEqual(afterApproved)
            expect(provider.effects).toHaveLength(approvedEffects)
            expect(provider.attempts).toHaveLength(approvedAttempts)
          }
        }

        // Dynamic accounts: add one originally absent disposable alias, refuse removal, remove it, and preserve siblings.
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
          const fresh = await host.rpc("events_list", { account: "work", ...affinitySyntheticFixture.inputs["events_list"]!, limit: 100 }, allow)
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
