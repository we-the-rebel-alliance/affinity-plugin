/**
 * Quota metering declarations under the contract's read policy: Affinity's shared monthly API quota is measured in MCP
 * calls, not US dollars. Both sources are `metered` with no price units (unit price unknown), never a zero dollar
 * placeholder. The read policy refuses unbounded or unconvertible paid reads and keeps a free source working; neither
 * plugin source is free because every Affinity call consumes the firm's quota.
 */
import { checkManifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { compileReadPolicySource, verifyReadUsage } from "@we-the-rebel-alliance/plugin-contract/read-policy"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"

describe("the quota metering declaration", () => {
  test("declares both sources metered with unknown unit price, with no USD figure or zero placeholder", () => {
    expect(manifest.sources).toHaveLength(2)
    for (const source of manifest.sources) {
      expect(source.cost, source.id).toEqual({ class: "metered" })
      expect(source.cost, source.id).not.toHaveProperty("units")
      expect(JSON.stringify(source.cost), source.id).not.toContain("usd")
      const checked = compileReadPolicySource(source)
      expect(checked.ok, source.id).toBe(true)
      if (!checked.ok) continue
      expect(checked.value.cost, source.id).toEqual({ class: "metered" })
      expect(checked.value, source.id).toMatchObject({
        id: source.id,
        kind: source.kind,
        method: source.method,
        private: source.private,
        category: source.category,
        operations: source.operations,
        maxBytes: source.maxBytes
      })
    }
    expect(checkManifest(manifest).ok).toBe(true)
  })

  test("rejects a metered zero dollar price in the current kit", () => {
    for (const source of manifest.sources) {
      const rejected = compileReadPolicySource({ ...source, cost: { class: "metered", units: [{ per: "call", usd: 0 }] } })
      expect(rejected.ok, source.id).toBe(false)
      if (rejected.ok) continue
      expect(rejected.failure.code).toBe("SCHEMA_VIOLATION")
      expect(rejected.failure.message).toContain("positive finite USD price")
    }
  })

  test("refuses an unbounded metered read and an unconvertible unit bound without inferring dollars from quota", () => {
    const source = manifest.sources[0]
    expect(source).toBeDefined()
    if (source === undefined) return
    const compiled = compileReadPolicySource(source)
    expect(compiled.ok).toBe(true)
    if (!compiled.ok) return
    const usage = { units: [{ per: "call", count: 2 }] }

    const unbounded = verifyReadUsage({ source: compiled.value }, usage)
    expect(unbounded.ok).toBe(false)
    if (!unbounded.ok) {
      expect(unbounded.failure.code).toBe("BUDGET_EXCEEDED")
      expect(unbounded.failure.message).toContain("no enforceable cost bound and ceiling")
    }

    const unitBound = verifyReadUsage(
      {
        source: compiled.value,
        cost: { bound: { units: [{ per: "call", count: 2 }] }, ceiling: { units: [{ per: "call", count: 2 }] } }
      },
      usage
    )
    expect(unitBound.ok).toBe(false)
    if (!unitBound.ok) {
      expect(unitBound.failure.code).toBe("BUDGET_EXCEEDED")
      expect(unitBound.failure.message).toContain("not a declared price unit")
    }

    const dollarBound = verifyReadUsage(
      {
        source: compiled.value,
        cost: { bound: { usd_micros: 1_000_000 }, ceiling: { usd_micros: 1_000_000 } }
      },
      usage
    )
    expect(dollarBound.ok).toBe(false)
    if (!dollarBound.ok) {
      expect(dollarBound.failure.code).toBe("SCHEMA_VIOLATION")
      expect(dollarBound.failure.message).toContain("no exact invocation id")
      expect(dollarBound.failure.next).toContain("Preflight the read with current host authority")
    }
  })

  test("preserves the legitimately free read-policy path with no price units and no usage", () => {
    const source = manifest.sources[0]
    expect(source).toBeDefined()
    if (source === undefined) return
    const free = compileReadPolicySource({ ...source, cost: { class: "free" } })
    expect(free.ok).toBe(true)
    if (!free.ok) return
    expect(free.value.cost).toEqual({ class: "free" })
    expect(verifyReadUsage({ source: free.value }, undefined)).toEqual({ ok: true, value: { usd_micros: 0 } })
    const pricedFree = compileReadPolicySource({
      ...source,
      cost: { class: "free", units: [{ per: "call", usd: 0.000001 }] }
    } as unknown as Parameters<typeof compileReadPolicySource>[0])
    expect(pricedFree.ok).toBe(false)
  })
})
