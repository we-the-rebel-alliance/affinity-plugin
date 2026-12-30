# Writing changes

Affinity's own tools make every change. The plugin adds no write of its own. Every write-capable tool is also a
declared action, with a preview that writes nothing and a commit that runs the tool once the person confirms. The action
shows more before you decide, whether from an agent or from an app. Under `ask-changes` every mutating method asks;
under `read-only` every change is refused; under `all` non-denied methods run by default and OpenCode rules can ask or
deny them.

## What a change reaches

| Class    | Tools | What it does                                                     |
| -------- | ----- | ---------------------------------------------------------------- |
| `read`   | 68    | reads a company, person, deal, list, note, file or meeting       |
| `write`  | 22    | creates or updates one of them                                   |
| `send`   | 1     | sends Affinity feedback; offer it only when the person asks      |
| `share`  | 1     | creates a list, which the firm can see                           |
| `delete` | 10    | deletes or merges; the merge cannot be undone                    |
| `export` | 1     | issues a download token for a file                               |

Every change reaches the firm's shared CRM. A colleague may see it as soon as Affinity answers, and every call is
subject to the firm's shared monthly API quota.

## Preview and commit

Each write-capable tool declares an action, `affinity.<tool>`, with a title, a one-sentence description, an explicit
`reversible` flag and combined `effects`. Its input is the tool's own schema with a title on every rendered property, at
every depth. No action claims reversibility because there is no separate tested undo action. The effects say what the
change reaches: `notify` for the 22 creates and updates in the shared
CRM; `notify` and `irreversible` for `send_feedback` and `create_list`; and `irreversible` for the 10 deletes and merges
and the file download token. None is `local`: all change shared CRM state.

The preview method, `preview_<tool>`, is a read that writes nothing: it discovers the verified sign-in, binds the exact
account, tenant, CRM user and credential revision privately into the plan, and answers the account and every target,
recipient and field the commit would send, with `trust: "untrusted"`. Delete and merge previews name their target first,
add a sentence saying what else is deleted or replaced (for `update_person`, `update_company`, `update_note` and
`update_opportunity`, list fields **replace** the whole existing list and `[]` clears it), and call the vendor with
`confirm: false` where the tool declares `confirm` to show the vendor's names, counts and warning. Each field appears
on one line within the contract's 500-character limit; a longer value shows its first part and its length with the whole
value kept in `output`. A payload with more than 20 preview lines is refused with `INPUT_INVALID`. The shared monthly
API quota sentence appears last. The register mints an unguessable `planId` for that answer.
The commit method, `commit_<tool>`, takes only `{ planId }`, re-reads the current sign-in and credential revision, and
refuses with `PLAN_INVALID` if the binding changed, for example after a reauthentication or alias switch. It then
checks that the sign-in holds the `mcp` write scope and runs the vendor tool as the account the plan recorded, once. A
missing or unreported scope refuses before dispatch with `SCOPE_MISSING` and a sign-in shortfall. An agent's commit
follows the access level, so `ask-changes` asks at the commit and `read-only` refuses it; an app's carries a
host-signed, single-use grant bound to the action, the commit method and the exact input. A missing, used or expired plan is refused before Affinity is called. A completed plan
replayed with the same `planId` returns its first result without running the vendor tool again.

If a commit fails or times out after dispatch, the outcome is uncertain. The refusal tells the caller to check Affinity
for the change before starting a new preview and not to retry automatically; tell the person what is known before any
new attempt.

Both methods call Affinity: a preview makes one `get_current_user` call (or two when it also runs a `confirm: false` dry
run) and reports the exact count in `cost`; a successful commit makes two calls, the sign-in check and the vendor tool,
and reports them in `cost`. Both answers count Affinity MCP calls
as `{ units: [{ per: "call", count }] }` with no USD amount. The preview's last line also discloses that Affinity
calls use the firm's shared monthly API quota and that the per-call USD price is unknown. No action carries `spend`:
quota use alone is not a monetary charge.

