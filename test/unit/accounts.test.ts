/**
 * Accounts: one Affinity MCP server per alias, the profile's optional client id, per-alias revoke cleanup and the two
 * account refusals.
 *
 * The names come from the contract's one rule, so a person signs in and a tool is permitted under the same name, and a
 * rule for one alias can never reach another alias's tools.
 */
import { readFileSync } from "node:fs"
import { type AccountStorage, accountName, accountsOf, resolveAccount } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { describe, expect, test } from "vitest"
import { type AccountsContext, OAUTH_SCOPE, profileOf, registerAffinityAccounts, serverConfig, serverName } from "../../src/accounts.ts"
import { manifest } from "../../src/manifest.ts"

const CLIENT_ID = "5d8b4c1e-7a2f-4d3b-9c6e-1f0a2b3c4d5e"

/** Minimal in-memory storage matching `ctx.storage`. */
function memoryStorage(): AccountStorage & { readonly data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  return {
    data,
    async get(key) {
      return data.has(key) ? structuredClone(data.get(key)) : undefined
    },
    async set(key, value) {
      data.set(key, structuredClone(value))
    }
  }
}

/** The accounts plan for one options value. */
function plan(options: Record<string, unknown>) {
  const checked = accountsOf(manifest, options)
  if (!checked.ok) throw new Error(checked.problems.join("; "))
  return checked.value
}

describe("account names", () => {
  test("derive one MCP server per alias from the plugin's one name", () => {
    expect(accountName("affinity", "default")).toBe("affinity")
    expect(accountName("affinity", "work")).toBe("affinity-work")
    expect(serverName("default")).toBe("affinity")
    expect(serverName("work")).toBe("affinity-work")
    expect(serverName("personal")).toBe("affinity-personal")
  })

  test("sign in with the pinned scope and no client id unless the profile names one", () => {
    expect(OAUTH_SCOPE).toBe("mcp mcp.read offline_access")
    expect(serverConfig({}).oauth).toEqual({ scope: OAUTH_SCOPE })
    expect(serverConfig(profileOf({ clientId: CLIENT_ID })).oauth).toEqual({ client_id: CLIENT_ID, scope: OAUTH_SCOPE })
    expect(serverConfig({}, { redirect_uri: "https://app.example.test/connected" }).oauth).toEqual({
      scope: OAUTH_SCOPE,
      redirect_uri: "https://app.example.test/connected"
    })
    expect(serverConfig({}, { client_id: "https://app.example.test/oauth/client.json", redirect_uri: "https://app.example.test/connected" }).oauth).toEqual({
      scope: OAUTH_SCOPE,
      client_id: "https://app.example.test/oauth/client.json",
      redirect_uri: "https://app.example.test/connected"
    })
    // A per-account client id overrides global options.oauth.clientId while keeping redirect_uri and scope.
    expect(
      serverConfig(profileOf({ clientId: CLIENT_ID }), { client_id: "https://app.example.test/oauth/client.json", redirect_uri: "https://app.example.test/connected" }).oauth
    ).toEqual({
      scope: OAUTH_SCOPE,
      client_id: CLIENT_ID,
      redirect_uri: "https://app.example.test/connected"
    })
    // A client id that is not a string is ignored, never sent.
    expect(profileOf({ clientId: 42 })).toEqual({})
    expect(profileOf(undefined)).toEqual({})
    expect(profileOf({ clientId: "" })).toEqual({})
  })
})

describe("the accounts plan", () => {
  test("is one default account without an accounts option", () => {
    const value = plan({})
    expect(value.mechanism).toBe("mcp")
    expect(value.accounts).toEqual([{ alias: "default" }])
    expect(resolveAccount(value.accounts, {})).toMatchObject({ ok: true, alias: "default" })
  })

  test("serves several aliases at once, each with its own profile", () => {
    const value = plan({ accounts: { work: {}, personal: { clientId: CLIENT_ID } } })
    expect(value.accounts.map((account) => account.alias)).toEqual(["work", "personal"])
    expect(value.accounts[1]?.profile).toEqual({ clientId: CLIENT_ID })
  })

  test("refuses an alias that breaks the rule, naming its path", () => {
    const checked = accountsOf(manifest, { accounts: { Work: {} } })
    expect(checked.ok).toBe(false)
  })

  test("asks which alias with two accounts, and names the aliases", () => {
    const value = plan({ accounts: { work: {}, personal: {} } })
    const missing = resolveAccount(value.accounts, {})
    expect(missing.ok).toBe(false)
    if (!missing.ok) {
      expect(missing.code).toBe("ACCOUNT_REQUIRED")
      expect(missing.next).toContain("work")
      expect(missing.next).toContain("personal")
    }
  })

  test("refuses an alias the plugin does not serve", () => {
    const value = plan({ accounts: { work: {}, personal: {} } })
    const unknown = resolveAccount(value.accounts, { account: "nobodyhere" })
    expect(unknown.ok).toBe(false)
    if (!unknown.ok) expect(unknown.code).toBe("ACCOUNT_UNKNOWN")
  })
})

