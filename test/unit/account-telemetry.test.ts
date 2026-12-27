/**
 * The account events of contract §19: the status handler builds one recorder, and every status list goes to it before
 * the answer. An account that signs out or needs a sign-in writes one event; a state that repeats writes nothing.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import type { Provider, ServerState } from "../../src/provider/index.ts"
import { named } from "../support/handlers.ts"
import { callOf, profiles } from "./helpers.ts"

/** The version this checkout builds, so a bump changes one line. */
const PACKAGE_VERSION = (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }).version

/** One line of the plugin's event log, as these tests read it. */
interface EventLine {
  readonly type: string
  readonly source: string
  readonly traceparent?: string
  readonly data: Record<string, unknown>
}

/** The events the plugin wrote to the log under one data root, in the order it wrote them. */
function events(data: string): EventLine[] {
  const text = readFileSync(join(data, "opencode", "plugin-data", "affinity", "events.jsonl"), "utf8")
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as EventLine)
}

/** A status tuple of one event: its type, its alias and the new state. */
function tuple(event: EventLine): [string, unknown, unknown] {
  return [event.type, event.data["account"], event.data["state"]]
}

/** A provider whose alias state the test moves, so one recorder sees both a change and a repeat. */
function providerIn(state: { value: ServerState["state"] }): Provider {
  return {
    async serverState(alias: string) {
      return { name: `affinity-${alias}`, state: state.value }
    },
    async call() {
      throw new Error("status reads no Affinity data")
    }
  }
}

describe("the account event envelope", () => {
  let data: string
  let previous: string | undefined

  beforeEach(() => {
    previous = process.env["XDG_DATA_HOME"]
    data = mkdtempSync(join(tmpdir(), "affinity-telemetry-"))
    process.env["XDG_DATA_HOME"] = data
  })

  afterEach(() => {
    if (previous === undefined) delete process.env["XDG_DATA_HOME"]
    else process.env["XDG_DATA_HOME"] = previous
    rmSync(data, { recursive: true, force: true })
  })

  test("writes one needs-sign-in event per account, and nothing when the state repeats", async () => {
    const state: { value: ServerState["state"] } = { value: "needs_auth" }
    const status = named(createHandlers({ provider: providerIn(state), hostVersion: "2.6.7", accountProblems: [], profiles: profiles() })).status

    await status.run({}, callOf("work"))
    const written = events(data)
    expect(written.map(tuple)).toEqual([
      ["account.needs_sign_in@1", "work", "needs_sign_in"],
      ["account.needs_sign_in@1", "personal", "needs_sign_in"]
    ])
    // The source carries the installed version, so the log says which release wrote it.
    expect(written[0]?.source).toBe(`plugin://affinity/${PACKAGE_VERSION}`)

    await status.run({}, callOf("work"))
    expect(events(data)).toHaveLength(2)
  })

  test("writes one sign-out event when a ready account starts to need a sign-in", async () => {
    const state: { value: ServerState["state"] } = { value: "connected" }
    const status = named(createHandlers({ provider: providerIn(state), hostVersion: "2.6.7", accountProblems: [], profiles: profiles() })).status

    await status.run({}, callOf("work"))
    expect(events(data).map(tuple)).toEqual([
      ["account.signed_in@1", "work", "ready"],
      ["account.signed_in@1", "personal", "ready"]
    ])

    // A reconnect says nothing about the sign-in: no event now, none when it is ready again, and the sign-out stays one.
    for (const next of ["pending", "connected", "unknown", "connected", "pending"] as const) {
      state.value = next
      await status.run({}, callOf("work"))
      expect(events(data)).toHaveLength(2)
    }

    state.value = "needs_auth"
    await status.run({}, callOf("work"))
    expect(events(data).slice(2).map(tuple)).toEqual([
      ["account.signed_out@1", "work", "needs_sign_in"],
      ["account.signed_out@1", "personal", "needs_sign_in"]
    ])
  })

  test("continues the call's trace onto every account event", async () => {
    const status = named(createHandlers({ provider: providerIn({ value: "needs_auth" }), hostVersion: "2.6.7", accountProblems: [], profiles: profiles() })).status
    const call = callOf("work")

    await status.run({}, call)
    const written = events(data)
    expect(written).toHaveLength(2)
    // The W3C traceparent the call carried survives onto the record, so the collector sees one trace, not a new root.
    expect(written.map((event) => event.traceparent)).toEqual([call.traceparent, call.traceparent])
  })
})
