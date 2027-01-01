/**
 * Independent snapshot of complete public preview disclosure lines for every fixture action on both profiles.
 */
import { deepFreeze } from "./expected-requests.ts"

const EXPECTED_PREVIEW_CHANGES_VALUE: Readonly<Record<string, readonly string[]>> = {
  "affinity.create-company": [
    "Run Affinity's create company in the work account's shared CRM. Other people or Affinity itself will see it.",
    'name: "Fixture Created Company Action"',
    'domain: "fixture-created-company-action.example.test"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.send-feedback": [
    "Run Affinity's send feedback in the work account's shared CRM. Other people or Affinity itself will see it. This cannot be undone.",
    'subject: "Fixture Feedback Action"',
    'body: "Fixture feedback action body"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-field": [
    "Run Affinity's create field in the work account's shared CRM. Other people or Affinity itself will see it.",
    'name: "Fixture Created Field Action"',
    'value_type: "text"',
    "entity_type: 1",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-list-field-dropdown-option": [
    "Run Affinity's create list field dropdown option in the work account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3401",
    'field_id: "field-201"',
    'option_type: "dropdown"',
    'text: "Fixture Stage Created Action"',
    "rank: 5",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-interaction": [
    "Run Affinity's create interaction in the work account's shared CRM. Other people or Affinity itself will see it.",
    'interaction_type: "email"',
    'date: "2027-01-05T09:00:00Z"',
    "person_ids: [541]",
    'content: "Fixture Interaction Action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-list": [
    "Run Affinity's create list in the work account's shared CRM. Other people or Affinity itself will see it. This cannot be undone.",
    'name: "Fixture Created List Action"',
    "entity_type: 1",
    "is_public: false",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-list-entry": [
    "Run Affinity's create list entry in the work account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3401",
    "entity_id: 2411",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-note": [
    "Create note (firm default sharing) in work's shared CRM. Other people or Affinity itself will see it.",
    "Without sharing_type, the organisation's default sharing setting applies.",
    'note_type: "plain"',
    'content: "Fixture Created Note Action"',
    "company_ids: [2403]",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-opportunity": [
    "Run Affinity's create opportunity in the work account's shared CRM. Other people or Affinity itself will see it.",
    'name: "Fixture Created Opportunity Action"',
    "list_id: 3401",
    "company_ids: [2405]",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-person": [
    "Run Affinity's create person in the work account's shared CRM. Other people or Affinity itself will see it.",
    'first_name: "Fixture Created Person Action"',
    'last_name: "Synthetic"',
    'emails: ["fixture.created.person.action@example.test"]',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-reminder": [
    "Run Affinity's create reminder in the work account's shared CRM. Other people or Affinity itself will see it.",
    "owner_id: 77",
    'reminder_type: "one-time"',
    "entity_id: 2401",
    "entity_type: 1",
    'content: "Fixture Created Reminder Action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-company": [
    "Run Affinity's update company in the work account's shared CRM. Other people or Affinity itself will see it.",
    "company_id: 2401",
    'name: "Fixture Company Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-company": [
    "Delete company 2409 in work for the whole firm. This cannot be undone.",
    "Also deletes list entries on all lists, field values and tagged reminders. Notes, files, people and opportunities are kept.",
    "Affinity preview: targets: Fixture Company Delete Action (2409); total: 1; list entries deleted: 0",
    "Affinity warning: Deletes 1 companies permanently.",
    "company_ids: [2409]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.merge-companies": [
    "Merge duplicate company 2406 into primary 2405 in work. This cannot be undone.",
    "Moves the duplicate company's data onto the primary and deletes or hides the duplicate (or replaces both when a global company is involved).",
    "Affinity preview: targets: primary: Fixture Merge Action Primary (2405), duplicate: Fixture Merge Action Duplicate (2406)",
    "Affinity warning: Merges company 2406 into 2405.",
    "primary_company_id: 2405",
    "duplicate_company_id: 2406",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-list-field-dropdown-option": [
    "Run Affinity's update list field dropdown option in the work account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3401",
    'field_id: "field-201"',
    "dropdown_option_id: 1",
    'text: "Fixture Stage One Updated Action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-list-field-dropdown-option": [
    "Delete dropdown option 3 from field-201 on list 3401 in work. This cannot be undone.",
    "Also removes this option from every list entry that has it selected.",
    "Affinity preview: targets: dropdown option: Fixture Stage Delete Action; records with option: 0",
    "Affinity warning: Deletes dropdown option 3 from Fixture Stage.",
    "list_id: 3401",
    'field_id: "field-201"',
    "dropdown_option_id: 3",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-list-entries": [
    "Remove list entry 4403 from list 3401 in work. This cannot be undone.",
    "Removes only the list membership on company or person lists; the underlying entities are kept.",
    "Affinity preview: list: Fixture List; targets: 4403; total: 1",
    "Affinity warning: Removes 1 entries from Fixture List.",
    "list_id: 3401",
    "list_entry_ids: [4403]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.upsert-entity-field-values": [
    "Run Affinity's upsert entity field values in the work account's shared CRM. Other people or Affinity itself will see it.",
    "entity_type: 1",
    "entity_id: 2403",
    'upserts: [{"field_id":"field-212","value":"Fixture Action Field Value"}]',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.upsert-list-entry-field-values": [
    "Run Affinity's upsert list entry field values in the work account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3401",
    "list_entry_id: 4401",
    'upserts: [{"field_id":"field-203","value":"Fixture Entry Action Updated"}]',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-note": [
    "Update note 5401 in work's shared CRM. Other people or Affinity itself will see it.",
    "note_id: 5401",
    'content: "Fixture Note Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-note": [
    "Delete note 5403 in work for the whole firm. This cannot be undone.",
    "Also deletes attached files and, for a root note, every reply under it. Attached people, companies and opportunities are kept.",
    "Affinity preview: total: 1",
    "Affinity warning: Deletes 1 notes permanently.",
    "note_ids: [5403]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-opportunity": [
    "Run Affinity's update opportunity in the work account's shared CRM. Other people or Affinity itself will see it.",
    "opportunity_id: 6401",
    'name: "Fixture Opportunity Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-opportunity": [
    "Delete opportunity 6403 in work for the whole firm. This cannot be undone.",
    "Also removes its list entry. Deleting the opportunity cannot be undone.",
    "Affinity preview: targets: Fixture Opportunity Delete Action (6403); total: 1",
    "Affinity warning: Deletes 1 opportunities permanently.",
    "opportunity_ids: [6403]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-person": [
    "Run Affinity's update person in the work account's shared CRM. Other people or Affinity itself will see it.",
    "person_id: 541",
    'first_name: "Fixture Person Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-person": [
    "Delete person 547 in work for the whole firm. This cannot be undone.",
    "Also deletes list entries on all lists, field values, tagged reminders, notes they wrote and person field values pointing to them. Other notes, files, emails and meetings are kept.",
    "Affinity preview: targets: Fixture Person Delete Action Synthetic (547); total: 1; list entries deleted: 0",
    "Affinity warning: Deletes 1 people permanently.",
    "person_ids: [547]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.merge-persons": [
    "Merge duplicate person 544 into primary 543 in work. This cannot be undone.",
    "Moves the duplicate person's data (notes, list entries, relationships) onto the primary and deletes the duplicate.",
    "Affinity preview: targets: primary: Fixture Merge Person Action Primary Synthetic (543), duplicate: Fixture Merge Person Action Duplicate Synthetic (544)",
    "Affinity warning: Merges person 544 into 543.",
    "primary_person_id: 543",
    "duplicate_person_id: 544",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-reminder": [
    "Run Affinity's update reminder in the work account's shared CRM. Other people or Affinity itself will see it.",
    "reminder_id: 7401",
    'content: "Fixture Reminder Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-reminder": [
    "Delete reminder 7403 in work. This cannot be undone.",
    "reminder_id: 7403",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.issue-entity-files-upload-token": [
    "Run Affinity's issue entity files upload token in the work account's shared CRM. Other people or Affinity itself will see it.",
    "entity_id: 2401",
    "entity_type: 1",
    'filename: "fixture-upload-action.txt"',
    "filesize: 128",
    'content_type: "text/plain"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.issue-entity-files-download-token": [
    "Run Affinity's issue entity files download token in the work account's shared CRM. This cannot be undone.",
    "file_id: 8001",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-field": [
    "Run Affinity's update field in the work account's shared CRM. Other people or Affinity itself will see it.",
    'field_id: "field-212"',
    "list_id: null",
    'name: "Fixture Field Action Updated"',
    "description: null",
    "clear_description: false",
    "is_required: null",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.apply-suggested-field-updates": [
    "Run Affinity's apply suggested field updates in the work account's shared CRM. Other people or Affinity itself will see it.",
    "Affinity preview: total: 0; Preview only; nothing changed.",
    "Affinity warning: No changes applied yet.",
    'suggested_field_update_id: "11111111-1111-4111-8111-111111111111"',
    "accept: null",
    "accept_all: false",
    "reject: null",
    "edits: null",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.dismiss-suggested-field-updates": [
    "Run Affinity's dismiss suggested field updates in the work account's shared CRM. Other people or Affinity itself will see it.",
    "Affinity preview: total: 0; Preview only; nothing changed.",
    "Affinity warning: No changes applied yet.",
    'suggested_field_update_id: "33333333-3333-4333-8333-333333333333"',
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.suggest-field-updates": [
    "Run Affinity's suggest field updates in the work account's shared CRM. Other people or Affinity itself will see it.",
    "note_id: null",
    "meeting_id: null",
    'note_url: "https://example.test/fixture-note-action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-field": [
    "Delete field field-216 (global) in work for the whole firm. This cannot be undone.",
    "Also deletes every value set on this field across all records that use it.",
    "Affinity preview: targets: field: Fixture Field Delete Action",
    "Affinity warning: Deletes field Fixture Field Delete Action and all its values.",
    'field_id: "field-216"',
    "list_id: null",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ]
}
const EXPECTED_PERSONAL_PREVIEW_CHANGES_VALUE: Readonly<Record<string, readonly string[]>> = {
  "affinity.create-company": [
    "Run Affinity's create company in the personal account's shared CRM. Other people or Affinity itself will see it.",
    'name: "Personal Created Company Action"',
    'domain: "personal-created-company-action.example.test"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.send-feedback": [
    "Run Affinity's send feedback in the personal account's shared CRM. Other people or Affinity itself will see it. This cannot be undone.",
    'subject: "Personal Feedback Action"',
    'body: "Personal feedback action body"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-field": [
    "Run Affinity's create field in the personal account's shared CRM. Other people or Affinity itself will see it.",
    'name: "Personal Created Field Action"',
    'value_type: "text"',
    "entity_type: 1",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-list-field-dropdown-option": [
    "Run Affinity's create list field dropdown option in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3101",
    'field_id: "field-101"',
    'option_type: "dropdown"',
    'text: "Personal Stage Created Action"',
    "rank: 5",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-interaction": [
    "Run Affinity's create interaction in the personal account's shared CRM. Other people or Affinity itself will see it.",
    'interaction_type: "email"',
    'date: "2027-02-05T09:00:00Z"',
    "person_ids: [9101]",
    'content: "Personal Interaction Action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-list": [
    "Run Affinity's create list in the personal account's shared CRM. Other people or Affinity itself will see it. This cannot be undone.",
    'name: "Personal Created List Action"',
    "entity_type: 1",
    "is_public: false",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-list-entry": [
    "Run Affinity's create list entry in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3101",
    "entity_id: 9502",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-note": [
    "Create note (firm default sharing) in personal's shared CRM. Other people or Affinity itself will see it.",
    "Without sharing_type, the organisation's default sharing setting applies.",
    'note_type: "plain"',
    'content: "Personal Created Note Action"',
    "company_ids: [9501]",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-opportunity": [
    "Run Affinity's create opportunity in the personal account's shared CRM. Other people or Affinity itself will see it.",
    'name: "Personal Created Opportunity Action"',
    "list_id: 3101",
    "company_ids: [9501]",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-person": [
    "Run Affinity's create person in the personal account's shared CRM. Other people or Affinity itself will see it.",
    'first_name: "Personal Created Person Action"',
    'last_name: "Synthetic"',
    'emails: ["personal.created.person.action@example.test"]',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.create-reminder": [
    "Run Affinity's create reminder in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "owner_id: 88",
    'reminder_type: "one-time"',
    "entity_id: 9512",
    "entity_type: 1",
    'content: "Personal Created Reminder Action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-company": [
    "Run Affinity's update company in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "company_id: 9503",
    'name: "Personal Company Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-company": [
    "Delete company 9504 in personal for the whole firm. This cannot be undone.",
    "Also deletes list entries on all lists, field values and tagged reminders. Notes, files, people and opportunities are kept.",
    "Affinity preview: targets: Fixture Personal Delete Action Company (9504); total: 1; list entries deleted: 1",
    "Affinity warning: Deletes 1 companies permanently.",
    "company_ids: [9504]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.merge-companies": [
    "Merge duplicate company 9506 into primary 9505 in personal. This cannot be undone.",
    "Moves the duplicate company's data onto the primary and deletes or hides the duplicate (or replaces both when a global company is involved).",
    "Affinity preview: targets: primary: Fixture Personal Merge Action Primary (9505), duplicate: Fixture Personal Merge Action Duplicate (9506)",
    "Affinity warning: Merges company 9506 into 9505.",
    "primary_company_id: 9505",
    "duplicate_company_id: 9506",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-list-field-dropdown-option": [
    "Run Affinity's update list field dropdown option in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3101",
    'field_id: "field-101"',
    "dropdown_option_id: 1",
    'text: "Personal Stage One Updated Action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-list-field-dropdown-option": [
    "Delete dropdown option 3 from field-101 on list 3101 in personal. This cannot be undone.",
    "Also removes this option from every list entry that has it selected.",
    "Affinity preview: targets: dropdown option: Personal Stage Delete Action; records with option: 0",
    "Affinity warning: Deletes dropdown option 3 from Personal Priority.",
    "list_id: 3101",
    'field_id: "field-101"',
    "dropdown_option_id: 3",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-list-entries": [
    "Remove list entry 4104 from list 3101 in personal. This cannot be undone.",
    "Removes only the list membership on company or person lists; the underlying entities are kept.",
    "Affinity preview: list: Personal Watchlist; targets: 4104; total: 1",
    "Affinity warning: Removes 1 entries from Personal Watchlist.",
    "list_id: 3101",
    "list_entry_ids: [4104]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.upsert-entity-field-values": [
    "Run Affinity's upsert entity field values in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "entity_type: 1",
    "entity_id: 9502",
    'upserts: [{"field_id":"field-111","value":"Personal Action Field Value"}]',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.upsert-list-entry-field-values": [
    "Run Affinity's upsert list entry field values in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "list_id: 3101",
    "list_entry_id: 4102",
    'upserts: [{"field_id":"field-103","value":"Personal Entry Action Updated"}]',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-note": [
    "Update note 5101 in personal's shared CRM. Other people or Affinity itself will see it.",
    "note_id: 5101",
    'content: "Personal Note Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-note": [
    "Delete note 5103 in personal for the whole firm. This cannot be undone.",
    "Also deletes attached files and, for a root note, every reply under it. Attached people, companies and opportunities are kept.",
    "Affinity preview: total: 1",
    "Affinity warning: Deletes 1 notes permanently.",
    "note_ids: [5103]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-opportunity": [
    "Run Affinity's update opportunity in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "opportunity_id: 9601",
    'name: "Personal Opportunity Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-opportunity": [
    "Delete opportunity 9603 in personal for the whole firm. This cannot be undone.",
    "Also removes its list entry. Deleting the opportunity cannot be undone.",
    "Affinity preview: targets: Personal Opportunity Delete Action (9603); total: 1",
    "Affinity warning: Deletes 1 opportunities permanently.",
    "opportunity_ids: [9603]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-person": [
    "Run Affinity's update person in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "person_id: 9101",
    'first_name: "Personal Person Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-person": [
    "Delete person 9107 in personal for the whole firm. This cannot be undone.",
    "Also deletes list entries on all lists, field values, tagged reminders, notes they wrote and person field values pointing to them. Other notes, files, emails and meetings are kept.",
    "Affinity preview: targets: Personal Person Delete Action Synthetic (9107); total: 1; list entries deleted: 0",
    "Affinity warning: Deletes 1 people permanently.",
    "person_ids: [9107]",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.merge-persons": [
    "Merge duplicate person 9104 into primary 9103 in personal. This cannot be undone.",
    "Moves the duplicate person's data (notes, list entries, relationships) onto the primary and deletes the duplicate.",
    "Affinity preview: targets: primary: Personal Merge Action Primary Synthetic (9103), duplicate: Personal Merge Action Duplicate Synthetic (9104)",
    "Affinity warning: Merges person 9104 into 9103.",
    "primary_person_id: 9103",
    "duplicate_person_id: 9104",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-reminder": [
    "Run Affinity's update reminder in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "reminder_id: 9701",
    'content: "Personal Reminder Action Updated"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-reminder": [
    "Delete reminder 9703 in personal. This cannot be undone.",
    "reminder_id: 9703",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.issue-entity-files-upload-token": [
    "Run Affinity's issue entity files upload token in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "entity_id: 9503",
    "entity_type: 1",
    'filename: "personal-upload-action.txt"',
    "filesize: 228",
    'content_type: "text/plain"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.issue-entity-files-download-token": [
    "Run Affinity's issue entity files download token in the personal account's shared CRM. This cannot be undone.",
    "file_id: 8101",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.update-field": [
    "Run Affinity's update field in the personal account's shared CRM. Other people or Affinity itself will see it.",
    'field_id: "field-111"',
    "list_id: null",
    'name: "Personal Field Action Updated"',
    "description: null",
    "clear_description: false",
    "is_required: null",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.apply-suggested-field-updates": [
    "Run Affinity's apply suggested field updates in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "Affinity preview: total: 0; Preview only; nothing changed.",
    "Affinity warning: No changes applied yet.",
    'suggested_field_update_id: "55555555-5555-4555-8555-555555555555"',
    "accept: null",
    "accept_all: false",
    "reject: null",
    "edits: null",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.dismiss-suggested-field-updates": [
    "Run Affinity's dismiss suggested field updates in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "Affinity preview: total: 0; Preview only; nothing changed.",
    "Affinity warning: No changes applied yet.",
    'suggested_field_update_id: "77777777-7777-4777-8777-777777777777"',
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.suggest-field-updates": [
    "Run Affinity's suggest field updates in the personal account's shared CRM. Other people or Affinity itself will see it.",
    "note_id: null",
    "meeting_id: null",
    'note_url: "https://example.test/personal-note-action"',
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ],
  "affinity.delete-field": [
    "Delete field field-113 (global) in personal for the whole firm. This cannot be undone.",
    "Also deletes every value set on this field across all records that use it.",
    "Affinity preview: targets: field: Personal Field Delete Action",
    "Affinity warning: Deletes field Personal Field Delete Action and all its values.",
    'field_id: "field-113"',
    "list_id: null",
    "confirm: true",
    "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."
  ]
}

export const EXPECTED_PREVIEW_CHANGES = deepFreeze(EXPECTED_PREVIEW_CHANGES_VALUE)
export const EXPECTED_PERSONAL_PREVIEW_CHANGES = deepFreeze(EXPECTED_PERSONAL_PREVIEW_CHANGES_VALUE)
