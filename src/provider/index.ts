/**
 * The one provider client: Affinity's hosted MCP server, reached through OpenCode's own executors.
 *
 * This module is the only place the endpoint is named. It calls Affinity's MCP tools for an alias's server through
 * `ctx.tool.list()` and `tool.execute`, so each call runs with the tool's own permission and the plugin holds no
 * credential. Names come from the contract's two rules (`accountName` for the server, `toolAction` for the tool id);
 * this module never writes one by hand.
 *
 * The provider refuses fast instead of waiting on a server that will not answer: a server that needs a sign-in is
 * `NEEDS_SIGN_IN`, one that is missing, disabled, failed, unknown or still connecting is `UNAVAILABLE` with its state and a next
 * step. Affinity's own failure is mapped to the contract's code: a rate limit or the firm's monthly quota is
 * `RATE_LIMITED`, a missing scope `SCOPE_MISSING`, an auth failure `NEEDS_SIGN_IN`, a refused permission `PERMISSION_DENIED`, and anything else
 * `UNAVAILABLE`, one redacted line.
 */
import { randomUUID } from "node:crypto"
import type { Plugin } from "@opencode/plugin"
import { type ToolContext, Error as ToolError } from "@opencode/plugin/promise/tool"
import { toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { redactReason } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { declined, type McpActionAllowance, type MethodCall, RegisterError, refusal, refusalOf } from "@we-the-rebel-alliance/plugin-contract/register"
import { serverName } from "../accounts.ts"

/** Affinity's hosted MCP server. This is the only place the endpoint is named. */
const ENDPOINT = "https://mcp.affinity.co/mcp"

/** Affinity's one MCP server URL. Every alias reaches the same server; only its local name differs. */
export function mcpServerUrl(): string {
  return ENDPOINT
}

type Tool = Awaited<ReturnType<Plugin.Context["tool"]["list"]>>[number]
type Server = Awaited<ReturnType<Plugin.Context["mcp"]["list"]>>["data"][number]

/** What one vendor tool answered: its structured output, its text, or both. */
export type ToolResult = Awaited<ReturnType<Tool["execute"]>>

/** One alias's server, as the host reports it. */
export interface ServerState {
  /** The server name: `affinity`, or `affinity-<alias>`. */
  readonly name: string
  /** `missing` when the host lists no server under that name. */
  readonly state: "missing" | "connected" | "pending" | "needs_auth" | "failed" | "disabled" | "unknown"
  /** The host's own reason, unredacted; callers redact before showing it. */
  readonly reason?: string
}

/** What the provider needs from the host: its tool and MCP domains. */
export interface ProviderContext {
  readonly tool: Pick<Plugin.Context["tool"], "list">
  readonly mcp: Pick<Plugin.Context["mcp"], "list">
}

/** Unit and count words that disqualify a preceding 401 or 429 from being treated as an HTTP status. */
const UNIT_WORDS =
  "bytes?|kb|mb|gb|ms|s|sec(?:ond)?s?|min(?:ute)?s?|hrs?|hours?|rows?|items?|records?|results?|companies|people|persons?|notes?|meetings?|entr(?:y|ies)|fields?|chars?|characters?|lines?|words?|tokens?|calls?|requests?|pages?|users?|opportunities|lists?|files?"

const STATUS_429 = new RegExp(`(?<![a-z0-9_/-])429(?![a-z0-9_/-])(?!:\\d)(?![ \\t]{1,8}(?:${UNIT_WORDS})\\b)`, "i")
const STATUS_401 = new RegExp(`(?<![a-z0-9_/-])401(?![a-z0-9_/-])(?!:\\d)(?![ \\t]{1,8}(?:${UNIT_WORDS})\\b)`, "i")
const RATE_LIMIT = /rate[-_ ]?limit|quota/i
const SCOPE_MISSING = /insufficient[-_ ]?scope/i
const AUTH_FAILURE = /\b(?:unauthori[sz]ed|unauthenticated|invalid[-_ ]token|needs[-_ ]auth|needs[-_ ]sign[-_ ]?in|sign[-_ ]?in[-_ ]required)\b/i

/** Valid non-negative retry-after seconds carried on a provider error, if any. */
function retryAfterOf(error: unknown): number | undefined {
  const held = refusalOf(error)
  if (held?.retryAfterSec !== undefined) return held.retryAfterSec
  if (typeof error !== "object" || error === null) return undefined
  const record = error as Record<string, unknown>
  const direct = record["retryAfterSec"]
  if (typeof direct === "number" && Number.isFinite(direct) && direct >= 0) return direct === 0 ? 0 : direct
  const data = record["data"]
  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    const nested = (data as Record<string, unknown>)["retryAfterSec"]
    if (typeof nested === "number" && Number.isFinite(nested) && nested >= 0) return nested === 0 ? 0 : nested
  }
  return undefined
}

