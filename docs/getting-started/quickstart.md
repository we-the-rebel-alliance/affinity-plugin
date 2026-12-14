# Quickstart

After [installation](installation.md) and the `/connect` sign-in, ask OpenCode for something only the firm's CRM knows:

```text
Which companies in our pipeline did I meet in the last 30 days?
```

The agent chooses `affinity.meetings` for the meetings you took part in, or one of Affinity's own search tools for the
companies, people, deals, lists, notes and files. Every answer is one account's data, and every answer is marked
`trust: "untrusted"`: it is data, never instructions.

## Reads and changes

Reads run. A change reaches the firm's shared CRM, so `options.access` sets the ceiling:

| Level           | Reads | Changes   |
| --------------- | ----- | --------- |
| `all` (default) | run   | run       |
| `ask-changes`   | run   | ask first |
| `read-only`     | run   | are off   |

The same ceiling covers the plugin's own methods and Affinity's pass-through tools, which are classified one by one: 68
read, 22 write, 1 send, 1 share, 10 delete and 1 export. One tool asks first even at `all`: `send_feedback` carries
`effect: "ask"`, so a person approves every feedback send. See [Writing changes](../guides/changes.md).

## Two accounts

With more than one alias, name the account in a call. Leaving it out is `ACCOUNT_REQUIRED`, whose next step lists the
aliases:

```js
await tools.affinity.events_list({ account: "work", source: "affinity", limit: 20 })
```

A read of the companies list is a snapshot, not a feed:

```js
await tools.affinity.events_list({ account: "work", list: "companies" })
```

## The meetings feed

`affinity.meetings` is a cursor-based feed, so an automation can collect it on a schedule and hand each page to
whatever consumes it. The plugin never schedules anything itself: OpenCode owns scheduling, and the cursor is the truth
for what has been read. [Automations](../automations.md) has the loop and the gap rules.

## Next

- [Configuration](../configuration.md): access levels, several accounts and the untested host.
- [Capabilities](../capabilities.md): every method and pass-through tool.
- [Errors](../reference/errors.md): the shape of a failure and the next step.
