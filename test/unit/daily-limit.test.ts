import type { AccountStorage } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { RegisterError, refusalOf } from "@we-the-rebel-alliance/plugin-contract/register"
import { describe, expect, test } from "vitest"
import { createDailyCallBudget, DEFAULT_DAILY_CALL_LIMIT, readDailyCallLimit, secondsUntilUtcMidnight, utcDayKey } from "../../src/daily-limit.ts"
import { createHandlers } from "../../src/handlers/index.ts"
import { createProvider } from "../../src/provider/index.ts"
import { fakeContext, NOW } from "../conformance/fake.ts"
import { named } from "../support/handlers.ts"
import { callOf, profiles } from "./helpers.ts"

function memoryStorage(initial: Record<string, unknown> = {}): AccountStorage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = structuredClone(initial)
  return {
    data,
    async get(key) {
      return Object.hasOwn(data, key) ? structuredClone(data[key]) : undefined
    },
    async set(key, value) {
      data[key] = structuredClone(value)
    }
  }
}

describe("readDailyCallLimit", () => {
  test("defaults to 60 and accepts integers from 11 up to 1000000", () => {
    expect(DEFAULT_DAILY_CALL_LIMIT).toBe(60)
    expect(readDailyCallLimit({})).toBe(60)
    expect(readDailyCallLimit({ dailyCallLimit: 11 })).toBe(11)
    expect(readDailyCallLimit({ dailyCallLimit: 120 })).toBe(120)
    expect(readDailyCallLimit({ dailyCallLimit: 1_000_000 })).toBe(1_000_000)
  })

  test("rejects 10 or less, fractional, string, and out-of-range values", () => {
    for (const bad of [10, 5, 2, 1, 0, -1, 11.5, "60", Number.NaN, Number.POSITIVE_INFINITY, 1_000_001, null, true]) {
      expect(() => readDailyCallLimit({ dailyCallLimit: bad })).toThrow(/OPTIONS_INVALID/)
    }
  })
})

