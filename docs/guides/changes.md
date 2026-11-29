# Writing changes

Affinity's own tools make every change. The plugin writes no preview and keeps no plan: a change is one of Affinity's
pass-through tools, classified by what it reaches.

## What a change reaches

| Class    | Tools | What it does                                                     |
| -------- | ----- | ---------------------------------------------------------------- |
| `read`   | 68    | reads a company, person, deal, list, note, file or meeting       |
| `write`  | 22    | creates or updates one of them                                   |
| `send`   | 1     | sends Affinity feedback; offer it only when the person asks      |
| `share`  | 1     | creates a list, which the firm can see                           |
| `delete` | 10    | deletes or merges; the merge cannot be undone                    |
| `export` | 1     | issues a download token for a file                               |

Every change reaches the firm's shared CRM. A colleague may see it as soon as Affinity answers, and every call shares
the firm's monthly API quota.

## Access levels

`options.access` is the ceiling for the plugin's own methods and for Affinity's pass-through tools:

| Level           | Reads | Changes   |
| --------------- | ----- | --------- |
| `all` (default) | run   | run       |
| `ask-changes`   | run   | ask first |
| `read-only`     | run   | are off   |

`ask-changes` asks in OpenCode's own permission prompt, which every client can answer. `read-only` is a hard ceiling: a
write, send, share, delete or export is refused, and no tool can raise the level.

## What to ask before

An agent asks first before a delete or a merge, because neither can be undone. It also asks before a change that reaches
another person, such as a note a colleague will see, or a list the firm shares. A create or an update that the person
asked for runs without a second question at `all`.

## Skills

The plugin ships two skills, and OpenCode loads both when the plugin starts:

- `affinity` says when to use the plugin, how to find a company, a person or a deal, how to pick an account and what
  the quota allows.
- `affinity-write` says what a change reaches (the firm's shared CRM, the organisation, a colleague or Affinity itself)
  and when to ask before a delete or a merge.

## The quota

Affinity's hosted server applies the firm's monthly API quota to every call, read or change. A listing makes at most ten
`get_meetings` calls, usually one, and reports what it spent in `cost`. A refusal reads `RATE_LIMITED`; wait, do not
retry in a loop, and ask an Affinity admin if the message names the monthly quota.
