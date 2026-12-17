# Capabilities

What this plugin can do, declared in `package.json`'s `capabilities` and checked by `plugin-kit check`. The tables below
are generated from the manifest.

<!-- generated:capabilities -->
### Methods

| Method | Class | Accounts | Operations |
|---|---|---|---|
| `status` | read | none | none |
| `accounts_list` | read | none | none |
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
| `preview_create_company` | read | optional | `create_company` |
| `commit_create_company` | write | optional | `create_company` |
| `preview_send_feedback` | read | optional | `send_feedback` |
| `commit_send_feedback` | send | optional | `send_feedback` |
| `preview_create_field` | read | optional | `create_field` |
| `commit_create_field` | write | optional | `create_field` |
| `preview_create_list_field_dropdown_option` | read | optional | `create_list_field_dropdown_option` |
| `commit_create_list_field_dropdown_option` | write | optional | `create_list_field_dropdown_option` |
| `preview_create_interaction` | read | optional | `create_interaction` |
| `commit_create_interaction` | write | optional | `create_interaction` |
| `preview_create_list` | read | optional | `create_list` |
| `commit_create_list` | share | optional | `create_list` |
| `preview_create_list_entry` | read | optional | `create_list_entry` |
| `commit_create_list_entry` | write | optional | `create_list_entry` |
| `preview_create_note` | read | optional | `create_note` |
| `commit_create_note` | write | optional | `create_note` |
| `preview_create_opportunity` | read | optional | `create_opportunity` |
| `commit_create_opportunity` | write | optional | `create_opportunity` |
| `preview_create_person` | read | optional | `create_person` |
| `commit_create_person` | write | optional | `create_person` |
| `preview_create_reminder` | read | optional | `create_reminder` |
| `commit_create_reminder` | write | optional | `create_reminder` |
| `preview_update_company` | read | optional | `update_company` |
| `commit_update_company` | write | optional | `update_company` |
| `preview_delete_company` | read | optional | `delete_company` |
| `commit_delete_company` | delete | optional | `delete_company` |
| `preview_merge_companies` | read | optional | `merge_companies` |
| `commit_merge_companies` | delete | optional | `merge_companies` |
| `preview_update_list_field_dropdown_option` | read | optional | `update_list_field_dropdown_option` |
| `commit_update_list_field_dropdown_option` | write | optional | `update_list_field_dropdown_option` |
| `preview_delete_list_field_dropdown_option` | read | optional | `delete_list_field_dropdown_option` |
| `commit_delete_list_field_dropdown_option` | delete | optional | `delete_list_field_dropdown_option` |
| `preview_delete_list_entries` | read | optional | `delete_list_entries` |
| `commit_delete_list_entries` | delete | optional | `delete_list_entries` |
| `preview_upsert_entity_field_values` | read | optional | `upsert_entity_field_values` |
| `commit_upsert_entity_field_values` | write | optional | `upsert_entity_field_values` |
| `preview_upsert_list_entry_field_values` | read | optional | `upsert_list_entry_field_values` |
| `commit_upsert_list_entry_field_values` | write | optional | `upsert_list_entry_field_values` |
| `preview_update_note` | read | optional | `update_note` |
| `commit_update_note` | write | optional | `update_note` |
| `preview_delete_note` | read | optional | `delete_note` |
| `commit_delete_note` | delete | optional | `delete_note` |
| `preview_update_opportunity` | read | optional | `update_opportunity` |
| `commit_update_opportunity` | write | optional | `update_opportunity` |
| `preview_delete_opportunity` | read | optional | `delete_opportunity` |
| `commit_delete_opportunity` | delete | optional | `delete_opportunity` |
| `preview_update_person` | read | optional | `update_person` |
| `commit_update_person` | write | optional | `update_person` |
| `preview_delete_person` | read | optional | `delete_person` |
| `commit_delete_person` | delete | optional | `delete_person` |
| `preview_merge_persons` | read | optional | `merge_persons` |
| `commit_merge_persons` | delete | optional | `merge_persons` |
| `preview_update_reminder` | read | optional | `update_reminder` |
| `commit_update_reminder` | write | optional | `update_reminder` |
| `preview_delete_reminder` | read | optional | `delete_reminder` |
| `commit_delete_reminder` | delete | optional | `delete_reminder` |
| `preview_issue_entity_files_upload` | read | optional | `issue_entity_files_upload_token` |
| `commit_issue_entity_files_upload` | write | optional | `issue_entity_files_upload_token` |
| `preview_issue_entity_files_download` | read | optional | `issue_entity_files_download_token` |
| `commit_issue_entity_files_download` | export | optional | `issue_entity_files_download_token` |
| `preview_update_field` | read | optional | `update_field` |
| `commit_update_field` | write | optional | `update_field` |
| `preview_apply_suggested_field_updates` | read | optional | `apply_suggested_field_updates` |
| `commit_apply_suggested_field_updates` | write | optional | `apply_suggested_field_updates` |
| `preview_dismiss_suggested_field_updates` | read | optional | `dismiss_suggested_field_updates` |
| `commit_dismiss_suggested_field_updates` | write | optional | `dismiss_suggested_field_updates` |
| `preview_suggest_field_updates` | read | optional | `suggest_field_updates` |
| `commit_suggest_field_updates` | write | optional | `suggest_field_updates` |
| `preview_delete_field` | read | optional | `delete_field` |
| `commit_delete_field` | delete | optional | `delete_field` |

