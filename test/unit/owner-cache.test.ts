import type { AccountStorage } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { describe, expect, test } from "vitest"
import { type ActiveCredentialBinding, createPersistedOwners } from "../../src/owner-cache.ts"

function memoryStorage(): AccountStorage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {}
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

const OWNER = {
  id: "affinity:tenant:101:user:42",
  label: "Alice Owner (Acme)",
  orgs: [{ id: "affinity:tenant:101", label: "Acme" }]
}

describe("createPersistedOwners", () => {
  test("persists owner across restart when integrationID and credentialID match, and hides it after re-auth or sign-out", async () => {
    const storage = memoryStorage()
    let binding: ActiveCredentialBinding | undefined = { integrationID: "mcp_aff", credentialID: "cred_1" }

    const first = createPersistedOwners(storage, async () => binding)
    const started = await first.begin("work")
    await first.record("work", OWNER, started)
    expect(await first.get("work")).toEqual(OWNER)

    // Simulated restart with identical credential.
    const second = createPersistedOwners(storage, async () => binding)
    expect(await second.get("work")).toEqual(OWNER)

    // New OAuth sign-in produces a new credentialID -> remembered owner must NOT be shown.
    binding = { integrationID: "mcp_aff", credentialID: "cred_2" }
    expect(await second.get("work")).toBeUndefined()

    // Sign-out -> undefined.
    binding = undefined
    expect(await second.get("work")).toBeUndefined()
  })

  test("clear removes persisted entry and cancels in-flight record", async () => {
    const storage = memoryStorage()
    const binding: ActiveCredentialBinding = { integrationID: "mcp_aff", credentialID: "cred_1" }
    const cache = createPersistedOwners(storage, async () => binding)

    const started = await cache.begin("work")
    await cache.clear("work")
    await cache.record("work", OWNER, started)
    expect(await cache.get("work")).toBeUndefined()

    const started2 = await cache.begin("work")
    await cache.record("work", { id: "affinity:tenant:101:user:42", label: "Alice\u0007\nOwner" }, started2)
    expect(await cache.get("work")).toEqual({ id: "affinity:tenant:101:user:42", label: "Alice Owner" })
    await cache.clear("work")
    expect(await cache.get("work")).toBeUndefined()
  })

  test("ignores unsafe aliases and malformed owner records", async () => {
    const storage = memoryStorage()
    const binding: ActiveCredentialBinding = { integrationID: "mcp_aff", credentialID: "cred_1" }
    const cache = createPersistedOwners(storage, async () => binding)

    expect((await cache.begin("__proto__")).ok).toBe(false)
    expect(await cache.get("constructor")).toBeUndefined()

    const started = await cache.begin("work")
    await cache.record("work", { id: "wrong:prefix", label: "Bad" }, started)
    expect(await cache.get("work")).toBeUndefined()
  })
})
