/**
 * Independent immutable reference for every field of the fixture spec passed to an injected factory.
 */
import { deepFreeze } from "./expected-requests.ts"

export const EXPECTED_FIXTURE_ACCOUNTS = deepFreeze([
  {
    alias: "work",
    profile: {},
    credential: "synthetic-affinity-work"
  },
  {
    alias: "personal",
    profile: {},
    credential: "synthetic-affinity-personal"
  }
])

export const EXPECTED_FIXTURE_HASHES = deepFreeze({
  state: "62e11a04afacf2c52d2a0668774f6799f2aeeab59717b683a05439b8424ea1f8",
  expectedEffects: "c935874bddb20b234bd3a58a47247a16a4d51dd89b4f44ff78d2b8965f61e83b"
})

export const EXPECTED_FIXTURE_INPUTS = deepFreeze({
  preview_create_company: {
    name: "Fixture Created Company Action",
    domain: "fixture-created-company-action.example.test"
  },
  preview_send_feedback: {
    subject: "Fixture Feedback Action",
    body: "Fixture feedback action body"
  },
  preview_create_field: {
    name: "Fixture Created Field Action",
    value_type: "text",
    entity_type: 1
  },
  preview_create_list_field_dropdown_option: {
    list_id: 3401,
    field_id: "field-201",
    option_type: "dropdown",
    text: "Fixture Stage Created Action",
    rank: 5
  },
  preview_create_interaction: {
    interaction_type: "email",
    date: "2027-01-05T09:00:00Z",
    person_ids: [541],
    content: "Fixture Interaction Action"
  },
  preview_create_list: {
    name: "Fixture Created List Action",
    entity_type: 1,
    is_public: false
  },
  preview_create_list_entry: {
    list_id: 3401,
    entity_id: 2411
  },
  preview_create_note: {
    note_type: "plain",
    content: "Fixture Created Note Action",
    company_ids: [2403]
  },
  preview_create_opportunity: {
    name: "Fixture Created Opportunity Action",
    list_id: 3401,
    company_ids: [2405]
  },
  preview_create_person: {
    first_name: "Fixture Created Person Action",
    last_name: "Synthetic",
    emails: ["fixture.created.person.action@example.test"]
  },
  preview_create_reminder: {
    owner_id: 77,
    reminder_type: "one-time",
    entity_id: 2401,
    entity_type: 1,
    content: "Fixture Created Reminder Action"
  },
  preview_update_company: {
    company_id: 2401,
    name: "Fixture Company Action Updated"
  },
  preview_delete_company: {
    company_ids: [2409],
    confirm: true
  },
  preview_merge_companies: {
    primary_company_id: 2405,
    duplicate_company_id: 2406,
    confirm: true
  },
  preview_update_list_field_dropdown_option: {
    list_id: 3401,
    field_id: "field-201",
    dropdown_option_id: 1,
    text: "Fixture Stage One Updated Action"
  },
  preview_delete_list_field_dropdown_option: {
    list_id: 3401,
    field_id: "field-201",
    dropdown_option_id: 3,
    confirm: true
  },
  preview_delete_list_entries: {
    list_id: 3401,
    list_entry_ids: [4403],
    confirm: true
  },
  preview_upsert_entity_field_values: {
    entity_type: 1,
    entity_id: 2403,
    upserts: [
      {
        field_id: "field-212",
        value: "Fixture Action Field Value"
      }
    ]
  },
  preview_upsert_list_entry_field_values: {
    list_id: 3401,
    list_entry_id: 4401,
    upserts: [
      {
        field_id: "field-203",
        value: "Fixture Entry Action Updated"
      }
    ]
  },
  preview_update_note: {
    note_id: 5401,
    content: "Fixture Note Action Updated"
  },
  preview_delete_note: {
    note_ids: [5403],
    confirm: true
  },
  preview_update_opportunity: {
    opportunity_id: 6401,
    name: "Fixture Opportunity Action Updated"
  },
  preview_delete_opportunity: {
    opportunity_ids: [6403],
    confirm: true
  },
  preview_update_person: {
    person_id: 541,
    first_name: "Fixture Person Action Updated"
  },
  preview_delete_person: {
    person_ids: [547],
    confirm: true
  },
  preview_merge_persons: {
    primary_person_id: 543,
    duplicate_person_id: 544,
    confirm: true
  },
  preview_update_reminder: {
    reminder_id: 7401,
    content: "Fixture Reminder Action Updated"
  },
  preview_delete_reminder: {
    reminder_id: 7403
  },
  preview_issue_entity_files_upload: {
    entity_id: 2401,
    entity_type: 1,
    filename: "fixture-upload-action.txt",
    filesize: 128,
    content_type: "text/plain"
  },
  preview_issue_entity_files_download: {
    file_id: 8001
  },
  preview_update_field: {
    field_id: "field-212",
    list_id: null,
    name: "Fixture Field Action Updated",
    description: null,
    clear_description: false,
    is_required: null
  },
  preview_apply_suggested_field_updates: {
    suggested_field_update_id: "11111111-1111-4111-8111-111111111111",
    accept: null,
    accept_all: false,
    reject: null,
    edits: null,
    confirm: true
  },
  preview_dismiss_suggested_field_updates: {
    suggested_field_update_id: "33333333-3333-4333-8333-333333333333",
    confirm: true
  },
  preview_suggest_field_updates: {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/fixture-note-action"
  },
  preview_delete_field: {
    field_id: "field-216",
    list_id: null,
    confirm: true
  },
  events_list: {
    source: "affinity",
    since: "2026-11-01T00:00:00Z",
    limit: 2
  },
  probe: {
    source: "affinity"
  },
  accounts_add: {
    alias: "fixturetemp"
  },
  accounts_remove: {
    alias: "fixturetemp"
  }
})

