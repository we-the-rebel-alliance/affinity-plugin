/**
 * `events_list`: the meetings page, its privacy choices, its cursor and its window (contract §7).
 *
 * Every case drives the handler through the provider over the fake Affinity transport, so the vendor envelope, the
 * derivation of the tool id and the normalisation are all exercised. The page is checked against the contract's own
 * shape with `resultProblems`.
 */
import { type EventsListResult, eventHash, resultProblems } from "@we-the-rebel-alliance/plugin-contract/events"
import { checkOutput } from "@we-the-rebel-alliance/plugin-contract/outputs"
import { describe, expect, test } from "vitest"
import { MAX_BYTES } from "../../src/handlers/events.ts"
import { NOW, WORK_USER } from "../conformance/fake.ts"
import { callOf, handlersFor, refusalOf } from "./helpers.ts"

/** One page as the handler answered it, checked against the contract's own shape. */
async function page(options: Parameters<typeof handlersFor>[0] = {}, input: Record<string, unknown> = {}, account = "work"): Promise<EventsListResult> {
  const { handlers } = handlersFor(options)
  const answer = (await handlers.events_list.run({ source: "affinity", ...input }, callOf(account))) as EventsListResult
  expect(resultProblems(answer, 500, MAX_BYTES), "the page keeps the contract").toEqual([])
  return answer
}

