/**
 * `events_list`: the meetings the signed-in person organised, created or attended, as contract events, and the
 * companies list snapshot on the same method (contract §7).
 *
 * `affinity.meetings` lists meetings: the meeting's id, start, title and the people Affinity matched to a person record
 * (their Affinity person id and name). It carries no notes, transcript, email address, phone number or relationship
 * score: `text` is always empty, `url` is null, and `labels` is empty, because Affinity's meetings carry none of them.
 * A meeting is listed once it started an hour ago. Affinity lists every meeting the person may see, colleagues'
 * included, and promises no order within a page, so a listing reads a slice of start times whole, sorts it, and keeps a
 * meeting only when the signed-in email is its organiser's, its creator's or one of the attendees Affinity previews.
 * That address stays in memory: it is what tells the person's own meetings apart, and no answer carries it.
 *
 * Two feeds share one cursor:
 *
 * - the main feed: meetings that started after the position, oldest first;
 * - the late feed: meetings that started within the read-back but were added to Affinity after an earlier listing
 *   passed them (logged late, a calendar connected later). Listings run in generations: a generation starts at a
 *   listing's clock G and owns the meetings added in [previous G − MARGIN, G − MARGIN), so each meeting belongs to
 *   exactly one generation and is listed once. The margin covers Affinity's index lag and clock skew up to MARGIN.
 *
 * Every call counts against the firm's shared monthly API quota, so a listing makes at most MAX_CALLS calls, a hard
 * budget: when it runs out, the page ends with what it listed, `more: true`, and a cursor that carries on. A slice that
 * takes more than ATTEMPT_PAGES pages is read again at half its span, so a backfill of thousands of meetings drains over
 * several listings at a bounded cost each. A normal listing is one call: the late feed's reach and the main feed's slice
 * share one filter. The page reports its calls in `cost`.
 *
 * The listing reads back READ_BACK_DAYS, by choice, to bound the quota: an older `since` starts there with `gap`
 * `window-truncated`, and a cursor older than EXPIRE_DAYS restarts there with `gap` `expired`, once. A meeting deleted
 * before a listing reaches it is never listed, and no gap says so.
 *
 * `affinity.companies` is a snapshot: the firm's companies as the registry's `table` output, read through every
 * `search_all_companies` page up to a bounded call and byte budget. `data.truncated` says whether the snapshot is
 * complete, with a notice when it is not; its `data` is checked with the registry's own `checkOutput`, and an answer
 * that breaks the shape is refused rather than passed on.
 */

import { createHash } from "node:crypto"
import { type CursorBinding, decodeBoundCursor, encodeBoundCursor } from "@we-the-rebel-alliance/plugin-contract/cursor"
import {
  EVENTS_LIST_INPUT_SCHEMA,
  type EventsGap,
  type EventsOwner,
  eventsListResult,
  fitPage,
  makeEvent,
  PAGE_SCHEMA,
  parseEventsListInput,
  type RefusedEvent,
  type SourceEvent,
  screenEvents,
  startTime
} from "@we-the-rebel-alliance/plugin-contract/events"
import { checkOutput, TABLE_LIMITS } from "@we-the-rebel-alliance/plugin-contract/outputs"
import { type MethodCall, type MethodHandler, RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import { type DailyCallBudget, dailyLimitRefusal } from "../daily-limit.ts"
import { PACKAGE } from "../manifest.ts"
import {
  COMPANIES_LIST,
  COMPANIES_PAGE_SIZE,
  type CompanyFacts,
  type CompanyRow,
  companyRow,
  type ListFacts,
  listRow,
  type MeetingFacts,
  type NoteFacts,
  noteRow,
  type OpportunityFacts,
  opportunityRow,
  type PersonFacts,
  personRow,
  type ReminderFacts,
  readCompaniesPage,
  readListsPage,
  readMeetingsPage,
  readNotesPage,
  readOpportunitiesPage,
  readPersonsPage,
  readRemindersPage,
  reminderItem,
  SNAPSHOT_MAX_CALLS
} from "../provider/answers.ts"
import type { Provider, ProviderCallOptions, ToolResult } from "../provider/index.ts"
import { ownerOf, SOURCE } from "./probe.ts"
import { QUOTA_COST_SCHEMA, quotaCost } from "./quota.ts"
import { READ_SCOPE, requireScope, signedInUser } from "./scope.ts"
import type { VerifiedOwnerCache } from "./status.ts"

/** The most bytes of JSON one page holds: the descriptor's `maxBytes`. */
export const MAX_BYTES = 65_536

/** A meeting is listed once it started this long ago. */
export const SETTLE_MS = 3_600_000
const DAY_MS = 86_400_000
/** How far back a listing reads, by choice, to bound the quota. */
const READ_BACK_DAYS = 90
/** A cursor older than this many days restarts at READ_BACK_DAYS; the margin keeps one restart from answering twice. */
const EXPIRE_DAYS = 100
/** The index lag and clock skew the late feed absorbs: a generation owns what was added up to this long before it. */
const MARGIN_MS = 10 * 60_000
/** The most calls one listing makes, whatever it finds: the cursor carries on from where it stopped. */
const MAX_CALLS = 10
/** Pages one slice may take before it is read again at half its span. */
const ATTEMPT_PAGES = 5
/** Meetings per get_meetings page: Affinity's most. */
const PAGE_SIZE = 100
/** The main feed's first span, and the late feed's widest: the late feed asks for its whole reach at once. */
const WEEK_MS = 7 * DAY_MS
const WIDEST_MS = 128 * DAY_MS
/** The narrowest slice: one second, Affinity's filter precision. */
const NARROWEST_MS = 1000
/**
 * A position past every meeting at its start time.
 *
 * A meeting's tie-breaker is its id as the exact digit string Affinity sent, and the order is the same string comparison
 * everywhere, so a string starting above `9` sorts after every id. The sentinel is never an id: the reader accepts only
 * digits, so no meeting can carry it.
 */
const AFTER_ALL = "~"
/** A position before every id at its start time: the empty string sorts before any digit string. */
const BEFORE_ALL = ""

/** Internal sentinel thrown from `beforeDispatch` when mid-pagination hits the daily cap. */
class DailyLimitStop extends Error {}

const fail = (code: "INPUT_INVALID" | "SOURCE_UNKNOWN" | "CURSOR_INVALID" | "UNAVAILABLE" | "SCHEMA_VIOLATION", message: string, next: string) =>
  new RegisterError(refusal(code, message, next))

/** What a caller reads in an answer: the page's identity, freshly verified for this call. */
type Identity = { readonly account: string; readonly owner: EventsOwner; readonly email: string }

/** What the events handlers share: the provider and the clock. */
interface EventsParts {
  readonly provider: Provider
  /** The clock; tests fix it. */
  readonly now: () => number
  /** Optional revision-checked owner cache for `status`, never read for authorization or cursors. */
  readonly owners?: VerifiedOwnerCache | undefined
  /** Optional persisted per-account UTC-day call budget shared by both metered sources. */
  readonly dailyBudget?: DailyCallBudget | undefined
}

/**
 * The page's input: the contract's own `events_list` schema, with the one selector this method adds.
 *
 * `list` chooses the source's events feed (the default) or its companies list snapshot. Everything else, `source`,
 * `cursor`, `since`, `limit`, `scope`, and the closed object, is the shared schema, spread here rather than copied.
 */
const INPUT = {
  ...EVENTS_LIST_INPUT_SCHEMA,
  properties: {
    ...((EVENTS_LIST_INPUT_SCHEMA["properties"] ?? {}) as Record<string, unknown>),
    list: {
      type: "string",
      enum: ["events", "companies", "lists", "people", "opportunities", "reminders", "notes"],
      description: 'Read the events feed (the default), or a snapshot: "companies", "lists", "people", "opportunities", "reminders" or "notes".'
    }
  }
}

/** The snapshot answer, as the registry's `list` output inside the contract's snapshot envelope. */
const SNAPSHOT_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["source", "account", "data", "asOf", "cost", "trust"],
  properties: {
    source: { type: "string", enum: [SOURCE] },
    account: { type: "string" },
    data: { type: "object" },
    asOf: { type: "string" },
    cost: QUOTA_COST_SCHEMA,
    trust: { type: "string", enum: ["untrusted"] }
  }
} as const

