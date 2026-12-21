# Changelog

## Unreleased

- **`plugin-contract` `v0.0.0-beta`:** the pin moves from `v0.10.0` to `v0.0.0-beta`, commit
  `06404083bb6a9f201e05c95410afefcbee0ca570`, over `git+https://`. The lock records the same commit and the package
  version `0.0.0-beta`. The plugin's own version does not change.
- **Prerelease pins:** the repository check reads a pin whose tag carries a prerelease suffix, so a contract tag such
  as `v0.0.0-beta` passes the assertion that every page carries the same tag and commit.
- **Docs and notices:** the README, `docs/reference/contract.md`, `CONTRIBUTING.md`, `docs/development/testing.md` and
  `NOTICE` name the new tag, commit and package version.
- **The bundle:** `dist/index.js` carries the new contract and is rebuilt in this change.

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
  monthly API quota, recorded as one call per unit at usd 0.
- The release `NOTICE` carries the licence text of every package bundled into `dist/`: plugin-contract, yaml and zod.