describe("the meetings page", () => {
  test("lists the person's own meetings, oldest first, with no note, address or score", async () => {
    const answer = await page({}, { since: "2026-11-01T00:00:00Z" })
    expect(answer.source).toBe("affinity")
    expect(answer.account).toBe("work")
    expect(answer.owner).toEqual({
      id: "affinity:tenant:4821:user:77",
      label: "Pilot Owner (Example Ventures)",
      orgs: [{ id: "affinity:tenant:4821", label: "Example Ventures" }]
    })
    expect(answer.trust).toBe("untrusted")
    expect(answer.events.map((event) => event.external_id)).toEqual(["1000", "1001", "1002"])
    for (const event of answer.events) {
      expect(event.kind).toBe("meeting")
      expect(event.text).toBe("")
      expect(event.url).toBeNull()
      expect(event.labels).toEqual([])
      expect(event.thread).toBeNull()
      expect(event.hash).toBe(eventHash(event))
      expect(event.ids).toEqual({ meeting_id: Number(event.external_id) })
      expect(event.actors?.every((actor) => actor.id.startsWith("affinity:person/"))).toBe(true)
    }
    // No email address reaches an event, a title, or the page.
    expect(JSON.stringify(answer)).not.toContain("@example")
  })

  test("carries a person's name when Affinity gives one, under their Affinity person id", async () => {
    const named = [
      {
        id: 3000,
        title: "Named meeting",
        startTime: "2026-11-12T10:00:00Z",
        creator: null,
        organizer: { emailAddress: "pilot.owner@example.com", person: { id: 9001, firstName: "Pilot", lastName: "Owner", primaryEmailAddress: "pilot.owner@example.com" } },
        createdAt: "2026-11-10T10:00:00Z",
        attendeesPreview: {
          data: [{ emailAddress: "kofi@example.test", person: { id: 501, firstName: "Kofi", lastName: "Boateng", primaryEmailAddress: "kofi@example.test" } }],
          totalCount: 2
        }
      }
    ]
    const { handlers } = handlersFor({ meetings: { work: named, personal: [] } })
    const answer = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work"))) as EventsListResult
    expect(answer.events[0]?.actors).toEqual([
      { role: "organizer", id: "affinity:person/9001", name: "Pilot Owner" },
      { role: "attendee", id: "affinity:person/501", name: "Kofi Boateng" }
    ])
  })

  test("leaves a colleague's meeting out and refuses a title that holds a secret", async () => {
    const answer = await page({}, { since: "2026-11-01T00:00:00Z" })
    expect(answer.events.map((event) => event.external_id)).not.toContain("1003")
    expect(answer.refused).toEqual([{ external_id: "1004", reason: "secret", detail: "holds a secret (api key)" }])
    expect(JSON.stringify(answer)).not.toContain("sk-")
  })

  test("lists a meeting only once it started an hour ago, and never one in the future", async () => {
    const answer = await page({}, { since: "2026-11-13T00:00:00Z" })
    expect(answer.events).toEqual([])
  })

  test("starts 24 hours before now when the call names neither cursor nor since", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.events_list.run({ source: "affinity" }, callOf("work"))) as EventsListResult
    expect(answer.events.map((event) => event.external_id)).toEqual(["1002"])
    expect(calls[1]?.input["filter_expr"]).toContain("startTime>=2026-11-12T12:00:00Z")
  })

  test("lists the personal account's own meeting, and only it", async () => {
    const answer = await page({}, { since: "2026-11-01T00:00:00Z" }, "personal")
    expect(answer.account).toBe("personal")
    expect(answer.owner.id).toBe("affinity:tenant:9001:user:88")
    expect(answer.events.map((event) => event.external_id)).toEqual(["2000"])
  })

  test("pages by limit and carries on from the cursor", async () => {
    const first = await page({}, { since: "2026-11-01T00:00:00Z", limit: 2 })
    expect(first.events.map((event) => event.external_id)).toEqual(["1000", "1001"])
    expect(typeof first.cursor).toBe("string")
    const second = await page({}, { cursor: first.cursor })
    expect(second.events.map((event) => event.external_id)).toEqual(["1002"])
    expect(second.cursor).not.toBe(first.cursor)
    const third = await page({}, { cursor: second.cursor })
    expect(third.events).toEqual([])
    expect(third.more).toBe(false)
  })

  test("never repeats or skips a meeting when two start at the same instant and their ids are beyond number precision", async () => {
    const start = "2026-11-12T09:00:00Z"
    const sameStart = (id: string, title: string) => ({
      id,
      title,
      startTime: start,
      creator: null,
      organizer: { emailAddress: "pilot.owner@example.com", person: { id: 9001, primaryEmailAddress: "pilot.owner@example.com" } },
      createdAt: "2026-11-10T09:00:00Z",
      attendeesPreview: { data: [], totalCount: 0 }
    })
    // Two ids a JavaScript number cannot tell apart: Number(id) is the same value for both.
    const odd = sameStart("9007199254740993", "Odd id")
    const even = sameStart("9007199254740992", "Even id")
    expect(Number(odd.id)).toBe(Number(even.id))

    const { handlers } = handlersFor({ meetings: { work: [odd, even], personal: [] } })
    const first = (await handlers.events_list.run({ since: "2026-11-12T00:00:00Z", limit: 1 }, callOf("work"))) as EventsListResult
    expect(first.events.map((event) => event.external_id)).toEqual(["9007199254740992"])

    const second = (await handlers.events_list.run({ cursor: first.cursor, limit: 1 }, callOf("work"))) as EventsListResult
    expect(second.events.map((event) => event.external_id)).toEqual(["9007199254740993"])

    const third = (await handlers.events_list.run({ cursor: second.cursor, limit: 1 }, callOf("work"))) as EventsListResult
    expect(third.events).toEqual([])

    // Both ids are carried exactly, and two events at one instant keep different hashes.
    const listed = [...first.events, ...second.events]
    expect(listed.map((event) => event.external_id).sort()).toEqual(["9007199254740992", "9007199254740993"])
    expect(listed.map((event) => event.ids?.meeting_id).sort()).toEqual(["9007199254740992", "9007199254740993"])
    expect(new Set(listed.map((event) => event.hash)).size).toBe(2)
  })

  test("keeps the since filter across cursor pages: limit 1 lists every matching event exactly once", async () => {
    const { handlers } = handlersFor()
    const seen: string[] = []
    let cursor: string | undefined
    let pages = 0
    for (; pages < 10; pages++) {
      const answer = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z", limit: 1, ...(cursor === undefined ? {} : { cursor }) }, callOf("work"))) as EventsListResult
      seen.push(...answer.events.map((event) => event.external_id))
      cursor = answer.cursor
      if (answer.events.length === 0) {
        expect(answer.more).toBe(false)
        break
      }
    }
    expect(pages).toBe(3)
    expect(seen).toEqual(["1000", "1001", "1002"])
    expect(new Set(seen).size).toBe(seen.length)
  })

  test("refuses another account's cursor as CURSOR_INVALID, never as an empty page", async () => {
    const first = await page({}, { since: "2026-11-01T00:00:00Z", limit: 1 })
    const { handlers, calls } = handlersFor()
    const message = await refusalOf(() => handlers.events_list.run({ cursor: first.cursor }, callOf("personal")))
    expect(message).toMatch(/^CURSOR_INVALID: /)
    expect(message).toContain("Next step: ")
    expect(calls).toEqual([])
  })

  test("binds cursors to the owner id digest without raw id or label and refuses a swapped owner under the same alias", async () => {
    const { createHash } = await import("node:crypto")
    const { decodeBoundCursor } = await import("@we-the-rebel-alliance/plugin-contract/cursor")
    const user = JSON.parse(JSON.stringify(WORK_USER)) as typeof WORK_USER
    const { handlers, calls } = handlersFor({ users: { work: user } })
    const first = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z", limit: 1 }, callOf("work"))) as EventsListResult
    expect(first.owner.id).toBe("affinity:tenant:4821:user:77")
    if (typeof first.cursor !== "string") throw new Error("expected a string cursor")

    const decoded = decodeBoundCursor({ plugin: "affinity", source: "affinity", account: "work" }, first.cursor)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    const expectedDigest = createHash("sha256").update("affinity:tenant:4821:user:77", "utf8").digest("hex").slice(0, 16)
    expect(decoded.state["o"]).toBe(expectedDigest)
    const rawState = JSON.stringify(decoded.state)
    expect(rawState).not.toContain("4821")
    expect(rawState).not.toContain("Example Ventures")
    expect(rawState).not.toContain("Pilot Owner")
    expect(rawState).not.toContain("pilot.owner@example.com")

    // Swap to a 3rd account (new tenant and user) under the same `work` alias.
    user.tenant.id = 7777
    user.tenant.name = "Third Firm"
    user.user.id = 303
    user.user.firstName = "Third"
    user.user.lastName = "Owner"
    user.user.emailAddress = "third.owner@example.test"

    const before = calls.length
    const message = await refusalOf(() => handlers.events_list.run({ cursor: first.cursor }, callOf("work")))
    expect(message).toMatch(/^CURSOR_INVALID: /)
    expect(message).not.toContain("4821")
    expect(message).not.toContain("7777")
    expect(message).not.toContain("Third Owner")
    expect(calls.slice(before).map((call) => call.tool)).toEqual(["get_current_user"])

    const fresh = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work"))) as EventsListResult
    expect(fresh.owner.id).toBe("affinity:tenant:7777:user:303")
    expect(fresh.events).toEqual([])

    // An expired cursor from the old owner is still refused as CURSOR_INVALID rather than emitting an expired gap.
    const old = handlersFor({ now: NOW - 120 * 86_400_000 })
    const aged = (await old.handlers.events_list.run({ since: new Date(NOW - 121 * 86_400_000).toISOString() }, callOf("work"))) as EventsListResult
    const expiredSwap = await refusalOf(() => handlers.events_list.run({ cursor: aged.cursor }, callOf("work")))
    expect(expiredSwap).toMatch(/^CURSOR_INVALID: /)
  })

  test("refuses a malformed cursor, a cursor missing owner digest and a cursor made for another source before any call", async () => {
    const { encodeBoundCursor } = await import("@we-the-rebel-alliance/plugin-contract/cursor")
    const { handlers, calls } = handlersFor()
    const missingOwner = encodeBoundCursor(
      { plugin: "affinity", source: "affinity", account: "work" },
      { l: "meetings", t: NOW, i: "", g: NOW, w: NOW, e: [NOW, ""], p: [NOW, ""], x: 86_400_000, y: 86_400_000 }
    )
    const badOwner = encodeBoundCursor(
      { plugin: "affinity", source: "affinity", account: "work" },
      { l: "meetings", o: "not-hex", t: NOW, i: "", g: NOW, w: NOW, e: [NOW, ""], p: [NOW, ""], x: 86_400_000, y: 86_400_000 }
    )
    for (const cursor of ["not-a-cursor", Buffer.from(JSON.stringify({ v: 2, b: "0000000000000000", l: "meetings" })).toString("base64url"), missingOwner, badOwner]) {
      const message = await refusalOf(() => handlers.events_list.run({ cursor }, callOf("work")))
      expect(message).toMatch(/^CURSOR_INVALID: /)
    }
    expect(calls).toEqual([])
  })

  test("answers a gap once when the window is truncated, and reads on from its own cursor", async () => {
    const answer = await page({}, { since: "2026-01-01T00:00:00Z" })
    expect(answer.gap).toEqual({ reason: "window-truncated", since: "2026-08-15T12:00:00.000Z" })
    expect(answer.events.map((event) => event.external_id)).toEqual(["1000", "1001", "1002"])
    expect(answer.more).toBe(false)
  })

  test("answers an expired gap once for a cursor older than it lasts", async () => {
    const old = handlersFor({ now: NOW - 120 * 86_400_000 })
    const first = (await old.handlers.events_list.run({ since: new Date(NOW - 121 * 86_400_000).toISOString() }, callOf("work"))) as EventsListResult
    const answer = await page({}, { cursor: first.cursor })
    expect(answer.gap).toEqual({ reason: "expired", since: "2026-08-15T12:00:00.000Z" })
    const next = await page({}, { cursor: answer.cursor })
    expect(next.gap).toBeUndefined()
  })

  test("reports the calls it made, identity included on every page", async () => {
    const { handlers, calls } = handlersFor()
    const first = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work"))) as EventsListResult
    expect(first.cost?.units).toEqual([{ per: "call", count: calls.length }])
    expect(calls[0]?.tool).toBe("get_current_user")
    const before = calls.length
    const second = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work"))) as EventsListResult
    const tools = calls.slice(before).map((call) => call.tool)
    expect(tools[0]).toBe("get_current_user")
    expect(tools).toContain("get_meetings")
    expect(second.cost?.units?.[0]?.count).toBe(tools.length)
  })

  test("verifies current auth on every read and never reuses owner, email or scopes after an identity change", async () => {
    const user = JSON.parse(JSON.stringify(WORK_USER)) as typeof WORK_USER
    const { handlers, calls } = handlersFor({ users: { work: user } })
    const first = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work"))) as EventsListResult
    expect(first.owner.id).toBe("affinity:tenant:4821:user:77")
    expect(first.events).toHaveLength(3)

    // Reassign the same alias to another tenant, subject and address.
    user.tenant.id = 5150
    user.tenant.name = "Other Firm"
    user.user.id = 91
    user.user.firstName = "Other"
    user.user.lastName = "Person"
    user.user.emailAddress = "other.person@example.test"
    const second = (await handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work"))) as EventsListResult
    expect(second.owner).toEqual({
      id: "affinity:tenant:5150:user:91",
      label: "Other Person (Other Firm)",
      orgs: [{ id: "affinity:tenant:5150", label: "Other Firm" }]
    })
    // The old address matched three meetings; the new address matches none, so no cached email was reused.
    expect(second.events).toEqual([])

    // Removing the read scope must refuse before dispatching any meeting or company read.
    user.grant.scopes = ["mcp"]
    const before = calls.length
    const message = await refusalOf(() => handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work")))
    expect(message).toMatch(/^SCOPE_MISSING: /)
    expect(calls.slice(before).map((call) => call.tool)).toEqual(["get_current_user"])
    const snapshotBefore = calls.length
    const snapshotMessage = await refusalOf(() => handlers.events_list.run({ list: "companies" }, callOf("work")))
    expect(snapshotMessage).toMatch(/^SCOPE_MISSING: /)
    expect(calls.slice(snapshotBefore).map((call) => call.tool)).toEqual(["get_current_user"])
  })

  test("refuses a call cancelled before it starts, and makes no vendor call", async () => {
    const { handlers, calls } = handlersFor()
    const controller = new AbortController()
    controller.abort(new Error("stopped"))
    await expect(handlers.events_list.run({ since: "2026-11-01T00:00:00Z" }, callOf("work", { signal: controller.signal }))).rejects.toThrow("stopped")
    expect(calls).toEqual([])
  })

  test("refuses an input it does not take, before any call, including a scope it does not declare", async () => {
    const { handlers, calls } = handlersFor()
    for (const input of [{ since: "yesterday" }, { limit: 0 }, { limit: 501 }, { cursor: "" }, { unknown: true }, { scope: { labels: ["x"] } }]) {
      const message = await refusalOf(() => handlers.events_list.run(input, callOf("work")))
      expect(message).toMatch(/^INPUT_INVALID: /)
    }
    expect(calls).toEqual([])
  })

  test("respects the declared page byte bound without losing or repeating a meeting across the cursor", async () => {
    const many = Array.from({ length: 120 }, (_, index) => ({
      id: 3000 + index,
      title: `Meeting ${String(index).padStart(3, "0")} ${"x".repeat(220)}`,
      startTime: new Date(Date.parse("2026-11-13T00:00:00Z") + (index + 1) * 1000).toISOString(),
      endTime: new Date(Date.parse("2026-11-13T00:00:00Z") + (index + 1) * 1000 + 30_000).toISOString(),
      creator: null,
      organizer: { emailAddress: "pilot.owner@example.com", person: { id: 9001, primaryEmailAddress: "pilot.owner@example.com" } },
      createdAt: "2026-11-12T09:00:00Z",
      attendeesPreview: { data: [], totalCount: 0 }
    }))
    const { handlers } = handlersFor({ meetings: { work: many, personal: [] } })
    const seen: string[] = []
    let cursor: string | undefined
    for (let page = 0; page < 6; page++) {
      const answer = (await handlers.events_list.run(
        { since: "2026-11-13T00:00:00Z", limit: 500, ...(cursor === undefined ? {} : { cursor }) },
        callOf("work")
      )) as EventsListResult
      expect(resultProblems(answer, 500, MAX_BYTES), "the page keeps the contract").toEqual([])
      expect(Buffer.byteLength(JSON.stringify(answer), "utf8"), "the page stays within maxBytes").toBeLessThanOrEqual(MAX_BYTES)
      seen.push(...answer.events.map((event) => event.external_id))
      cursor = answer.cursor
      if (!answer.more) break
    }
    expect(seen).toHaveLength(120)
    expect(new Set(seen).size).toBe(120)
    expect([...seen].sort((left, right) => Number(left) - Number(right))).toEqual(many.map((meeting) => String(meeting.id)))
  })
})