/** events_list answers a page, or the snapshot. The snapshot's `data` is checked with the registry's own validator. */
const OUTPUT = { anyOf: [PAGE_SCHEMA, SNAPSHOT_OUTPUT] }

/** What a cursor is bound to: this plugin, its one source and the account. The snapshot carries no cursor. */
const bindingOf = (account: string): CursorBinding => ({ plugin: "affinity", source: SOURCE, account })

/** A 16-hex SHA-256 digest of the signed-in owner id; no raw id or label is stored in a cursor. */
const ownerDigest = (ownerId: string): string => createHash("sha256").update(ownerId, "utf8").digest("hex").slice(0, 16)
const isOwnerDigest = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{16}$/.test(value)

/**
 * (start, meeting id) as a string: the total order events are listed in, and each feed's position.
 *
 * The id is the exact string Affinity sent, never a number: two ids beyond `Number`'s safe range can collapse to one
 * number, and a tie-breaker that cannot tell them apart can repeat one and skip the other at a page boundary.
 */
interface Key {
  readonly t: number
  readonly i: string
}

type Dated = MeetingFacts & { readonly time: number }

const keyOf = (meeting: Dated): Key => ({ t: meeting.time, i: meeting.id })
const compare = (a: Key, b: Key) => {
  if (a.t !== b.t) return a.t - b.t
  return a.i < b.i ? -1 : a.i > b.i ? 1 : 0
}

/** Where a listing stands; the cursor holds all of it. */
interface State {
  /** SHA-256 digest prefix of the signed-in owner id this cursor belongs to; no raw id or label. */
  owner: string
  /** The main feed's position: the last meeting listed, or the end of the last slice read. */
  pos: Key
  /** The late feed's generation: its start G (the listing's clock) and the previous generation's, W. */
  g: number
  w: number
  /** The generation's reach ends at the main position when it started, and has read up to `lp`. */
  le: Key
  lp: Key
  /** The span the next late and main slices take. */
  zl: number
  zm: number
}

const cursorInvalid = (message = "The cursor was not issued by events_list for this account and source") =>
  fail("CURSOR_INVALID", message, "Pass a cursor from a previous result for the same account, or start again with since.")

const whole = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value)
/** Whether a cursor's tie-breaker is one this listing writes: a digit id, or one of its two sentinels. */
const keyId = (value: unknown): value is string => typeof value === "string" && (value === BEFORE_ALL || value === AFTER_ALL || /^[0-9]+$/.test(value))
const pair = (value: unknown): Key | undefined => (Array.isArray(value) && value.length === 2 && whole(value[0]) && keyId(value[1]) ? { t: value[0], i: value[1] } : undefined)
const span = (value: unknown): value is number => whole(value) && value >= NARROWEST_MS && value <= WIDEST_MS

