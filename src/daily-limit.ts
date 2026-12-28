/**
 * Persisted UTC-day MCP call budget for Affinity's metered sources (`affinity.meetings` and `affinity.companies`).
 *
 * Both sources share Affinity's firm-wide monthly API quota, so they share one per-account counter keyed by UTC day
 * (`YYYY-MM-DD`). Counts are reserved and written to `storage` before each dispatched MCP call, serialized across
 * concurrent callers so simultaneous reads cannot exceed the limit, and survive OpenCode restarts. If storage fails to
 * read or write, the budget fails closed (`UNAVAILABLE`) rather than resetting to zero.
 */
import type { AccountStorage } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"

/** Default maximum Affinity MCP calls per account alias and UTC day across `affinity.meetings` and `affinity.companies`. */
export const DEFAULT_DAILY_CALL_LIMIT = 60

/**
 * Lower bound accepted for `options.dailyCallLimit` (covers `get_current_user` plus `MAX_CALLS = 10` pages so dense
 * slices can always halve and progress without livelocking).
 */
export const MIN_DAILY_CALL_LIMIT = 11

/** Upper bound accepted for `options.dailyCallLimit`. */
export const MAX_DAILY_CALL_LIMIT = 1_000_000

const STORAGE_KEY = "affinity:daily-calls:v1"

const isSafeAlias = (alias: string): boolean => alias !== "__proto__" && alias !== "constructor" && alias !== "prototype"

/** UTC calendar date key (`YYYY-MM-DD`) for `nowMs`. */
export function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10)
}

/** Whole seconds from `nowMs` until the next `00:00:00Z` UTC boundary (minimum `1`). */
export function secondsUntilUtcMidnight(nowMs: number): number {
  const date = new Date(nowMs)
  const nextMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1)
  return Math.max(1, Math.ceil((nextMidnight - nowMs) / 1000))
}

/**
 * Parse and validate `options.dailyCallLimit`. Returns `DEFAULT_DAILY_CALL_LIMIT` when omitted and throws
 * `OPTIONS_INVALID` on any non-integer, zero, negative, non-finite, or out-of-range value.
 */
export function readDailyCallLimit(options: Readonly<Record<string, unknown>>): number {
  const raw = options["dailyCallLimit"]
  if (raw === undefined) return DEFAULT_DAILY_CALL_LIMIT
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < MIN_DAILY_CALL_LIMIT || raw > MAX_DAILY_CALL_LIMIT) {
    throw new Error(
      `OPTIONS_INVALID: dailyCallLimit must be a whole number from ${MIN_DAILY_CALL_LIMIT} to ${MAX_DAILY_CALL_LIMIT}. Next step: fix options.dailyCallLimit in opencode.json, then reload OpenCode.`
    )
  }
  return raw
}

interface StoredBucket {
  readonly day: string
  readonly used: number
}

function readBuckets(raw: unknown): Record<string, StoredBucket> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {}
  const out: Record<string, StoredBucket> = {}
  for (const [alias, value] of Object.entries(raw)) {
    if (!isSafeAlias(alias)) continue
    if (typeof value !== "object" || value === null || Array.isArray(value)) continue
    const rec = value as { readonly day?: unknown; readonly used?: unknown }
    if (typeof rec.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rec.day)) continue
    if (typeof rec.used !== "number" || !Number.isSafeInteger(rec.used) || rec.used < 0) continue
    out[alias] = { day: rec.day, used: rec.used }
  }
  return out
}

export type ReserveResult =
  | { readonly ok: true; readonly used: number; readonly limit: number; readonly remaining: number }
  | { readonly ok: false; readonly used: number; readonly limit: number; readonly retryAfterSec: number }

/** Shared per-account UTC-day call budget. */
export interface DailyCallBudget {
  readonly limit: number
  /**
   * Atomically check that at least `minRequired` calls remain for `alias` on `nowMs`'s UTC day and, if so, reserve
   * `reserveCount` calls in storage. Returns `{ ok: false, retryAfterSec }` without writing when insufficient.
   */
  tryReserve(alias: string, reserveCount: number, nowMs: number, minRequired?: number): Promise<ReserveResult>
  /** Read current usage for `alias` on `nowMs`'s UTC day (never mutates storage). */
  used(alias: string, nowMs: number): Promise<number>
}

/** Build a `RATE_LIMITED` error naming the daily limit and UTC-midnight reset window. */
export function dailyLimitRefusal(limit: number, retryAfterSec: number): RegisterError {
  return new RegisterError(
    refusal(
      "RATE_LIMITED",
      `The daily Affinity call limit of ${limit} call${limit === 1 ? "" : "s"} for this account has been reached for today (UTC)`,
      `Wait ${retryAfterSec} second${retryAfterSec === 1 ? "" : "s"} until 00:00 UTC for the daily limit to reset, or raise options.dailyCallLimit.`,
      { retryAfterSec }
    )
  )
}

function budgetUnavailable(detail: string): RegisterError {
  return new RegisterError(
    refusal(
      "UNAVAILABLE",
      `The daily Affinity call counter could not be ${detail}`,
      "Check OpenCode plugin storage and try again; metered reads fail closed while the counter is unavailable."
    )
  )
}

/** Create a persisted daily call budget backed by `storage`, or an in-memory budget when `storage` is omitted in tests. */
export function createDailyCallBudget(options: { readonly storage?: AccountStorage | undefined; readonly limit?: number | undefined } = {}): DailyCallBudget {
  const limit = options.limit ?? DEFAULT_DAILY_CALL_LIMIT
  const storage = options.storage
  const memory = new Map<string, StoredBucket>()
  let queue: Promise<void> = Promise.resolve()

  const serialize = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task)
    queue = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }

  const readAll = async (): Promise<Record<string, StoredBucket>> => {
    if (storage === undefined) return Object.fromEntries(memory.entries())
    try {
      return readBuckets(await storage.get(STORAGE_KEY))
    } catch {
      throw budgetUnavailable("read")
    }
  }

  const writeAll = async (map: Record<string, StoredBucket>, alias: string, bucket: StoredBucket): Promise<void> => {
    if (storage === undefined) {
      memory.set(alias, bucket)
      return
    }
    try {
      map[alias] = bucket
      await storage.set(STORAGE_KEY, map)
    } catch {
      throw budgetUnavailable("saved")
    }
  }

  return {
    limit,
    tryReserve(alias, reserveCount, nowMs, minRequired = reserveCount) {
      if (!isSafeAlias(alias)) return Promise.reject(budgetUnavailable("validated"))
      return serialize(async () => {
        const day = utcDayKey(nowMs)
        const map = await readAll()
        const existing = Object.hasOwn(map, alias) ? map[alias] : undefined
        const current = existing !== undefined && existing.day === day ? existing.used : 0
        if (current + minRequired > limit) {
          return { ok: false as const, used: current, limit, retryAfterSec: secondsUntilUtcMidnight(nowMs) }
        }
        const next = current + reserveCount
        await writeAll(map, alias, { day, used: next })
        return { ok: true as const, used: next, limit, remaining: Math.max(0, limit - next) }
      })
    },
    used(alias, nowMs) {
      if (!isSafeAlias(alias)) return Promise.resolve(0)
      return serialize(async () => {
        const day = utcDayKey(nowMs)
        const map = await readAll()
        const existing = Object.hasOwn(map, alias) ? map[alias] : undefined
        return existing !== undefined && existing.day === day ? existing.used : 0
      })
    }
  }
}
