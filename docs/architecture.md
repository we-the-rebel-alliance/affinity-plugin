# Architecture

One `register` call wires the plugin's methods through the contract's doors (agent tool, Code Mode and RPC). Affinity's
own tools stay Affinity's: the manifest declares them, and the plugin's only code around a write is the action's
preview and commit wrapper, never a copy of the vendor's input or answer.

## Layers

| File                      | Does                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`            | `Plugin.define`, `assertHost`, `readSkills`, `registerSkills`, `registerAccounts`, one `register`                |
| `src/manifest.ts`         | reads `../package.json`; the manifest and the installed version                                                  |
| `src/accounts.ts`         | the profile, the one server name per alias, the MCP server config                                                |
| `src/skills.ts`           | reads every `skills/<id>/SKILL.md`, parses its YAML frontmatter (including `>` and `|` block scalars), checks it and registers it with `ctx.skill.transform` |
| `src/provider/index.ts`   | the only place the endpoint is named; `ctx.tool.list()` and `tool.execute` per alias; the contract's error codes |
| `src/provider/answers.ts` | Affinity's API v2 field names; the readers for meetings, whoami, company, list, person, deal, reminder and note pages |
| `src/handlers/`           | `status`, `events_list`, `probe`, `scope`, quota cost, the action preview and commit handlers, and the handler table |
| `src/mcp-routes.ts`       | routes each raw Affinity write to its declared action for the shared MCP action allowance                         |

`dist/index.js` is committed: OpenCode installs the package as it is, so the bundle ships with the source, and
`npm run check` rebundles it and fails when the committed file is stale.

## The provider

The endpoint is `https://mcp.affinity.co/mcp`, named once in `src/provider/index.ts`. A call never builds a tool's name
by hand: `accountName("affinity", alias)` derives the server (`affinity`, `affinity-work`, …) and `toolAction(server,
tool)` derives the effective tool id (`affinity-work_get_meetings`), exactly as OpenCode does. The provider looks the
alias's server up in `ctx.mcp.list()` and refuses fast when it cannot take a call:

| Server state                 | Answer                                       |
| ---------------------------- | -------------------------------------------- |
| `connected`                  | the call runs                                |
| `needs_auth`                 | `NEEDS_SIGN_IN`, naming the alias to sign in |
| `pending`                    | `UNAVAILABLE`: still connecting, try again   |
| `failed`, `disabled`, absent | `UNAVAILABLE` with the state and a next step |

Affinity's own failure is mapped, one redacted line: a provider rate limit or quota refusal is `RATE_LIMITED` (its
numeric provider limits are unverified here), a missing scope `SCOPE_MISSING` with the account and a sign-in shortfall,
a refused permission rule `PERMISSION_DENIED` with the contract's final declined next step, anything else
`UNAVAILABLE`. A missing or unreadable answer is unknown, never zero: `get_meetings` that does not answer a page is
`UNAVAILABLE`, not an empty page.

## Pass-through tools and the account

Every one of Affinity's 103 tools is an explicit `mcp:<tool>` row, with `accounts: "none"` and `operations: ["<tool>"]`.
Each write-capable tool also has a `preview_<tool>` read and a `commit_<tool>` wrapper, plus its `capabilities.actions` row
with a title, description, explicit `reversible: false` and combined `effects`. All 35 raw write routes and all 35 commit
wrappers keep `effect: "ask"` declarations; under plugin-contract v0.8.3 `all` allows non-denied methods by default,
`ask-changes` asks for mutating methods, `read-only` denies them, and user OpenCode rules and `effect: "deny"` still
apply. The shared MCP action allowance passed to `register` lets the inner vendor call of an in-flight action commit (or
preview dry run) run without a second question, for that action's exact alias tool. That is
the contract's reading (§5, §6): the account an MCP tool runs as is the server
that carries it, not a field in its input. The register refuses a handler for an `mcp:` method, and the vendor owns the
tool's input. The plugin's own methods take `account` and resolve it through the contract's `accounts` module.