/** The state a cursor holds for `account`; anything that is not this source's bound cursor is CURSOR_INVALID. */
function stateOf(cursor: string, account: string): State {
  const decoded = decodeBoundCursor(bindingOf(account), cursor)
  if (!decoded.ok) throw cursorInvalid()
  const { state } = decoded
  const owner = state["o"]
  const pos = pair([state["t"], state["i"]])
  const [le, lp] = [pair(state["e"]), pair(state["p"])]
  const [g, w, zl, zm] = [state["g"], state["w"], state["x"], state["y"]]
  if (state["l"] !== "meetings" || !isOwnerDigest(owner) || !pos || !le || !lp || !whole(g) || !whole(w) || !span(zl) || !span(zm)) throw cursorInvalid()
  return { owner, pos, g, w, le, lp, zl, zm }
}

const encodeState = (account: string, state: State) =>
  encodeBoundCursor(bindingOf(account), {
    l: "meetings",
    o: state.owner,
    t: state.pos.t,
    i: state.pos.i,
    g: state.g,
    w: state.w,
    e: [state.le.t, state.le.i],
    p: [state.lp.t, state.lp.i],
    x: state.zl,
    y: state.zm
  })

/** A fresh listing from `start`: no late reach yet, since nothing was listed before it. */
const fresh = (start: number, now: number, owner: string): State => ({
  owner,
  pos: { t: start, i: BEFORE_ALL },
  g: now,
  w: now,
  le: { t: start, i: BEFORE_ALL },
  lp: { t: start, i: BEFORE_ALL },
  zl: WIDEST_MS,
  zm: WEEK_MS
})

/** Seconds are as fine as Affinity's filter takes; a slice is widened to whole seconds and narrowed again here. */
const isoFloor = (time: number) => new Date(Math.floor(time / 1000) * 1000).toISOString().replace(".000Z", "Z")
const isoCeil = (time: number) => new Date(Math.ceil(time / 1000) * 1000).toISOString().replace(".000Z", "Z")

/** A listing's reads: the account, the calls made so far, and the signed-in email meetings are matched on. */
interface Listing {
  readonly account: string
  readonly email: string
  calls: number
  succeededPages: number
  dailyLimited: boolean
}

/** True when the signed-in person organised, created or attended the meeting, as far as Affinity's preview shows. */
const isOwn = (listing: Listing, meeting: MeetingFacts) => meeting.emails.has(listing.email)

/** A slice of start times, (from, to], and for the late feed the earliest `createdAt` it asks for. */
interface Slice {
  readonly from: Key
  readonly to: Key
  readonly addedFrom?: number
}

const clause = (slice: Slice) =>
  `startTime>=${isoFloor(slice.from.t)} & startTime<=${isoCeil(slice.to.t)}${slice.addedFrom === undefined ? "" : ` & createdAt>=${isoFloor(slice.addedFrom)}`}`

/**
 * Every dated meeting of one or two slices (one filter, joined by `|`), from every page of `get_meetings`, or undefined
 * when they take more than `pages` pages.
 */
async function readSlices(
  provider: Provider,
  listing: Listing,
  slices: readonly Slice[],
  pages: number,
  call: MethodCall,
  budget: { readonly dailyBudget?: DailyCallBudget | undefined; readonly now: number }
): Promise<Dated[] | undefined> {
  const filter = slices.length === 1 ? clause(slices[0]!) : slices.map((slice) => `(${clause(slice)})`).join(" | ")
  const found: Dated[] = []
  let cursor: string | undefined
  for (let page = 0; ; page++) {
    if (page >= pages) return undefined
    const dailyBudget = budget.dailyBudget
    let result: ToolResult
    try {
      result = await provider.call(
        listing.account,
        "get_meetings",
        { filter_expr: filter, limit: PAGE_SIZE, ...(cursor === undefined ? {} : { cursor }) },
        call,
        dailyBudget === undefined
          ? undefined
          : {
              beforeDispatch: async () => {
                const reserved = await dailyBudget.tryReserve(listing.account, 1, budget.now)
                if (!reserved.ok) {
                  if (listing.succeededPages === 0 && page === 0) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
                  throw new DailyLimitStop()
                }
              }
            }
      )
    } catch (error) {
      if (error instanceof DailyLimitStop) {
        listing.dailyLimited = true
        return undefined
      }
      throw error
    }
    listing.calls++
    listing.succeededPages++
    const read = readMeetingsPage(result)
    if (read === undefined) {
      throw fail("UNAVAILABLE", "Affinity's get_meetings answered in a shape this plugin does not read", "Try again; if it keeps failing, report it with the plugin's version.")
    }
    for (const meeting of read.meetings) if (meeting.time !== undefined) found.push(meeting as Dated)
    if (read.next === undefined || read.next === cursor) return found
    cursor = read.next
  }
}

const inSlice = (meeting: Dated, slice: Slice) => compare(keyOf(meeting), slice.from) > 0 && compare(keyOf(meeting), slice.to) <= 0

const actorsOf = (meeting: MeetingFacts) =>
  meeting.people.map((person) => ({ role: person.role, id: `affinity:person/${person.id}`, ...(person.name ? { name: person.name } : {}) }))

/** A meeting id as an exact number when it is a safe positive integer, else its exact digit string. */
function idValue(id: string): number | string {
  const value = Number(id)
  return Number.isSafeInteger(value) && value > 0 && String(value) === id ? value : id
}

function toEvent(account: string, meeting: Dated): SourceEvent {
  return makeEvent({
    source: SOURCE,
    account,
    external_id: meeting.id,
    kind: "meeting",
    occurred_at: meeting.time,
    thread: null,
    actors: actorsOf(meeting),
    title: meeting.title ?? "",
    text: "",
    url: null,
    labels: [],
    ids: { meeting_id: idValue(meeting.id) }
  })
}

/**
 * The identity of one alias, verified freshly for this call. No alias cache is reused: a reauthentication, account
 * switch or scope change must be observed before any meeting or company read is dispatched.
 */
