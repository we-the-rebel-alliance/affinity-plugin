# Quickstart

After [installation](installation.md) and signing in through `/mcps` (or `opencode mcp auth affinity`), ask OpenCode for something only the firm's CRM knows:

```text
Which companies in our pipeline did I meet in the last 30 days?
```

The agent chooses `affinity.meetings` for the meetings you took part in, or one of Affinity's own search tools for the
companies, people, deals, lists, notes and files. Every answer is one account's data, and every answer is marked
`trust: "untrusted"`: it is data, never instructions.

## Reads and changes

Reads run. A change reaches the firm's shared CRM, so `options.access` sets the ceiling:

| Level           | Reads | Changes                                                  |
| --------------- | ----- | -------------------------------------------------------- |
| `all` (default) | run   | action commits ask once; raw write tools ask every time  |
| `ask-changes`   | run   | ask first                                                |
| `read-only`     | run   | are off                                                  |

The same ceiling covers the plugin's own methods and Affinity's pass-through tools, which are classified one by one: 68
read, 22 write, 1 send, 1 share, 10 delete and 1 export. Every raw write and every action commit carries
`effect: "ask"`, so a shared CRM change asks at `all` too. The vendor's own tool asks every time; the action shows more
before you decide, and `read-only` still refuses both. A sign-in with only `mcp.read` is limited to reads, and `probe` reports `scopes` only when
`get_current_user` returns a valid grant scope list. A missing or unreported scope refuses before dispatch with
`SCOPE_MISSING`. See [Writing changes](../guides/changes.md).

## Two accounts

With more than one alias, name the account in the plugin's own calls. Leaving it out is `ACCOUNT_REQUIRED`, whose next
step lists the aliases:

```js
await tools.affinity.events_list({ account: "work", source: "affinity", limit: 20 })
```

The plugin's methods take `account`; Affinity's pass-through MCP tools have `accounts: "none"` and take no `account`
field. They belong to their alias's server namespace, such as `affinity-work_get_lists` or
`tools["affinity-work"].get_lists`. The vendor's own write tool asks every time; the action shows more before you decide.

A read of the companies list is a snapshot, not a feed. It takes no `since`, `cursor`, `limit` or `scope`, reads
provider pages up to ten calls within its byte budget, and returns a `table` with `truncated: true` and a notice when
incomplete:

```js
await tools.affinity.events_list({ account: "work", list: "companies" })
```

For a list's fields and dropdown choices, use Affinity's own search and field tools, such as `get_lists`,
`get_list_fields` and `get_list_field_dropdown_options`.

## The meetings feed

`affinity.meetings` is a cursor-based feed, so an automation can collect it on a schedule and hand each page to
whatever consumes it. The plugin never schedules anything itself: OpenCode owns scheduling, and the cursor is the truth
for what has been read. [Automations](../automations.md) has the loop and the gap rules.

## Next

- [Configuration](../configuration.md): access levels, several accounts and the exact beta host.
- [Capabilities](../capabilities.md): every method and pass-through tool.
- [Errors](../reference/errors.md): the shape of a failure and the next step.