### Sources

| Source | Kind | Reads or output | Method | Cost |
|---|---|---|---|---|
| `affinity.meetings` | events | `meeting` | `events_list` | metered |
| `affinity.companies` | snapshot | `list` | `events_list` | metered |

### Actions

| Action | Effect | Preview | Commit |
|---|---|---|---|
| `affinity.create-company` | local | `preview_create_company` | `commit_create_company` |
| `affinity.send-feedback` | notify | `preview_send_feedback` | `commit_send_feedback` |
| `affinity.create-field` | local | `preview_create_field` | `commit_create_field` |
| `affinity.create-list-field-dropdown-option` | local | `preview_create_list_field_dropdown_option` | `commit_create_list_field_dropdown_option` |
| `affinity.create-interaction` | local | `preview_create_interaction` | `commit_create_interaction` |
| `affinity.create-list` | notify | `preview_create_list` | `commit_create_list` |
| `affinity.create-list-entry` | local | `preview_create_list_entry` | `commit_create_list_entry` |
| `affinity.create-note` | local | `preview_create_note` | `commit_create_note` |
| `affinity.create-opportunity` | local | `preview_create_opportunity` | `commit_create_opportunity` |
| `affinity.create-person` | local | `preview_create_person` | `commit_create_person` |
| `affinity.create-reminder` | local | `preview_create_reminder` | `commit_create_reminder` |
| `affinity.update-company` | local | `preview_update_company` | `commit_update_company` |
| `affinity.delete-company` | irreversible | `preview_delete_company` | `commit_delete_company` |
| `affinity.merge-companies` | irreversible | `preview_merge_companies` | `commit_merge_companies` |
| `affinity.update-list-field-dropdown-option` | local | `preview_update_list_field_dropdown_option` | `commit_update_list_field_dropdown_option` |
| `affinity.delete-list-field-dropdown-option` | irreversible | `preview_delete_list_field_dropdown_option` | `commit_delete_list_field_dropdown_option` |
| `affinity.delete-list-entries` | irreversible | `preview_delete_list_entries` | `commit_delete_list_entries` |
| `affinity.upsert-entity-field-values` | local | `preview_upsert_entity_field_values` | `commit_upsert_entity_field_values` |
| `affinity.upsert-list-entry-field-values` | local | `preview_upsert_list_entry_field_values` | `commit_upsert_list_entry_field_values` |
| `affinity.update-note` | local | `preview_update_note` | `commit_update_note` |
| `affinity.delete-note` | irreversible | `preview_delete_note` | `commit_delete_note` |
| `affinity.update-opportunity` | local | `preview_update_opportunity` | `commit_update_opportunity` |
| `affinity.delete-opportunity` | irreversible | `preview_delete_opportunity` | `commit_delete_opportunity` |
| `affinity.update-person` | local | `preview_update_person` | `commit_update_person` |
| `affinity.delete-person` | irreversible | `preview_delete_person` | `commit_delete_person` |
| `affinity.merge-persons` | irreversible | `preview_merge_persons` | `commit_merge_persons` |
| `affinity.update-reminder` | local | `preview_update_reminder` | `commit_update_reminder` |
| `affinity.delete-reminder` | irreversible | `preview_delete_reminder` | `commit_delete_reminder` |
| `affinity.issue-entity-files-upload-token` | local | `preview_issue_entity_files_upload` | `commit_issue_entity_files_upload` |
| `affinity.issue-entity-files-download-token` | irreversible | `preview_issue_entity_files_download` | `commit_issue_entity_files_download` |
| `affinity.update-field` | local | `preview_update_field` | `commit_update_field` |
| `affinity.apply-suggested-field-updates` | local | `preview_apply_suggested_field_updates` | `commit_apply_suggested_field_updates` |
| `affinity.dismiss-suggested-field-updates` | local | `preview_dismiss_suggested_field_updates` | `commit_dismiss_suggested_field_updates` |
| `affinity.suggest-field-updates` | local | `preview_suggest_field_updates` | `commit_suggest_field_updates` |
| `affinity.delete-field` | irreversible | `preview_delete_field` | `commit_delete_field` |