async function identityOf(parts: EventsParts, account: string, call: MethodCall, options?: ProviderCallOptions): Promise<{ readonly identity: Identity; readonly calls: number }> {
  const started = await parts.owners?.begin(account)
  const user = await signedInUser(parts.provider, account, call, options)
  const owner = ownerOf(user)
  if (started !== undefined) await parts.owners?.record(account, owner, started)
  requireScope(user, READ_SCOPE, account)
  return { identity: { account, owner, email: user.email }, calls: 1 }
}

/**
 * One page of events for the account the call resolves to. The input and the cursor are checked before any read.
 */
async function listEvents(parts: EventsParts, input: Readonly<Record<string, unknown>>, call: MethodCall): Promise<unknown> {
  const parsed = parseEventsListInput(input)
  if (!parsed.ok) throw fail("INPUT_INVALID", `The events_list input is invalid: ${parsed.problems.join("; ")}`, "Pass only source, since, cursor and limit.")
  const request = parsed.value
  if (request.source !== undefined && request.source !== SOURCE) throw fail("SOURCE_UNKNOWN", "This plugin lists one source, affinity", 'Leave source out, or pass "affinity".')
  const account = call.account
  const now = parts.now()
  // The cursor carries the filter: its position is the last (start, id) this read listed, so a continuation resumes
  // strictly after it and never restarts at `since`. A caller's `since` on a cursor call is ignored, as the contract says.
  const given = request.cursor === undefined ? undefined : stateOf(request.cursor, account)

  const dailyBudget = parts.dailyBudget
  const read = await identityOf(
    parts,
    account,
    call,
    dailyBudget === undefined
      ? undefined
      : {
          beforeDispatch: async () => {
            const reserved = await dailyBudget.tryReserve(account, 1, now, 2)
            if (!reserved.ok) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
          }
        }
  )
  const identity = read.identity
  const currentOwner = ownerDigest(identity.owner.id)
  if (given !== undefined && given.owner !== currentOwner) {
    throw cursorInvalid("The cursor was issued for a different signed-in identity under this account")
  }

  // Where this listing starts: the cursor's state, or since; never before the read-back, and a page that starts at the
  // read-back instead says so with a gap, once.
  const horizon = now - READ_BACK_DAYS * DAY_MS
  let state: State
  let gap: EventsGap | undefined
  if (given !== undefined && given.pos.t < now - EXPIRE_DAYS * DAY_MS) {
    state = fresh(horizon, now, currentOwner)
    gap = { reason: "expired", since: new Date(horizon).toISOString() }
  } else if (given !== undefined) {
    state = { ...given }
    // A finished generation hands over: the next one reaches over the whole read-back, up to the main position, for
    // what was added since the last one started.
    if (compare(state.lp, state.le) >= 0) state = { ...state, w: state.g, g: now, le: state.pos, lp: { t: horizon, i: BEFORE_ALL } }
  } else {
    const start = startTime(request, now)
    state = fresh(Math.max(start, horizon), now, currentOwner)
    if (start < horizon) gap = { reason: "window-truncated", since: new Date(horizon).toISOString() }
  }
  const end = now - SETTLE_MS
  // A meeting added at or after `owned` belongs to the next generation; the late feed asks from `addedFrom`.
  const owned = state.g - MARGIN_MS
  const addedFrom = state.w - MARGIN_MS
  const listing: Listing = { account, email: identity.email, calls: 0, succeededPages: 0, dailyLimited: false }
  const page: SourceEvent[] = []
  const refused: RefusedEvent[] = []
  let stopped = false
  let joined = true

  const latePending = () => compare(state.lp, state.le) < 0
  const mainPending = () => state.pos.t < end
  const lateSlice = (): Slice => {
    const to = Math.min(state.lp.t + state.zl, state.le.t)
    return { from: state.lp, to: to >= state.le.t ? state.le : { t: to, i: AFTER_ALL }, addedFrom }
  }
  const mainSlice = (): Slice => ({ from: state.pos, to: { t: Math.min(state.pos.t + state.zm, end), i: AFTER_ALL } })

  /**
   * Lists a slice's candidates, sorted, as far as the page holds them; moves the feed's position past what it listed,
   * or past the whole slice. Returns false when the page is full.
   */
  const take = (candidates: Dated[], slice: Slice, move: (key: Key) => void): boolean => {
    const sorted = candidates.sort((a, b) => compare(keyOf(a), keyOf(b)))
    const screened = screenEvents(sorted.map((meeting) => toEvent(account, meeting)))
    const fits = Math.max(0, fitPage([...page, ...screened.events], request.limit, MAX_BYTES) - page.length)
    if (fits >= screened.events.length) {
      page.push(...screened.events)
      refused.push(...screened.refused)
      move(slice.to)
      return true
    }
    // The page is full: the feed stops after the last meeting listed, and a refused one before it is passed too.
    const keyById = new Map(sorted.map((meeting) => [meeting.id, keyOf(meeting)]))
    const firstLeft = keyById.get(screened.events[fits]!.external_id)!
    page.push(...screened.events.slice(0, fits))
    refused.push(...screened.refused.filter((entry) => compare(keyById.get(entry.external_id)!, firstLeft) < 0))
    const passed = sorted.filter((meeting) => compare(keyOf(meeting), firstLeft) < 0).at(-1)
    if (passed !== undefined) move(keyOf(passed))
    return false
  }

  while (!stopped && listing.calls < MAX_CALLS && page.length < request.limit && (latePending() || mainPending())) {
    call.signal.throwIfAborted()
    const left = MAX_CALLS - listing.calls
    // A main slice narrowed to one second goes first, with the whole budget.
    const late = latePending() && !(mainPending() && state.zm <= NARROWEST_MS) ? lateSlice() : undefined
    // The late reach shares its call with the main feed's slice while it is read whole at its widest: a normal listing
    // is one call. After a backfill it is read apart until its span has grown back.
    const main = (late === undefined || (late.to === state.le && joined && state.zl >= WIDEST_MS && state.zm >= WEEK_MS)) && mainPending() ? mainSlice() : undefined
    const slices = [late, main].filter((slice): slice is Slice => slice !== undefined)
    const narrowest = slices.length === 1 && slices[0]!.to.t - slices[0]!.from.t <= NARROWEST_MS
    const pages = narrowest ? left : Math.min(ATTEMPT_PAGES, left)
    const meetings = await readSlices(parts.provider, listing, slices, pages, call, { dailyBudget: parts.dailyBudget, now })
    if (meetings === undefined) {
      if (listing.dailyLimited) break
      // Out of budget before the slice was read whole: the next listing tries it again.
      if (pages < ATTEMPT_PAGES && !narrowest) break
      if (narrowest) {
        if (pages < MAX_CALLS) break
        throw fail(
          "UNAVAILABLE",
          `Affinity lists more than ${MAX_CALLS * PAGE_SIZE} meetings that start in one second, which events_list cannot read whole`,
          "Call events_list again later with the same cursor."
        )
      }
      // Too many meetings in the slice: read the feeds apart (the main feed narrower), then a slice at half its span.
      if (slices.length === 2) {
        joined = false
        state.zm = Math.max(NARROWEST_MS, Math.floor(state.zm / 2))
      } else if (late !== undefined) state.zl = Math.max(NARROWEST_MS, Math.floor(state.zl / 2))
      else state.zm = Math.max(NARROWEST_MS, Math.floor(state.zm / 2))
      continue
    }
    const roomy = meetings.length <= PAGE_SIZE * 2
    if (late !== undefined) {
      const candidates = meetings.filter(
        (meeting) => inSlice(meeting, late) && isOwn(listing, meeting) && meeting.created !== undefined && meeting.created >= addedFrom && meeting.created < owned
      )
      stopped = !take(candidates, late, (key) => (state.lp = key))
      if (roomy && slices.length === 1) state.zl = Math.min(WIDEST_MS, state.zl * 2)
    }
    if (main !== undefined && !stopped) {
      // A meeting added in this generation's margin is left to the next generation's late feed.
      const candidates = meetings.filter(
        (meeting) => inSlice(meeting, main) && meeting.time <= end && isOwn(listing, meeting) && (meeting.created === undefined || meeting.created < owned)
      )
      stopped = !take(candidates, main, (key) => (state.pos = key))
      if (roomy) state.zm = Math.min(WIDEST_MS, state.zm * 2)
    }
  }

  const more = stopped || listing.dailyLimited || latePending() || mainPending()
  return eventsListResult({ source: SOURCE, account, owner: identity.owner }, page, encodeState(account, state), more, {
    refused,
    ...(gap === undefined ? {} : { gap }),
    cost: quotaCost(listing.calls + read.calls),
    plugin: PACKAGE,
    asOf: new Date(now).toISOString()
  })
}

