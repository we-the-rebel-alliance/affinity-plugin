/**
 * `accounts_list`, `accounts_add` and `accounts_remove`: listing static and dynamic Affinity account aliases, and
 * adding or removing dynamic Way B aliases at runtime without editing `opencode.json` or restarting the plugin.
 */
import {
  ACCOUNTS_ADD_SCHEMA,
  ACCOUNTS_REMOVE_SCHEMA,
  type AccountProfile,
  type DynamicAccountAddInput,
  type DynamicAccountErrorCode,
  type DynamicAccountRemoveInput,
  type DynamicAccountsManager
} from "@we-the-rebel-alliance/plugin-contract/accounts"
import { TRUST } from "@we-the-rebel-alliance/plugin-contract/events"
import type { JsonSchema } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { type MethodHandler, RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import { type AccountListEntry, serverName } from "../accounts.ts"
import type { Provider } from "../provider/index.ts"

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

/** Strict answer schema for `accounts_add`. */
export const ACCOUNTS_ADD_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    alias: { type: "string", minLength: 1 },
    name: { type: "string", minLength: 1 },
    addedAt: { type: "string", minLength: 1 },
    label: { type: "string", minLength: 1 },
    ownerId: { type: "string", minLength: 1 },
    problems: { type: "array", items: { type: "string" } }
  },
  required: ["alias", "name", "addedAt", "problems"],
  additionalProperties: false
}

/** Strict answer schema for `accounts_remove`. */
export const ACCOUNTS_REMOVE_OUTPUT_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    alias: { type: "string", minLength: 1 },
    name: { type: "string", minLength: 1 },
    removed: { type: "boolean", const: true },
    problems: { type: "array", items: { type: "string" } }
  },
  required: ["alias", "name", "removed", "problems"],
  additionalProperties: false
}

function throwDynamicError(error: { readonly code: DynamicAccountErrorCode; readonly what: string; readonly next: string }): never {
  switch (error.code) {
    case "ACCOUNT_UNKNOWN":
      throw new RegisterError(refusal("ACCOUNT_UNKNOWN", error.what, error.next))
    case "UNSUPPORTED":
      throw new RegisterError(refusal("UNAVAILABLE", error.what, error.next))
    case "ACCOUNT_DUPLICATE":
    case "ACCOUNT_STATIC":
    case "ACCOUNT_INVALID":
      throw new RegisterError(refusal("INPUT_INVALID", error.what, error.next))
  }
}

interface AccountsParts {
  readonly provider: Provider
  readonly profiles: readonly AccountProfile[]
  readonly getAccounts?: (() => readonly AccountProfile[]) | undefined
  readonly dynamicAccounts?: Pick<DynamicAccountsManager, "add" | "remove"> | undefined
  readonly accountDetails?: ((alias: string) => Promise<AccountListEntry>) | undefined
}

async function entryFor(parts: AccountsParts, alias: string): Promise<AccountListEntry> {
  if (parts.accountDetails !== undefined) return parts.accountDetails(alias)
  const server = await parts.provider.serverState(alias).catch(() => ({ name: serverName(alias), state: "missing" as const }))
  return {
    account: alias,
    server: server.name,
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
      const profiles = parts.getAccounts?.() ?? parts.profiles
      const accounts = await Promise.all(profiles.map((profile) => entryFor(parts, profile.alias)))
      return { accounts, trust: TRUST }
    }
  }
}

/** `accounts_add`: persist and register a dynamic Affinity account alias at runtime. */
export function accountsAddHandler(parts: AccountsParts): MethodHandler {
  return {
    description:
      "Add a dynamic Affinity account alias at runtime, register its MCP server and reload without restarting the plugin. Optional input: alias, profile, label, ownerId.",
    input: ACCOUNTS_ADD_SCHEMA,
    output: ACCOUNTS_ADD_OUTPUT_SCHEMA,
    async run(input) {
      if (parts.dynamicAccounts === undefined) {
        throw new RegisterError(
          refusal("UNAVAILABLE", "dynamic account management is unavailable in this runtime", "Configure static accounts in options.accounts or restart the plugin host.")
        )
      }
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new RegisterError(refusal("INPUT_INVALID", "accounts_add input must be an object", "Pass { alias?, profile?, label?, ownerId? }."))
      }
      const result = await parts.dynamicAccounts.add(input as DynamicAccountAddInput)
      if (!result.ok) throwDynamicError(result)
      return result.value
    }
  }
}

/** `accounts_remove`: remove a dynamic Affinity account alias at runtime without disturbing sibling accounts. */
export function accountsRemoveHandler(parts: AccountsParts): MethodHandler {
  return {
    description:
      "Remove a dynamic Affinity account alias at runtime and unregister its MCP server without affecting other accounts. Static options.accounts aliases cannot be removed here. Input: alias.",
    input: ACCOUNTS_REMOVE_SCHEMA,
    output: ACCOUNTS_REMOVE_OUTPUT_SCHEMA,
    async run(input) {
      if (parts.dynamicAccounts === undefined) {
        throw new RegisterError(
          refusal("UNAVAILABLE", "dynamic account management is unavailable in this runtime", "Remove static accounts from options.accounts or restart the plugin host.")
        )
      }
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new RegisterError(refusal("INPUT_INVALID", "accounts_remove input must be an object", "Pass { alias }."))
      }
      const result = await parts.dynamicAccounts.remove(input as unknown as DynamicAccountRemoveInput)
      if (!result.ok) throwDynamicError(result)
      return result.value
    }
  }
}
