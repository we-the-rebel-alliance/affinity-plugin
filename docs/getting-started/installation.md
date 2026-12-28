# Installation

You need OpenCode `2.6.7`, the plugin's supported beta host. Another release starts and reports untested status; setup
refuses only when a required API is missing.
Nothing else is needed: the plugin has no runtime dependency, and the built entry is committed, so the install needs no
build step.

## Add the plugin

```sh
opencode plugin add github:we-the-rebel-alliance/affinity-plugin#v0.0.0-beta.7
```

`v0.0.0-beta.7` is a beta release for OpenCode 2.6.7.

## Sign in

Open OpenCode and open `/mcps`, then choose **affinity** and sign in (or run `opencode mcp auth affinity`). One account needs no options at
all. OpenCode owns the sign-in screen and connection state; the plugin supplies neutral provider copy and artwork
through `presentation.v1.json`.

The sign-in requests the scopes `mcp`, `mcp.read` and `offline_access`: changes, reads and a refresh token. Review
those requested scopes before approving; after connection, `probe` reports `scopes` only when Affinity's
`get_current_user` returns a valid grant scope list, and preserves the exact provider tenant and subject. A connection
limited to `mcp.read` can read but any change answers `SCOPE_MISSING` with a sign-in shortfall before dispatch; an
unreported scope list is refused the same way rather than assumed. Without a profile's `clientId`, the sign-in uses the host's Client ID Metadata Document URL (`options.oauth.clientId`,
e.g. `<app>/oauth/client.json`), which an Affinity administrator must allow once under **Settings → Manage Apps → New App
→ Client URL (CIMD)** (**Preview**, then **Add App**; requires **Manage all OAuth apps** on a Scale, Advanced, or
Enterprise plan). Alternatively, set `accounts.<alias>.clientId` (a UUID) to sign in as your organisation's own Public
OAuth app. See [Administrator setup in Affinity](../accounts.md#administrator-setup-in-affinity) for full steps.

## Several accounts

One alias per Affinity organisation or person, each signed in on its own:

```jsonc
// opencode.json
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/affinity-plugin#v0.0.0-beta.7",
      "options": {
        "accounts": {
          "work": {},
          "personal": {}
        }
      }
    }
  ]
}
```

Each alias is one Affinity MCP server, `affinity` for the default account and `affinity-<alias>` for the others, and
each is signed in through `/mcps` (or `opencode mcp auth affinity-<alias>`). OpenCode keys the OAuth per server, so two organisations stay apart. The plugin's own
methods take `account`; Affinity's pass-through MCP tools take no `account` field and are selected by their server
namespace, such as `affinity-work_`. See [Accounts](../accounts.md) for the profile and the server names.

## Check the sign-in

Ask OpenCode for the plugin's status, or call it in Code Mode:

```js
await tools.affinity.status()
```

Every account's state is one line. An account that needs a sign-in reads `needs_sign_in` and names the server to
choose in `/mcps` (or pass to `opencode mcp auth <server>`).

## Next

- [Quickstart](quickstart.md): the first question.
- [Configuration](../configuration.md): every option and an example.