/** The companies table snapshot's shape: three display columns and rows of scalar cells. */
const COMPANIES_COLUMNS = [
  { key: "id", label: "Company ID" },
  { key: "company", label: "Company" },
  { key: "domain", label: "Domain" }
] as const

/** The snapshot answer with its notice, and whether the rows had to be cut to keep the byte budget. */
function snapshotData(rows: readonly CompanyRow[], truncated: boolean, totalCount: number | undefined): { readonly data: Record<string, unknown>; readonly truncated: boolean } {
  const notice = !truncated
    ? undefined
    : totalCount !== undefined && totalCount > rows.length
      ? `Showing ${rows.length} of ${totalCount} companies; the snapshot is incomplete.`
      : `Showing the first ${rows.length} companies; the snapshot is incomplete.`
  return {
    truncated,
    data: { columns: COMPANIES_COLUMNS, rows: [...rows], truncated, ...(notice === undefined ? {} : { notice }) }
  }
}

/**
 * The companies list snapshot: the firm's companies as the registry's `table` output, read through every provider
 * page up to SNAPSHOT_MAX_CALLS and the snapshot's byte budget. `truncated` is true when provider pagination
 * remains, a page carries an unreadable next cursor, or the row or byte limit cuts the table; a notice names the
 * incomplete read. Not editable. A company whose name or domain holds a secret is left out.
 */