describe("createDailyCallBudget", () => {
  test("persists counts across restart, isolates accounts, and resets at UTC midnight", async () => {
    const storage = memoryStorage()
    const day1 = Date.parse("2026-12-28T23:50:00.000Z")
    expect(utcDayKey(day1)).toBe("2026-12-28")
    expect(secondsUntilUtcMidnight(day1)).toBe(600)

    const b1 = createDailyCallBudget({ storage, limit: 3 })
    expect(await b1.tryReserve("work", 2, day1)).toEqual({ ok: true, used: 2, limit: 3, remaining: 1 })
    expect(await b1.tryReserve("work", 1, day1, 2)).toEqual({ ok: false, used: 2, limit: 3, retryAfterSec: 600 })

    // Simulated restart: fresh instance over the same storage.
    const b2 = createDailyCallBudget({ storage, limit: 3 })
    expect(await b2.used("work", day1)).toBe(2)
    expect(await b2.tryReserve("personal", 2, day1)).toEqual({ ok: true, used: 2, limit: 3, remaining: 1 })
    expect(await b2.tryReserve("work", 1, day1)).toEqual({ ok: true, used: 3, limit: 3, remaining: 0 })
    expect(await b2.tryReserve("work", 1, day1)).toEqual({ ok: false, used: 3, limit: 3, retryAfterSec: 600 })

    // Next UTC day resets cleanly.
    const day2 = Date.parse("2026-12-29T00:00:01.000Z")
    expect(await b2.used("work", day2)).toBe(0)
    expect(await b2.tryReserve("work", 1, day2)).toEqual({ ok: true, used: 1, limit: 3, remaining: 2 })
  })

  test("serializes concurrent reservations so the cap is never exceeded", async () => {
    const storage = memoryStorage()
    const budget = createDailyCallBudget({ storage, limit: 5 })
    const results = await Promise.all(Array.from({ length: 12 }, () => budget.tryReserve("work", 1, NOW)))
    expect(results.filter((r) => r.ok)).toHaveLength(5)
    expect(results.filter((r) => !r.ok)).toHaveLength(7)
    expect(await budget.used("work", NOW)).toBe(5)
  })

  test("fails closed when storage read or write fails", async () => {
    const brokenRead: AccountStorage = {
      async get() {
        throw new Error("disk error")
      },
      async set() {}
    }
    const brokenWrite: AccountStorage = {
      async get() {
        return undefined
      },
      async set() {
        throw new Error("disk full")
      }
    }
    await expect(
      createDailyCallBudget({ storage: brokenRead, limit: 10 })
        .tryReserve("work", 1, NOW)
        .catch((error) => Promise.reject(refusalOf(error)))
    ).rejects.toMatchObject({ code: "UNAVAILABLE" })
    await expect(
      createDailyCallBudget({ storage: brokenWrite, limit: 10 })
        .tryReserve("work", 1, NOW)
        .catch((error) => Promise.reject(refusalOf(error)))
    ).rejects.toMatchObject({ code: "UNAVAILABLE" })
  })

  test("events_list shares the daily budget between meetings and companies and returns RATE_LIMITED before calling Affinity", async () => {
    const storage = memoryStorage()
    const budget = createDailyCallBudget({ storage, limit: 4 })
    const fake = fakeContext({ now: NOW })
    const handlers = named(
      createHandlers({
        provider: createProvider(fake.ctx),
        hostVersion: "2.6.7",
        accountProblems: [],
        profiles: profiles(),
        dailyBudget: budget,
        now: () => NOW
      })
    )

    // Invalid input consumes 0 calls.
    await expect(handlers.events_list.run({ source: "wrong" }, callOf("work")).catch((error) => Promise.reject(refusalOf(error)))).rejects.toMatchObject({ code: "SOURCE_UNKNOWN" })
    expect(await budget.used("work", NOW)).toBe(0)

    // First meetings read uses 1 get_current_user + 1 get_meetings = 2 calls.
    await handlers.events_list.run({ source: "affinity" }, callOf("work"))
    expect(await budget.used("work", NOW)).toBe(2)

    // Shared budget: companies snapshot uses the remaining 2 calls (1 get_current_user + 1 search_all_companies).
    await handlers.events_list.run({ source: "affinity", list: "companies" }, callOf("work"))
    expect(await budget.used("work", NOW)).toBe(4)

    const callsBefore = fake.calls.length
    let refused: unknown
    try {
      await handlers.events_list.run({ source: "affinity" }, callOf("work"))
    } catch (error) {
      refused = error
    }
    expect(refused).toBeInstanceOf(RegisterError)
    const held = refusalOf(refused)
    expect(held?.code).toBe("RATE_LIMITED")
    expect(held?.retryAfterSec).toBe(secondsUntilUtcMidnight(NOW))
    expect(fake.calls.length).toBe(callsBefore)

    // Other account alias is unaffected.
    await handlers.events_list.run({ source: "affinity" }, callOf("personal"))
    expect(await budget.used("personal", NOW)).toBe(2)
  })

  test("pre-dispatch failures (aborted signal, disconnected server) consume no daily quota", async () => {
    const storage = memoryStorage()
    const budget = createDailyCallBudget({ storage, limit: 11 })
    const disconnected = fakeContext({ now: NOW, state: "needs_auth" })
    const handlers = named(
      createHandlers({
        provider: createProvider(disconnected.ctx),
        hostVersion: "2.6.7",
        accountProblems: [],
        profiles: profiles(),
        dailyBudget: budget,
        now: () => NOW
      })
    )

    // Needs sign-in fails before dispatch and consumes 0 calls.
    await expect(handlers.events_list.run({ source: "affinity" }, callOf("work")).catch((error) => Promise.reject(refusalOf(error)))).rejects.toMatchObject({
      code: "NEEDS_SIGN_IN"
    })
    expect(await budget.used("work", NOW)).toBe(0)
    expect(disconnected.calls).toHaveLength(0)

    // Aborted signal fails before dispatch and consumes 0 calls.
    const aborted = new AbortController()
    aborted.abort(new Error("cancelled"))
    await expect(handlers.events_list.run({ source: "affinity" }, { ...callOf("personal"), signal: aborted.signal })).rejects.toThrow(/cancelled/)
    expect(await budget.used("personal", NOW)).toBe(0)
    expect(disconnected.calls).toHaveLength(0)
  })
})
