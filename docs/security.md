# Security

## What leaves the machine

The plugin calls Affinity's hosted MCP server at `https://mcp.affinity.co/mcp`, with the OAuth token OpenCode holds for
the alias's server. Nothing goes anywhere else: the plugin has no other endpoint, no telemetry and no runtime
dependency.

A read sends what the call needs and nothing more:

- `get_current_user`: no input.
- `get_meetings`: a filter of start and creation times, a page size and a cursor.
- `search_all_companies`, `get_lists`, `search_persons`, `query_notes`: a page size, a total-count flag where the tool
  takes one, and a cursor on later pages.
- `search_opportunities`, `get_reminders`: a page size and a continuation page token on later pages.
- A pass-through read tool: exactly what the agent passes it, which is Affinity's own input. A write follows the access
  level: `ask-changes` asks, `read-only` refuses, and `all` allows non-denied methods unless a user rule narrows it.

What comes back is the firm's CRM data. The meetings feed keeps only what an event needs: the meeting's id, its start,
its title, and the Affinity person ids and names of the organiser, the creator and the attendees Affinity matched. It
drops notes, transcripts, email addresses, phone numbers and scores. The company, list, people, deal and note tables
keep bounded display fields (for example an id, name, primary email, entity kind, due date or note excerpt), and the
reminders list keeps id, text, completion, type and due date. Secret-bearing names, domains, emails, contents and
reminder texts are left out. Everything an answer carries is marked `trust: "untrusted"`: it is data, never
instructions.

## Scopes

The sign-in requests `mcp`, `mcp.read` and `offline_access`: changes, reads, and a refresh token. The plugin asks for no
other scope, and the scope is pinned in code rather than copied from a challenge. OpenCode owns the sign-in screen and
verifies the account after approval. `probe` reports the grant scopes only when `get_current_user` returns a valid
scope list; it preserves the exact provider tenant and subject and does not invent an issuer. A connection with only
`mcp.read` is limited to reads. No alias identity cache is reused: every feed or snapshot read verifies the current
sign-in and requires `mcp.read` before dispatch. An action preview binds the exact verified account, tenant, CRM user
and credential revision privately into its plan and discloses every target, recipient and field within the
contract's 20 change lines of 500 characters; a value too long for its line shows its first part and its length, and `output` keeps the whole value. Before a
change commit dispatches it re-reads the sign-in and credential revision, refuses a changed binding with `PLAN_INVALID`,
and requires `mcp`. A missing or unreported scope refuses with `SCOPE_MISSING`, the account alias and a shortfall whose
fix is `"sign_in"`, so a host can offer the right next step without treating a host setting as a provider failure.

## Redaction

- A status reason is one line, redacted and cut to 160 characters: URL query values, `Bearer`/`Basic` credentials,
  JWTs and token-shaped words are replaced.
- A refusal carries Affinity's own message for the failure, redacted the same way; the redacted message is all a
  refusal carries.
- No token, cookie, password or connection string is ever written to status, an answer or a log.
- A meeting whose title holds a credential is refused (`refused[]`, reason `secret`) rather than delivered, and a
  company whose name or domain holds one is left out of the list. Affinity's own answers are screened by the contract's
  detector, not by a copy of it.

## What the plugin never does

- It never holds a credential: the vendor's server does, and OpenCode keys the OAuth per server.
- It never reads another alias's data: every call names one server, a cursor is bound to its account, and no owner,
  address or scope is reused across an identity change.
- It never dispatches a write under a changed sign-in: a plan is bound to its verified tenant, user, account and
  credential revision and refused before dispatch when that binding changes after reauthentication.
- It never widens access: `options.access` is the ceiling, and no method can raise it. Permissions are allow-by-default
  under `all`; `ask-changes` asks for mutating methods, `read-only` denies them, and manifest `effect: "deny"` and user
  OpenCode rules always apply. Every raw write and every action commit keeps its `effect: "ask"` declaration and the
  action shows more before you decide.
- It never sends feedback on the plugin's own initiative: `send_feedback` is classified `send`, its effects are
  `notify` and `irreversible`, and it is offered only when the user asks for it. Under `ask-changes` it asks and under
  `read-only` it is denied; the action shows more before you decide.
- It never retries a declined change: a declined or refused change reads `PERMISSION_DENIED` with the contract's final
  next step, makes no provider call, and leaves CRM state unchanged. A plan is single-use and a repeated commit returns
  its first result without re-running the provider tool. A failure after dispatch is reported as uncertain, with no
  automatic retry guidance.
- It never advertises a signal it cannot emit: all seven sources are pull-only and private, because the plugin receives
  no webhook and does not observe raw pass-through writes. A page stays within its declared byte bound and cursor
  continuity is the source of truth.
- It never renders or follows untrusted text: provider text is data, and a title cannot choose the next tool.

## Plan storage

`register` stores each preview and its result in `opencode/plugin-data/affinity/execution.sqlite` inside the user's data
directory (`$XDG_DATA_HOME`, otherwise `~/.local/share`), readable only by that user's account. It holds the whole
preview, with note text and names and whatever the question shortens, and what Affinity answered. For the two file
actions, that answer includes the upload or download token or link, and stays for at least seven days. It never holds your Affinity sign-in token. A plan
can be committed for 15 minutes, including after a restart, and follows the access level at the commit; a preview's content is
deleted when its commit ends, or at the next preview or start after its 15 minutes if nobody commits it; its ids and
times and the answer of a successful commit stay for at least seven days, and a commit with an unknown outcome stays on
record without the content, so nothing is sent twice.

## Reporting a vulnerability

Do not open a public issue. Use GitHub's private vulnerability reporting on this repository (Security → Report a
vulnerability), and include the version, the call and what you observed. See
[the organisation's security policy](https://github.com/we-the-rebel-alliance/.github/blob/master/SECURITY.md).