export const EXPECTED_FIXTURE_MCP_TOOLS = deepFreeze([
  {
    name: "get_current_user",
    mutating: false
  },
  {
    name: "search_companies_top_matches",
    mutating: false
  },
  {
    name: "search_all_companies",
    mutating: false
  },
  {
    name: "get_company_info",
    mutating: false
  },
  {
    name: "get_company_list_entries",
    mutating: false
  },
  {
    name: "get_merge_task",
    mutating: false
  },
  {
    name: "render_market_map",
    mutating: false
  },
  {
    name: "get_entity_fields",
    mutating: false
  },
  {
    name: "get_list_fields",
    mutating: false
  },
  {
    name: "get_list_field_dropdown_options",
    mutating: false
  },
  {
    name: "get_entity_field_dropdown_options",
    mutating: false
  },
  {
    name: "get_field_value_changes",
    mutating: false
  },
  {
    name: "get_investor_executive_connections",
    mutating: false
  },
  {
    name: "get_coworker_connections",
    mutating: false
  },
  {
    name: "get_lists",
    mutating: false
  },
  {
    name: "get_single_list_entry",
    mutating: false
  },
  {
    name: "get_list_info",
    mutating: false
  },
  {
    name: "search_list_entries",
    mutating: false
  },
  {
    name: "get_meetings",
    mutating: false
  },
  {
    name: "get_meetings_for_entity",
    mutating: false
  },
  {
    name: "query_notes",
    mutating: false
  },
  {
    name: "get_notes_for_entity",
    mutating: false
  },
  {
    name: "get_entities_attached_to_note",
    mutating: false
  },
  {
    name: "search_notes",
    mutating: false
  },
  {
    name: "get_entity_files",
    mutating: false
  },
  {
    name: "get_entity_file_metadata",
    mutating: false
  },
  {
    name: "search_files",
    mutating: false
  },
  {
    name: "search_opportunities",
    mutating: false
  },
  {
    name: "search_persons",
    mutating: false
  },
  {
    name: "get_person_info",
    mutating: false
  },
  {
    name: "get_persons_info",
    mutating: false
  },
  {
    name: "get_person_list_entries",
    mutating: false
  },
  {
    name: "get_person_relationships",
    mutating: false
  },
  {
    name: "get_company_relationships",
    mutating: false
  },
  {
    name: "get_reminders",
    mutating: false
  },
  {
    name: "get_saved_views",
    mutating: false
  },
  {
    name: "get_saved_view_list_entries",
    mutating: false
  },
  {
    name: "get_transcript_fragments",
    mutating: false
  },
  {
    name: "get_users",
    mutating: false
  },
  {
    name: "render_warm_intro_graph",
    mutating: false
  },
  {
    name: "create_company",
    mutating: true,
    arguments: {
      name: "Fixture Created Company Raw",
      domain: "fixture-created-company-raw.example.test"
    }
  },
  {
    name: "send_feedback",
    mutating: true,
    arguments: {
      subject: "Fixture Feedback Raw",
      body: "Fixture feedback raw body"
    }
  },
  {
    name: "create_field",
    mutating: true,
    arguments: {
      name: "Fixture Created Field Raw",
      value_type: "text",
      entity_type: 1,
      allows_multiple: true,
      is_required: true
    }
  },
  {
    name: "create_list_field_dropdown_option",
    mutating: true,
    arguments: {
      list_id: 3401,
      field_id: "field-201",
      option_type: "dropdown",
      text: "Fixture Stage Created Raw",
      rank: 6
    }
  },
  {
    name: "create_interaction",
    mutating: true,
    arguments: {
      interaction_type: "email",
      date: "2027-01-06T10:00:00Z",
      person_ids: [542],
      content: "Fixture Interaction Raw"
    }
  },
  {
    name: "create_list",
    mutating: true,
    arguments: {
      name: "Fixture Created List Raw",
      entity_type: 1,
      is_public: true
    }
  },
  {
    name: "create_list_entry",
    mutating: true,
    arguments: {
      list_id: 3401,
      entity_id: 2412
    }
  },
  {
    name: "create_note",
    mutating: true,
    arguments: {
      note_type: "plain",
      content: "Fixture Created Note Raw",
      company_ids: [2404]
    }
  },
  {
    name: "create_opportunity",
    mutating: true,
    arguments: {
      name: "Fixture Created Opportunity Raw",
      list_id: 3401,
      company_ids: [2407]
    }
  },
  {
    name: "create_person",
    mutating: true,
    arguments: {
      first_name: "Fixture Created Person Raw",
      last_name: "Synthetic",
      emails: ["fixture.created.person.raw@example.test"]
    }
  },
  {
    name: "create_reminder",
    mutating: true,
    arguments: {
      owner_id: 77,
      reminder_type: "one-time",
      entity_id: 2402,
      entity_type: 1,
      content: "Fixture Created Reminder Raw"
    }
  },
  {
    name: "update_company",
    mutating: true,
    arguments: {
      company_id: 2402,
      domain: "fixture-company-raw-updated.example.test"
    }
  },
  {
    name: "delete_company",
    mutating: true,
    arguments: {
      company_ids: [2410],
      confirm: true
    }
  },
  {
    name: "merge_companies",
    mutating: true,
    arguments: {
      primary_company_id: 2407,
      duplicate_company_id: 2408,
      confirm: true
    }
  },
  {
    name: "update_list_field_dropdown_option",
    mutating: true,
    arguments: {
      list_id: 3401,
      field_id: "field-201",
      dropdown_option_id: 2,
      text: "Fixture Stage Two Updated Raw"
    }
  },
  {
    name: "delete_list_field_dropdown_option",
    mutating: true,
    arguments: {
      list_id: 3401,
      field_id: "field-201",
      dropdown_option_id: 4,
      confirm: true
    }
  },
  {
    name: "delete_list_entries",
    mutating: true,
    arguments: {
      list_id: 3401,
      list_entry_ids: [4404],
      confirm: true
    }
  },
  {
    name: "upsert_entity_field_values",
    mutating: true,
    arguments: {
      entity_type: 1,
      entity_id: 2404,
      upserts: [
        {
          field_id: "field-212",
          value: "Fixture Raw Field Value"
        }
      ]
    }
  },
  {
    name: "upsert_list_entry_field_values",
    mutating: true,
    arguments: {
      list_id: 3401,
      list_entry_id: 4402,
      upserts: [
        {
          field_id: "field-203",
          value: "Fixture Entry Raw Updated"
        }
      ]
    }
  },
  {
    name: "update_note",
    mutating: true,
    arguments: {
      note_id: 5402,
      content: "Fixture Note Raw Updated"
    }
  },
  {
    name: "delete_note",
    mutating: true,
    arguments: {
      note_ids: [5404],
      confirm: true
    }
  },
  {
    name: "update_opportunity",
    mutating: true,
    arguments: {
      opportunity_id: 6402,
      name: "Fixture Opportunity Raw Updated"
    }
  },
  {
    name: "delete_opportunity",
    mutating: true,
    arguments: {
      opportunity_ids: [6404],
      confirm: true
    }
  },
  {
    name: "update_person",
    mutating: true,
    arguments: {
      person_id: 542,
      first_name: "Fixture Person Raw Updated"
    }
  },
  {
    name: "delete_person",
    mutating: true,
    arguments: {
      person_ids: [548],
      confirm: true
    }
  },
  {
    name: "merge_persons",
    mutating: true,
    arguments: {
      primary_person_id: 545,
      duplicate_person_id: 546,
      confirm: true
    }
  },
  {
    name: "update_reminder",
    mutating: true,
    arguments: {
      reminder_id: 7402,
      content: "Fixture Reminder Raw Updated"
    }
  },
  {
    name: "delete_reminder",
    mutating: true,
    arguments: {
      reminder_id: 7404
    }
  },
  {
    name: "issue_entity_files_upload_token",
    mutating: true,
    arguments: {
      entity_id: 2403,
      entity_type: 1,
      filename: "fixture-upload-raw.txt",
      filesize: 64,
      content_type: "text/plain"
    }
  },
  {
    name: "issue_entity_files_download_token",
    mutating: true,
    arguments: {
      file_id: 8002
    }
  },
  {
    name: "affinity_data_migration",
    mutating: false
  },
  {
    name: "affinity_event_setup",
    mutating: false
  },
  {
    name: "affinity_lp_pipeline_brief",
    mutating: false
  },
  {
    name: "affinity_meeting_prep",
    mutating: false
  },
  {
    name: "affinity_missed_deal_review",
    mutating: false
  },
  {
    name: "affinity_reference_check",
    mutating: false
  },
  {
    name: "company_signals",
    mutating: false
  },
  {
    name: "crm_audit",
    mutating: false
  },
  {
    name: "customer_ready_to_raise",
    mutating: false
  },
  {
    name: "market_map_generator",
    mutating: false
  },
  {
    name: "portfolio_attention_score",
    mutating: false
  },
  {
    name: "warm_intro",
    mutating: false
  },
  {
    name: "get_calls",
    mutating: false
  },
  {
    name: "get_chat_messages",
    mutating: false
  },
  {
    name: "get_emails",
    mutating: false
  },
  {
    name: "get_interactions_for_entity",
    mutating: false
  },
  {
    name: "get_intro_paths",
    mutating: false
  },
  {
    name: "render_intro_paths_graph",
    mutating: false
  },
  {
    name: "get_opportunities_info",
    mutating: false
  },
  {
    name: "get_suggested_field_updates",
    mutating: false
  },
  {
    name: "get_suggested_field_updates_task",
    mutating: false
  },
  {
    name: "list_suggested_field_updates",
    mutating: false
  },
  {
    name: "list_suggested_field_updates_tasks",
    mutating: false
  },
  {
    name: "data_quality_audit",
    mutating: false
  },
  {
    name: "founder_references",
    mutating: false
  },
  {
    name: "passed_deal_review",
    mutating: false
  },
  {
    name: "portfolio_check_in",
    mutating: false
  },
  {
    name: "ready_to_raise_indicator",
    mutating: false
  },
  {
    name: "update_field",
    mutating: true,
    arguments: {
      field_id: "field-213",
      list_id: null,
      name: "Fixture Field Raw Updated",
      description: null,
      clear_description: false,
      is_required: null
    }
  },
  {
    name: "apply_suggested_field_updates",
    mutating: true,
    arguments: {
      suggested_field_update_id: "22222222-2222-4222-8222-222222222222",
      accept: null,
      accept_all: false,
      reject: null,
      edits: null,
      confirm: true
    }
  },
  {
    name: "dismiss_suggested_field_updates",
    mutating: true,
    arguments: {
      suggested_field_update_id: "44444444-4444-4444-8444-444444444444",
      confirm: true
    }
  },
  {
    name: "suggest_field_updates",
    mutating: true,
    arguments: {
      note_id: null,
      meeting_id: null,
      note_url: "https://example.test/fixture-note-raw"
    }
  },
  {
    name: "delete_field",
    mutating: true,
    arguments: {
      field_id: "field-217",
      list_id: null,
      confirm: true
    }
  }
])
