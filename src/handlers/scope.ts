/**
 * The sign-in a call reads from Affinity and the scope it needs before dispatch.
 *
 * `get_current_user` is the provider's own statement of who is signed in and which grant scopes it holds. A write
 * needs the `mcp` scope and a read needs `mcp.read`; when the provider does not report a usable scope list, or the
 * list lacks the scope, the call refuses before the provider operation runs. The requested scopes at sign-in are never
 * treated as evidence of a grant.
 */
import { type MethodCall, RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import { type CurrentUser, readCurrentUser } from "../provider/answers.ts"
import type { Provider, ProviderCallOptions } from "../provider/index.ts"

/** The provider scope a CRM read needs. */
export const READ_SCOPE = "mcp.read"
/** The provider scope a CRM change needs. */
export const WRITE_SCOPE = "mcp"

/** A non-secret host credential/account revision for one alias, when the host exposes it. */
export type CredentialRevision = (account: string) => Promise<string | undefined>

/** The exact sign-in a plan was previewed under: account, verified tenant/user/email, and credential revision. */
export interface ActionBinding {
  readonly account: string
  readonly tenant: string
  readonly user: string
  readonly email: string
  readonly credentialRevision: string
}

/** The verified sign-in and its exact binding, freshly read from the provider and host. */
export async function signInBinding(
  provider: Provider,
  account: string,
  call: MethodCall,
  credentialRevision?: CredentialRevision
): Promise<{ readonly user: CurrentUser; readonly binding: ActionBinding }> {
  const user = await signedInUser(provider, account, call)
  const host = credentialRevision === undefined ? undefined : await credentialRevision(account)
  return {
    user,
    binding: {
      account,
      tenant: user.tenantId,
      user: user.userId,
      email: user.email,
      credentialRevision: JSON.stringify([host ?? null, user.grantType ?? null, user.grantCreatedAt ?? null])
    }
  }
}

/** True when a plan's binding and the current sign-in binding are exactly equal. */
export function sameBinding(planned: ActionBinding, current: ActionBinding): boolean {
  return (
    planned.account === current.account &&
    planned.tenant === current.tenant &&
    planned.user === current.user &&
    planned.email === current.email &&
    planned.credentialRevision === current.credentialRevision
  )
}

/** Who is signed in to one alias, from one fresh `get_current_user` call. */
export async function signedInUser(provider: Provider, account: string, call: MethodCall, options?: ProviderCallOptions): Promise<CurrentUser> {
  const answer = await provider.call(account, "get_current_user", {}, call, options)
  const user = readCurrentUser(answer)
  if (user === undefined) {
    throw new RegisterError(
      refusal(
        "UNAVAILABLE",
        "Affinity's get_current_user did not name the organisation, the signed-in user and their address",
        "Try again; if it keeps failing, check the plugin's status."
      )
    )
  }
  return user
}

/**
 * Refuse before dispatch when the grant does not evidence `scope`: `SCOPE_MISSING` with the account and a sign-in
 * shortfall. A missing or malformed scope list is unknown, never treated as granted.
 */
export function requireScope(user: CurrentUser, scope: string, account: string): void {
  if (user.scopes?.includes(scope)) return
  const purpose = scope === WRITE_SCOPE ? "changes" : "reads"
  const what =
    user.scopes === undefined ? `the ${account} sign-in did not report the scopes its grant allows` : `the ${account} sign-in lacks the ${scope} scope to allow ${purpose}`
  throw new RegisterError(
    refusal("SCOPE_MISSING", what, `Sign in to Affinity again with the ${scope} scope, then try again.`, {
      account,
      shortfall: { what: `Affinity: allow ${purpose} for the ${account} account`, fix: "sign_in" }
    })
  )
}
