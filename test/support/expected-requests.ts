/**
 * Independent snapshot of the expected full request arguments for every action and raw MCP mutation on work and personal.
 *
 * This file is deliberately separate from the fixture inputs and raw arguments so tests compare the complete observed
 * adapter request against the authored expectation, including legal fields that would leave state unchanged.
 */
/** Recursively freeze an independent reference at runtime, including every nested array and object. */
export function deepFreeze<T>(value: T): T {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value
  Object.freeze(value)
  for (const key of Object.keys(value as Record<string, unknown>)) deepFreeze((value as Record<string, unknown>)[key])
  return value
}

const EXPECTED_ACTION_REQUESTS_VALUE: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "affinity.create-company": {
    name: "Fixture Created Company Action",
    domain: "fixture-created-company-action.example.test"
  },
  "affinity.send-feedback": {
    subject: "Fixture Feedback Action",
    body: "Fixture feedback action body"
  },
  "affinity.create-field": {
    name: "Fixture Created Field Action",
    value_type: "text",
    entity_type: 1
  },
  "affinity.create-list-field-dropdown-option": {
    list_id: 3401,
    field_id: "field-201",
    option_type: "dropdown",
    text: "Fixture Stage Created Action",
    rank: 5
  },
  "affinity.create-interaction": {
    interaction_type: "email",
    date: "2027-01-05T09:00:00Z",
    person_ids: [541],
    content: "Fixture Interaction Action"
  },
  "affinity.create-list": {
    name: "Fixture Created List Action",
    entity_type: 1,
    is_public: false
  },
  "affinity.create-list-entry": {
    list_id: 3401,
    entity_id: 2411
  },
  "affinity.create-note": {
    note_type: "plain",
    content: "Fixture Created Note Action",
    company_ids: [2403]
  },
  "affinity.create-opportunity": {
    name: "Fixture Created Opportunity Action",
    list_id: 3401,
    company_ids: [2405]
  },
  "affinity.create-person": {
    first_name: "Fixture Created Person Action",
    last_name: "Synthetic",
    emails: ["fixture.created.person.action@example.test"]
  },
  "affinity.create-reminder": {
    owner_id: 77,
    reminder_type: "one-time",
    entity_id: 2401,
    entity_type: 1,
    content: "Fixture Created Reminder Action"
  },
  "affinity.update-company": {
    company_id: 2401,
    name: "Fixture Company Action Updated"
  },
  "affinity.delete-company": {
    company_ids: [2409],
    confirm: true
  },
  "affinity.merge-companies": {
    primary_company_id: 2405,
    duplicate_company_id: 2406,
    confirm: true
  },
  "affinity.update-list-field-dropdown-option": {
    list_id: 3401,
    field_id: "field-201",
    dropdown_option_id: 1,
    text: "Fixture Stage One Updated Action"
  },
  "affinity.delete-list-field-dropdown-option": {
    list_id: 3401,
    field_id: "field-201",
    dropdown_option_id: 3,
    confirm: true
  },
  "affinity.delete-list-entries": {
    list_id: 3401,
    list_entry_ids: [4403],
    confirm: true
  },
  "affinity.upsert-entity-field-values": {
    entity_type: 1,
    entity_id: 2403,
    upserts: [
      {
        field_id: "field-212",
        value: "Fixture Action Field Value"
      }
    ]
  },
  "affinity.upsert-list-entry-field-values": {
    list_id: 3401,
    list_entry_id: 4401,
    upserts: [
      {
        field_id: "field-203",
        value: "Fixture Entry Action Updated"
      }
    ]
  },
  "affinity.update-note": {
    note_id: 5401,
    content: "Fixture Note Action Updated"
  },
  "affinity.delete-note": {
    note_ids: [5403],
    confirm: true
  },
  "affinity.update-opportunity": {
    opportunity_id: 6401,
    name: "Fixture Opportunity Action Updated"
  },
  "affinity.delete-opportunity": {
    opportunity_ids: [6403],
    confirm: true
  },
  "affinity.update-person": {
    person_id: 541,
    first_name: "Fixture Person Action Updated"
  },
  "affinity.delete-person": {
    person_ids: [547],
    confirm: true
  },
  "affinity.merge-persons": {
    primary_person_id: 543,
    duplicate_person_id: 544,
    confirm: true
  },
  "affinity.update-reminder": {
    reminder_id: 7401,
    content: "Fixture Reminder Action Updated"
  },
  "affinity.delete-reminder": {
    reminder_id: 7403
  },
  "affinity.issue-entity-files-upload-token": {
    entity_id: 2401,
    entity_type: 1,
    filename: "fixture-upload-action.txt",
    filesize: 128,
    content_type: "text/plain"
  },
  "affinity.issue-entity-files-download-token": {
    file_id: 8001
  },
  "affinity.update-field": {
    field_id: "field-212",
    list_id: null,
    name: "Fixture Field Action Updated",
    description: null,
    clear_description: false,
    is_required: null
  },
  "affinity.apply-suggested-field-updates": {
    suggested_field_update_id: "11111111-1111-4111-8111-111111111111",
    accept: null,
    accept_all: false,
    reject: null,
    edits: null,
    confirm: true
  },
  "affinity.dismiss-suggested-field-updates": {
    suggested_field_update_id: "33333333-3333-4333-8333-333333333333",
    confirm: true
  },
  "affinity.suggest-field-updates": {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/fixture-note-action"
  },
  "affinity.delete-field": {
    field_id: "field-216",
    list_id: null,
    confirm: true
  }
}
const EXPECTED_RAW_REQUESTS_VALUE: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  create_company: {
    name: "Fixture Created Company Raw",
    domain: "fixture-created-company-raw.example.test"
  },
  send_feedback: {
    subject: "Fixture Feedback Raw",
    body: "Fixture feedback raw body"
  },
  create_field: {
    name: "Fixture Created Field Raw",
    value_type: "text",
    entity_type: 1,
    allows_multiple: true,
    is_required: true
  },
  create_list_field_dropdown_option: {
    list_id: 3401,
    field_id: "field-201",
    option_type: "dropdown",
    text: "Fixture Stage Created Raw",
    rank: 6
  },
  create_interaction: {
    interaction_type: "email",
    date: "2027-01-06T10:00:00Z",
    person_ids: [542],
    content: "Fixture Interaction Raw"
  },
  create_list: {
    name: "Fixture Created List Raw",
    entity_type: 1,
    is_public: true
  },
  create_list_entry: {
    list_id: 3401,
    entity_id: 2412
  },
  create_note: {
    note_type: "plain",
    content: "Fixture Created Note Raw",
    company_ids: [2404]
  },
  create_opportunity: {
    name: "Fixture Created Opportunity Raw",
    list_id: 3401,
    company_ids: [2407]
  },
  create_person: {
    first_name: "Fixture Created Person Raw",
    last_name: "Synthetic",
    emails: ["fixture.created.person.raw@example.test"]
  },
  create_reminder: {
    owner_id: 77,
    reminder_type: "one-time",
    entity_id: 2402,
    entity_type: 1,
    content: "Fixture Created Reminder Raw"
  },
  update_company: {
    company_id: 2402,
    domain: "fixture-company-raw-updated.example.test"
  },
  delete_company: {
    company_ids: [2410],
    confirm: true
  },
  merge_companies: {
    primary_company_id: 2407,
    duplicate_company_id: 2408,
    confirm: true
  },
  update_list_field_dropdown_option: {
    list_id: 3401,
    field_id: "field-201",
    dropdown_option_id: 2,
    text: "Fixture Stage Two Updated Raw"
  },
  delete_list_field_dropdown_option: {
    list_id: 3401,
    field_id: "field-201",
    dropdown_option_id: 4,
    confirm: true
  },
  delete_list_entries: {
    list_id: 3401,
    list_entry_ids: [4404],
    confirm: true
  },
  upsert_entity_field_values: {
    entity_type: 1,
    entity_id: 2404,
    upserts: [
      {
        field_id: "field-212",
        value: "Fixture Raw Field Value"
      }
    ]
  },
  upsert_list_entry_field_values: {
    list_id: 3401,
    list_entry_id: 4402,
    upserts: [
      {
        field_id: "field-203",
        value: "Fixture Entry Raw Updated"
      }
    ]
  },
  update_note: {
    note_id: 5402,
    content: "Fixture Note Raw Updated"
  },
  delete_note: {
    note_ids: [5404],
    confirm: true
  },
  update_opportunity: {
    opportunity_id: 6402,
    name: "Fixture Opportunity Raw Updated"
  },
  delete_opportunity: {
    opportunity_ids: [6404],
    confirm: true
  },
  update_person: {
    person_id: 542,
    first_name: "Fixture Person Raw Updated"
  },
  delete_person: {
    person_ids: [548],
    confirm: true
  },
  merge_persons: {
    primary_person_id: 545,
    duplicate_person_id: 546,
    confirm: true
  },
  update_reminder: {
    reminder_id: 7402,
    content: "Fixture Reminder Raw Updated"
  },
  delete_reminder: {
    reminder_id: 7404
  },
  issue_entity_files_upload_token: {
    entity_id: 2403,
    entity_type: 1,
    filename: "fixture-upload-raw.txt",
    filesize: 64,
    content_type: "text/plain"
  },
  issue_entity_files_download_token: {
    file_id: 8002
  },
  update_field: {
    field_id: "field-213",
    list_id: null,
    name: "Fixture Field Raw Updated",
    description: null,
    clear_description: false,
    is_required: null
  },
  apply_suggested_field_updates: {
    suggested_field_update_id: "22222222-2222-4222-8222-222222222222",
    accept: null,
    accept_all: false,
    reject: null,
    edits: null,
    confirm: true
  },
  dismiss_suggested_field_updates: {
    suggested_field_update_id: "44444444-4444-4444-8444-444444444444",
    confirm: true
  },
  suggest_field_updates: {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/fixture-note-raw"
  },
  delete_field: {
    field_id: "field-217",
    list_id: null,
    confirm: true
  }
}
const EXPECTED_PERSONAL_ACTION_REQUESTS_VALUE: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "affinity.create-company": {
    name: "Personal Created Company Action",
    domain: "personal-created-company-action.example.test"
  },
  "affinity.send-feedback": {
    subject: "Personal Feedback Action",
    body: "Personal feedback action body"
  },
  "affinity.create-field": {
    name: "Personal Created Field Action",
    value_type: "text",
    entity_type: 1
  },
  "affinity.create-list-field-dropdown-option": {
    list_id: 3101,
    field_id: "field-101",
    option_type: "dropdown",
    text: "Personal Stage Created Action",
    rank: 5
  },
  "affinity.create-interaction": {
    interaction_type: "email",
    date: "2027-02-05T09:00:00Z",
    person_ids: [9101],
    content: "Personal Interaction Action"
  },
  "affinity.create-list": {
    name: "Personal Created List Action",
    entity_type: 1,
    is_public: false
  },
  "affinity.create-list-entry": {
    list_id: 3101,
    entity_id: 9502
  },
  "affinity.create-note": {
    note_type: "plain",
    content: "Personal Created Note Action",
    company_ids: [9501]
  },
  "affinity.create-opportunity": {
    name: "Personal Created Opportunity Action",
    list_id: 3101,
    company_ids: [9501]
  },
  "affinity.create-person": {
    first_name: "Personal Created Person Action",
    last_name: "Synthetic",
    emails: ["personal.created.person.action@example.test"]
  },
  "affinity.create-reminder": {
    owner_id: 88,
    reminder_type: "one-time",
    entity_id: 9512,
    entity_type: 1,
    content: "Personal Created Reminder Action"
  },
  "affinity.update-company": {
    company_id: 9503,
    name: "Personal Company Action Updated"
  },
  "affinity.delete-company": {
    company_ids: [9504],
    confirm: true
  },
  "affinity.merge-companies": {
    primary_company_id: 9505,
    duplicate_company_id: 9506,
    confirm: true
  },
  "affinity.update-list-field-dropdown-option": {
    list_id: 3101,
    field_id: "field-101",
    dropdown_option_id: 1,
    text: "Personal Stage One Updated Action"
  },
  "affinity.delete-list-field-dropdown-option": {
    list_id: 3101,
    field_id: "field-101",
    dropdown_option_id: 3,
    confirm: true
  },
  "affinity.delete-list-entries": {
    list_id: 3101,
    list_entry_ids: [4104],
    confirm: true
  },
  "affinity.upsert-entity-field-values": {
    entity_type: 1,
    entity_id: 9502,
    upserts: [
      {
        field_id: "field-111",
        value: "Personal Action Field Value"
      }
    ]
  },
  "affinity.upsert-list-entry-field-values": {
    list_id: 3101,
    list_entry_id: 4102,
    upserts: [
      {
        field_id: "field-103",
        value: "Personal Entry Action Updated"
      }
    ]
  },
  "affinity.update-note": {
    note_id: 5101,
    content: "Personal Note Action Updated"
  },
  "affinity.delete-note": {
    note_ids: [5103],
    confirm: true
  },
  "affinity.update-opportunity": {
    opportunity_id: 9601,
    name: "Personal Opportunity Action Updated"
  },
  "affinity.delete-opportunity": {
    opportunity_ids: [9603],
    confirm: true
  },
  "affinity.update-person": {
    person_id: 9101,
    first_name: "Personal Person Action Updated"
  },
  "affinity.delete-person": {
    person_ids: [9107],
    confirm: true
  },
  "affinity.merge-persons": {
    primary_person_id: 9103,
    duplicate_person_id: 9104,
    confirm: true
  },
  "affinity.update-reminder": {
    reminder_id: 9701,
    content: "Personal Reminder Action Updated"
  },
  "affinity.delete-reminder": {
    reminder_id: 9703
  },
  "affinity.issue-entity-files-upload-token": {
    entity_id: 9503,
    entity_type: 1,
    filename: "personal-upload-action.txt",
    filesize: 228,
    content_type: "text/plain"
  },
  "affinity.issue-entity-files-download-token": {
    file_id: 8101
  },
  "affinity.update-field": {
    field_id: "field-111",
    list_id: null,
    name: "Personal Field Action Updated",
    description: null,
    clear_description: false,
    is_required: null
  },
  "affinity.apply-suggested-field-updates": {
    suggested_field_update_id: "55555555-5555-4555-8555-555555555555",
    accept: null,
    accept_all: false,
    reject: null,
    edits: null,
    confirm: true
  },
  "affinity.dismiss-suggested-field-updates": {
    suggested_field_update_id: "77777777-7777-4777-8777-777777777777",
    confirm: true
  },
  "affinity.suggest-field-updates": {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/personal-note-action"
  },
  "affinity.delete-field": {
    field_id: "field-113",
    list_id: null,
    confirm: true
  }
}
const EXPECTED_PERSONAL_RAW_REQUESTS_VALUE: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  create_company: {
    name: "Personal Created Company Raw",
    domain: "personal-created-company-raw.example.test"
  },
  send_feedback: {
    subject: "Personal Feedback Raw",
    body: "Personal feedback raw body"
  },
  create_field: {
    name: "Personal Created Field Raw",
    value_type: "text",
    entity_type: 1,
    allows_multiple: true,
    is_required: true
  },
  create_list_field_dropdown_option: {
    list_id: 3101,
    field_id: "field-101",
    option_type: "dropdown",
    text: "Personal Stage Created Raw",
    rank: 6
  },
  create_interaction: {
    interaction_type: "email",
    date: "2027-02-06T10:00:00Z",
    person_ids: [9102],
    content: "Personal Interaction Raw"
  },
  create_list: {
    name: "Personal Created List Raw",
    entity_type: 1,
    is_public: true
  },
  create_list_entry: {
    list_id: 3101,
    entity_id: 9511
  },
  create_note: {
    note_type: "plain",
    content: "Personal Created Note Raw",
    company_ids: [9501]
  },
  create_opportunity: {
    name: "Personal Created Opportunity Raw",
    list_id: 3101,
    company_ids: [9501]
  },
  create_person: {
    first_name: "Personal Created Person Raw",
    last_name: "Synthetic",
    emails: ["personal.created.person.raw@example.test"]
  },
  create_reminder: {
    owner_id: 88,
    reminder_type: "one-time",
    entity_id: 9513,
    entity_type: 1,
    content: "Personal Created Reminder Raw"
  },
  update_company: {
    company_id: 9507,
    domain: "personal-company-raw-updated.example.test"
  },
  delete_company: {
    company_ids: [9508],
    confirm: true
  },
  merge_companies: {
    primary_company_id: 9509,
    duplicate_company_id: 9510,
    confirm: true
  },
  update_list_field_dropdown_option: {
    list_id: 3101,
    field_id: "field-101",
    dropdown_option_id: 2,
    text: "Personal Stage Two Updated Raw"
  },
  delete_list_field_dropdown_option: {
    list_id: 3101,
    field_id: "field-101",
    dropdown_option_id: 4,
    confirm: true
  },
  delete_list_entries: {
    list_id: 3101,
    list_entry_ids: [4105],
    confirm: true
  },
  upsert_entity_field_values: {
    entity_type: 1,
    entity_id: 9507,
    upserts: [
      {
        field_id: "field-111",
        value: "Personal Raw Field Value"
      }
    ]
  },
  upsert_list_entry_field_values: {
    list_id: 3101,
    list_entry_id: 4103,
    upserts: [
      {
        field_id: "field-103",
        value: "Personal Entry Raw Updated"
      }
    ]
  },
  update_note: {
    note_id: 5102,
    content: "Personal Note Raw Updated"
  },
  delete_note: {
    note_ids: [5104],
    confirm: true
  },
  update_opportunity: {
    opportunity_id: 9602,
    name: "Personal Opportunity Raw Updated"
  },
  delete_opportunity: {
    opportunity_ids: [9604],
    confirm: true
  },
  update_person: {
    person_id: 9102,
    first_name: "Personal Person Raw Updated"
  },
  delete_person: {
    person_ids: [9108],
    confirm: true
  },
  merge_persons: {
    primary_person_id: 9105,
    duplicate_person_id: 9106,
    confirm: true
  },
  update_reminder: {
    reminder_id: 9702,
    content: "Personal Reminder Raw Updated"
  },
  delete_reminder: {
    reminder_id: 9704
  },
  issue_entity_files_upload_token: {
    entity_id: 9514,
    entity_type: 1,
    filename: "personal-upload-raw.txt",
    filesize: 164,
    content_type: "text/plain"
  },
  issue_entity_files_download_token: {
    file_id: 8102
  },
  update_field: {
    field_id: "field-112",
    list_id: null,
    name: "Personal Field Raw Updated",
    description: null,
    clear_description: false,
    is_required: null
  },
  apply_suggested_field_updates: {
    suggested_field_update_id: "66666666-6666-4666-8666-666666666666",
    accept: null,
    accept_all: false,
    reject: null,
    edits: null,
    confirm: true
  },
  dismiss_suggested_field_updates: {
    suggested_field_update_id: "88888888-8888-4888-8888-888888888888",
    confirm: true
  },
  suggest_field_updates: {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/personal-note-raw"
  },
  delete_field: {
    field_id: "field-114",
    list_id: null,
    confirm: true
  }
}

export const EXPECTED_ACTION_REQUESTS = deepFreeze(EXPECTED_ACTION_REQUESTS_VALUE)
export const EXPECTED_RAW_REQUESTS = deepFreeze(EXPECTED_RAW_REQUESTS_VALUE)
export const EXPECTED_PERSONAL_ACTION_REQUESTS = deepFreeze(EXPECTED_PERSONAL_ACTION_REQUESTS_VALUE)
export const EXPECTED_PERSONAL_RAW_REQUESTS = deepFreeze(EXPECTED_PERSONAL_RAW_REQUESTS_VALUE)
