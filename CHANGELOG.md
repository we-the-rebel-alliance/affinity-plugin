## [0.0.11] - 2026-12-30

- **Documentation:** removes stale pre-v0.8.3 `effect: "ask"` claims from the README, docs and skills. Under `options.access: "all"` permissions are allow-by-default; `ask-changes` asks for mutating methods, `read-only` denies them, and explicit user OpenCode rules and manifest `effect: "deny"` always apply. Keeps the canonical ten-section README and pins the install to `#v0.0.11`.
- **Skills:** documents all 35 declared actions in `skills/affinity-write/SKILL.md`, adding the 12 previously unlisted actions (`affinity.create-list-field-dropdown-option`, `affinity.delete-company`, `affinity.delete-list-field-dropdown-option`, `affinity.upsert-list-entry-field-values`, `affinity.delete-note`, `affinity.delete-opportunity`, `affinity.delete-person`, `affinity.update-reminder`, `affinity.delete-reminder`, `affinity.apply-suggested-field-updates`, `affinity.dismiss-suggested-field-updates` and `affinity.suggest-field-updates`), and keeps all seven declared sources documented with the `send_feedback` policy intact.
- **Release:** bumps `package.json` and `package-lock.json` to `0.0.11`, re-records `fixtures/conformance.json`, rebuilds `dist/index.js`, and updates the install pins to `#v0.0.11`.

## [0.0.10] - 2026-12-30

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.8.3` (commit `cccf84a31421717b335bde9f7d06bf86e5a863ec`) and rebuilds `dist/index.js`.
- **Permissions:** adopts allow-by-default permissions under `options.access: "all"`. `ask-changes` asks for mutating methods, `read-only` denies them, and manifest `effect: "deny"` and user OpenCode rules still apply. The `effect: "ask"` declarations stay on all 72 raw write, action commit and dynamic account mutation methods; `methodRequiresAsk` is no longer used.
- **Sources audit:** adds five metered, private snapshot sources beside `affinity.meetings` and `affinity.companies`: `affinity.lists` (`get_lists`, table), `affinity.people` (`search_persons`, table), `affinity.opportunities` (`search_opportunities`, table), `affinity.reminders` (`get_reminders`, list) and `affinity.notes` (`query_notes`, table). Each reads through `events_list` with `list: <name>`, verifies the current sign-in and `mcp.read` scope freshly, uses the shared per-account daily call budget, screens secret-bearing values, stays within 64 KB and marks a truncated table incomplete.
- **Actions audit:** keeps all 35 declared preview-then-commit actions covering every non-read vendor tool (22 write, 1 send, 1 share, 10 delete, 1 export). Affinity's declared MCP surface has no other mutating tool, so no action is invented; `send_feedback` remains a `send` with `effect: "ask"` and an irreversible action.
- **Release:** plain `0.0.10` version and `v0.0.10` tag; documentation, skills, conformance fixture, bundle and licence notices updated for the release.

# Changelog

## 0.0.9 (2026-12-28)

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.8.1` (commit `ac7885054679c116c4df5633dfd6a258063fd324`) and rebuilds `dist/index.js`.
- **Added accounts:** inherits `plugin-contract` `v0.8.1` dynamic account profile validation and status aggregation.

