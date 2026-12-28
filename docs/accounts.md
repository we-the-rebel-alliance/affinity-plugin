# Accounts

The credentials are Affinity's own: the plugin holds none. Accounts use the **mcp** mechanism, one Affinity MCP server
per alias, each with its own OAuth sign-in.

<!-- generated:accounts -->
Accounts are held by the **mcp** mechanism: the vendor's MCP server holds them.

| Field | Type | Required |
|---|---|---|
| `clientId` | string | no |
<!-- /generated:accounts -->

## One server per alias

| Alias      | MCP server          | Sign in with                             |
| ---------- | ------------------- | ---------------------------------------- |
| `default`  | `affinity`          | `/mcps`, then **affinity** (or `opencode mcp auth affinity`)                   |
| `work`     | `affinity-work`     | `/mcps`, then **affinity-work** (or `opencode mcp auth affinity-work`)         |
| `personal` | `affinity-personal` | `/mcps`, then **affinity-personal** (or `opencode mcp auth affinity-personal`) |

The name is the contract's one rule: `<name>` for the default account and `<name>-<alias>` for every other. A person
signs in and a tool is permitted under the same name, and a rule for one alias's tools never reaches another alias's.

With no `accounts` option the plugin has exactly one account, `default`. An empty map is also one `default` account.

## The profile

One field, optional: `clientId`, the client ID of your organisation's own Public OAuth app in Affinity, a UUID.

- Without it, the sign-in uses the host's Client ID Metadata Document URL (supplied via `options.oauth.clientId`, e.g.
  `<app>/oauth/client.json`), and the server sets no per-account client ID. An Affinity administrator must allow that URL
  once for the workspace first.
- With it, the OAuth request carries `client_id`, and the sign-in uses your organisation's own Public OAuth app instead.
  Use it when your firm requires its own app, or when Affinity answers `Unknown client_id` for the host's document.

## Administrator setup in Affinity

Before the first sign-in using the host's Client ID Metadata Document URL (`options.oauth.clientId`, e.g.
`<app>/oauth/client.json`), an Affinity administrator allows the app once for the workspace:

1. In Affinity, open **Settings → Manage Apps → New App → Client URL (CIMD)**.
2. Paste the host's Client ID Metadata Document URL (`options.oauth.clientId`, e.g. `<app>/oauth/client.json`).
3. Click **Preview**, then **Add App**.

This requires the **Manage all OAuth apps** permission and an Affinity **Scale**, **Advanced**, or **Enterprise** plan.
Affinity caches a copy of the metadata document; if the host changes its metadata document later, the administrator
clicks **Refresh Metadata**.

As an alternative, an administrator can register the organisation's own Public OAuth app in Affinity and supply its UUID
via `accounts.<alias>.clientId`.

The plugin declares this requirement in `presentation.v1.json` under `connection.setup` (`"kind": "provider_registration"`,
`"audience": "admin"`).

The requested scopes are always `mcp mcp.read offline_access`: changes, reads, and a refresh token. Without
`offline_access` the sign-in would expire without a refresh token, so the plugin pins it rather than trusting a challenge
to ask. OpenCode owns the connection screen and shows these requested scopes before approval, then the scopes the
provider actually grants. `probe` reports `scopes` only when `get_current_user` returns a valid grant scope list, and
keeps the exact provider tenant and subject in `affinity:tenant:<tenant>:user:<subject>` and `owner.orgs`; it does not
copy requested scopes or invent an issuer. A connection limited to `mcp.read` is read-only. Before dispatch, a change
requires `mcp` and a feed or snapshot read requires `mcp.read`; a missing or unreported scope answers `SCOPE_MISSING`
with the account and a sign-in shortfall.

The production `presentation.v1.json` sidecar is neutral and describes each requested scope. Hosts supply their own
product name, logo, accent and theme; the connection screen fixtures under `fixtures/presentation/` prove the neutral
and an alternate-brand rendering without leaking a host brand into the shipped sidecar.

## Choosing an account in a call

Every one of the plugin's own methods that signs in takes `account`, including action previews and commits. With one
account it may be left out; with more than one, leaving it out is `ACCOUNT_REQUIRED`, whose next step lists the aliases.
An alias the plugin does not have is `ACCOUNT_UNKNOWN`.

Affinity's pass-through MCP tools are different: they have `accounts: "none"` and take no `account` field, because the
account is the server namespace that carries them. The default alias's tools are named `affinity_<tool>` (or
`tools.affinity.<tool>` in Code Mode); another alias's tools are named `affinity-<alias>_<tool>` (or
`tools["affinity-<alias>"].<tool>`). The vendor's own write tool asks every time; the action shows more before you
decide and takes `account`.

```jsonc
// Code Mode or an automation
tools.affinity.events_list({ account: "work", source: "affinity", cursor })
await tools.affinity.probe({ account: "work" })
await tools["affinity-work"].get_lists()
```

A cursor is bound to its plugin, source and account: a cursor `work` issued is refused as `CURSOR_INVALID` when it is
passed for `personal`, never silently restarted.

## Signing out and switching

`opencode mcp logout <server>` signs an alias out, and `opencode mcp auth <server>` signs it in again, also as another
person. `accounts_list` lists every configured alias with its server, non-secret
label or owner where the host provides one, and `active` state without mutating active credentials. Disconnecting or
revoking one alias affects only that alias, and status shows it as `needs_sign_in`. Changing or removing an alias never
reuses another alias's grant or cursor; a cursor from one alias is refused under another with `CURSOR_INVALID`, and a
wrong-account call is refused before any provider tool runs.

No alias identity is cached across reads. Every feed or snapshot read verifies the current sign-in and `mcp.read` scope
before dispatch, and every action preview and commit reads the current sign-in and credential revision; a commit whose
exact tenant, user, address or credential revision differs from its plan is refused with `PLAN_INVALID` before its
vendor tool runs.