/** Affinity's own failure, in the contract's form. */
function vendorRefusal(error: ToolError, tool: string, account: string): RegisterError {
  const text = redactReason(error.message)
  if (STATUS_429.test(error.message) || RATE_LIMIT.test(error.message)) {
    const retryAfterSec = retryAfterOf(error)
    return new RegisterError(
      refusal(
        "RATE_LIMITED",
        `${tool} was refused for a rate limit or the firm's shared monthly API quota (${text})`,
        `Call it again later; if it says the monthly quota, ask an Affinity admin.`,
        retryAfterSec === undefined ? {} : { retryAfterSec }
      )
    )
  }
  if (SCOPE_MISSING.test(error.message)) {
    return new RegisterError(
      refusal("SCOPE_MISSING", `the ${account} sign-in lacks a scope ${tool} needs (${text})`, "Sign in to Affinity again with the mcp scope, then try again.", {
        account,
        shortfall: { what: `Affinity: allow the mcp scope for the ${account} account`, fix: "sign_in" }
      })
    )
  }
  if (STATUS_401.test(error.message) || AUTH_FAILURE.test(error.message)) {
    const server = serverName(account)
    return new RegisterError(refusal("NEEDS_SIGN_IN", `${server} needs a sign-in (${text})`, `Open /mcps, choose ${server} and sign in, or run: opencode mcp auth ${server}`))
  }
  return new RegisterError(refusal("UNAVAILABLE", `Affinity's ${tool} failed: ${text}`, "Try again; if it keeps failing, check the plugin's status."))
}

const KNOWN_SERVER_STATES = new Set<Exclude<ServerState["state"], "missing">>(["connected", "pending", "needs_auth", "failed", "disabled", "unknown"])

function isKnownServerState(value: unknown): value is Exclude<ServerState["state"], "missing"> {
  return typeof value === "string" && KNOWN_SERVER_STATES.has(value as Exclude<ServerState["state"], "missing">)
}

/** The state of one alias's server, read from the host's own list. */
async function serverState(ctx: ProviderContext, alias: string): Promise<ServerState> {
  const name = serverName(alias)
  const listed = await ctx.mcp.list()
  if (!Array.isArray(listed?.data)) return { name, state: "unknown", reason: "the MCP server list is unreadable" }
  const servers: readonly Server[] = listed.data
  const server = servers.find((entry) => entry?.name === name)
  if (server === undefined) return { name, state: "missing" }
  const status = server.status as { readonly status?: unknown; readonly error?: unknown } | undefined
  const raw = status?.status
  if (raw === undefined) return { name, state: "unknown", reason: "the MCP server status is unknown" }
  if (!isKnownServerState(raw)) {
    return { name, state: "unknown", reason: redactReason(`the MCP server reported an unrecognized status: ${String(raw)}`) }
  }
  const error = typeof status?.error === "string" ? status.error : undefined
  if (raw === "failed" || raw === "needs_auth") return { name, state: raw, ...(error === undefined ? {} : { reason: error }) }
  if (raw === "unknown") return { name, state: "unknown", reason: error === undefined ? "the MCP server status is unknown" : redactReason(error) }
  return { name, state: raw }
}

