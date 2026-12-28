/**
 * Affinity's accounts: dynamic runtime accounts (Way B), validated `options.oauth` forwarding (no env vars, no
 * `client_secret`, no fixed port), one vendor MCP server per alias, the profile each alias carries, and per-alias
 * disconnect/revoke cleanup.
 *
 * The mechanism is `mcp` (contract §5): Affinity's server holds the credentials, and OpenCode keys its OAuth per server.
 * The names come from the contract's one rule, `<name>` for `default` and `<name>-<alias>` otherwise, so a person signs
 * in and a tool is permitted under one name. The server URL is named once, in `provider/`.
 */
import {
  type AccountProfile,
  type AccountStorage,
  type AccountsRegistration,
  accountName,
  createDynamicAccountsManager,
  type DynamicAccountsManager,
  oauthClientOptions,
  openCodeOAuthConfig
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { Manifest } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { mcpServerUrl } from "./provider/index.ts"

/** The plugin's name, as every derived id, server and action spells it. */
const PLUGIN_NAME = "affinity"

/**
 * The scopes Affinity's sign-in challenge asks for: changes, reads and a refresh token. Pinned so that a changed or
 * missing challenge cannot drop `offline_access`. The plugin sets no client id of its own: without a profile's
 * `clientId`, OpenCode signs in with its own client metadata document.
 */
export const OAUTH_SCOPE = "mcp mcp.read offline_access"

/** One alias's profile, from `options.accounts.<alias>`. */
interface AffinityProfile {
  /** The client ID of the organisation's own Public OAuth app in Affinity, a UUID. */
  readonly clientId?: string
}

/** The profile of one alias, read from the raw option without trusting its shape. */
export function profileOf(raw: unknown): AffinityProfile {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {}
  const clientId = (raw as Record<string, unknown>).clientId
  return typeof clientId === "string" && clientId !== "" ? { clientId } : {}
}

/** The MCP server name for one alias. */
export function serverName(alias: string): string {
  return accountName(PLUGIN_NAME, alias)
}

/** Hard execution deadline in milliseconds for each vendor MCP tool call. */
export const EXECUTION_TIMEOUT_MS = 120_000

/**
 * The vendor MCP server config for one alias. `oauth` carries the pinned scope, any validated `options.oauth` fields
 * (without `client_secret` or a fixed callback port), and the profile's `clientId` when it has one: with a client id
 * OpenCode signs in as that OAuth app, and without one the server sets no client id so OpenCode's own client metadata
 * works. The server's name is the alias's, derived by `registerAccounts`; the URL is the same for every alias.
 */
export function serverConfig(profile: AffinityProfile, oauthOptions: Readonly<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    type: "remote",
    url: mcpServerUrl(),
    oauth: {
      scope: OAUTH_SCOPE,
      ...oauthOptions,
      ...(profile.clientId === undefined ? {} : { client_id: profile.clientId })
    },
    timeout: { execution: EXECUTION_TIMEOUT_MS }
  }
}

/** One server in OpenCode's own MCP list, as `ctx.mcp.list()` answers it. */
interface McpServerInfo {
  readonly name: string
  readonly status: { readonly status: string; readonly error?: string | undefined }
  readonly integrationID?: string | undefined
}

/** The context part registration needs: storage, transforms, optional reload hooks, and optional event/list listeners. */
export interface AccountsContext {
  readonly storage: AccountStorage
  readonly integration: {
    readonly transform: (callback: (editor: unknown) => void) => Promise<unknown>
    readonly reload?: (() => Promise<unknown>) | undefined
    readonly connection?: {
      readonly active: (integrationID: string) => Promise<{ readonly type: string; readonly id?: string; readonly label?: string } | undefined>
    }
  }
  readonly mcp: {
    readonly transform: (callback: (editor: unknown) => void) => Promise<unknown>
    readonly reload?: (() => Promise<unknown>) | undefined
    readonly list?: () => Promise<{ readonly data: readonly McpServerInfo[] }>
  }
  readonly event?:
    | {
        readonly subscribe: (options: {
          readonly types?: readonly ("integration.updated" | "mcp.status.changed" | "credential.updated" | "credential.switched")[]
          readonly signal?: AbortSignal
        }) => AsyncIterable<unknown>
      }
    | undefined
}

/** Non-secret per-alias summary returned by `accounts_list`. */
export interface AccountListEntry {
  readonly account: string
  readonly server: string
  readonly integrationID?: string
  readonly credentialID?: string
  readonly label?: string
  readonly owner?: string
  readonly active: boolean
}

/** Account registration result with live dynamic-account controls, per-alias revoke cleanup and watcher disposal. */
export interface AffinityAccountsRegistration extends AccountsRegistration, DynamicAccountsManager {
  revoke(alias: string): Promise<void>
  dispose(): Promise<void>
}

interface RegisterHooks {
  readonly onRevoke?: (alias: string) => void | Promise<void>
  readonly onStatusChange?: () => void | Promise<void>
}

const WATCHED_EVENTS = ["integration.updated", "mcp.status.changed", "credential.updated", "credential.switched"] as const

