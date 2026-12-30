# Affinity plugin for OpenCode

<!-- header:start -->
<!-- header:meta {"title":"Affinity","tagline_1":"Affinity CRM in OpenCode.","tagline_2":"Meetings, companies and 103 tools.","strip":"plugin-contract \u00b7 MCP \u00b7 OpenMono docs","licence":"MIT","lang":"TypeScript","has_release":true} -->

<div align="center">

[![ci](https://github.com/we-the-rebel-alliance/affinity-plugin/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/we-the-rebel-alliance/affinity-plugin/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-mkdocs%20material-blue.svg)](https://we-the-rebel-alliance.github.io/affinity-plugin/)
[![release](https://img.shields.io/github/v/release/we-the-rebel-alliance/affinity-plugin?include_prereleases&label=release&logo=github)](https://github.com/we-the-rebel-alliance/affinity-plugin/releases)
[![licence](https://img.shields.io/badge/licence-MIT-yellow.svg)](LICENSE)
[![runtime](https://img.shields.io/badge/runtime-TypeScript-orange.svg)](#development)

</div>

```text
    _     __  __ _       _ _
   / \   / _|/ _(_)_ __ (_) |_ _   _
  / _ \ | |_| |_| | '_ \| | __| | | |
 / ___ \|  _|  _| | | | | | |_| |_| |
/_/   \_\_| |_| |_|_| |_|_|\__|\__, |
                               |___/

   Affinity CRM in OpenCode.
   Meetings, companies and 103 tools.
```

<div align="center">

**Affinity CRM in OpenCode. Meetings, companies and 103 tools.**
plugin-contract · MCP · OpenMono docs

[Docs](https://we-the-rebel-alliance.github.io/affinity-plugin/) · [Quickstart](#30-second-start) · [Contract](docs/reference/contract.md) · [Development](#development) · [Security](https://github.com/we-the-rebel-alliance/affinity-plugin/security/policy)

</div>

<!-- header:end -->

Affinity is a CRM for venture and private-capital firms: companies, people, deals held in lists, notes, meetings and
relationship paths. This plugin connects OpenCode to your firm's Affinity through Affinity's hosted MCP server, so an
agent can read the meetings you took part in, the firm's companies, lists, people, deals, reminders and notes as bounded
snapshots, and can use Affinity's own tools to search, read and change what you are allowed to see. It is for a person at a venture or private-capital firm who works in OpenCode.
Several accounts can be signed in at once, one per Affinity organisation or person.

## What it does

- Follow the meetings you took part in as a cursor-based feed, with the organiser and the attendees Affinity matched.
- Read the firm's companies, lists, people, deals and notes as table snapshots and its reminders as a list snapshot,
  each with a completeness marker where the shape carries one, and search them with Affinity's own tools.
- Search and read the firm's people, deals, lists, list fields and notes, files and meetings through Affinity's 103 MCP
  tools, or read the bounded snapshots with one method.
- Create and update the records you are allowed to change, add or remove list entries, and run declared delete or merge
  actions, which are irreversible.
- Keep several Affinity accounts apart, one per alias, each with its own MCP server and sign-in.
- Check an account's state and sign-in with the plugin's own `status` and `probe`, including the grant scopes the
  provider reports and the exact tenant and subject.

## Contract

- **For:** a person at a venture or private-capital firm who works in OpenCode, and wants the firm's Affinity CRM in the
  agent's hands: the meetings they took part in, the firm's companies, and the changes they are allowed to make.
- **Not for:** Affinity's product, API or MCP server, which Affinity holds; the OpenCode host, its sign-in or its
  permission rules, which OpenCode holds; the plugin standard, schemas or conformance suite, which `plugin-contract`
  holds; or the deployment of our services, which `deploy` holds.
- **Publishes:** a GitHub Release `vX.Y.Z` with the tarball `we-the-rebel-alliance-affinity-plugin-X.Y.Z.tgz` for plugin
  manifest schema `2` (`capabilities.version`) and the OpenCode plugin API `2.6.7`, its `conformance.json`
  report for plugin-contract `v0.8.3`, and `SHA256SUMS` with the SHA-256 of the tarball and the report. Nothing is
  published to npm.
- **Consumes:** `@we-the-rebel-alliance/plugin-contract` `v0.8.3`, at commit `cccf84a31421717b335bde9f7d06bf86e5a863ec`, for the v2 manifest schema, accounts, register and conformance suite. It also consumes OpenCode's plugin
  API `2.6.7`
  (`@opencode/plugin` and `@opencode/sdk`), locked by version and integrity digest in `package-lock.json`; and Affinity's
  hosted MCP server at `https://mcp.affinity.co/mcp`, which the person signs in to through OpenCode.
- **Run by:** OpenCode hosts that install it from the release tag.

### Connection display

Hosts can load `./package.json` and `./presentation.v1.json` from the installed package without starting the plugin. The
v2 reader accepts manifest wire version `2` with sidecar schema version `1`. Use `./icon.svg`, `./icon-128.png` or
`./icon-256.png` for the plugin. Supply your own product name, logo and theme through
[the presentation API](https://github.com/we-the-rebel-alliance/plugin-contract/blob/v0.8.3/docs/reference/presentation.md).
The host owns the connection screen, alias choice and fresh account probe. Show only the scopes the current connection
requests at review, then only the grant scopes a fresh probe reports when the provider returns a valid scope list. The
sidecar is neutral; `fixtures/presentation/` holds neutral and alternate-brand screen fixtures.

## Highlights

- **Affinity's own tools, unchanged.** Every one of the 103 tools is passed through and classified one by one: 68 read,
  22 write, 1 send, 1 share, 10 delete and 1 export.
- **35 declared actions.** Every write-capable tool has a title, description, explicit reversibility and combined
  effects; shared CRM writes include `notify` and none is `local`. Previews write nothing, bind the verified account,
  tenant, CRM user and credential revision privately into the plan, and show every target and field;
  a value too long for its line shows its first part and its length, and `output` keeps the whole value. Commits recheck that binding and the `mcp` scope before running once
  under a single-use plan. Under plugin-contract v0.8.3, `options.access: "all"` allows non-denied methods by default,
  `ask-changes` asks for mutating methods, `read-only` denies them, and explicit user OpenCode rules and manifest
  `effect: "deny"` always apply.
- **A cursor-based meetings feed and six bounded snapshots.** Late-feed generations and gaps mean a consumer never
  invents an item it did not see. Every read verifies the current sign-in and scope freshly with no reused alias
  identity. Pages stay within their byte and item bounds; the company, list, people, deal and note tables read provider
  pages and mark themselves `truncated: true` with a notice when incomplete, while the reminders list is capped at 50
  screened items.
- **One account per alias.** `affinity` for the default, `affinity-<alias>` for the others, each signed in through
  `/mcps` (or `opencode mcp auth <server>`). In an app that has no `/mcps`, open its list of MCP servers in the settings
  and sign in there. The plugin's methods take `account`; pass-through MCP tools are `accounts: "none"` and are selected by
  their server namespace.
- **One ceiling for everything.** `all`, `ask-changes` or `read-only` covers the plugin's methods and the pass-through
  tools, and user OpenCode rules and manifest `effect: "deny"` still apply. Under `all` every non-denied method runs by
  default; `ask-changes` asks for mutating methods and `read-only` denies them. A missing or unreported scope refuses
  before dispatch.
- **Pull-only, private sources.** All seven sources are personal, carry a category and advertise no signal; the plugin
  receives no webhook and does not observe raw pass-through writes.
- **No runtime dependencies.** The built entry is committed, so the install needs no build step.
- **Provider text is data.** Every answer is marked `trust: "untrusted"`, and a title never chooses the next tool.
- **Two skills, loaded at start.** `affinity` for reads and `affinity-write` for changes.
- **The contract's error shape.** Every failure reads `CODE: What happened. Next step: What to do.`

## 30-second start

```sh
opencode plugin add github:we-the-rebel-alliance/affinity-plugin#v0.0.11

# open OpenCode, open /mcps and choose affinity (or run: opencode mcp auth affinity), then ask:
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
| `status` | read | none | none |
| `accounts_list` | read | none | none |
| `accounts_add` | admin | none | none |
| `accounts_remove` | admin | none | none |
| `events_list` | read | optional | `get_current_user`, `get_meetings`, `search_all_companies`, `get_lists`, `search_persons`, `search_opportunities`, `get_reminders`, `query_notes` |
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
| `preview_create_company` | read | optional | `create_company`, `get_current_user` |
| `commit_create_company` | write | optional | `create_company`, `get_current_user` |
| `preview_send_feedback` | read | optional | `send_feedback`, `get_current_user` |
| `commit_send_feedback` | send | optional | `send_feedback`, `get_current_user` |
| `preview_create_field` | read | optional | `create_field`, `get_current_user` |
| `commit_create_field` | write | optional | `create_field`, `get_current_user` |
| `preview_create_list_field_dropdown_option` | read | optional | `create_list_field_dropdown_option`, `get_current_user` |
| `commit_create_list_field_dropdown_option` | write | optional | `create_list_field_dropdown_option`, `get_current_user` |
| `preview_create_interaction` | read | optional | `create_interaction`, `get_current_user` |
| `commit_create_interaction` | write | optional | `create_interaction`, `get_current_user` |
| `preview_create_list` | read | optional | `create_list`, `get_current_user` |
| `commit_create_list` | share | optional | `create_list`, `get_current_user` |
| `preview_create_list_entry` | read | optional | `create_list_entry`, `get_current_user` |
| `commit_create_list_entry` | write | optional | `create_list_entry`, `get_current_user` |
| `preview_create_note` | read | optional | `create_note`, `get_current_user` |
| `commit_create_note` | write | optional | `create_note`, `get_current_user` |
| `preview_create_opportunity` | read | optional | `create_opportunity`, `get_current_user` |
| `commit_create_opportunity` | write | optional | `create_opportunity`, `get_current_user` |
| `preview_create_person` | read | optional | `create_person`, `get_current_user` |
| `commit_create_person` | write | optional | `create_person`, `get_current_user` |
| `preview_create_reminder` | read | optional | `create_reminder`, `get_current_user` |
| `commit_create_reminder` | write | optional | `create_reminder`, `get_current_user` |
| `preview_update_company` | read | optional | `update_company`, `get_current_user` |
| `commit_update_company` | write | optional | `update_company`, `get_current_user` |
| `preview_delete_company` | read | optional | `delete_company`, `get_current_user` |
| `commit_delete_company` | delete | optional | `delete_company`, `get_current_user` |
| `preview_merge_companies` | read | optional | `merge_companies`, `get_current_user` |
| `commit_merge_companies` | delete | optional | `merge_companies`, `get_current_user` |
| `preview_update_list_field_dropdown_option` | read | optional | `update_list_field_dropdown_option`, `get_current_user` |
| `commit_update_list_field_dropdown_option` | write | optional | `update_list_field_dropdown_option`, `get_current_user` |
| `preview_delete_list_field_dropdown_option` | read | optional | `delete_list_field_dropdown_option`, `get_current_user` |
| `commit_delete_list_field_dropdown_option` | delete | optional | `delete_list_field_dropdown_option`, `get_current_user` |
| `preview_delete_list_entries` | read | optional | `delete_list_entries`, `get_current_user` |
| `commit_delete_list_entries` | delete | optional | `delete_list_entries`, `get_current_user` |
| `preview_upsert_entity_field_values` | read | optional | `upsert_entity_field_values`, `get_current_user` |
| `commit_upsert_entity_field_values` | write | optional | `upsert_entity_field_values`, `get_current_user` |
| `preview_upsert_list_entry_field_values` | read | optional | `upsert_list_entry_field_values`, `get_current_user` |
| `commit_upsert_list_entry_field_values` | write | optional | `upsert_list_entry_field_values`, `get_current_user` |
| `preview_update_note` | read | optional | `update_note`, `get_current_user` |
| `commit_update_note` | write | optional | `update_note`, `get_current_user` |
| `preview_delete_note` | read | optional | `delete_note`, `get_current_user` |
| `commit_delete_note` | delete | optional | `delete_note`, `get_current_user` |
| `preview_update_opportunity` | read | optional | `update_opportunity`, `get_current_user` |
| `commit_update_opportunity` | write | optional | `update_opportunity`, `get_current_user` |
| `preview_delete_opportunity` | read | optional | `delete_opportunity`, `get_current_user` |
| `commit_delete_opportunity` | delete | optional | `delete_opportunity`, `get_current_user` |
| `preview_update_person` | read | optional | `update_person`, `get_current_user` |
| `commit_update_person` | write | optional | `update_person`, `get_current_user` |
| `preview_delete_person` | read | optional | `delete_person`, `get_current_user` |
| `commit_delete_person` | delete | optional | `delete_person`, `get_current_user` |
| `preview_merge_persons` | read | optional | `merge_persons`, `get_current_user` |
| `commit_merge_persons` | delete | optional | `merge_persons`, `get_current_user` |
| `preview_update_reminder` | read | optional | `update_reminder`, `get_current_user` |
| `commit_update_reminder` | write | optional | `update_reminder`, `get_current_user` |
| `preview_delete_reminder` | read | optional | `delete_reminder`, `get_current_user` |
| `commit_delete_reminder` | delete | optional | `delete_reminder`, `get_current_user` |
| `preview_issue_entity_files_upload` | read | optional | `issue_entity_files_upload_token`, `get_current_user` |
| `commit_issue_entity_files_upload` | write | optional | `issue_entity_files_upload_token`, `get_current_user` |
| `preview_issue_entity_files_download` | read | optional | `issue_entity_files_download_token`, `get_current_user` |
| `commit_issue_entity_files_download` | export | optional | `issue_entity_files_download_token`, `get_current_user` |
| `preview_update_field` | read | optional | `update_field`, `get_current_user` |
| `commit_update_field` | write | optional | `update_field`, `get_current_user` |
| `preview_apply_suggested_field_updates` | read | optional | `apply_suggested_field_updates`, `get_current_user` |
| `commit_apply_suggested_field_updates` | write | optional | `apply_suggested_field_updates`, `get_current_user` |
| `preview_dismiss_suggested_field_updates` | read | optional | `dismiss_suggested_field_updates`, `get_current_user` |
| `commit_dismiss_suggested_field_updates` | write | optional | `dismiss_suggested_field_updates`, `get_current_user` |
| `preview_suggest_field_updates` | read | optional | `suggest_field_updates`, `get_current_user` |
| `commit_suggest_field_updates` | write | optional | `suggest_field_updates`, `get_current_user` |
| `preview_delete_field` | read | optional | `delete_field`, `get_current_user` |
| `commit_delete_field` | delete | optional | `delete_field`, `get_current_user` |

### Sources

| Source | Kind | Reads or output | Method | Category | Private | Operations | Cost |
|---|---|---|---|---|---|---|---|
| `affinity.meetings` | events | `meeting` | `events_list` | meeting | true | `get_current_user`, `get_meetings` | metered |
| `affinity.companies` | snapshot | `table` | `events_list` | work | true | `get_current_user`, `search_all_companies` | metered |
| `affinity.lists` | snapshot | `table` | `events_list` | work | true | `get_current_user`, `get_lists` | metered |
| `affinity.people` | snapshot | `table` | `events_list` | work | true | `get_current_user`, `search_persons` | metered |
| `affinity.opportunities` | snapshot | `table` | `events_list` | work | true | `get_current_user`, `search_opportunities` | metered |
| `affinity.reminders` | snapshot | `list` | `events_list` | work | true | `get_current_user`, `get_reminders` | metered |
| `affinity.notes` | snapshot | `table` | `events_list` | document | true | `get_current_user`, `query_notes` | metered |

### Actions

| Action | Effects | Preview | Commit |
|---|---|---|---|
| `affinity.create-company` | notify | `preview_create_company` | `commit_create_company` |
| `affinity.send-feedback` | notify, irreversible | `preview_send_feedback` | `commit_send_feedback` |
| `affinity.create-field` | notify | `preview_create_field` | `commit_create_field` |
| `affinity.create-list-field-dropdown-option` | notify | `preview_create_list_field_dropdown_option` | `commit_create_list_field_dropdown_option` |
| `affinity.create-interaction` | notify | `preview_create_interaction` | `commit_create_interaction` |
| `affinity.create-list` | notify, irreversible | `preview_create_list` | `commit_create_list` |
| `affinity.create-list-entry` | notify | `preview_create_list_entry` | `commit_create_list_entry` |
| `affinity.create-note` | notify | `preview_create_note` | `commit_create_note` |
| `affinity.create-opportunity` | notify | `preview_create_opportunity` | `commit_create_opportunity` |
| `affinity.create-person` | notify | `preview_create_person` | `commit_create_person` |
| `affinity.create-reminder` | notify | `preview_create_reminder` | `commit_create_reminder` |
| `affinity.update-company` | notify | `preview_update_company` | `commit_update_company` |
| `affinity.delete-company` | irreversible | `preview_delete_company` | `commit_delete_company` |
| `affinity.merge-companies` | irreversible | `preview_merge_companies` | `commit_merge_companies` |
| `affinity.update-list-field-dropdown-option` | notify | `preview_update_list_field_dropdown_option` | `commit_update_list_field_dropdown_option` |
| `affinity.delete-list-field-dropdown-option` | irreversible | `preview_delete_list_field_dropdown_option` | `commit_delete_list_field_dropdown_option` |
| `affinity.delete-list-entries` | irreversible | `preview_delete_list_entries` | `commit_delete_list_entries` |
| `affinity.upsert-entity-field-values` | notify | `preview_upsert_entity_field_values` | `commit_upsert_entity_field_values` |
| `affinity.upsert-list-entry-field-values` | notify | `preview_upsert_list_entry_field_values` | `commit_upsert_list_entry_field_values` |
| `affinity.update-note` | notify | `preview_update_note` | `commit_update_note` |
| `affinity.delete-note` | irreversible | `preview_delete_note` | `commit_delete_note` |
| `affinity.update-opportunity` | notify | `preview_update_opportunity` | `commit_update_opportunity` |
| `affinity.delete-opportunity` | irreversible | `preview_delete_opportunity` | `commit_delete_opportunity` |
| `affinity.update-person` | notify | `preview_update_person` | `commit_update_person` |
| `affinity.delete-person` | irreversible | `preview_delete_person` | `commit_delete_person` |
| `affinity.merge-persons` | irreversible | `preview_merge_persons` | `commit_merge_persons` |
| `affinity.update-reminder` | notify | `preview_update_reminder` | `commit_update_reminder` |
| `affinity.delete-reminder` | irreversible | `preview_delete_reminder` | `commit_delete_reminder` |
| `affinity.issue-entity-files-upload-token` | notify | `preview_issue_entity_files_upload` | `commit_issue_entity_files_upload` |
| `affinity.issue-entity-files-download-token` | irreversible | `preview_issue_entity_files_download` | `commit_issue_entity_files_download` |
| `affinity.update-field` | notify | `preview_update_field` | `commit_update_field` |
| `affinity.apply-suggested-field-updates` | notify | `preview_apply_suggested_field_updates` | `commit_apply_suggested_field_updates` |
| `affinity.dismiss-suggested-field-updates` | notify | `preview_dismiss_suggested_field_updates` | `commit_dismiss_suggested_field_updates` |
| `affinity.suggest-field-updates` | notify | `preview_suggest_field_updates` | `commit_suggest_field_updates` |
| `affinity.delete-field` | irreversible | `preview_delete_field` | `commit_delete_field` |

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
| `NOT_FOUND` | the requested item does not exist |
| `SCHEMA_VIOLATION` | an answer does not keep the contract's shape |
| `PERMISSION_DENIED` | the person's grant does not cover the call, or the person declined the change |
| `PLAN_INVALID` | the plan is missing, or belongs to another method |
| `PLAN_USED` | the plan is already in flight or failed after starting |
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

`npm run check` runs the whole gate: lint, typecheck, bundle and the committed-dist freshness check, every test,
conformance, docs drift and the pack check. CI calls the organisation's reusable plugin workflow, which runs the same
gate and builds this site with `mkdocs build --strict`; the pack, docs, brand and repository checks are their own jobs,
and the `ci` job needs all five.
[CONTRIBUTING.md](CONTRIBUTING.md) has the pull request rules, the manifest-first order for a new capability and the
release steps.

## Release

Releases are tags, not npm packages. A release is prepared in one pull request, `chore(release): prepare vX.Y.Z`, with
the version in `package.json` and `package-lock.json` and the `CHANGELOG.md` section. The owner pushes the tag after
`master`'s CI passed; the release workflow checks that the tag is on `master` and names the version, packs the tarball
with the conformance report and `SHA256SUMS`, and creates the GitHub Release. A consumer pins
`github:we-the-rebel-alliance/affinity-plugin#v0.0.11`. `v0.0.11` is a release for OpenCode 2.6.7.

## Licence

MIT. See [LICENSE](LICENSE).

Affinity and the Affinity logo are trademarks of Affinity. This plugin is not affiliated with or endorsed by Affinity.
