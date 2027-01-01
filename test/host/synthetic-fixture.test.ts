/**
 * Model-free packed host proof for the programmatic Affinity synthetic fixture.
 *
 * The same fixture state, inputs and adapter are driven through the real OpenCode 2.6.7 SDK host for both the pinned
 * v0.0.10 released entry and the current checkout control. Queue activation is model-free (`resume: false`) and prompt
 * errors propagate. Every declared action previews without effect, commits with one exact expected effect and state
 * transition, and replays without a second dispatch; a declined ask, account add/remove and persisted event cursor over
 * a fresh host restart are also exercised. The pinned v0.8.3 conformance worker is deliberately not run.
 */
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { PermissionRule } from "@we-the-rebel-alliance/plugin-contract/access"
import { describe, expect, test } from "vitest"
import { manifest, version } from "../../src/manifest.ts"
import { AFFINITY_FIXTURE_NOW, affinitySyntheticFixture, createAffinityFixtureProvider, createAffinityFixtureState } from "../conformance/synthetic-fixture.ts"
import { answerPermissions, type ReleaseClock, type RpcResult, startModelFreeHost } from "../support/release.ts"
import { effectProblems } from "../support/synthetic-effects.ts"

const OPEN: readonly PermissionRule[] = [{ action: "*", resource: "*", effect: "allow" }]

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

for (const candidate of ENTRIES) {
  describe(`the synthetic fixture on ${candidate.name}`, () => {
    test("drives every action, replay, declined ask, account removal and persisted cursor through the model-free SDK host", { timeout: 180_000 }, async () => {
      const directory = await mkdtemp(join(tmpdir(), "affinity-fixture-host-"))
      const clock: ReleaseClock = { value: AFFINITY_FIXTURE_NOW }
      const provider = createAffinityFixtureProvider()
      const options = {
        access: "all",
        accounts: Object.fromEntries(affinitySyntheticFixture.accounts.map((account) => [account.alias, account.profile ?? {}]))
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
          resetFixtureState(provider.state)
          provider.effects.splice(0, provider.effects.length)
          const input = affinitySyntheticFixture.inputs[action.preview]
          if (input === undefined) throw new Error(`the fixture has no input for ${action.id}`)
          const before = structuredClone(provider.state)
          const preview = await host.rpc(action.preview, { account: "work", ...input }, allow)
          expect(preview.ok, `${candidate.name} ${action.id} preview`).toBe(true)
          if (!preview.ok) continue
          expect(provider.state, `${action.id} preview wrote state`).toEqual(before)
          expect(provider.effects, `${action.id} preview recorded an effect`).toEqual([])
          const planId = String(preview.answer["planId"])
          const commit = await host.rpc(action.commit, { planId }, allow)
          expect(commit.ok, `${candidate.name} ${action.id} commit: ${commit.ok ? "" : commit.message}`).toBe(true)
          if (!commit.ok) continue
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

        resetFixtureState(provider.state)
        provider.effects.splice(0, provider.effects.length)
        const companyInput = affinitySyntheticFixture.inputs["preview_create_company"]
        if (companyInput === undefined) throw new Error("the fixture has no create-company input")
        const beforeAsk = structuredClone(provider.state)
        const askPreview = await host.rpc("preview_create_company", { account: "work", ...companyInput }, allow)
        expect(askPreview.ok).toBe(true)
        if (askPreview.ok) {
          const planId = String(askPreview.answer["planId"])
          const askSession = await host.session([...OPEN, { action: "affinity.commit_create_company", resource: "*", effect: "ask" }])
          const rejecter = answerPermissions(host.opencode, askSession, "reject")
          let refused: RpcResult
          try {
            refused = await host.rpc("commit_create_company", { planId }, askSession)
          } finally {
            await rejecter.stop()
          }
          expect(refused.ok).toBe(false)
          if (!refused.ok) expect(refused.code).toBe("PERMISSION_DENIED")
          expect(rejecter.replied()).toBeGreaterThan(0)
          expect(provider.effects).toEqual([])
          expect(provider.state).toEqual(beforeAsk)
        }

        resetFixtureState(provider.state)
        provider.effects.splice(0, provider.effects.length)
        const addInput = affinitySyntheticFixture.inputs["accounts_add"]
        const removeInput = affinitySyntheticFixture.inputs["accounts_remove"]
        if (addInput === undefined || removeInput === undefined) throw new Error("the fixture has no account remove inputs")
        const added = await host.rpc("accounts_add", addInput, allow)
        expect(added.ok).toBe(true)
        const listed = await host.rpc("accounts_list", {}, allow)
        expect(listed.ok).toBe(true)
        if (listed.ok) expect((listed.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).toContain("fixturetemp")
        const removed = await host.rpc("accounts_remove", removeInput, allow)
        expect(removed.ok).toBe(true)
        const listedAfter = await host.rpc("accounts_list", {}, allow)
        expect(listedAfter.ok).toBe(true)
        if (listedAfter.ok) expect((listedAfter.answer["accounts"] as { account: string }[]).map((entry) => entry.account)).not.toContain("fixturetemp")
        expect(provider.effects).toEqual([])

        resetFixtureState(provider.state)
        provider.effects.splice(0, provider.effects.length)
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
