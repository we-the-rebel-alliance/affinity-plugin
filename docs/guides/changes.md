# Writing changes

Affinity's own tools make every change. The plugin adds no write of its own. Every write-capable tool is also a
declared action, with a preview that writes nothing and a commit that runs the tool once the person confirms. An agent
may call the pass-through tool directly under OpenCode's permission ask; an app uses the action's preview and commit
under a host-signed grant.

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

## Preview and commit

Each write-capable tool declares an action, `affinity.<tool>`, whose input is the tool's own schema with a `title` on
every property. The action's effect says what it reaches: `local` for a create or update the firm can change again,
`notify` when it reaches Affinity or shares a list with the organisation, and `irreversible` for a delete, a merge or a
file download token.

The preview method, `preview_<tool>`, is a read: it answers the account and the exact fields the commit would send,
with `trust: "untrusted"`, and writes nothing. The register mints an unguessable `planId` for that answer. The commit
method, `commit_<tool>`, takes only `{ planId }` and runs the vendor tool as the account the plan recorded, once. An
agent's commit carries OpenCode's permission ask; an app's carries a host-signed, single-use grant bound to the action,
the commit method and the exact input. A missing, used or expired plan is refused before Affinity is called.

The action's input accepts an optional `account` beside the tool's fields. The preview's `output` is the call a person
reviews, so an app can show exactly what will change before it asks for the grant.

## Access levels

`options.access` is the ceiling for the plugin's own methods and for Affinity's pass-through tools:

| Level           | Reads | Changes   |
| --------------- | ----- | --------- |
| `all` (default) | run   | run       |
| `ask-changes`   | run   | ask first |
| `read-only`     | run   | are off   |

`ask-changes` asks in OpenCode's own permission prompt, which every client can answer. `read-only` is a hard ceiling: a
write, send, share, delete or export is refused, and no tool can raise the level.

`send_feedback` asks first at `all` and at `ask-changes`, because its method declares `effect: "ask"` in the manifest.
The ask belongs to the plugin, so a person approves every feedback send even when everything else runs without a
question.

## What to ask before

An agent asks first before a delete or a merge, because neither can be undone. It also asks before a change that reaches
another person, such as a note a colleague will see, or a list the firm shares. A create or an update that the person
asked for runs without a second question at `all`. `send_feedback` is never silent: the host prompts a person for it at
`all` as well, so an agent never sends one on its own.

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
