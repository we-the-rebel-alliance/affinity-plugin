# Affinity plugin for OpenCode

[![ci](https://github.com/we-the-rebel-alliance/affinity-plugin/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/we-the-rebel-alliance/affinity-plugin/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-we--the--rebel--alliance.github.io%2Faffinity--plugin-blue)](https://we-the-rebel-alliance.github.io/affinity-plugin/)
[![release](https://img.shields.io/github/v/release/we-the-rebel-alliance/affinity-plugin?logo=github)](https://github.com/we-the-rebel-alliance/affinity-plugin/releases/latest)
[![licence: MIT](https://img.shields.io/badge/licence-MIT-yellow)](LICENSE)

Affinity is a CRM for venture and private-capital firms: companies, people, deals held in lists, notes, meetings and
relationship paths. This plugin connects OpenCode to your firm's Affinity through Affinity's hosted MCP server, so an
agent can read the meetings you took part in and the firm's companies, and can use Affinity's own tools to search, read
and change what you are allowed to see. It is for a person at a venture or private-capital firm who works in OpenCode.
Several accounts can be signed in at once, one per Affinity organisation or person.

## What it does

- Follow the meetings you took part in as a cursor-based feed, with the organiser and the attendees Affinity matched.
- Read the firm's companies as a list snapshot, and search them with Affinity's own top-match and full search.
- Search and read the firm's people, deals, lists, notes, files and meetings through Affinity's 103 MCP tools.
- Create and update the records you are allowed to change, and delete or merge when you confirm.
- Keep several Affinity accounts apart, one per alias, each with its own MCP server and sign-in.
- Check an account's state and sign-in with the plugin's own `status` and `probe`.

## Contract

- **For:** a person at a venture or private-capital firm who works in OpenCode, and wants the firm's Affinity CRM in the
  agent's hands: the meetings they took part in, the firm's companies, and the changes they are allowed to make.
- **Not for:** Affinity's product, API or MCP server, which Affinity holds; the OpenCode host, its sign-in or its
  permission rules, which OpenCode holds; the plugin standard, schemas or conformance suite, which `plugin-contract`
  holds; or the deployment of our services, which `deploy` holds.
- **Publishes:** a GitHub Release `vX.Y.Z` with the tarball `we-the-rebel-alliance-affinity-plugin-X.Y.Z.tgz` for plugin
  manifest schema `1` (`capabilities.version`) and the OpenCode plugin API `>=2.4.1 <2.5.0`, its `conformance.json`
  report for plugin-contract v0.1.1, and `SHA256SUMS` with the SHA-256 of the tarball and the report. Nothing is
  published to npm.
- **Consumes:** `@we-the-rebel-alliance/plugin-contract` at `v0.1.1`, commit
  `a6d5e94509995a05c24724564a5beebfc176fad0`, for its manifest schema, accounts, register and conformance suite;
  OpenCode's plugin API `2.4.1` (`@opencode/plugin`, `@opencode/client` and `@opencode/sdk`), locked by version and
  integrity digest in `package-lock.json`; and Affinity's hosted MCP server at `https://mcp.affinity.co/mcp`, which the
  person signs in to through OpenCode.
- **Run by:** the OpenCode hosts that install it, the managed host and a person's OpenCode, from the tagged tarball;
  not `deploy`.

## Highlights

- **Affinity's own tools, unchanged.** Every one of the 103 tools is passed through and classified one by one: 68 read,
  22 write, 1 send, 1 share, 10 delete and 1 export.
- **A cursor-based meetings feed.** Late-feed generations and gaps mean a consumer never invents an item it did not see.
- **One account per alias.** `affinity` for the default, `affinity-<alias>` for the others, each signed in with
  `/connect`.
- **One ceiling for everything.** `all`, `ask-changes` or `read-only` covers the plugin's methods and the pass-through
  tools.
- **No runtime dependencies.** The built entry is committed, so the install needs no build step.
- **Provider text is data.** Every answer is marked `trust: "untrusted"`, and a title never chooses the next tool.
- **Two skills, loaded at start.** `affinity` for reads and `affinity-write` for changes.
- **The contract's error shape.** Every failure reads `CODE: What happened. Next step: What to do.`

## 30-second start

```sh
# install the plugin
opencode plugin add github:we-the-rebel-alliance/affinity-plugin#v0.0.5

# open OpenCode, run /connect and choose affinity, then ask:
# "Which companies in our pipeline did I meet in the last 30 days?"
opencode
```

## Documentation

- **Getting started**: [installation](docs/getting-started/installation.md),
  [quickstart](docs/getting-started/quickstart.md), [configuration](docs/configuration.md).
- **Guides**: [accounts](docs/accounts.md), [writing changes](docs/guides/changes.md),
  [automations](docs/automations.md), [security](docs/security.md).
- **Reference**: [capabilities](docs/capabilities.md), [contract](docs/reference/contract.md),
  [errors](docs/reference/errors.md).
- **Development**: [architecture](docs/architecture.md), [testing](docs/development/testing.md),
  [CI](docs/development/ci.md), [release](docs/development/release.md).

## Capabilities

<!-- generated:capabilities -->
### Methods

| Method | Class | Accounts | Operations |
|---|---|---|---|
| `status` | read | none | — |
| `events_list` | read | optional | `get_current_user`, `get_meetings`, `search_all_companies` |
| `probe` | read | optional | `get_current_user` |
| `mcp:get_current_user` | read | none | `get_current_user` |
| `mcp:search_companies_top_matches` | read | none | `search_companies_top_matches` |
| `mcp:search_all_companies` | read | none | `search_all_companies` |
| `mcp:get_company_info` | read | none | `get_company_info` |
| `mcp:get_company_list_entries` | read | none | `get_company_list_entries` |
| `mcp:get_merge_task` | read | none | `get_merge_task` |
| `mcp:render_market_map` | read | none | `render_market_map` |
| `mcp:get_entity_fields` | read | none | `get_entity_fields` |
| `mcp:get_list_fields` | read | none | `get_list_fields` |
| `mcp:get_list_field_dropdown_options` | read | none | `get_list_field_dropdown_options` |
| `mcp:get_entity_field_dropdown_options` | read | none | `get_entity_field_dropdown_options` |
| `mcp:get_field_value_changes` | read | none | `get_field_value_changes` |
| `mcp:get_investor_executive_connections` | read | none | `get_investor_executive_connections` |
| `mcp:get_coworker_connections` | read | none | `get_coworker_connections` |
| `mcp:get_lists` | read | none | `get_lists` |
| `mcp:get_single_list_entry` | read | none | `get_single_list_entry` |
| `mcp:get_list_info` | read | none | `get_list_info` |
| `mcp:search_list_entries` | read | none | `search_list_entries` |
| `mcp:get_meetings` | read | none | `get_meetings` |
| `mcp:get_meetings_for_entity` | read | none | `get_meetings_for_entity` |
| `mcp:query_notes` | read | none | `query_notes` |
| `mcp:get_notes_for_entity` | read | none | `get_notes_for_entity` |
| `mcp:get_entities_attached_to_note` | read | none | `get_entities_attached_to_note` |
| `mcp:search_notes` | read | none | `search_notes` |
| `mcp:get_entity_files` | read | none | `get_entity_files` |
| `mcp:get_entity_file_metadata` | read | none | `get_entity_file_metadata` |
| `mcp:search_files` | read | none | `search_files` |
| `mcp:search_opportunities` | read | none | `search_opportunities` |
| `mcp:search_persons` | read | none | `search_persons` |
| `mcp:get_person_info` | read | none | `get_person_info` |
| `mcp:get_persons_info` | read | none | `get_persons_info` |
| `mcp:get_person_list_entries` | read | none | `get_person_list_entries` |
| `mcp:get_person_relationships` | read | none | `get_person_relationships` |
| `mcp:get_company_relationships` | read | none | `get_company_relationships` |
| `mcp:get_reminders` | read | none | `get_reminders` |
| `mcp:get_saved_views` | read | none | `get_saved_views` |
| `mcp:get_saved_view_list_entries` | read | none | `get_saved_view_list_entries` |
| `mcp:get_transcript_fragments` | read | none | `get_transcript_fragments` |
| `mcp:get_users` | read | none | `get_users` |
| `mcp:render_warm_intro_graph` | read | none | `render_warm_intro_graph` |
| `mcp:create_company` | write | none | `create_company` |
| `mcp:send_feedback` | send | none | `send_feedback` |
| `mcp:create_field` | write | none | `create_field` |
| `mcp:create_list_field_dropdown_option` | write | none | `create_list_field_dropdown_option` |
| `mcp:create_interaction` | write | none | `create_interaction` |
| `mcp:create_list` | share | none | `create_list` |
| `mcp:create_list_entry` | write | none | `create_list_entry` |
| `mcp:create_note` | write | none | `create_note` |
| `mcp:create_opportunity` | write | none | `create_opportunity` |
| `mcp:create_person` | write | none | `create_person` |
| `mcp:create_reminder` | write | none | `create_reminder` |
| `mcp:update_company` | write | none | `update_company` |
| `mcp:delete_company` | delete | none | `delete_company` |
| `mcp:merge_companies` | delete | none | `merge_companies` |
| `mcp:update_list_field_dropdown_option` | write | none | `update_list_field_dropdown_option` |
| `mcp:delete_list_field_dropdown_option` | delete | none | `delete_list_field_dropdown_option` |
| `mcp:delete_list_entries` | delete | none | `delete_list_entries` |
| `mcp:upsert_entity_field_values` | write | none | `upsert_entity_field_values` |
| `mcp:upsert_list_entry_field_values` | write | none | `upsert_list_entry_field_values` |
| `mcp:update_note` | write | none | `update_note` |
| `mcp:delete_note` | delete | none | `delete_note` |
| `mcp:update_opportunity` | write | none | `update_opportunity` |
| `mcp:delete_opportunity` | delete | none | `delete_opportunity` |
| `mcp:update_person` | write | none | `update_person` |
| `mcp:delete_person` | delete | none | `delete_person` |
| `mcp:merge_persons` | delete | none | `merge_persons` |
| `mcp:update_reminder` | write | none | `update_reminder` |
| `mcp:delete_reminder` | delete | none | `delete_reminder` |
| `mcp:issue_entity_files_upload_token` | write | none | `issue_entity_files_upload_token` |
| `mcp:issue_entity_files_download_token` | export | none | `issue_entity_files_download_token` |
| `mcp:affinity_data_migration` | read | none | `affinity_data_migration` |
| `mcp:affinity_event_setup` | read | none | `affinity_event_setup` |
| `mcp:affinity_lp_pipeline_brief` | read | none | `affinity_lp_pipeline_brief` |
| `mcp:affinity_meeting_prep` | read | none | `affinity_meeting_prep` |
| `mcp:affinity_missed_deal_review` | read | none | `affinity_missed_deal_review` |
| `mcp:affinity_reference_check` | read | none | `affinity_reference_check` |
| `mcp:company_signals` | read | none | `company_signals` |
| `mcp:crm_audit` | read | none | `crm_audit` |
| `mcp:customer_ready_to_raise` | read | none | `customer_ready_to_raise` |
| `mcp:market_map_generator` | read | none | `market_map_generator` |
| `mcp:portfolio_attention_score` | read | none | `portfolio_attention_score` |
| `mcp:warm_intro` | read | none | `warm_intro` |
| `mcp:get_calls` | read | none | `get_calls` |
| `mcp:get_chat_messages` | read | none | `get_chat_messages` |
| `mcp:get_emails` | read | none | `get_emails` |
| `mcp:get_interactions_for_entity` | read | none | `get_interactions_for_entity` |
| `mcp:get_intro_paths` | read | none | `get_intro_paths` |
| `mcp:render_intro_paths_graph` | read | none | `render_intro_paths_graph` |
| `mcp:get_opportunities_info` | read | none | `get_opportunities_info` |
| `mcp:get_suggested_field_updates` | read | none | `get_suggested_field_updates` |
| `mcp:get_suggested_field_updates_task` | read | none | `get_suggested_field_updates_task` |
| `mcp:list_suggested_field_updates` | read | none | `list_suggested_field_updates` |
| `mcp:list_suggested_field_updates_tasks` | read | none | `list_suggested_field_updates_tasks` |
| `mcp:data_quality_audit` | read | none | `data_quality_audit` |
| `mcp:founder_references` | read | none | `founder_references` |
| `mcp:passed_deal_review` | read | none | `passed_deal_review` |
| `mcp:portfolio_check_in` | read | none | `portfolio_check_in` |
| `mcp:ready_to_raise_indicator` | read | none | `ready_to_raise_indicator` |
| `mcp:update_field` | write | none | `update_field` |
| `mcp:apply_suggested_field_updates` | write | none | `apply_suggested_field_updates` |
| `mcp:dismiss_suggested_field_updates` | write | none | `dismiss_suggested_field_updates` |
| `mcp:suggest_field_updates` | write | none | `suggest_field_updates` |
| `mcp:delete_field` | delete | none | `delete_field` |

### Sources

| Source | Kind | Reads or output | Method | Cost |
|---|---|---|---|---|
| `affinity.meetings` | events | `meeting` | `events_list` | metered |
| `affinity.companies` | snapshot | `list` | `events_list` | metered |

### Actions

None.

### Bus events

None.
<!-- /generated:capabilities -->

## Errors

Every failure reads `CODE: What happened. Next step: What to do.`

<!-- generated:errors -->
| Code | Meaning |
|---|---|
| `NEEDS_SIGN_IN` | the account is not signed in |
| `SCOPE_MISSING` | the call needs a scope the person has not confirmed |
| `ACCOUNT_REQUIRED` | the plugin serves several accounts and the call names none |
| `ACCOUNT_UNKNOWN` | the call names an alias the plugin does not serve |
| `ACCOUNT_MISMATCH` | the item belongs to another account |
| `CURSOR_INVALID` | the cursor is malformed, or belongs to another source, account or scope |
| `CURSOR_EXPIRED` | the provider no longer keeps the history the cursor names |
| `RATE_LIMITED` | the provider asked the plugin to slow down |
| `BUDGET_EXCEEDED` | the read would cost more than the person allows |
| `SOURCE_DISABLED` | the person turned this source or action off |
| `TOO_LARGE` | the answer is larger than the source's maxBytes |
| `INPUT_INVALID` | the input does not match the method's schema |
| `SOURCE_UNKNOWN` | the plugin declares no such source |
| `SCHEMA_VIOLATION` | an answer does not keep the contract's shape |
| `PERMISSION_DENIED` | the person's grant does not cover the call |
| `PLAN_INVALID` | the plan is missing, or belongs to another method |
| `PLAN_USED` | the plan was already used by an earlier commit |
| `GRANT_INVALID` | the action grant did not verify, or was already spent |
| `HOST_UNTESTED` | OpenCode is outside the plugin's tested range |
| `OPTIONS_INVALID` | the plugin's options do not match their schema |
| `UNAVAILABLE` | the provider could not be reached |
<!-- /generated:errors -->

## Development

```sh
npm ci --ignore-scripts
npm run check
```

`npm run check` runs the whole gate: lint, typecheck, bundle and the committed-dist freshness check, the unit tests,
conformance, docs drift and the pack check. CI calls the organisation's reusable plugin workflow, which runs the same
gate and builds this site with `mkdocs build --strict`; the pack check is its own job, and the `ci` job needs both.
[CONTRIBUTING.md](CONTRIBUTING.md) has the pull request rules, the manifest-first order for a new capability and the
release steps.

## Release

Releases are tags, not npm packages. A release is prepared in one pull request, `chore(release): prepare vX.Y.Z`, with
the version in `package.json` and `package-lock.json` and the `CHANGELOG.md` section. The owner pushes the tag after
`master`'s CI passed; the release workflow checks that the tag is on `master` and names the version, packs the tarball
with the conformance report and `SHA256SUMS`, and creates the GitHub Release. A consumer pins
`github:we-the-rebel-alliance/affinity-plugin#vX.Y.Z`.

## Licence

MIT. See [LICENSE](LICENSE).

Affinity and the Affinity logo are trademarks of Affinity. This plugin is not affiliated with or endorsed by Affinity.