/** Read one alias's non-secret connection details without mutating active credentials. */
export async function accountDetailsFor(context: AccountsContext, alias: string): Promise<AccountListEntry> {
  const server = serverName(alias)
  const entry = (await context.mcp.list?.().catch(() => ({ data: [] })))?.data.find((candidate) => candidate.name === server)
  const integrationID = typeof entry?.integrationID === "string" && entry.integrationID !== "" ? entry.integrationID : undefined
  let credentialID: string | undefined
  let label: string | undefined
  if (integrationID !== undefined && context.integration.connection !== undefined) {
    const activeConn = await context.integration.connection.active(integrationID).catch(() => undefined)
    if (activeConn?.type === "credential") {
      if (typeof activeConn.id === "string" && activeConn.id !== "") credentialID = activeConn.id
      if (typeof activeConn.label === "string" && activeConn.label.trim() !== "") {
        label = activeConn.label
          .replace(/\p{Cc}+/gu, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 200)
      }
    }
  }
  return {
    account: alias,
    server,
    ...(integrationID === undefined ? {} : { integrationID }),
    ...(credentialID === undefined ? {} : { credentialID }),
    ...(label === undefined ? {} : { label }),
    active: entry?.status.status === "connected"
  }
}

/** Register one Affinity MCP server per static and dynamic alias, forward validated `options.oauth`, and wire revoke cleanup. */
export async function registerAffinityAccounts(
  context: AccountsContext,
  manifest: Manifest,
  options: Readonly<Record<string, unknown>>,
  hooks: RegisterHooks = {}
): Promise<AffinityAccountsRegistration> {
  const oauthChecked = oauthClientOptions(options)
  if (!oauthChecked.ok) {
    throw new Error(`OPTIONS_INVALID: ${oauthChecked.problems.join("; ")}. Next step: fix options.oauth in this plugin's options.`)
  }
  const oauth = oauthChecked.value === undefined ? {} : openCodeOAuthConfig(oauthChecked.value)

  const manager = createDynamicAccountsManager(context, {
    manifest,
    options,
    server: (account) => serverConfig(profileOf(account.profile), oauth as unknown as Record<string, unknown>)
  })
  const registration = await manager.sync()

  const lastState = new Map<string, { readonly connected: boolean; readonly credentialID?: string }>()
  const currentAliases = () => manager.profiles().map((account) => account.alias)
  const currentServerToAlias = () => new Map<string, string>(currentAliases().map((alias) => [accountName(manifest.plugin.name, alias), alias]))

  const pruneLastState = (aliases: readonly string[]): void => {
    const active = new Set(aliases)
    for (const alias of lastState.keys()) {
      if (!active.has(alias)) lastState.delete(alias)
    }
  }

  const revoke = async (alias: string): Promise<void> => {
    if (!currentAliases().includes(alias)) return
    lastState.delete(alias)
    await hooks.onRevoke?.(alias)
  }

  const checkAlias = async (alias: string): Promise<void> => {
    if (context.mcp.list === undefined) return
    const name = serverName(alias)
    const entry = (await context.mcp.list().catch(() => undefined))?.data.find((item) => item.name === name)
    if (entry === undefined) return
    const connected = entry.status.status === "connected"
    let credentialID: string | undefined
    if (entry.integrationID !== undefined && context.integration.connection !== undefined) {
      const active = await context.integration.connection.active(entry.integrationID).catch(() => undefined)
      if (active?.type === "credential" && typeof active.id === "string" && active.id !== "") {
        credentialID = active.id
      }
    }
    const previous = lastState.get(alias)
    lastState.set(alias, { connected, ...(credentialID === undefined ? {} : { credentialID }) })
    if (previous === undefined) return
    const disconnected = previous.connected && (entry.status.status === "needs_auth" || !connected)
    const credentialDropped = previous.credentialID !== undefined && credentialID === undefined
    const credentialReplaced = previous.credentialID !== undefined && credentialID !== undefined && previous.credentialID !== credentialID
    if (disconnected || credentialDropped || credentialReplaced) {
      await hooks.onRevoke?.(alias)
    }
  }

  const checkAll = async (targetServer?: string): Promise<void> => {
    const aliases = currentAliases()
    pruneLastState(aliases)
    if (targetServer !== undefined) {
      const alias = currentServerToAlias().get(targetServer)
      if (alias !== undefined) await checkAlias(alias).catch(() => undefined)
    } else {
      for (const alias of aliases) {
        if (stopped.signal.aborted) break
        await checkAlias(alias).catch(() => undefined)
      }
    }
    await hooks.onStatusChange?.()
  }

  const stopped = new AbortController()
  let watchTask: Promise<void> | undefined
  const subscribe = context.event?.subscribe
  if (subscribe !== undefined && context.mcp.list !== undefined) {
    watchTask = (async () => {
      try {
        await checkAll().catch(() => undefined)
        for await (const event of subscribe({ types: [...WATCHED_EVENTS], signal: stopped.signal })) {
          if (stopped.signal.aborted) break
          const fired = event as { readonly type?: string; readonly data?: { readonly server?: string } }
          if (fired.type === "mcp.status.changed" && fired.data?.server !== undefined) {
            await checkAll(fired.data.server).catch(() => undefined)
            continue
          }
          await checkAll().catch(() => undefined)
        }
      } catch {
        // Subscription errors never break plugin lifecycle.
      }
    })()
  }

  return {
    ...registration,
    add: async (input) => {
      const result = await manager.add(input)
      if (result.ok) await hooks.onStatusChange?.()
      return result
    },
    remove: async (input) => {
      const result = await manager.remove(input)
      if (result.ok) {
        lastState.delete(result.value.alias)
        await hooks.onRevoke?.(result.value.alias)
        await hooks.onStatusChange?.()
      }
      return result
    },
    list: () => manager.list(),
    profiles: (): readonly AccountProfile[] => manager.profiles(),
    sync: () => manager.sync(),
    revoke,
    async dispose() {
      stopped.abort()
      await watchTask?.catch(() => undefined)
    }
  }
}