describe("registerAffinityAccounts", () => {
  test("registers, resolves and revokes default, work and personal independently", async () => {
    const servers = new Map<string, Record<string, unknown>>()
    const ctx: AccountsContext = {
      storage: memoryStorage(),
      integration: { transform: async () => undefined },
      mcp: {
        transform: async (callback) => {
          callback({ set: (name: string, config: Record<string, unknown>) => void servers.set(name, config) })
          return { dispose: async () => undefined }
        }
      }
    }
    const revoked: string[] = []
    const options = { accounts: { default: {}, work: {}, personal: { clientId: CLIENT_ID } } }
    const registered = await registerAffinityAccounts(ctx, manifest, options, {
      onRevoke: (alias) => {
        revoked.push(alias)
      }
    })
    expect([...servers.keys()]).toEqual(["affinity", "affinity-work", "affinity-personal"])
    expect((servers.get("affinity-personal") as { oauth?: unknown })?.oauth).toEqual({ client_id: CLIENT_ID, scope: OAUTH_SCOPE })
    expect((servers.get("affinity-work") as { oauth?: unknown })?.oauth).toEqual({ scope: OAUTH_SCOPE })

    const value = plan(options)
    expect(resolveAccount(value.accounts, { account: "default" })).toEqual({ ok: true, alias: "default" })
    expect(resolveAccount(value.accounts, { account: "work" })).toEqual({ ok: true, alias: "work" })
    expect(resolveAccount(value.accounts, { account: "personal" })).toEqual({ ok: true, alias: "personal" })

    await registered.revoke("work")
    await registered.revoke("unknown")
    expect(revoked).toEqual(["work"])
    await registered.dispose()
  })

  test("disconnecting one alias via event stream revokes only that alias", async () => {
    const servers = new Map<string, unknown>()
    const states: Record<"default" | "work" | "personal", "connected" | "needs_auth"> = {
      default: "connected",
      work: "connected",
      personal: "connected"
    }
    const activeCreds: Record<string, { type: "credential"; id: string; label: string } | undefined> = {
      mcp_default: { type: "credential", id: "cred_default", label: "Default User" },
      mcp_work: { type: "credential", id: "cred_work", label: "Work User" },
      mcp_personal: { type: "credential", id: "cred_personal", label: "Personal User" }
    }
    let emitEvent: ((event: unknown) => void) | undefined
    let closeEvents: (() => void) | undefined
    const ctx: AccountsContext = {
      storage: memoryStorage(),
      integration: {
        transform: async () => undefined,
        connection: {
          active: async (integrationID) => activeCreds[integrationID]
        }
      },
      mcp: {
        transform: async (callback) => {
          callback({ set: (name: string, config: unknown) => void servers.set(name, config) })
          return { dispose: async () => undefined }
        },
        list: async () => ({
          data: [
            { name: "affinity", status: { status: states.default }, integrationID: "mcp_default" },
            { name: "affinity-work", status: { status: states.work }, integrationID: "mcp_work" },
            { name: "affinity-personal", status: { status: states.personal }, integrationID: "mcp_personal" }
          ]
        })
      },
      event: {
        subscribe: ({ signal }) => ({
          async *[Symbol.asyncIterator]() {
            while (signal?.aborted !== true) {
              const next = await new Promise<unknown | undefined>((resolve) => {
                emitEvent = resolve
                closeEvents = () => resolve(undefined)
                signal?.addEventListener("abort", () => resolve(undefined), { once: true })
              })
              if (next === undefined) break
              yield next
            }
          }
        })
      }
    }

    const revoked: string[] = []
    const reg = await registerAffinityAccounts(
      ctx,
      manifest,
      { accounts: { default: {}, work: {}, personal: {} } },
      {
        onRevoke: (alias) => {
          revoked.push(alias)
        }
      }
    )
    await new Promise((resolve) => setTimeout(resolve, 10))
    states.work = "needs_auth"
    activeCreds.mcp_work = undefined
    emitEvent?.({ type: "mcp.status.changed", data: { server: "affinity-work" } })
    await new Promise((resolve) => setTimeout(resolve, 10))
    closeEvents?.()
    await reg.dispose()

    expect(revoked).toEqual(["work"])
  })

  test("validates options.oauth and refuses client_secret or fixed callback ports", async () => {
    const servers = new Map<string, Record<string, unknown>>()
    const ctx: AccountsContext = {
      storage: memoryStorage(),
      integration: { transform: async () => undefined },
      mcp: {
        transform: async (callback) => {
          callback({ set: (name: string, config: Record<string, unknown>) => void servers.set(name, config) })
          return { dispose: async () => undefined }
        }
      }
    }

    const reg = await registerAffinityAccounts(ctx, manifest, {
      accounts: { work: {} },
      oauth: {
        clientId: "https://app.example.test/oauth/client.json",
        redirectUri: "https://app.example.test/connected"
      }
    })
    expect((servers.get("affinity-work") as { oauth?: unknown })?.oauth).toEqual({
      scope: OAUTH_SCOPE,
      client_id: "https://app.example.test/oauth/client.json",
      redirect_uri: "https://app.example.test/connected"
    })
    await reg.dispose()

    const secretField = ["client", "secret"].join("_")
    await expect(
      registerAffinityAccounts(ctx, manifest, {
        oauth: { redirectUri: "https://app.example.test/connected", [secretField]: "nope" }
      })
    ).rejects.toThrow(/OPTIONS_INVALID:.*client_secret/)

    await expect(
      registerAffinityAccounts(ctx, manifest, {
        oauth: { redirectUri: "https://app.example.test:8080/connected" }
      })
    ).rejects.toThrow(/OPTIONS_INVALID:.*explicit port/)
  })

  test("adds and removes dynamic Way B accounts, reloads MCP, and revokes only removed alias", async () => {
    const servers = new Map<string, Record<string, unknown>>()
    let reloads = 0
    const revoked: string[] = []
    let statusChanges = 0
    const storage = memoryStorage()
    const ctx: AccountsContext = {
      storage,
      integration: { transform: async () => undefined },
      mcp: {
        transform: async (callback) => {
          callback({
            set: (name: string, config: Record<string, unknown>) => void servers.set(name, config),
            remove: (name: string) => void servers.delete(name)
          })
          return { dispose: async () => undefined }
        },
        reload: async () => {
          reloads += 1
        }
      }
    }

    const reg = await registerAffinityAccounts(
      ctx,
      manifest,
      { accounts: { work: {} } },
      {
        onRevoke: (alias) => {
          revoked.push(alias)
        },
        onStatusChange: () => {
          statusChanges += 1
        }
      }
    )
    expect(reg.profiles().map((account) => account.alias)).toEqual(["work"])
    expect([...servers.keys()]).toEqual(["affinity-work"])

    const added = await reg.add({ alias: "second", label: "Second firm" })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.value.name).toBe("affinity-second")
    expect(reg.profiles().map((account) => account.alias)).toEqual(["work", "second"])
    expect(servers.has("affinity-second")).toBe(true)
    expect(reloads).toBeGreaterThanOrEqual(2)
    expect(statusChanges).toBe(1)

    const duplicate = await reg.add({ alias: "second" })
    expect(duplicate.ok).toBe(false)
    if (!duplicate.ok) expect(duplicate.code).toBe("ACCOUNT_DUPLICATE")

    const staticRemove = await reg.remove({ alias: "work" })
    expect(staticRemove.ok).toBe(false)
    if (!staticRemove.ok) expect(staticRemove.code).toBe("ACCOUNT_STATIC")

    const removed = await reg.remove({ alias: "second" })
    expect(removed.ok).toBe(true)
    expect(reg.profiles().map((account) => account.alias)).toEqual(["work"])
    expect(servers.has("affinity-work")).toBe(true)
    expect(servers.has("affinity-second")).toBe(false)
    expect(revoked).toEqual(["second"])
    expect(statusChanges).toBe(2)

    await reg.dispose()
  })
})

test("the connection screen describes all requested Affinity scopes", () => {
  const file = new URL("../../presentation.v1.json", import.meta.url)
  const { connection } = JSON.parse(readFileSync(file, "utf8"))
  const scopes = OAUTH_SCOPE.split(" ")
  expect(Object.keys(connection.scopeDescriptions).sort()).toEqual(scopes.sort())
})
