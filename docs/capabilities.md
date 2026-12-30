# Capabilities

What this plugin can do, declared in `package.json`'s `capabilities` and checked by `plugin-kit check`. The tables below
are generated from the manifest.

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

## Sources

All seven sources are classified personal (`private: true`) because the firm's CRM data can include private meetings and
mixed company, people, deal, reminder and note data. Each declares only the operations its read method asserts. None
declares a product identity service, issuer evidence or a scope descriptor: reads are whole-source consent within their
declared operation and parameter limits, and `events_list` refuses a `scope` key before calling Affinity. None
advertises `signals`; all are pull-only. The plugin receives no webhook and does not observe raw pass-through MCP writes,
so it cannot truthfully emit a complete change signal.

All seven sources declare cost class `metered` with no price units. The per-call USD price is unknown, never free or zero:
the firm's shared monthly API quota is treated as a call allowance, not a dollar price. Every plugin answer that calls
Affinity reports the exact Affinity MCP calls it dispatched in `cost` as call units only, including the nested
`get_current_user` sign-in check. A listing reports its sign-in check plus the provider pages it read, at most eleven
calls; a snapshot reports its sign-in check plus at most ten provider pages; `probe` reports one call; a preview reports
one call, or two with a dry run; a successful commit reports two calls, the sign-in check and the vendor tool. A raw pass-through tool call
also consumes the quota, but its answer is Affinity's own and carries no plugin cost field. Affinity can refuse a call
for a burst limit or its monthly API quota. This repository holds no cited vendor URL and retrieval date for the numeric
monthly allowance or burst limits, so those provider limits are unverified here; the plugin neither declares a numeric
provider limit nor converts calls to USD.

### `affinity.meetings`: meetings you took part in

An events source with category `meeting`, read by `events_list` (`tools.affinity.events_list`) with `source: "affinity"`.
A meeting is listed once it started an hour ago, oldest first. An event carries the meeting's id, its start, its title
and the people Affinity matched to a person record: their Affinity person id and name, as `affinity:person/<id>`. It
carries no notes, no transcript, no email address, no phone number and no relationship score: `text` is empty, `url` is
null and `labels` is empty, because Affinity's meeting has none of them. A title that holds a credential is refused
(`refused[]`, reason `secret`) rather than delivered.

Affinity lists every meeting you may see, colleagues' included. A listing keeps only the meetings you organised,
created or attended, as far as Affinity's attendee preview shows; the address that tells them apart stays in memory and
never reaches an event, a page or status.

The source reads back 90 days by choice, to bound its provider calls against the shared quota. An older `since` starts
there and says so once with `gap: { reason: "window-truncated" }`; a cursor older than 100 days restarts there with
`gap: { reason: "expired" }`. A listing makes at most 10 `get_meetings` calls and carries on from its cursor, so a
backfill drains over several listings. `cost` reports the exact Affinity MCP calls the page made, the sign-in check
included, as call units with no USD amount. Each page is limited to 1-500 events and 65,536 bytes; the cursor continues
from the last listed item, so a bounded page neither loses nor repeats an item. Cursors are bound to the plugin, source
and account, and a cursor from another alias is `CURSOR_INVALID`.

### `affinity.companies`: the firm's companies as a table

A snapshot with category `work` and output `"table"`, read by the same `events_list` with `source: "affinity"` and
`list: "companies"`: the firm's companies as Company ID, Company and Domain columns. It reads `search_all_companies`
pages with their cursors, at most ten calls and within the 65,536-byte snapshot budget and the table row cap. When every
provider page was read and fit, `data.truncated` is `false`; when provider pagination, the row cap or the byte budget
leaves the snapshot incomplete, `data.truncated` is `true` and `data.notice` says so. A company whose name or domain
holds a credential is left out. The snapshot takes no `since`, `cursor`, `limit` or `scope`, and refuses those inputs
before calling Affinity. Before the first page it checks the sign-in's `mcp.read` scope. `cost` reports the exact
Affinity MCP calls the snapshot made, the sign-in check included, as call units with no USD amount.

### `affinity.lists`, `affinity.people`, `affinity.opportunities`, `affinity.reminders` and `affinity.notes`

Five further metered snapshots share the same `events_list` handler, the same fresh `mcp.read` sign-in check, the same
64 KB budget and the same ten-page provider cap:

| Source | Output | `list` input | Affinity tool | Columns or items |
| --- | --- | --- | --- | --- |
| `affinity.lists` | `table` | `lists` | `get_lists` | List ID, List, Entity Type, Public |
| `affinity.people` | `table` | `people` | `search_persons` | Person ID, Person, Email |
| `affinity.opportunities` | `table` | `opportunities` | `search_opportunities` | Opportunity ID, Opportunity, List ID, Companies |
| `affinity.reminders` | `list` | `reminders` | `get_reminders` | up to 50 items with id, text, done, note and due |
| `affinity.notes` | `table` | `notes` | `query_notes` | Note ID, Note, Type, Companies, People, Opportunities |

The four tables carry `data.truncated` and a `notice` when provider pagination, the 500-row cap or the byte budget leaves
them incomplete; the reminders list is capped at 50 screened items. A list, person, deal, note or reminder whose
displayed name, email, content or attachment text holds a credential is left out. Every snapshot refuses `since`,
`cursor`, `limit` and `scope` before dispatch and reports its exact call count, sign-in check included, in `cost`.

All seven sources share one service, **CRM**: a person turns the whole CRM off, not one of its reads.

