/**
 * Affinity's accounts: one vendor MCP server per alias, the profile each alias carries, and per-alias disconnect/revoke
 * cleanup.
 *
 * The mechanism is `mcp` (contract §5): Affinity's server holds the credentials, and OpenCode keys its OAuth per server.
 * The names come from the contract's one rule, `<name>` for `default` and `<name>-<alias>` otherwise, so a person signs
 * in and a tool is permitted under one name. The server URL is named once, in `provider/`.
 */
import type { Plugin } from "@opencode/plugin"
import { type AccountsRegistration, accountName, accountsOf, registerAccounts } from "@we-the-rebel-alliance/plugin-contract/accounts"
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

/**
 * The vendor MCP server config for one alias. `oauth` carries the pinned scope, and the profile's `clientId` when it has
 * one: with it OpenCode signs in as the organisation's own OAuth app, and without it the server sets no client id, so
 * OpenCode's own client metadata works. The server's name is the alias's, derived by `registerAccounts`; the URL is the
 * same for every alias.
 */
export function serverConfig(profile: AffinityProfile): Record<string, unknown> {
  return {
    type: "remote",
    url: mcpServerUrl(),
    oauth: profile.clientId === undefined ? { scope: OAUTH_SCOPE } : { client_id: profile.clientId, scope: OAUTH_SCOPE }
  }
}

/** One server in OpenCode's own MCP list, as `ctx.mcp.list()` answers it. */
interface McpServerInfo {
  readonly name: string
  readonly status: { readonly status: string; readonly error?: string | undefined }
  readonly integrationID?: string | undefined
}

/** The context part registration needs: the two transforms, plus optional event/mcp/integration listeners for revoke cleanup. */
export interface AccountsContext {
  readonly integration: {
    readonly transform: (callback: (editor: unknown) => void) => Promise<unknown>
    readonly connection?: {
      readonly active: (integrationID: string) => Promise<{ readonly type: string; readonly id?: string; readonly label?: string } | undefined>
    }
  }
  readonly mcp: {
    readonly transform: (callback: (editor: unknown) => void) => Promise<unknown>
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

const hostContextIsAccountsContext = (context: Pick<Plugin.Context, "integration" | "mcp" | "event">): AccountsContext => context
void hostContextIsAccountsContext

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

/** Account registration result with per-alias revoke cleanup and watcher disposal. */
export interface AffinityAccountsRegistration extends AccountsRegistration {
  revoke(alias: string): Promise<void>
  dispose(): Promise<void>
}

interface RegisterHooks {
  readonly onRevoke?: (alias: string) => void | Promise<void>
}

const WATCHED_EVENTS = ["integration.updated", "mcp.status.changed", "credential.updated", "credential.switched"] as const

/** Read one alias's non-secret connection details without mutating active credentials. */
export async function accountDetailsFor(context: AccountsContext, alias: string, ownerLabel?: string): Promise<AccountListEntry> {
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
    ...(ownerLabel === undefined ? {} : { owner: ownerLabel }),
    active: entry?.status.status === "connected"
  }
}

/** Register one Affinity MCP server per alias, wire per-alias revoke cleanup, and return what was registered. */
export async function registerAffinityAccounts(
  context: AccountsContext,
  manifest: Manifest,
  options: Readonly<Record<string, unknown>>,
  hooks: RegisterHooks = {}
): Promise<AffinityAccountsRegistration> {
  const registration = await registerAccounts(context, {
    manifest,
    options,
    server: (account) => serverConfig(profileOf(account.profile))
  })

  const plan = accountsOf(manifest, options)
  const aliases = plan.ok ? plan.value.accounts.map((account) => account.alias) : []
  const lastState = new Map<string, { readonly connected: boolean; readonly credentialID?: string }>()
  const serverToAlias = new Map<string, string>(aliases.map((alias) => [accountName(manifest.plugin.name, alias), alias]))

  const revoke = async (alias: string): Promise<void> => {
    if (!aliases.includes(alias)) return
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

  const stopped = new AbortController()
  let watchTask: Promise<void> | undefined
  const subscribe = context.event?.subscribe
  if (subscribe !== undefined && context.mcp.list !== undefined && aliases.length > 0) {
    watchTask = (async () => {
      try {
        for (const alias of aliases) {
          if (stopped.signal.aborted) break
          await checkAlias(alias).catch(() => undefined)
        }
        for await (const event of subscribe({ types: [...WATCHED_EVENTS], signal: stopped.signal })) {
          if (stopped.signal.aborted) break
          const fired = event as { readonly type?: string; readonly data?: { readonly server?: string } }
          if (fired.type === "mcp.status.changed" && fired.data?.server !== undefined) {
            const alias = serverToAlias.get(fired.data.server)
            if (alias !== undefined) await checkAlias(alias).catch(() => undefined)
            continue
          }
          for (const alias of aliases) {
            if (stopped.signal.aborted) break
            await checkAlias(alias).catch(() => undefined)
          }
        }
      } catch {
        // Subscription errors never break plugin lifecycle.
      }
    })()
  }

  return {
    ...registration,
    revoke,
    async dispose() {
      stopped.abort()
      await watchTask?.catch(() => undefined)
    }
  }
}
