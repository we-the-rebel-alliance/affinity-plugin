/**
 * `accounts_list`: every configured Affinity account alias, in the options' order, without mutating active credentials.
 */
import type { AccountProfile } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { TRUST } from "@we-the-rebel-alliance/plugin-contract/events"
import type { JsonSchema } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { type MethodHandler, RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import { type AccountListEntry, serverName } from "../accounts.ts"
import type { Provider } from "../provider/index.ts"
import type { IdentityCache } from "./events.ts"

/** Strict answer schema for `accounts_list`. */
export const ACCOUNTS_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    accounts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          account: { type: "string", minLength: 1 },
          server: { type: "string", minLength: 1 },
          integrationID: { type: "string", minLength: 1 },
          credentialID: { type: "string", minLength: 1 },
          label: { type: "string", minLength: 1 },
          owner: { type: "string", minLength: 1 },
          active: { type: "boolean" }
        },
        required: ["account", "server", "active"],
        additionalProperties: false
      }
    },
    trust: { type: "string", enum: ["untrusted"] }
  },
  required: ["accounts", "trust"],
  additionalProperties: false
}

interface AccountsParts {
  readonly provider: Provider
  readonly profiles: readonly AccountProfile[]
  readonly accountDetails?: ((alias: string) => Promise<AccountListEntry>) | undefined
  readonly identityCache?: IdentityCache | undefined
}

async function entryFor(parts: AccountsParts, alias: string): Promise<AccountListEntry> {
  if (parts.accountDetails !== undefined) return parts.accountDetails(alias)
  const server = await parts.provider.serverState(alias).catch(() => ({ name: serverName(alias), state: "missing" as const }))
  const cachedOwner = parts.identityCache?.get(alias)?.owner.label
  return {
    account: alias,
    server: server.name,
    ...(cachedOwner === undefined ? {} : { owner: cachedOwner }),
    active: server.state === "connected"
  }
}

/** `accounts_list`: list every configured alias with its server, non-secret owner/label and active state. */
export function accountsHandler(parts: AccountsParts): MethodHandler {
  return {
    description: "List every configured Affinity account alias with its server, non-secret owner label and whether its sign-in is active.",
    input: { type: "object", properties: {}, additionalProperties: false },
    output: ACCOUNTS_SCHEMA,
    async run(input) {
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new RegisterError(refusal("INPUT_INVALID", "accounts_list input must be an object", "Pass {} with no extra fields."))
      }
      const extra = Object.keys(input)
      if (extra.length > 0) {
        throw new RegisterError(refusal("INPUT_INVALID", `accounts_list takes no input fields; remove ${extra.join(", ")}`, "Pass {} with no extra fields."))
      }
      const accounts = await Promise.all(parts.profiles.map((profile) => entryFor(parts, profile.alias)))
      return { accounts, trust: TRUST }
    }
  }
}