## Methods

The plugin's own four reads are `status`, `accounts_list`, `events_list` and `probe`. The other rows are Affinity's 103
MCP tools, plus one preview and one commit wrapper for each of the 35 write-capable tools. A pass-through `mcp:<tool>`
row has no handler here: Affinity's server owns its input and its answer, and the plugin only classifies it so an app
knows how risky it is before it runs. The 70 `preview_*` and `commit_*` wrapper rows do have handlers, in
`src/handlers/actions.ts`. A tool Affinity adds later is not a method until someone classifies it, so it stays out of
agent prompts.

Seventy-two rows keep `effect: "ask"` declarations: all 35 raw MCP write routes, all 35 matching action commit methods
and both dynamic account mutations. Under plugin-contract v0.8.3 permissions are allow-by-default at `all`: every
non-denied method runs without forcing a prompt, `ask-changes` asks for mutating methods, `read-only` denies them, and
manifest `effect: "deny"` and user OpenCode rules still apply. The action shows more before you decide. Only the inner
vendor call of an in-flight action commit (or preview dry run) runs without a second question. Previews stay `read` and
do not ask; raw reads and no other row declare an effect.

`probe` reads who is signed in for an alias, from one `get_current_user` call, reported in `cost` as one call with no
USD amount: it preserves the exact provider tenant and subject in `affinity:tenant:<tenant>:user:<subject>` and
`owner.orgs`, labels the owner with their name and organisation, and includes `scopes` only when the provider returns a
valid grant scope list. It never invents an issuer or copies the requested scopes into the answer. It reads no content.

`status` reads no Affinity data: one entry per alias, from the alias's own MCP server state. A missing or unreported
scope is reported before dispatch as `SCOPE_MISSING` with `account` and a shortfall `{ what, fix }`, so a host can offer
the right next step.

Each write-capable tool also has a `preview_<tool>` and a `commit_<tool>` method. The preview is a `read` that writes
nothing. It reads the verified sign-in, binds the exact account, tenant, CRM user email/address and credential revision
privately into the plan, and shows every target, recipient and payload field in at most 20 change lines of 500
characters; a value too long for its line shows its first part and its length, and `output` keeps the whole value. A payload
that needs more lines is refused with `INPUT_INVALID`. Its last line discloses that Affinity calls use the firm's shared monthly API
quota and that the per-call USD price is unknown. The preview reports its sign-in call, and the
dry run where the tool has one, in `cost`; the commit
reports its sign-in check and one vendor tool call, two calls, in `cost`, as call units with no USD amount. The commit
takes only `{ planId }`, so the vendor input travels in the register's plan, never in the commit call. Before dispatch
the commit re-reads the current sign-in and credential revision, refuses a changed binding with `PLAN_INVALID`, then
checks the sign-in's `mcp` write scope; every feed or snapshot read verifies `mcp.read` freshly without an alias
identity cache. Both methods name the same provider operation as the vendor tool, so a permission rule and an app's
grant cover the write itself. A repeated commit of a completed plan returns its first result without running the vendor
tool again; a failure after dispatch is reported as an uncertain outcome with no automatic retry instruction.

## Actions

Every write-capable Affinity tool is a declared action, `affinity.<tool>`, with a short title, a one-sentence
description, an explicit `reversible: false` flag (there is no separate tested undo action) and combined `effects`. Its
input is JSON Schema 2020-12 with a `title` on every rendered property, at every depth, and descriptions on the
ambiguous fields:

| Effects                  | Actions | Why                                                                                                                                         |
| ------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `notify`                 | 22      | a create or update reachable in the firm's shared CRM, which colleagues may see as soon as Affinity answers; no action claims an undo action |
| `notify`, `irreversible` | 2       | `send_feedback` reaches Affinity and cannot be undone; `create_list` can share a list and this plugin cannot delete it                       |
| `irreversible`           | 11      | 10 deletes and merges, and one file export token                                                                                             |

No action declares `local`: every one changes the shared CRM. No action declares `spend` either: every call is subject
to the firm's shared monthly API quota, but quota use alone is not a monetary charge and no USD price is declared. Every
action commit keeps its `effect: "ask"` declaration and follows the access level, while the effect-free preview writes
nothing while reading the verified sign-in for its private binding. A person confirms an action through the
preview-then-commit pair: the preview discloses every field exactly or refuses, the register mints an unguessable
`planId`, and the commit rechecks the exact sign-in and credential binding before running once under the account the
plan recorded. In an agent session the commit follows `options.access` and OpenCode rules, so `ask-changes` asks and
`read-only` refuses; from an app it carries a host-signed, single-use action grant bound to the commit method and the
exact input, which the register verifies. A plan that is missing, used, expired, or bound to another sign-in, tenant, user or
credential revision is refused before the vendor tool runs. A declined change answers `PERMISSION_DENIED` with the
contract's final next step and has no provider effect.

The action's `input` names an optional `account` beside the tool's own fields. Its `output` is one object schema that
both the preview's call and the committed vendor tool's result satisfy; the commit's answer carries `{ account, output,
cost, trust: "untrusted" }`. For a tool whose own `confirm` defaults to false, the preview shows `confirm: true` and the
commit forces it, so a confirmed delete or merge is not the vendor's dry run. An action never carries a credential, and
provider text in its answer stays `trust: "untrusted"`. Tests exercise every action against a mutable synthetic CRM and
check that a preview has no effect, a confirmed list change alters only its alias's state, and a replay does not repeat
it.