async function companiesSnapshot(parts: EventsParts, input: Readonly<Record<string, unknown>>, call: MethodCall): Promise<unknown> {
  if (input["list"] !== COMPANIES_LIST)
    throw fail("SOURCE_UNKNOWN", `A list read names "${COMPANIES_LIST}", not "${String(input["list"] ?? "")}"`, `Pass "list" as "${COMPANIES_LIST}".`)
  if (input["source"] !== undefined && input["source"] !== SOURCE) throw fail("SOURCE_UNKNOWN", "This plugin reads one source, affinity", 'Leave source out, or pass "affinity".')
  for (const key of ["since", "cursor", "limit", "scope"]) {
    if (input[key] !== undefined) throw fail("INPUT_INVALID", `A list snapshot does not take ${key}`, "Pass source and list only.")
  }
  const now = parts.now()
  const dailyBudget = parts.dailyBudget
  const read = await identityOf(
    parts,
    call.account,
    call,
    dailyBudget === undefined
      ? undefined
      : {
          beforeDispatch: async () => {
            const reserved = await dailyBudget.tryReserve(call.account, 1, now, 2)
            if (!reserved.ok) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
          }
        }
  )
  const companies: CompanyFacts[] = []
  let cursor: string | undefined
  let calls = 0
  let truncated = false
  let totalCount: number | undefined
  for (let pageIndex = 0; pageIndex < SNAPSHOT_MAX_CALLS; pageIndex++) {
    let result: ToolResult
    try {
      result = await parts.provider.call(
        call.account,
        "search_all_companies",
        { limit: COMPANIES_PAGE_SIZE, total_count: true, ...(cursor === undefined ? {} : { cursor }) },
        call,
        dailyBudget === undefined
          ? undefined
          : {
              beforeDispatch: async () => {
                const reserved = await dailyBudget.tryReserve(call.account, 1, now)
                if (!reserved.ok) {
                  if (pageIndex === 0) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
                  throw new DailyLimitStop()
                }
              }
            }
      )
    } catch (error) {
      if (error instanceof DailyLimitStop) {
        truncated = true
        break
      }
      throw error
    }
    calls++
    const page = readCompaniesPage(result)
    if (page === undefined)
      throw fail("UNAVAILABLE", "Affinity's search_all_companies did not answer with a list of companies", "Try again; if it keeps failing, check the plugin's status.")
    companies.push(...page.companies)
    if (page.totalCount !== undefined) totalCount = page.totalCount
    if (!page.hasMore) break
    if (page.next === undefined || page.next === cursor) {
      truncated = true
      break
    }
    cursor = page.next
    if (pageIndex === SNAPSHOT_MAX_CALLS - 1) truncated = true
  }

  const rows: CompanyRow[] = []
  const seen = new Set<string>()
  for (const company of companies) {
    if (seen.has(company.id)) continue
    const row = companyRow(company)
    if (row === undefined) continue
    if (rows.length >= TABLE_LIMITS.rows) {
      truncated = true
      break
    }
    seen.add(company.id)
    rows.push(row)
  }

  const asOf = new Date(parts.now()).toISOString()
  const cost = quotaCost(read.calls + calls)
  let kept = rows.length
  let data: Record<string, unknown> = {}
  let answer: Record<string, unknown> = {}
  for (;;) {
    const built = snapshotData(rows.slice(0, kept), truncated || kept < rows.length, totalCount)
    data = built.data
    answer = { source: SOURCE, account: call.account, data, asOf, cost, trust: "untrusted" as const }
    if (Buffer.byteLength(JSON.stringify(answer), "utf8") <= MAX_BYTES) break
    if (kept === 0) throw fail("UNAVAILABLE", "the companies snapshot cannot fit inside its byte budget", "Report it to the plugin's maintainers.")
    kept--
  }
  const checked = checkOutput("table", data)
  if (!checked.ok) {
    throw fail(
      "SCHEMA_VIOLATION",
      `the companies table does not keep the contract's table shape: ${checked.problems.slice(0, 3).join("; ")}`,
      "Report it to the plugin's maintainers."
    )
  }
  return answer
}

/** The snapshot lists this one metered method serves, beside the meetings events feed. */
const SNAPSHOT_LISTS = ["companies", "lists", "people", "opportunities", "reminders", "notes"] as const
type SnapshotList = (typeof SNAPSHOT_LISTS)[number]

const LIST_COLUMNS = [
  { key: "id", label: "List ID" },
  { key: "list", label: "List" },
  { key: "entity_type", label: "Entity Type" },
  { key: "public", label: "Public" }
] as const

const PERSON_COLUMNS = [
  { key: "id", label: "Person ID" },
  { key: "person", label: "Person" },
  { key: "email", label: "Email" }
] as const

const OPPORTUNITY_COLUMNS = [
  { key: "id", label: "Opportunity ID" },
  { key: "opportunity", label: "Opportunity" },
  { key: "list", label: "List ID" },
  { key: "companies", label: "Companies" }
] as const

const NOTE_COLUMNS = [
  { key: "id", label: "Note ID" },
  { key: "note", label: "Note" },
  { key: "type", label: "Type" },
  { key: "companies", label: "Companies" },
  { key: "people", label: "People" },
  { key: "opportunities", label: "Opportunities" }
] as const

interface TableSpec<T> {
  readonly list: SnapshotList
  readonly tool: string
  readonly noun: { readonly singular: string; readonly plural: string }
  readonly columns: readonly { readonly key: string; readonly label: string }[]
  readonly request: (cursor: string | undefined) => Record<string, unknown>
  readonly readPage: (result: ToolResult) => { readonly items: readonly T[]; readonly next?: string; readonly hasMore: boolean; readonly totalCount?: number } | undefined
  readonly row: (item: T) => Record<string, unknown> | undefined
  readonly unreadable: string
}

/** Validate a snapshot's input: one declared list, the one source, and no feed-only keys. */
function checkSnapshotInput(input: Readonly<Record<string, unknown>>, list: SnapshotList): void {
  if (input["list"] !== list) throw fail("SOURCE_UNKNOWN", `A list read names "${list}", not "${String(input["list"] ?? "")}"`, `Pass "list" as "${list}".`)
  if (input["source"] !== undefined && input["source"] !== SOURCE) throw fail("SOURCE_UNKNOWN", "This plugin reads one source, affinity", 'Leave source out, or pass "affinity".')
  for (const key of ["since", "cursor", "limit", "scope"]) {
    if (input[key] !== undefined) throw fail("INPUT_INVALID", `A list snapshot does not take ${key}`, "Pass source and list only.")
  }
}