/** A refusal for a server that cannot take a call, with the state and the next step a person needs. */
function serverRefusal(state: ServerState, alias: string): RegisterError {
  if (state.state === "needs_auth") {
    return new RegisterError(refusal("NEEDS_SIGN_IN", `${state.name} needs a sign-in`, `Open /mcps, choose ${state.name} and sign in, or run: opencode mcp auth ${state.name}`))
  }
  const reason =
    state.state === "missing"
      ? "the host lists no server under that name"
      : state.state === "pending"
        ? "the server is still connecting"
        : state.state === "unknown"
          ? (state.reason ?? "the MCP server status is unknown")
          : `the server is ${state.state}${state.reason === undefined ? "" : `: ${redactReason(state.reason)}`}`
  const next =
    state.state === "pending"
      ? "Ask again in a few seconds."
      : `Check options.accounts.${alias}. Open /mcps, choose ${state.name} and sign in, or run: opencode mcp auth ${state.name}`
  return new RegisterError(refusal("UNAVAILABLE", `the ${state.name} MCP server cannot take a call: ${reason}`, next))
}

/**
 * The tool context one handler call gives an MCP tool: the same session, agent, cancellation and progress, under a
 * fresh inner call id. OpenCode's Code Mode permission gate rewrites a nested call's source id to its enclosing
 * execute call id, so a fresh id lets the shared allowance match this exact inner call while direct raw calls still
 * ask every time.
 */
function toolContext(call: MethodCall, id: string): ToolContext {
  return {
    sessionID: call.sessionID,
    agent: call.agent,
    messageID: call.messageID,
    id,
    signal: call.signal,
    progress: (update: Readonly<Record<string, unknown>>) => call.progress(update),
    // A call made from Code Mode reaches the vendor tool as one, so its executor behaves the same either way.
    codemode: call.door === "codemode"
  } as unknown as ToolContext
}

/** Optional per-call hooks for `Provider.call`. */
export interface ProviderCallOptions {
  /** Runs after pre-dispatch checks (`signal`, `serverState`, tool lookup) and immediately before `tool.execute`. */
  readonly beforeDispatch?: () => Promise<void>
}

/** The provider one plugin instance uses. */
export interface Provider {
  /** One Affinity tool for one alias, or the contract refusal that stops the call. */
  call(alias: string, tool: string, input: Record<string, unknown>, call: MethodCall, options?: ProviderCallOptions): Promise<ToolResult>
  /** One alias's server, as the host reports it. Reads no provider data. */
  serverState(alias: string): Promise<ServerState>
}

/** A fresh provider over the host's tool and MCP domains. */
export function createProvider(ctx: ProviderContext, allowance?: McpActionAllowance): Provider {
  const state = (alias: string) => serverState(ctx, alias)
  return {
    serverState: state,
    async call(alias, tool, input, call, options) {
      call.signal.throwIfAborted()
      const server = await state(alias)
      if (server.state !== "connected") throw serverRefusal(server, alias)
      const id = toolAction(server.name, tool)
      const found = (await ctx.tool.list()).find((entry) => entry.id === id)
      if (found === undefined) {
        throw new RegisterError(refusal("UNAVAILABLE", `OpenCode lists no ${id} tool for the ${server.name} server`, `Sign in to ${server.name} again and reload the plugin.`))
      }
      call.signal.throwIfAborted()
      await options?.beforeDispatch?.()
      call.signal.throwIfAborted()
      const innerId = `call_${randomUUID()}`
      const release = allowance?.dispatch(innerId, id)
      try {
        return await found.execute(input as never, toolContext(call, innerId))
      } catch (error) {
        call.signal.throwIfAborted()
        if (error instanceof ToolError) {
          // A permission refusal carries a cause; Affinity's own failures do not.
          if (error.error !== undefined) {
            throw new RegisterError(declined(`${id} was refused by a permission rule`))
          }
          throw vendorRefusal(error, tool, alias)
        }
        const reason = redactReason(error instanceof Error ? error.message : String(error))
        throw new RegisterError(refusal("UNAVAILABLE", `${id} failed: ${reason}`, "Try again; if it keeps failing, check the plugin's status."))
      } finally {
        release?.()
      }
    }
  }
}
