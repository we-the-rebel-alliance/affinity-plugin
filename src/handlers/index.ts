/**
 * The one handler table, by the method's name in the manifest.
 *
 * The plugin's own three reads have handlers. Every one of Affinity's write-capable tools also has a declared action,
 * whose preview and commit handlers wrap the vendor tool; the preview writes nothing and the commit takes its plan.
 * Affinity's read tools stay pass-through methods: the vendor's server owns them, so `register` refuses a handler for
 * an `mcp:` row and this table has none.
 */
import type { AccountProfile, AccountStatus, DynamicAccountsManager } from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { HandlerTable } from "@we-the-rebel-alliance/plugin-contract/register"
import type { AccountListEntry } from "../accounts.ts"
import type { DailyCallBudget } from "../daily-limit.ts"
import type { Provider } from "../provider/index.ts"
import { accountsAddHandler, accountsHandler, accountsRemoveHandler } from "./accounts.ts"
import { actionHandlers } from "./actions.ts"
import { eventsHandler } from "./events.ts"
import { probeHandler } from "./probe.ts"
import type { CredentialRevision } from "./scope.ts"
import { createVerifiedOwners, statusHandler, type VerifiedOwnerCache } from "./status.ts"

/** What the table needs, from what setup already built. */
interface HandlerParts {
  readonly provider: Provider
  /** `ctx.app.version`, read once in setup. */
  readonly hostVersion: string
  /** What registering the accounts, or reading their options, could not do. */
  readonly accountProblems: readonly string[]
  /** The aliases and profiles the options name. */
  readonly profiles: readonly AccountProfile[]
  /** Live reader for merged static and dynamic accounts; falls back to `profiles` when omitted. */
  readonly getAccounts?: (() => readonly AccountProfile[]) | undefined
  /** Runtime dynamic account controls backing `accounts_add` and `accounts_remove`. */
  readonly dynamicAccounts?: Pick<DynamicAccountsManager, "add" | "remove"> | undefined
  /** Optional hook notified whenever `status` computes fresh account statuses (e.g. quiet skill surface). */
  readonly onStatuses?: ((statuses: readonly AccountStatus[]) => void | Promise<void>) | undefined
  /** Optional revision-checked owner cache so callers can clear an alias explicitly on revoke or remove. */
  readonly owners?: VerifiedOwnerCache | undefined
  /** Optional non-secret connection summary for `accounts_list`. */
  readonly accountDetails?: ((alias: string) => Promise<AccountListEntry>) | undefined
  /** Optional non-secret host credential/account revision, re-read for action plan binding. */
  readonly credentialRevision?: CredentialRevision | undefined
  /** Optional persisted per-account UTC-day call budget shared by both metered sources. */
  readonly dailyBudget?: DailyCallBudget | undefined
  /** The clock; tests fix it. */
  readonly now?: (() => number) | undefined
}

/** The handler table, built once per plugin instance. */
export function createHandlers(parts: HandlerParts): HandlerTable {
  const now = parts.now ?? Date.now
  const owners = parts.owners ?? createVerifiedOwners(parts.credentialRevision)
  const accountParts = {
    provider: parts.provider,
    profiles: parts.profiles,
    getAccounts: parts.getAccounts,
    dynamicAccounts: parts.dynamicAccounts,
    accountDetails: parts.accountDetails
  }
  return {
    status: statusHandler({
      provider: parts.provider,
      hostVersion: parts.hostVersion,
      problems: parts.accountProblems,
      profiles: parts.profiles,
      getAccounts: parts.getAccounts,
      onStatuses: parts.onStatuses,
      owners
    }),
    accounts_list: accountsHandler(accountParts),
    accounts_add: accountsAddHandler(accountParts),
    accounts_remove: accountsRemoveHandler(accountParts),
    events_list: eventsHandler({ provider: parts.provider, now, owners, dailyBudget: parts.dailyBudget }),
    probe: probeHandler(parts.provider, owners),
    ...actionHandlers(parts.provider, parts.credentialRevision === undefined ? {} : { credentialRevision: parts.credentialRevision })
  }
}