## 0.0.0-beta.7 (2026-12-28)

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.0.0-beta.10`, commit `6c48f63f9b427b3c12ce24d6d0b32621a3e65b31`, and rebuilds `dist/index.js`.
- **Daily call limit:** declares `dailyLimit: { limit: 60, unit: "call" }` on `affinity.meetings` and `affinity.companies`, sharing a persisted per-account UTC-day call counter configurable via `options.dailyCallLimit` (`11` to `1000000`, default `60`). Reads charge immediately before dispatch (so aborted, unauthenticated, or disconnected pre-dispatch failures consume no quota), return `RATE_LIMITED` with `retryAfterSec` to `00:00 UTC` when exhausted, stop mid-pagination with `more: true` (or `truncated: true` for companies) while keeping earlier progress, and fail closed with `UNAVAILABLE` if storage fails.
- **Persisted status owner cache:** persists verified account owners in plugin storage bound to each alias's active `(integrationID, credentialID)`, so `status` keeps showing the owner across restarts and omits it after sign-out or a new sign-in.
- **Affinity administrator setup:** documents the one-time workspace setup steps for allowing the host's Client ID Metadata Document URL (`options.oauth.clientId`) in Affinity under **Settings → Manage Apps → New App → Client URL (CIMD)** (requiring the **Manage all OAuth apps** permission on a Scale, Advanced, or Enterprise plan), refreshing cached metadata, or supplying an organisation's own Public OAuth app UUID via `accounts.<alias>.clientId`.
- **Execution timeout:** sets a 120-second `timeout.execution` limit (`EXECUTION_TIMEOUT_MS = 120_000`) on every registered Affinity MCP server.

## 0.0.0-beta.6 (2026-12-27)

- **Contract:** updates `@we-the-rebel-alliance/plugin-contract` to `v0.0.0-beta.5`, commit `3081bcae078bbaa07cdee097e6dc96427004bce5`, and rebuilds `dist/index.js`.

## 0.0.0-beta.5 (2026-12-27)

- **Contract:** pins `@we-the-rebel-alliance/plugin-contract` `v0.0.0-beta.4`, commit `df67af905f984eb7d88ec2eae63bedfa25e61bc2`.
- **OAuth options:** adds `options.oauth` forwarding (`redirectUri` and `clientId`) to Affinity MCP server configurations via `oauthClientOptions` and `openCodeOAuthConfig`.
- **Quiet skills:** gates skill registration with `createQuietSurface` until an account is connected, updating on status changes and disposing on teardown.
- **Dynamic accounts:** adds `accounts_add` and `accounts_remove` (`class: "admin"`, `effect: "ask"`, `accounts: "none"`) using `createDynamicAccountsManager`, with live `getAccounts` registration.
- **Cursor owner binding:** binds `events_list` cursors to the signed-in owner digest.
- **Status owner caching:** caches verified account owners keyed by credential revision and clears only the affected alias on revoke or disconnect.
- **Retry hints:** preserves `retryAfterSec` across rate-limited provider and action errors.
- **MCP status validation:** validates server status entries reported during status checks.
- **Conformance:** adds `ownerSwap` and `isolation` cases to `fixtures/conformance.json`.

## 0.0.0-beta.4 (2026-12-27)

- **Provider auth error mapping:** maps Affinity authentication failures (`HTTP 401`, `status:401`, `401: ...`, `unauthorized`/`unauthorised`, `unauthenticated`, `invalid_token`, `needs auth`, `needs sign-in`, `sign-in required`, `needs_sign_in`) to `NEEDS_SIGN_IN` with a redacted reason and `/mcps` / `opencode mcp auth <server>` sign-in guidance.
- **Linear-time status matching:** matches HTTP `401` and `429` status codes in linear time while excluding stack-trace coordinates, identifier segments, and count expressions with unit words. `RATE_LIMITED` and `SCOPE_MISSING` precedence is preserved.

## 0.0.0-beta.3 (2026-12-27)

- **Contract:** moves to `plugin-contract` v0.0.0-beta.3, commit `adf52f959f68bab604d8a28c457f7d60a1517986`.
- **Release workflow:** pins the shared release workflow to `we-the-rebel-alliance/.github` commit `676c58ee37ae4d3661ffca68150f37bfe84adabc`.

## 0.0.0-beta.2 (2026-12-27)

- **Sign-in instructions:** name `/mcps` and `opencode mcp auth <server>` for MCP server sign-in.
- **`status`:** reports a `pending` server as `error` ("the server is still connecting") and an unknown server status as `error` instead of `ready` or `pending`, and writes no account event for it.

## 0.0.0-beta.1 (2026-12-27)

- **Contract:** moves to `plugin-contract` v0.0.0-beta.2, commit `e6eb2d0715665d27fbe5f921171c5de224d2c3bd`.
- **Storage of previews:** the content of a preview is deleted from the local file when its commit ends, or at the next
  preview or start after its 15 minutes if nobody commits it. The answer of a successful commit stays for at least seven
  days, so a repeated commit gets the same answer and nothing runs twice.

## 0.0.0-beta (2026-12-27)

- **Contract:** moves to `plugin-contract` v0.0.0-beta.1, commit `db6f0b6c3d407022e0ec8527df9063589a33fc10`.
- **OpenCode 2.6.7 beta baseline:** updates the supported beta host from OpenCode `2.6.6` to `2.6.7`, leaves `tested`
  empty pending stock binary evidence, and moves the `@opencode/*` pins and lockfile to `2.6.7` with `@opencode/pty`
  staying at `0.6.1`.
- **Manifest v2:** `capabilities.version` is `2`, the exact supported host is OpenCode `2.6.6` with `tested` left empty
  pending stock binary evidence, and the plugin version is `0.0.0-beta`. Presentation stays at `schemaVersion: 1`.
- **Sources:** both sources are explicitly classified and personal: `affinity.meetings` is `meeting` and
  `affinity.companies` is `work`. Both are pull-only with no scope descriptor. The companies snapshot reads provider
  pages up to ten calls and the 65,536-byte budget, returns the `table` output with `truncated` and a notice when
  incomplete, and refuses `since`, `cursor`, `limit` and `scope`.
- **35 actions:** every action has a title, a one-sentence description, `reversible: false` (no separate tested undo
  action exists), combined `effects`, and titled and described rendered
  inputs. Shared CRM creates and updates are `notify`; `send_feedback` and `create_list` are `notify` and
  `irreversible`; the 10 deletes and merges and the file download token are `irreversible`. None is `local`. All 35 raw
  write tools and all 35 action commits carry `effect: "ask"`. The vendor's own tool asks every time; the action shows
  more before you decide, and a commit asks once (`read-only` still refuses both).
- **Confirmation and recovery:** previews write nothing but read the verified sign-in, bind the exact account, tenant,
  CRM user and credential revision privately into the plan, and disclose every target, recipient and field in at
  most 20 lines of 500 characters; a value too long for its line shows its first part and its length, and `output` keeps the whole value. Commits
  re-read the current sign-in and credential revision, refuse a changed binding with `PLAN_INVALID` before dispatch,
  check the sign-in's `mcp` scope, then run once under a plan or grant; repeated commits replay the first result without
  calling the provider again. Declined changes answer `PERMISSION_DENIED` with the contract's final next step. Missing or
  unreported scopes carry the account and a sign-in shortfall before dispatch. A failure after dispatch reports an
  uncertain outcome with no automatic retry guidance.
- **Quota metering:** both sources declare `metered` with no price units. The firm's shared monthly API quota is a call
  allowance, not a USD price; the per-call unit price is unknown, never free or zero. This repository cites no vendor URL
  or retrieval date for the numeric provider quota or burst limits, so those limits are unverified here. Every plugin
  answer that calls Affinity reports the exact Affinity MCP calls it dispatched in `cost`, identity checks included, as
  call units with no USD amount. Previews and commits disclose the quota and the unknown USD price; actions carry no
  `spend` effect because quota consumption alone is not a monetary charge. No dollar bound is inferred from call counts.
- **Fresh identity:** no alias identity is cached across reads. Every meetings listing and companies snapshot verifies
  the current sign-in and `mcp.read` scope before dispatch, so a reauthentication, account switch, address change or
  scope change is never masked by a stale owner, email or scope entry.
- **Accounts and probe:** the plugin's own methods take `account`; pass-through MCP tools have `accounts: "none"` and
  are selected by their server namespace (`affinity` or `affinity-<alias>`). `probe` preserves the exact provider tenant
  and subject in `affinity:tenant:<tenant>:user:<subject>` and `owner.orgs`, and includes `scopes` only when
  `get_current_user` returns a valid grant scope list.
- **Connection screens:** the production sidecar stays neutral and describes the requested scopes. Host-owned sign-in,
  grant scopes reported by `probe`, wrong-account refusal and neutral and alternate-brand screen fixtures are tested.
- **Synthetic CRM tests:** the fake Affinity MCP transport keeps mutable per-alias CRM state, so tests prove company and
  list discovery, field forms, alias isolation, page byte and item bounds, snapshot pagination and truncation, fresh
  auth without identity reuse, plan binding and reauthentication refusal, complete bounded disclosure refusal, nested
  raw-write guard concurrency, write and read scope preflight, one confirmed list change and a declined feedback request
  with no provider effect.
- **Skills and docs:** both skills and the generated and hand-written documentation describe the v2 fields, effects,
  scopes, server namespaces, bounds, per-call confirmation on raw writes and no-retry-on-uncertain behaviour. CI targets OpenCode `2.6.6`.
- **Contract:** `@we-the-rebel-alliance/plugin-contract` v0.0.0-beta, at commit `06404083bb6a9f201e05c95410afefcbee0ca570`.

## 0.0.8 (2026-12-20)

- Export `presentation.v1.json` and the SVG and PNG icons for neutral and branded hosts.
- Pin `plugin-contract` `v0.10.0`, commit `2b82d278d07186852382fba26b51f974f3529466`.
- Check the connection metadata and exported artwork in the packed plugin.

## 0.0.7 (2026-12-19)

- **OpenCode 2.6.4 and contract pin (`v0.9.0`):** upgrades `@opencode/plugin` and `@opencode/sdk` to `2.6.4`, sets `host.opencode` to `>=2.5.1 <2.7.0` (`tested: ["2.6.4", "2.5.1"]`), and pins `@we-the-rebel-alliance/plugin-contract` (`plugin-contract` v0.9.0) at commit `d4a0d0db5b48e06d883555ab9fb39ba94e6c692a` over `git+https://`.

## 0.0.6 (2026-12-14)

`send_feedback` now asks first at every access level that allows it, so no agent can send feedback to Affinity on its own
initiative. No change below breaks an install.

- **Multi-account reconciliation & `plugin-contract` v0.8.0:** bumps the contract pin to `v0.8.0`
  (`97fdf34a7deb0aebacf364b94174312a9ed41eff`), adds `accounts_list` (`accounts: "none"`) returning every configured
  alias with its server, non-secret label/owner and `active` state without mutating active credentials, and wires
  per-alias `revoke` cleanup and disconnect event watching to clear only the disconnected alias's cached identity.
- **`send_feedback` asks first (decision 0060, phase 0):** `capabilities.methods["mcp:send_feedback"]` carries
  `effect: "ask"`, and the contract only narrows with that field. `rulesFor(manifest, "all", aliases)` therefore emits
  `ask` for `<server>_send_feedback` on every alias, `ask-changes` keeps its `ask`, and `read-only` stays `deny`. The
  tool can no longer run silently at the default access level: a person approves each feedback send.
- **Tests:** `test/unit/policy.test.ts` proves the emitted rule and the evaluated effect for every alias and every
  access level, and that no other tool becomes an ask. The manifest suite records the narrowed row, and the host suite
  reads `ask` from the real agent's rules at `all`.
- **Docs and skills:** the README, `docs/configuration.md`, `docs/guides/changes.md`,
  `docs/getting-started/quickstart.md`, `docs/security.md`, `docs/capabilities.md` and both skills state the enforced
  ask. No page claims that `send_feedback` runs without a prompt at `access: "all"`. The namespace line says the tool
  asks first and is offered only when the user asks.
- **Version 0.0.6:** `package.json`, `package-lock.json`, the built `dist/index.js`, `fixtures/conformance.json` and this
  changelog name version 0.0.6, and the install pins in the README and the docs name `#v0.0.6`.

## 0.0.5 (2026-12-14)

- Bump release version to `0.0.5` for OpenCode 2.5.1 and `plugin-contract` v0.6.0 (skipping `v0.0.4`, which existed as an earlier pre-reset tag on the repository).

## 0.0.4 (2026-12-14)

Moves the plugin to OpenCode 2.5.1 and plugin-contract v0.6.0, and carries the organisation baseline into `AGENTS.md`.
No change below breaks an install.

- **OpenCode 2.5.1:** `@opencode/plugin` and `@opencode/sdk` move from 2.4.5 to 2.5.1, and
  `capabilities.plugin.host.tested` names `2.5.1`. The host range becomes `>=2.4.5 <2.6.0`, the one-release 2.4.5
  floor the contract carries, so a 2.4.5 install still starts and a 2.6.0 host is `HOST_UNTESTED`. The host suites boot
  the real 2.5.1 host, and CI installs the pushed commit on 2.5.1.
- **plugin-contract v0.6.0:** the pin moves from `v0.5.0` to `v0.6.0`, commit
  `b3af392c48abf670a85706b13230af0db119d63e`, over `git+https://`. That release moves the host matrix to OpenCode
  2.5.1 with the 2.4.5 floor, adds the host-neutral `resourceToken(audience)` credential accessor and the host-asserted
  principal, refuses plugin-settable payer, org, plan, app and host telemetry fields, and makes a completed `planId`
  commit replay-safe.
- **Traced account events:** `status` passes the call's `traceparent` and `tracestate` to
  `createAccountTelemetry().record`, so an `account.*@1` record continues the host's trace instead of starting a root
  one.
- **The organisation baseline:** `AGENTS.md` carries the managed `## Organisation baseline` block within its 120-line
  budget and names no `2.4.x` literal, and `LICENSE` names the alliance as the copyright holder. The README managed
  header is rendered by `repo-check`, which CI now runs as its own job through the reusable repository check.
- `package.json`, `package-lock.json`, the built `dist/index.js`, `fixtures/conformance.json` and this
  changelog name version 0.0.4; `NOTICE` updates the bundled `@we-the-rebel-alliance/plugin-contract` attribution to
  `0.6.0`.

## 0.0.3 (2026-12-08)

Moves the plugin to OpenCode 2.4.5 and plugin-contract v0.4.3. It also ships the `v0.0.0` wave that master carried
unreleased: every write is a declared action, the docs site sets its own typefaces and the reusable workflows run the
gate. No change below breaks an install.

- **The `v0.0.0` wave, uncommitted to a release until now:**
  - Every write-capable Affinity tool is a declared action, `affinity.<tool>`, with a preview that writes nothing and a
    commit that runs the vendor tool once under the plan the person confirmed. Every action input property has a title,
    at every depth, and each effect says what the change reaches: `local`, `notify` or `irreversible`.
  - The docs site sets code in OpenMono 1.001 and text in Inter 4.1, both self-hosted, pinned by SHA-256 and licensed
    under the SIL Open Font License 1.1. The theme's font loader is off, so a reader's browser asks no font host.
  - The source, docs, skills, tests, changelog and the built entry carry no product brand.
  - CI and the release call the organisation's reusable workflows, pinned to a full commit, and a job named `ci`
    aggregates the required check.
- **OpenCode 2.4.5:** `@opencode/plugin`, `@opencode/client` and `@opencode/sdk` move from 2.4.1 to 2.4.5, and
  `capabilities.plugin.host.tested` names `2.4.5`. The host range stays `>=2.4.1 <2.5.0`, so a 2.4.1 install still
  starts. CI sets `NODE_EXTRA_CA_CERTS` to the runner's CA bundle because the `boxd-public` runner intercepts TLS.
- **plugin-contract v0.4.3:** the pin moves from `v0.4.1` to `v0.4.3`, commit
  `a1c2ddc6f4337d061285081cb70a884ce8891f90`, over `git+https://`. That wave trusts RPC output schemas with `pattern`
  keywords (0.4.1), makes a declined change final (0.4.2, P0-4), names a commit `commit_<action>` (0.4.2, P1-3, a
  convention), keeps a `share_*` method that only previews as class `read` (0.4.3) and adds `AutomationApi.run` for
  2.4.5. `PERMISSION_DENIED` now says a declined change is final, and the generated tables write `none` in an empty
  cell instead of an em dash.
- **The version is read, not restated:** the status, manifest, telemetry, pack and fixture tests read `package.json` or
  the recorded answer, so the next bump changes one line.
- `package.json`, `package-lock.json`, the built `dist/index.js`, `NOTICE`, `fixtures/conformance.json` and this
  changelog name version 0.0.3.

## 0.0.0 (2026-12-06)

The wave release restarts the plugin at 0.0.0 on plugin-contract v0.4.1. No change below breaks an install.

- Every write-capable Affinity tool is a declared action, `affinity.<tool>`, with a preview that writes nothing and a
  commit that runs the vendor tool once under the plan the person confirmed. Every action input property has a title,
  at every depth, and each effect says what the change reaches: `local`, `notify` or `irreversible`.
- The docs site sets code in OpenMono 1.001 and text in Inter 4.1, both self-hosted, pinned by SHA-256 and licensed
  under the SIL Open Font License 1.1. The theme's font loader is off, so a reader's browser asks no font host.
- The source, docs, skills, tests, changelog and the built entry carry no product brand: plugin-contract v0.4.1
  removes the default sign-in brand it used to export.
- `package.json`, the lockfile and the docs name version 0.0.0.
- The contract pin moves to `plugin-contract` v0.4.1, commit `ae5b758c92cc6652d8738ce130b766026cfbbabd`, over
  `git+https://`: `package.json`, the lockfile, `NOTICE`, `README.md`, `docs/reference/contract.md`,
  `CONTRIBUTING.md` and `docs/development/testing.md` name it, and `dist/index.js` is rebuilt from it. This release
  attaches the Standard Schema validator to RPC output schemas, drops the default sign-in brand, and writes `none` rather
  than an em dash in generated tables.

## 0.0.5 (2026-12-02)

The 0.0.5 release moves the repository's CI, release and docs onto the organisation's reusable workflows and takes the
template baseline. No change below breaks an install.

- CI calls the organisation's reusable plugin workflow, so lint, typecheck, the committed bundle, the tests, the
  conformance and docs checks, the docs site and actionlint run from one reviewed workflow. The pack check stays its own
  job, and a job named `ci` still reports the required check.
- The release calls the reusable plugin release workflow: bare-name `SHA256SUMS`, the tag-on-master and version checks,
  and a non-draft GitHub Release from the committed `dist/`.
- The docs site is built and published by the reusable docs workflow.
- The organisation's issue and pull request templates and its security policy are no longer copied here; they live in
  `we-the-rebel-alliance/.github`.
- The contract resolves over `git+https://`, so a runner needs no SSH key and no URL rewrite.
- `package.json` is private and its description is 120 characters or fewer, and the docs site builds with `--strict` and
  the `tables` extension.

## 0.0.2 (2026-12-01)

The 0.0.2 release runs on plugin-contract v0.1.1, resolves the `cross-spawn` advisory and makes the release's
`SHA256SUMS` check in the folder a person downloads. No change below breaks an install.

- The plugin runs on plugin-contract v0.1.1, and `status` writes the contract's account events: `account.signed_in.v1`
  when an account becomes ready, `account.signed_out.v1` when a ready account needs a new sign-in, and
  `account.needs_sign_in.v1` for one that has never signed in.
- The `cross-spawn` command-injection advisory, GHSA-ghv9-86vm-4v8m, is resolved: the lockfile holds 7.1.2 instead of
  7.0.6.
- The release's `SHA256SUMS` names each file by its bare name, so `sha256sum -c SHA256SUMS` passes in the folder a
  person downloads.

## 0.0.1 (2026-11-30)

The 0.0.1 release: the README and the docs site read to the repository standard. The plugin's code, its tests, its
OpenCode range and its dependencies are unchanged from 0.0.0, and no change below breaks an install.

- `README.md`, which ships in the tarball, takes the standard's sections: what the plugin does, its contract, its
  highlights and a 30-second start.
- The README and `docs/reference/contract.md` state the repository's contract: who the plugin is for and not for, what
  it publishes and consumes, and who runs it.

## 0.0.0 (2026-11-25)

The 0.0.0 release on plugin-contract: Affinity for OpenCode, built on [plugin-contract](https://github.com/we-the-rebel-alliance/plugin-contract) v0.0.0.

- Affinity through its hosted MCP server, one server per account alias (`affinity`, `affinity-work`, …), each with its
  own OAuth sign-in and an optional `clientId` per profile for an organisation's own OAuth app.
- `events_list`: the meetings the signed-in person organised, created or attended, oldest first, as contract events
  with a cursor bound to the alias and to `(start time, the exact meeting id)`, and, with `list: "companies"`, the
  firm's companies as a `list` snapshot.
- `probe`: the provider-confirmed owner of an alias and its sign-in scopes, without reading content.
- `status`: the plugin's state, its OpenCode range and one entry per alias, without an Affinity call.
- The two skills, `affinity` for reads and `affinity-write` for changes, are read from `skills/<id>/SKILL.md` at setup
  and registered through `ctx.skill.transform`, so OpenCode loads them.
- The skill frontmatter is parsed as YAML, so a `description: >` or `description: |` block scalar registers its folded or
  literal text instead of the marker; invalid YAML, a missing field or an empty body fails setup with
  `SCHEMA_VIOLATION` and a fix-the-file next step.
- All 103 of Affinity's MCP tools classified in the manifest: 68 read, 22 write, 1 send, 1 share, 10 delete and
  1 export, so OpenCode's access levels cover reads and changes before they run.
- No actions and no plan/commit pair: every change is Affinity's own tool. Metered cost: each call shares the firm's
  monthly API quota, recorded as call units with no USD unit price.
- The release `NOTICE` carries the licence text of every package bundled into `dist/`: plugin-contract, yaml and zod.
