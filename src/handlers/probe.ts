/**
 * `probe`: who is signed in for one account alias, from Affinity's own `get_current_user` call, and nothing else.
 *
 * The owner preserves the exact tenant and subject bytes the provider names, in the scheme-qualified id
 * `affinity:tenant:<tenant>:user:<subject>` and in `owner.orgs`; no issuer is invented from the alias or the call. The
 * label is the person's name and their organisation; an email address is never part of an answer. The scopes are the
 * grant's own, included only when `get_current_user` returned a valid scope list; requested scopes are never assumed.
 */
import { type EventsOwner, PROBE_SCHEMA, probeResult } from "@we-the-rebel-alliance/plugin-contract/events"
import { type MethodHandler, RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import type { CurrentUser } from "../provider/answers.ts"
import type { Provider } from "../provider/index.ts"
import { quotaCost } from "./quota.ts"
import { signedInUser } from "./scope.ts"
import type { VerifiedOwnerCache } from "./status.ts"

/** The one source every page, probe and cursor names. `events_list` imports it, so the id is written once. */
export const SOURCE = "affinity"
/** The most characters an owner label may take. */
const LABEL_MAX = 200

/** At most `max` characters, never splitting a surrogate pair. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const code = text.charCodeAt(max - 1)
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? max - 1 : max)
}

/** One readable line of label text; names are labels, never identity. */
const line = (text: string) =>
  text
    .replace(/\p{Cc}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()

/** The owner of a sign-in: the exact tenant and subject, and a readable label of their name and organisation. */
export function ownerOf(user: CurrentUser): EventsOwner {
  const name = user.name === undefined ? undefined : line(user.name)
  const tenant = user.tenantName === undefined ? undefined : line(user.tenantName)
  const label = name !== undefined && tenant !== undefined ? `${name} (${tenant})` : (name ?? tenant ?? "Affinity user")
  return {
    id: `affinity:tenant:${user.tenantId}:user:${user.userId}`,
    label: clip(label === "" ? "Affinity user" : label, LABEL_MAX),
    orgs: [{ id: `affinity:tenant:${user.tenantId}`, label: clip(tenant === undefined || tenant === "" ? user.tenantId : tenant, LABEL_MAX) }]
  }
}

/** The grant's scopes, exactly as the provider reported them; omitted when the provider gave no scope evidence. */
function scopesOf(user: CurrentUser): readonly string[] | undefined {
  if (user.scopes === undefined) return undefined
  const scopes: string[] = []
  const seen = new Set<string>()
  for (const scope of user.scopes) {
    if (seen.has(scope)) continue
    seen.add(scope)
    scopes.push(scope)
    if (scopes.length >= 64) break
  }
  return scopes
}

/** The `probe` handler. */
export function probeHandler(provider: Provider, owners?: VerifiedOwnerCache): MethodHandler {
  return {
    description: "Read who is signed in to Affinity for one account alias, and the grant scopes the provider reports, without reading any recorded data.",
    input: {
      type: "object",
      properties: {
        source: { type: "string", enum: [SOURCE], title: "Source", description: 'The source to probe; only "affinity".' }
      },
      additionalProperties: false
    },
    output: PROBE_SCHEMA,
    async run(input, call) {
      const source = input["source"]
      if (source !== undefined && source !== SOURCE) {
        throw new RegisterError(refusal("SOURCE_UNKNOWN", "This plugin probes one source, affinity", 'Leave source out, or pass "affinity".'))
      }
      const started = await owners?.begin(call.account)
      const user = await signedInUser(provider, call.account, call)
      const owner = ownerOf(user)
      if (started !== undefined) await owners?.record(call.account, owner, started)
      const scopes = scopesOf(user)
      return probeResult({ source: SOURCE, account: call.account, owner }, { ...(scopes === undefined ? {} : { scopes }), cost: quotaCost(1) })
    }
  }
}
