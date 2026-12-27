/**
 * `status`: what the plugin is, which host it runs on, and one entry per account alias.
 *
 * It reads no provider data: each alias's state is the state of its own MCP server, as the host reports it
 * (contract §11). The answer is built by `statusAnswer` from the manifest, the two versions, the account states, the
 * problems setup recorded and the agents whose rules no longer carry every generated rule. Every status list goes to
 * the account recorder first, so an account that signs in, signs out or needs a sign-in writes its event (contract §19).
 */
import {
  type AccountProfile,
  type AccountSignal,
  accountStatuses,
  createAccountTelemetry,
  redactReason,
  STATUS_SCHEMA,
  statusAnswer
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { manifest, version } from "../manifest.ts"
import type { Provider, ServerState } from "../provider/index.ts"

/** What the status handler needs, taken from what setup already built. */
interface StatusParts {
  readonly provider: Provider
  /** `ctx.app.version`, read once in setup. */
  readonly hostVersion: string
  /** What registering the accounts could not do. */
  readonly problems: readonly string[]
  /** The aliases and profiles the options name. */
  readonly profiles: readonly AccountProfile[]
}

/** One alias's signal, from its server's state. Only a connected server is ready. */
function signalOf(state: ServerState): AccountSignal {
  if (state.state === "connected") return { state: "ready" }
  if (state.state === "pending") return { state: "error", reason: "the server is still connecting" }
  if (state.state === "needs_auth") {
    return {
      state: "needs_sign_in",
      reason: `${state.name} needs a sign-in. Open /mcps, choose ${state.name} and sign in, or run: opencode mcp auth ${state.name}`
    }
  }
  if (state.state === "unknown") return { state: "error", reason: state.reason ?? "the MCP server status is unknown" }
  const reason = state.state === "missing" ? "no MCP server is registered under this name" : (state.reason ?? `the MCP server is ${state.state}`)
  return { state: "error", reason }
}

/** The `status` handler, with the one account recorder every status list goes to. */
export function statusHandler(parts: StatusParts): MethodHandler {
  const accountEvents = createAccountTelemetry(manifest, { version })
  return {
    description: "Read the plugin's state, its OpenCode range and one entry per account alias, without reading any Affinity data.",
    input: { type: "object", properties: {}, additionalProperties: false },
    output: STATUS_SCHEMA,
    async run(_input, call) {
      const problems = [...parts.problems]
      const signals: Record<string, AccountSignal> = {}
      // A server that is connecting, or whose state is unknown, says nothing about the sign-in: the recorder keeps the last state it knew.
      const unsettled = new Set<string>()
      for (const profile of parts.profiles) {
        try {
          const server = await parts.provider.serverState(profile.alias)
          const signal = signalOf(server)
          signals[profile.alias] = signal
          if (server.state === "pending" || server.state === "unknown") unsettled.add(profile.alias)
          // An alias in error is a plugin problem too, so the answer's own state says so and its next step is the reason.
          if (signal.state === "error") {
            const detail =
              server.state === "pending" ? `${profile.alias}: ${signal.reason}. Ask again in a few seconds.` : `${profile.alias}: ${signal.reason ?? "the account is in error"}`
            problems.push(redactReason(detail))
          }
        } catch (error) {
          const reason = redactReason(error instanceof Error ? error.message : String(error))
          signals[profile.alias] = { state: "error", reason }
          problems.push(redactReason(`${profile.alias}: ${reason}`))
        }
      }
      const accounts = accountStatuses(parts.profiles, signals)
      accountEvents.record(
        accounts.filter((account) => !unsettled.has(account.alias)),
        {
          traceparent: call.traceparent,
          ...(call.tracestate === undefined ? {} : { tracestate: call.tracestate })
        }
      )
      return statusAnswer({
        manifest,
        version,
        hostVersion: parts.hostVersion,
        accounts,
        problems,
        unguardedAgents: await call.unguardedAgents()
      })
    }
  }
}
