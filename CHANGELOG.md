# Changelog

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
  with a cursor bound to the alias and to `(start time, the exact meeting id)` — and, with `list: "companies"`, the
  firm's companies as a `list` snapshot.
- `probe`: the provider-confirmed owner of an alias and its sign-in scopes, without reading content.
- `status`: the plugin's state, its OpenCode range and one entry per alias, without an Affinity call.
- The two skills, `affinity` for reads and `affinity-write` for changes, are read from `skills/<id>/SKILL.md` at setup
  and registered through `ctx.skill.transform`, so OpenCode loads them.
- The skill frontmatter is parsed as YAML, so a `description: >` or `description: |` block scalar registers its folded or
  literal text instead of the marker; invalid YAML, a missing field or an empty body fails setup with
  `SCHEMA_VIOLATION` and a fix-the-file next step.
- All 103 of Affinity's MCP tools classified in the manifest — 68 read, 22 write, 1 send, 1 share, 10 delete and
  1 export — so OpenCode's access levels cover reads and changes before they run.
- No actions and no plan/commit pair: every change is Affinity's own tool. Metered cost: each call shares the firm's
  monthly API quota, recorded as one call per unit at usd 0.
- The release `NOTICE` carries the licence text of every package bundled into `dist/`: plugin-contract, yaml and zod.