describe("the companies snapshot", () => {
  interface TableAnswer {
    readonly source: string
    readonly account: string
    readonly data: {
      readonly columns: readonly { readonly key: string; readonly label: string }[]
      readonly rows: readonly { readonly id: string; readonly company: string; readonly domain: string | null }[]
      readonly truncated: boolean
      readonly notice?: string
    }
    readonly asOf: string
    readonly cost?: { readonly units: readonly { readonly per: string; readonly count: number }[] }
    readonly trust: string
  }

  test("answers the registry's table shape, complete, with the secret-bearing and nameless companies left out", async () => {
    const { handlers } = handlersFor()
    const answer = (await handlers.events_list.run({ source: "affinity", list: "companies" }, callOf("work"))) as TableAnswer
    expect(answer.source).toBe("affinity")
    expect(answer.account).toBe("work")
    expect(answer.asOf).toBe(new Date(NOW).toISOString())
    expect(answer.trust).toBe("untrusted")
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
    expect(answer.data).toEqual({
      columns: [
        { key: "id", label: "Company ID" },
        { key: "company", label: "Company" },
        { key: "domain", label: "Domain" }
      ],
      rows: [
        { id: "2001", company: "Northwind Robotics", domain: "northwind.example.test" },
        { id: "2002", company: "Harbour Capital", domain: "harbour.example.test" }
      ],
      truncated: false
    })
    expect(answer.cost).toEqual({ units: [{ per: "call", count: 2 }] })
    expect(JSON.stringify(answer)).not.toContain("sk-")
    expect(JSON.stringify(answer)).not.toContain("secret.example.test")
  })

  test("reads the personal account's own companies from its own server", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.events_list.run({ list: "companies" }, callOf("personal"))) as { account: string }
    expect(answer.account).toBe("personal")
    expect(calls.map((call) => call.alias)).toEqual(["personal", "personal"])
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "search_all_companies"])
  })

  test("refuses a list this plugin does not have, and a listing's window or scope on a snapshot", async () => {
    const { handlers, calls } = handlersFor()
    expect(await refusalOf(() => handlers.events_list.run({ list: "invoices" }, callOf("work")))).toMatch(/^SOURCE_UNKNOWN: /)
    for (const key of ["since", "cursor", "limit", "scope"]) {
      const value = key === "limit" ? 5 : key === "scope" ? { labels: ["x"] } : "x"
      expect(await refusalOf(() => handlers.events_list.run({ list: "companies", [key]: value }, callOf("work")))).toMatch(/^INPUT_INVALID: /)
    }
    expect(calls).toEqual([])
  })

  test("paginates every provider page to a complete table with truncated false", async () => {
    const companies = Array.from({ length: 60 }, (_, index) => ({
      id: 2200 + index,
      name: `Company ${String(index).padStart(2, "0")}`,
      domain: `company-${index}.example.test`
    }))
    const { handlers, calls } = handlersFor({ companies })
    const answer = (await handlers.events_list.run({ source: "affinity", list: "companies" }, callOf("work"))) as TableAnswer
    expect(answer.data.rows).toHaveLength(60)
    expect(answer.data.rows[0]).toEqual({ id: "2200", company: "Company 00", domain: "company-0.example.test" })
    expect(answer.data.rows[59]).toEqual({ id: "2259", company: "Company 59", domain: "company-59.example.test" })
    expect(answer.data.truncated).toBe(false)
    expect(answer.data.notice).toBeUndefined()
    const companyCalls = calls.filter((call) => call.tool === "search_all_companies")
    expect(companyCalls).toHaveLength(2)
    expect(companyCalls[0]?.input["cursor"]).toBeUndefined()
    expect(companyCalls[1]?.input["cursor"]).toBeTypeOf("string")
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
    expect(Buffer.byteLength(JSON.stringify(answer), "utf8")).toBeLessThanOrEqual(MAX_BYTES)
  })

  test("marks a byte-truncated table incomplete with a notice and keeps its byte budget", async () => {
    const companies = Array.from({ length: 300 }, (_, index) => ({
      id: 2200 + index,
      name: `Company ${String(index).padStart(3, "0")} ${"y".repeat(160)}`,
      domain: `company-${index}.example.test`
    }))
    const { handlers } = handlersFor({ companies })
    const answer = (await handlers.events_list.run({ source: "affinity", list: "companies" }, callOf("work"))) as TableAnswer
    expect(answer.data.truncated).toBe(true)
    expect(answer.data.notice).toContain("incomplete")
    expect(answer.data.notice).toContain("of 300 companies")
    expect(answer.data.rows.length).toBeLessThan(300)
    expect(answer.data.rows.length).toBeGreaterThan(0)
    expect(answer.data.rows.every((row) => row.company.length <= 200 && (row.domain?.length ?? 0) <= 200)).toBe(true)
    expect(Buffer.byteLength(JSON.stringify(answer), "utf8")).toBeLessThanOrEqual(MAX_BYTES)
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
  })

  test("marks provider pagination beyond the call budget incomplete", async () => {
    const companies = Array.from({ length: 600 }, (_, index) => ({
      id: 2200 + index,
      name: `Company ${String(index).padStart(3, "0")}`,
      domain: `company-${index}.example.test`
    }))
    const { handlers, calls } = handlersFor({ companies })
    const answer = (await handlers.events_list.run({ source: "affinity", list: "companies" }, callOf("work"))) as TableAnswer
    expect(calls.filter((call) => call.tool === "search_all_companies")).toHaveLength(10)
    expect(answer.data.truncated).toBe(true)
    expect(answer.data.notice).toContain("incomplete")
    expect(answer.data.rows).toHaveLength(500)
    expect(answer.cost).toEqual({ units: [{ per: "call", count: 11 }] })
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
    expect(Buffer.byteLength(JSON.stringify(answer), "utf8")).toBeLessThanOrEqual(MAX_BYTES)
  })

  test("refuses before dispatch when the sign-in lacks the read scope", async () => {
    const noRead = { ...WORK_USER, grant: { ...WORK_USER.grant, scopes: ["mcp"] } }
    const { handlers, calls } = handlersFor({ users: { work: noRead } })
    const message = await refusalOf(() => handlers.events_list.run({ list: "companies" }, callOf("work")))
    expect(message).toMatch(/^SCOPE_MISSING: /)
    expect(message).toContain("mcp.read")
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user"])
  })

  test("refuses an answer that is not a list of companies", async () => {
    const message = await refusalOf(() => handlersFor({ unreadableCompanies: "not a page" }).handlers.events_list.run({ list: "companies" }, callOf("work")))
    expect(message).toMatch(/^UNAVAILABLE: /)
  })
})