/** The table snapshot's answer and whether rows were cut to fit the byte budget. */
function tableData(
  columns: readonly { readonly key: string; readonly label: string }[],
  rows: readonly Record<string, unknown>[],
  truncated: boolean,
  totalCount: number | undefined,
  noun: { readonly singular: string; readonly plural: string }
): Record<string, unknown> {
  const notice = !truncated
    ? undefined
    : totalCount !== undefined && totalCount > rows.length
      ? `Showing ${rows.length} of ${totalCount} ${noun.plural}; the snapshot is incomplete.`
      : `Showing the first ${rows.length} ${noun.plural}; the snapshot is incomplete.`
  return { columns, rows: [...rows], truncated, ...(notice === undefined ? {} : { notice }) }
}

/** Fresh verified identity, daily-call reservation and shared snapshot read loop input. */
async function snapshotIdentity(parts: EventsParts, call: MethodCall, now: number): Promise<{ readonly calls: number }> {
  const dailyBudget = parts.dailyBudget
  const read = await identityOf(
    parts,
    call.account,
    call,
    dailyBudget === undefined
      ? undefined
      : {
          beforeDispatch: async () => {
            const reserved = await dailyBudget.tryReserve(call.account, 1, now, 2)
            if (!reserved.ok) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
          }
        }
  )
  return { calls: read.calls }
}

/**
 * A metered table snapshot: one verified sign-in, then bounded provider pages through one declared list tool. Rows
 * drop secret-bearing values, the table keeps at most TABLE_LIMITS.rows, and the answer is shortened until it fits
 * MAX_BYTES; `truncated` and a notice name any incomplete read.
 */
async function tableSnapshot<T>(parts: EventsParts, call: MethodCall, spec: TableSpec<T>): Promise<unknown> {
  const now = parts.now()
  const dailyBudget = parts.dailyBudget
  const read = await snapshotIdentity(parts, call, now)
  const items: T[] = []
  let cursor: string | undefined
  let calls = 0
  let truncated = false
  let totalCount: number | undefined
  for (let pageIndex = 0; pageIndex < SNAPSHOT_MAX_CALLS; pageIndex++) {
    let result: ToolResult
    try {
      result = await parts.provider.call(
        call.account,
        spec.tool,
        spec.request(cursor),
        call,
        dailyBudget === undefined
          ? undefined
          : {
              beforeDispatch: async () => {
                const reserved = await dailyBudget.tryReserve(call.account, 1, now)
                if (!reserved.ok) {
                  if (pageIndex === 0) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
                  throw new DailyLimitStop()
                }
              }
            }
      )
    } catch (error) {
      if (error instanceof DailyLimitStop) {
        truncated = true
        break
      }
      throw error
    }
    calls++
    const page = spec.readPage(result)
    if (page === undefined) throw fail("UNAVAILABLE", spec.unreadable, "Try again; if it keeps failing, check the plugin's status.")
    items.push(...page.items)
    if (page.totalCount !== undefined) totalCount = page.totalCount
    if (!page.hasMore) break
    if (page.next === undefined || page.next === cursor) {
      truncated = true
      break
    }
    cursor = page.next
    if (pageIndex === SNAPSHOT_MAX_CALLS - 1) truncated = true
  }

  const rows: Record<string, unknown>[] = []
  const seen = new Set<string>()
  for (const item of items) {
    const row = spec.row(item)
    if (row === undefined) continue
    const id = typeof row["id"] === "string" ? row["id"] : undefined
    if (id === undefined || seen.has(id)) continue
    if (rows.length >= TABLE_LIMITS.rows) {
      truncated = true
      break
    }
    seen.add(id)
    rows.push(row)
  }

  const asOf = new Date(parts.now()).toISOString()
  const cost = quotaCost(read.calls + calls)
  let kept = rows.length
  let data: Record<string, unknown> = {}
  let answer: Record<string, unknown> = {}
  for (;;) {
    data = tableData(spec.columns, rows.slice(0, kept), truncated || kept < rows.length, totalCount, spec.noun)
    answer = { source: SOURCE, account: call.account, data, asOf, cost, trust: "untrusted" as const }
    if (Buffer.byteLength(JSON.stringify(answer), "utf8") <= MAX_BYTES) break
    if (kept === 0) throw fail("UNAVAILABLE", `the ${spec.list} snapshot cannot fit inside its byte budget`, "Report it to the plugin's maintainers.")
    kept--
  }
  const checked = checkOutput("table", data)
  if (!checked.ok) {
    throw fail(
      "SCHEMA_VIOLATION",
      `the ${spec.list} table does not keep the contract's table shape: ${checked.problems.slice(0, 3).join("; ")}`,
      "Report it to the plugin's maintainers."
    )
  }
  return answer
}

