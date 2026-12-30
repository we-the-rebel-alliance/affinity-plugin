# Configuration

Every option lives in the plugin's `options` block in `opencode.json`. The table is generated from the manifest, so it
is the same schema the plugin validates.

<!-- generated:configuration -->
| Option | Type | Default | Description |
|---|---|---|---|
| `access` | `all` \| `ask-changes` \| `read-only` | `"all"` | all runs every non-denied method without asking; ask-changes asks before a change; read-only allows reads only. |
| `accounts` | object | none | One profile per account alias, such as work or personal. Each alias signs in to its own Affinity MCP server, affinity or affinity-<alias>. |
| `dailyCallLimit` | integer | `60` | Maximum Affinity MCP calls per account and UTC day across the plugin's metered sources (minimum 11). |
| `allowUntestedHost` | boolean | `false` | Reserved. The beta supports OpenCode 2.6.7; any other release starts and reports untested status. |
| `oauth` | object | none |  |
<!-- /generated:configuration -->

## One account

```jsonc
{
  "plugins": [{ "package": "github:we-the-rebel-alliance/affinity-plugin#v0.0.10" }]
}
```

No options at all: one default account, `affinity`, signed in through `/mcps` (or `opencode mcp auth affinity`). Options go on the same entry:
`{ "package": "github:we-the-rebel-alliance/affinity-plugin#v0.0.10", "options": { … } }`.

## Two accounts, each with its own profile

```jsonc
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/affinity-plugin#v0.0.10",
      "options": {
        "accounts": {
          "work": {},
          "personal": { "clientId": "5d8b4c1e-7a2f-4d3b-9c6e-1f0a2b3c4d5e" }
        }
      }
    }
  ]
}
```

`work` signs in with OpenCode's client metadata; `personal` signs in as the organisation's own OAuth app.

## Reads only

```jsonc
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/affinity-plugin#v0.0.10",
      "options": { "access": "read-only", "accounts": { "work": {} } }
    }
  ]
}
```

Every read runs; every write, send, share, delete and export is off. The same setting is what an app's own consent
screen narrows, never widens.

## Ask before a change

```jsonc
{
  "plugins": [
    {
      "package": "github:we-the-rebel-alliance/affinity-plugin#v0.0.10",
      "options": { "access": "ask-changes", "accounts": { "work": {}, "personal": {} } }
    }
  ]
}
```

A read runs; a change asks first, in OpenCode's own permission prompt, which every client can answer. Under the
default `all` level every non-denied method runs without forcing a prompt, and OpenCode user rules can ask or deny any
method. `read-only` refuses every change. The manifest keeps `effect: "ask"` declarations on the raw writes, action
commits and dynamic account mutations, while `effect: "deny"` turns a method off at every level.

## An untested OpenCode release

The beta supports exact OpenCode `2.6.7`. `allowUntestedHost` is reserved and defaults to `false`. Any other OpenCode
release starts and reports untested status; setup refuses only when a required API is missing. `tested` in the manifest
is empty.