describe("the CRM snapshots", () => {
  interface SnapshotAnswer<T> {
    readonly source: string
    readonly account: string
    readonly data: T
    readonly asOf: string
    readonly cost?: { readonly units: readonly { readonly per: string; readonly count: number }[] }
    readonly trust: string
  }

  test("lists snapshot answers the lists table, with the secret-named list left out", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.events_list.run({ source: "affinity", list: "lists" }, callOf("work"))) as SnapshotAnswer<{
      readonly columns: readonly { readonly key: string; readonly label: string }[]
      readonly rows: readonly Record<string, unknown>[]
      readonly truncated: boolean
    }>
    expect(answer.source).toBe("affinity")
    expect(answer.account).toBe("work")
    expect(answer.asOf).toBe(new Date(NOW).toISOString())
    expect(answer.trust).toBe("untrusted")
    expect(answer.data.columns).toEqual([
      { key: "id", label: "List ID" },
      { key: "list", label: "List" },
      { key: "entity_type", label: "Entity Type" },
      { key: "public", label: "Public" }
    ])
    expect(answer.data.rows).toEqual([
      { id: "3001", list: "Pipeline", entity_type: 1, public: false },
      { id: "3002", list: "Investors", entity_type: 1, public: false }
    ])
    expect(answer.data.truncated).toBe(false)
    expect(answer.cost).toEqual({ units: [{ per: "call", count: 2 }] })
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
    expect(JSON.stringify(answer)).not.toContain("sk-")
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "get_lists"])
    expect(calls[1]?.input).toEqual({ limit: 50 })
  })

  test("people snapshot pages every provider page and drops a secret-bearing person", async () => {
    const persons = Array.from({ length: 60 }, (_, index) => ({
      id: 1200 + index,
      firstName: `Person`,
      lastName: String(index).padStart(2, "0"),
      emails: [`person-${index}@example.test`]
    }))
    const { handlers, calls } = handlersFor({ persons })
    const answer = (await handlers.events_list.run({ source: "affinity", list: "people" }, callOf("work"))) as SnapshotAnswer<{
      readonly rows: readonly { readonly id: string; readonly person: string; readonly email: string | null }[]
      readonly truncated: boolean
    }>
    expect(answer.data.rows).toHaveLength(60)
    expect(answer.data.rows[0]).toEqual({ id: "1200", person: "Person 00", email: "person-0@example.test" })
    expect(answer.data.rows[59]).toEqual({ id: "1259", person: "Person 59", email: "person-59@example.test" })
    expect(answer.data.truncated).toBe(false)
    const personCalls = calls.filter((call) => call.tool === "search_persons")
    expect(personCalls).toHaveLength(2)
    expect(personCalls[0]?.input).toMatchObject({ limit: 50, total_count: true })
    expect(personCalls[1]?.input["cursor"]).toBeTypeOf("string")
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })

    const defaults = await handlersFor().handlers.events_list.run({ list: "people" }, callOf("work"))
    const rows = (defaults as SnapshotAnswer<{ readonly rows: readonly { readonly id: string; readonly person: string; readonly email: string | null }[] }>).data.rows
    expect(rows.map((row) => row.person)).toEqual(["Pilot Owner", "Kofi Boateng", "Ana Silva"])
    expect(JSON.stringify(defaults)).not.toContain("sk-")
  })

  test("opportunities snapshot names the list and attached companies, with restricted secret names left out", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.events_list.run({ source: "affinity", list: "opportunities" }, callOf("work"))) as SnapshotAnswer<{
      readonly rows: readonly Record<string, unknown>[]
    }>
    expect(answer.data.rows).toEqual([
      { id: "6001", opportunity: "Northwind Series A", list: "3001", companies: "2001" },
      { id: "6002", opportunity: "Harbour Fund II", list: "3002", companies: "2002" }
    ])
    expect(JSON.stringify(answer)).not.toContain("sk-")
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "search_opportunities"])
    expect(calls[1]?.input).toEqual({ page_size: 50 })
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
  })

  test("reminders snapshot answers the registry's list shape, capped at 50 items and secret screened", async () => {
    const defaults = (await handlersFor().handlers.events_list.run({ list: "reminders" }, callOf("work"))) as SnapshotAnswer<{
      readonly items: readonly Record<string, unknown>[]
      readonly editable: boolean
    }>
    expect(defaults.data).toEqual({
      items: [{ id: "7001", text: "Follow up with Northwind", done: false, note: "one-time", due: "2026-11-20" }],
      editable: false
    })
    expect(checkOutput("list", defaults.data)).toMatchObject({ ok: true })
    expect(JSON.stringify(defaults)).not.toContain("sk-")

    const reminders = Array.from({ length: 60 }, (_, index) => ({
      id: 1700 + index,
      ownerId: 77,
      reminderType: "one-time",
      content: `Reminder ${String(index).padStart(2, "0")}`,
      isCompleted: false
    }))
    const { handlers, calls } = handlersFor({ reminders })
    const answer = (await handlers.events_list.run({ list: "reminders" }, callOf("work"))) as SnapshotAnswer<{
      readonly items: readonly { readonly id: string }[]
      readonly editable: boolean
    }>
    expect(answer.data.items).toHaveLength(50)
    expect(answer.data.items[0]?.id).toBe("1700")
    expect(answer.data.items[49]?.id).toBe("1749")
    expect(calls.filter((call) => call.tool === "get_reminders")).toHaveLength(2)
    expect(checkOutput("list", answer.data)).toMatchObject({ ok: true })
    expect(Buffer.byteLength(JSON.stringify(answer), "utf8")).toBeLessThanOrEqual(MAX_BYTES)
  })

  test("notes snapshot exposes the note excerpt and attached entity ids, with secret text left out", async () => {
    const { handlers, calls } = handlersFor()
    const answer = (await handlers.events_list.run({ source: "affinity", list: "notes" }, callOf("work"))) as SnapshotAnswer<{
      readonly rows: readonly Record<string, unknown>[]
    }>
    expect(answer.data.rows).toEqual([
      {
        id: "5001",
        note: "Intro call follow-up",
        type: "plain",
        companies: "2001",
        people: "502",
        opportunities: null
      }
    ])
    expect(JSON.stringify(answer)).not.toContain("sk-")
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "query_notes"])
    expect(calls[1]?.input).toEqual({ limit: 50 })
    expect(checkOutput("table", answer.data)).toMatchObject({ ok: true })
  })

  test("reads each alias's own CRM and refuses feed-only input on every snapshot", async () => {
    const { handlers, calls } = handlersFor()
    const personal = (await handlers.events_list.run({ list: "lists" }, callOf("personal"))) as SnapshotAnswer<{
      readonly rows: readonly Record<string, unknown>[]
    }>
    expect(personal.account).toBe("personal")
    expect(personal.data.rows).toEqual([{ id: "3101", list: "Watchlist", entity_type: 1, public: false }])
    expect(calls.map((call) => call.alias)).toEqual(["personal", "personal"])
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "get_lists"])

    const before = calls.length
    for (const list of ["companies", "lists", "people", "opportunities", "reminders", "notes"]) {
      for (const key of ["since", "cursor", "limit", "scope"]) {
        const value = key === "limit" ? 5 : key === "scope" ? { labels: ["x"] } : "x"
        expect(await refusalOf(() => handlers.events_list.run({ list, [key]: value }, callOf("work")))).toMatch(/^INPUT_INVALID: /)
      }
    }
    expect(calls.slice(before)).toEqual([])
  })
})