The action's input accepts an optional `account` beside the tool's fields. The preview's `output` is the call a person
reviews, so an app can show exactly what will change before it asks for the grant. For example, preview
`preview_create_list_entry` for a list and entity, review the call, then commit its `planId` to add the entry. A declined
commit leaves the list unchanged. A pass-through MCP tool takes no `account` field: each alias is its own server
namespace, such as `affinity-work`.

## Access levels

`options.access` is the ceiling for the plugin's own methods and for Affinity's pass-through tools:

| Level           | Reads | Changes                                                    |
| --------------- | ----- | ---------------------------------------------------------- |
| `all` (default) | run   | run by default; user rules may ask or deny                 |
| `ask-changes`   | run   | ask first                                                  |
| `read-only`     | run   | are off                                                    |

Permissions are allow-by-default under `all`: every non-denied method runs without forcing a prompt, and a person adds
OpenCode permission rules when they want prompts or denials. `ask-changes` asks in OpenCode's own permission prompt,
which every client can answer. `read-only` is a hard ceiling: a write, send, share, delete or export is refused, and no
tool can raise the level. A manifest `effect: "deny"` turns a method off at every level, and explicit user rules always
apply.

All 35 raw write routes, all 35 action commits and both dynamic account mutations follow the same access level and
OpenCode rules: under plugin-contract v0.8.3 `all` allows non-denied methods by default, `ask-changes` asks for mutating
methods, `read-only` denies them, and explicit user rules and manifest `effect: "deny"` always apply. The vendor's own
tool follows the same access level as its action commit; prefer the matching action because it shows more before you
decide. The inner vendor call of an in-flight action commit (or preview dry run) runs without a second question, for
that action's exact alias tool. A preview stays a read.

## What to ask before

An agent asks first before a delete or a merge, because neither can be undone. It also asks before a change that reaches
another person, a shared list, an export or `send_feedback`, whichever access level is set. When a prompt is declined,
the call answers `PERMISSION_DENIED` with the contract's final next step and makes no change; say nothing changed and do
not ask again or look for another tool. Prefer the matching action because it shows more before you decide.

## Skills

The plugin ships two skills, and OpenCode loads both when the plugin starts:

- `affinity` says when to use the plugin, how to find a company, a person or a deal, how to pick an account alias,
  how the pass-through tools name their server namespace, and what a quota refusal means.
- `affinity-write` says what a change reaches (the firm's shared CRM, the organisation, a colleague or Affinity itself),
  how the preview and commit work, when to ask, and that a failed commit is checked rather than retried automatically.

## The quota

Affinity can refuse a call for a burst limit or its shared monthly API quota. This repository holds no cited vendor URL
and retrieval date for that quota, its numeric monthly allowance or its burst limits, so those provider limits are
unverified here. Do not assume or publish a numeric provider limit from this plugin. The plugin maps such refusals to
`RATE_LIMITED`. Treat every plugin call and raw pass-through MCP tool call as consuming the shared quota, including the
sign-in checks nested in the plugin's handlers and actions.

The quota is a call allowance, not a per-call dollar price: every source declares cost class `metered` with no price
units, so the unit price is unknown, never free or zero. `cost` reports the exact Affinity MCP calls the plugin
dispatched as call units only, with no USD amount and no dollar conversion; a vendor tool can make further provider
calls inside its own execution. Do not treat a call count as a zero-dollar price or infer a monetary bound from the
quota.

The plugin's own bounds are enforced in code and tests: a listing makes its sign-in check plus at most ten
`get_meetings` calls, usually one, and reports the exact total in `cost`. Each CRM snapshot reads its sign-in check plus at most ten provider pages, reports the exact total in `cost`, and marks
its table incomplete if more remain.
`probe` reports one call. A preview reports one call, or two with a dry run, and a successful commit reports two. A refusal reads `RATE_LIMITED`;
wait, do not retry in a loop, and ask an Affinity admin if the message names the monthly quota. After a failed change,
do not retry automatically; check Affinity for the change first.