The seven sources are personal (`private: true`), carry their categories (`meeting`, `work` and `document`), declare
only their read operations and advertise no signal. They are pull-only, because the plugin receives no webhook and does
not observe raw pass-through writes.
A preview call writes nothing. It reads the verified sign-in through `get_current_user`, binds the exact account, tenant,
CRM user and credential revision privately into the plan, and discloses every target, recipient and payload field
within the contract's 20 change lines of at most 500 characters; a value too long for its line shows its first part and its length, and `output` keeps the whole value. A commit re-reads the current sign-in and credential revision, refuses a changed
binding before dispatch, then checks the sign-in's `mcp` scope, runs at most once per plan, and a replay returns the
first result without re-running the provider tool. A failure after dispatch is reported as uncertain without automatic
retry guidance.

## Skills

`readSkills()` reads every `skills/<id>/SKILL.md` once at setup and parses its frontmatter as YAML. It validates that
the frontmatter `name` equals the directory, that a description exists and that the body is not empty, then
`registerSkills(ctx, skills)` adds each skill through OpenCode's skill editor. A `>` or `|` block scalar registers its
folded or literal text, never the marker. A malformed file throws `SCHEMA_VIOLATION` at setup with a fix-the-file next
step, so a broken package fails with one clear error instead of loading without its skills.

## Fresh identity on every read

No alias identity is cached. `get_current_user` is read freshly for every meetings listing, every CRM snapshot, probe
and action preview or commit, so a reauthentication, account switch, address change or scope change is observed before
any read or write is dispatched. The owner, matching address and scopes of one call are never reused for another call
or alias. Each table snapshot still reads provider pages up to its bounded call and byte budget, marking its table
`truncated: true` with a notice when it cannot finish, and the reminders list is capped at 50 screened items.

## Cursors

A cursor is the contract's bound cursor: `{ plugin: "affinity", source: "affinity", account: <alias> }`, with the
listing's state inside (its position, its late-feed generation and the spans it has learned). Its position is a total
order over `(start time, Affinity's meeting id as the exact string it sent)`, and a read resumes strictly after that
pair: the id is never turned into a number, because two ids beyond `Number`'s safe range can collapse to one value, and
a tie-breaker that cannot tell them apart repeats one meeting and skips the other at a page boundary. A cursor from
another alias is `CURSOR_INVALID`, never a silent restart. The snapshot carries no cursor.

## OpenCode APIs used

`ctx.app.version` (the host gate), `ctx.options`, `ctx.mcp.transform` (through `registerAccounts`), `ctx.tool.list()`
and `tool.execute` (the provider), `ctx.skill.transform` (the two skills), the shared MCP action allowance passed to
`register`, and everything `register` itself wires (`ctx.agent.transform`, `ctx.tool.transform`, `ctx.rpc.register`,
`ctx.permission.assert`). No internal API is used.
The plugin installs no `ctx.tool.hook`, advertises no signal and declares no bus event: it receives no webhook and does
not see changes made elsewhere, so it does not invent a feed. A write follows `options.access` and OpenCode rules;
the action shows more before you decide.

The connection screen is host-owned. `presentation.v1.json` supplies neutral provider copy and icons, with descriptions
for all three requested scopes; OpenCode chooses the account method, renders the review, verifies the selected account
after approval and shows the grant scopes a fresh probe reports only when `get_current_user` returns a valid scope list.
Wrong-account observations fail verification.

## Tests

| Suite              | Proves                                                                                                                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/unit`        | the manifest against the recorded 103-tool list, quota metering declarations, description length budgets, provider names, errors and scope shortfalls, the meetings page and its cursor and byte bounds, fresh auth with no identity reuse, the seven source snapshots' pagination, screening and completeness, probe's exact subject and scope evidence, status, accounts and revocation, action binding and bounded disclosure, confirmation policy and nested raw-write allowance concurrency, synthetic CRM discovery and state, connection screens, skills, refusals and repository style |
| `test/conformance` | the real handlers over a mutable synthetic Affinity CRM for `work` and `personal`, recorded into `fixtures/conformance.json`                                                            |
| `test/host`        | the built bundle in the real OpenCode 2.6.7 host: id, namespace, tools, RPC, status, the access rules, a confirmed list change, a credential-revision refusal, a declined feedback request, and the skills list in an empty project |
| `test/pack`        | the tarball `npm pack` builds, its manifest is v2, and its entry loads                                                                                                                 |