### Bus events

None.
<!-- /generated:capabilities -->

## Sources

### `affinity.meetings`: meetings you took part in

An events source, read by `events_list` (`tools.affinity.events_list`) with `source: "affinity"`. A meeting is listed
once it started an hour ago, oldest first. An event carries the meeting's id, its start, its title and the people
Affinity matched to a person record: their Affinity person id and name, as `affinity:person/<id>`. It carries no notes,
no transcript, no email address, no phone number and no relationship score: `text` is empty, `url` is null and `labels`
is empty, because Affinity's meeting has none of them. A title that holds a credential is refused (`refused[]`, reason
`secret`) rather than delivered.

Affinity lists every meeting you may see, colleagues' included. A listing keeps only the meetings you organised,
created or attended, as far as Affinity's attendee preview shows; the address that tells them apart stays in memory and
never reaches an event, a page or status.

The source reads back 90 days by choice, to bound the firm's monthly API quota. An older `since` starts there and says
so once with `gap: { reason: "window-truncated" }`; a cursor older than 100 days restarts there with
`gap: { reason: "expired" }`. A listing makes at most 10 `get_meetings` calls and carries on from its cursor, so a
backfill drains over several listings. `cost` reports the Affinity calls the page made.

### `affinity.companies`: the firm's companies as a list

A snapshot, `output: "list"`, read by the same `events_list` with `source: "affinity"` and `list: "companies"`: the
first page of the firm's companies, up to 50, from one `search_all_companies` call. Each item is the company's id, its
name and, as a note, its primary domain. A name or domain that holds a credential is left out. The list is not editable.

Both sources share one service, **CRM**: a person turns the whole CRM off, not one of its reads.

## Methods

The plugin's own four reads are `status`, `accounts_list`, `events_list` and `probe`. The other rows are Affinity's 103 MCP tools, plus
one preview and one commit wrapper for each of the 35 write-capable tools. A pass-through `mcp:<tool>` row has no handler
here: Affinity's server owns its input and its answer, and the plugin only classifies it so an app knows how risky it is
before it runs. The 70 `preview_*` and `commit_*` wrapper rows do have handlers, in `src/handlers/actions.ts`. A tool
Affinity adds later is not a method until someone classifies it, so it stays out of agent prompts.

One row narrows the access setting: `mcp:send_feedback` carries `effect: "ask"`, so the host asks a person to approve a
feedback send at `all` and at `ask-changes`, and refuses it at `read-only`. No other row declares an effect.

`probe` reads who is signed in for an alias, from one `get_current_user` call: the owner is
`affinity:user:<id>`, labelled with the person's name and organisation, plus the sign-in's scopes. It reads no content.

`status` reads no Affinity data: one entry per alias, from the alias's own MCP server state.

Each write-capable tool also has a `preview_<tool>` and a `commit_<tool>` method. The preview is a `read` that writes
nothing: it answers the exact call, with the account and every field, as the plan a person reviews. The commit takes
only `{ planId }`, so the vendor input travels in the register's plan, never in the commit call. Both methods name the
same provider operation as the vendor tool, so a permission rule and an app's grant cover the write itself.

## Actions

Every write-capable Affinity tool is a declared action, `affinity.<tool>`, with the tool's input as JSON Schema 2020-12
and a `title` on every property, at every depth. The action's effect says what the change reaches:

| Effect         | Tools | Why                                                       |
| -------------- | ----- | --------------------------------------------------------- |
| `local`        | 22    | creates or updates a record the firm can change again     |
| `notify`       | 2     | `send_feedback` reaches Affinity; `create_list` shares it |
| `irreversible` | 11    | 10 deletes and merges, and one file download token        |

A person confirms an action through the preview-then-commit pair: the preview writes nothing, the register mints an
unguessable `planId`, and the commit runs once, under the account the plan recorded. In an agent session the commit
carries OpenCode's permission ask; from an app it carries a host-signed, single-use action grant bound to the commit
method and the exact input, which the register verifies. A plan that is missing, used or expired is refused before the
vendor tool runs.

The action's `input` names an optional `account` beside the tool's own fields. Its `output` is one object schema that
both the preview's call and the committed vendor tool's result satisfy; the commit's answer carries `{ account, output,
trust: "untrusted" }`. For a tool whose own `confirm` defaults to false, the preview shows `confirm: true` and the commit
forces it, so a confirmed delete or merge is not the vendor's dry run. An action never carries a credential, and provider
text in its answer stays `trust: "untrusted"`.