/** The reminders list snapshot: at most 50 screened reminder items, shortened from the end until it fits MAX_BYTES. */
async function remindersSnapshot(parts: EventsParts, call: MethodCall): Promise<unknown> {
  const now = parts.now()
  const dailyBudget = parts.dailyBudget
  const read = await snapshotIdentity(parts, call, now)
  const reminders: ReminderFacts[] = []
  let cursor: string | undefined
  let calls = 0
  for (let pageIndex = 0; pageIndex < SNAPSHOT_MAX_CALLS; pageIndex++) {
    let result: ToolResult
    try {
      result = await parts.provider.call(
        call.account,
        "get_reminders",
        { page_size: 50, ...(cursor === undefined ? {} : { page_token: cursor }) },
        call,
        dailyBudget === undefined
          ? undefined
          : {
              beforeDispatch: async () => {
                const reserved = await dailyBudget.tryReserve(call.account, 1, now)
                if (!reserved.ok) {
                  if (pageIndex === 0) throw dailyLimitRefusal(reserved.limit, reserved.retryAfterSec)
                  throw new DailyLimitStop()
                }
              }
            }
      )
    } catch (error) {
      if (error instanceof DailyLimitStop) break
      throw error
    }
    calls++
    const page = readRemindersPage(result)
    if (page === undefined)
      throw fail("UNAVAILABLE", "Affinity's get_reminders did not answer with a list of reminders", "Try again; if it keeps failing, check the plugin's status.")
    reminders.push(...page.reminders)
    if (!page.hasMore || page.next === undefined || page.next === cursor) break
    cursor = page.next
  }

  const items: Record<string, unknown>[] = []
  const seen = new Set<string>()
  for (const reminder of reminders) {
    if (items.length >= 50) break
    const item = reminderItem(reminder)
    if (item === undefined || seen.has(item.id)) continue
    seen.add(item.id)
    items.push({ ...item })
  }
  const asOf = new Date(parts.now()).toISOString()
  const cost = quotaCost(read.calls + calls)
  let kept = items.length
  let data: Record<string, unknown> = {}
  let answer: Record<string, unknown> = {}
  for (;;) {
    data = { items: items.slice(0, kept), editable: false }
    answer = { source: SOURCE, account: call.account, data, asOf, cost, trust: "untrusted" as const }
    if (Buffer.byteLength(JSON.stringify(answer), "utf8") <= MAX_BYTES) break
    if (kept === 0) throw fail("UNAVAILABLE", "the reminders snapshot cannot fit inside its byte budget", "Report it to the plugin's maintainers.")
    kept--
  }
  const checked = checkOutput("list", data)
  if (!checked.ok) {
    throw fail(
      "SCHEMA_VIOLATION",
      `the reminders list does not keep the contract's list shape: ${checked.problems.slice(0, 3).join("; ")}`,
      "Report it to the plugin's maintainers."
    )
  }
  return answer
}

/** One of the non-company snapshot lists. */
async function listSnapshot(parts: EventsParts, input: Readonly<Record<string, unknown>>, call: MethodCall, list: SnapshotList): Promise<unknown> {
  checkSnapshotInput(input, list)
  switch (list) {
    case "lists":
      return tableSnapshot(parts, call, {
        list: "lists",
        tool: "get_lists",
        noun: { singular: "list", plural: "lists" },
        columns: LIST_COLUMNS,
        request: (cursor) => ({ limit: 50, ...(cursor === undefined ? {} : { cursor }) }),
        readPage: (result) => {
          const page = readListsPage(result)
          return page === undefined ? undefined : { ...page, items: page.lists }
        },
        row: (item: ListFacts) => listRow(item),
        unreadable: "Affinity's get_lists did not answer with a list of lists"
      } as TableSpec<ListFacts>)
    case "people":
      return tableSnapshot(parts, call, {
        list: "people",
        tool: "search_persons",
        noun: { singular: "person", plural: "people" },
        columns: PERSON_COLUMNS,
        request: (cursor) => ({ limit: 50, total_count: true, ...(cursor === undefined ? {} : { cursor }) }),
        readPage: (result) => {
          const page = readPersonsPage(result)
          return page === undefined ? undefined : { ...page, items: page.persons }
        },
        row: (item: PersonFacts) => personRow(item),
        unreadable: "Affinity's search_persons did not answer with a list of people"
      } as TableSpec<PersonFacts>)
    case "opportunities":
      return tableSnapshot(parts, call, {
        list: "opportunities",
        tool: "search_opportunities",
        noun: { singular: "opportunity", plural: "opportunities" },
        columns: OPPORTUNITY_COLUMNS,
        request: (cursor) => ({ page_size: 50, ...(cursor === undefined ? {} : { page_token: cursor }) }),
        readPage: (result) => {
          const page = readOpportunitiesPage(result)
          return page === undefined ? undefined : { ...page, items: page.opportunities }
        },
        row: (item: OpportunityFacts) => opportunityRow(item),
        unreadable: "Affinity's search_opportunities did not answer with a list of opportunities"
      } as TableSpec<OpportunityFacts>)
    case "notes":
      return tableSnapshot(parts, call, {
        list: "notes",
        tool: "query_notes",
        noun: { singular: "note", plural: "notes" },
        columns: NOTE_COLUMNS,
        request: (cursor) => ({ limit: 50, ...(cursor === undefined ? {} : { cursor }) }),
        readPage: (result) => {
          const page = readNotesPage(result)
          return page === undefined ? undefined : { ...page, items: page.notes }
        },
        row: (item: NoteFacts) => noteRow(item),
        unreadable: "Affinity's query_notes did not answer with a list of notes"
      } as TableSpec<NoteFacts>)
    case "reminders":
      return remindersSnapshot(parts, call)
    default:
      throw fail("SOURCE_UNKNOWN", `A list read names "${String(list)}", which this plugin does not have`, `Pass "list" as one of ${SNAPSHOT_LISTS.join(", ")}.`)
  }
}

/** The `events_list` handler. */
export function eventsHandler(parts: EventsParts): MethodHandler {
  return {
    description:
      "List the signed-in person's Affinity meetings oldest first, or a snapshot with list: companies, lists, people, opportunities, reminders or notes. Each call uses the Affinity API quota.",
    input: INPUT,
    output: OUTPUT,
    async run(input, call) {
      const list = input["list"]
      if (list === COMPANIES_LIST) return companiesSnapshot(parts, input, call)
      if (typeof list === "string" && list !== "events") {
        if (!(SNAPSHOT_LISTS as readonly string[]).includes(list)) {
          throw fail(
            "SOURCE_UNKNOWN",
            `A list read names "${String(list)}", which this plugin does not have`,
            `Pass "list" as one of ${SNAPSHOT_LISTS.join(", ")}, or leave it out for the events feed.`
          )
        }
        return listSnapshot(parts, input, call, list as SnapshotList)
      }
      const { list: _list, ...rest } = input
      return listEvents(parts, rest, call)
    }
  }
}
