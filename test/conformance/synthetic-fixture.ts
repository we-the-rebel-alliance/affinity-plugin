/**
 * The programmatic Affinity synthetic provider fixture for plugin-contract conformance.
 *
 * The fixture is built with the public `syntheticProviderFixture(...)` surface and is exercised against the real
 * packed SDK host with model-free activation. Its state is the mutable synthetic CRM used by the conformance and
 * release suites, with an independent set of fixture-only target records. Every declared action commit method and
 * every raw MCP mutation tool has a hand-selected request, account, operation, target and complete before/after state
 * transition in `expectedEffects`; neither those expectations nor their targets are captured by running the adapter.
 *
 * Pinned contract v0.8.3's conformance worker lacks MCP server status and model-free activation, so the local tests do
 * not run `runConformance`, `t1`, `plugin-kit check` or that worker. The fixture exports `createFixture(factory)` so a
 * separate or newer public `runConformance` can build this exact fixture with its injected factory. Its direct mutation
 * probe also has no provider effect record for the plugin-only `accounts_add` and `accounts_remove` handlers; the fixture
 * keeps their inputs as the add and remove of the same originally absent disposable alias, records no faked provider
 * effect for them, and leaves their public dynamic alias transitions to the newer kit's `accounts.dynamic.v1` checks.
 */
import { toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import {
  type SyntheticAsk,
  type SyntheticAskDecision,
  type SyntheticEffectInput,
  type SyntheticExpectedEffect,
  type SyntheticMcpCall,
  type SyntheticMcpTool,
  type SyntheticProviderContext,
  type SyntheticProviderFixture,
  type SyntheticProviderFixtureSpec,
  syntheticProviderFixture
} from "@we-the-rebel-alliance/plugin-contract/conformance"
import { serverName } from "../../src/accounts.ts"
import { manifest } from "../../src/manifest.ts"
import type { ProviderContext } from "../../src/provider/index.ts"
import { CONFIRM_TOOLS, validateVendorRequest } from "../support/request-validation.ts"
import { sameJson } from "../support/synthetic-effects.ts"
import { type FakeOptions, fakeContext, type ListRecord, PERSONAL_USER, type SyntheticCrm, WORK_USER } from "./fake.ts"

/** Deterministic clock used by adapter and deterministic host reads of the fixture meetings. */
export const AFFINITY_FIXTURE_NOW = Date.parse("2026-12-15T12:00:00.000Z")

const ALIASES = ["work", "personal"] as const
type Alias = (typeof ALIASES)[number]

/** Distinct synthetic sign-ins: work and a personal account allowed to exercise its own writes. */
const fixtureUsers = {
  work: WORK_USER,
  personal: {
    ...PERSONAL_USER,
    grant: {
      ...(PERSONAL_USER as { readonly grant: { readonly type: string; readonly scopes: readonly string[]; readonly createdAt: string } }).grant,
      scopes: ["mcp", "mcp.read", "offline_access"]
    }
  }
}

const fixtureMeeting = (id: number, title: string, startTime: string, createdAt: string, email: string) => ({
  id,
  title,
  startTime,
  endTime: new Date(Date.parse(startTime) + 30 * 60_000).toISOString().replace(".000Z", "Z"),
  creator: null,
  organizer: { emailAddress: email, person: { id: 9001, primaryEmailAddress: email } },
  createdAt,
  attendeesPreview: { data: [], totalCount: 0 }
})

const FIXTURE_MEETINGS = {
  work: [
    fixtureMeeting(1100, "Fixture planning call", "2026-11-20T10:00:00Z", "2026-11-19T09:00:00Z", "pilot.owner@example.com"),
    fixtureMeeting(1101, "Fixture follow-up", "2026-12-01T10:00:00Z", "2026-11-30T09:00:00Z", "pilot.owner@example.com")
  ],
  personal: [fixtureMeeting(2100, "Fixture personal call", "2026-11-25T10:00:00Z", "2026-11-24T09:00:00Z", "pilot@example.com")]
}

const COMPANY_UPDATE_ACTION = { id: 2401, name: "Fixture Company Action Initial", domain: "fixture-company-action-initial.example.test" }
const COMPANY_UPDATE_RAW = { id: 2402, name: "Fixture Company Raw Initial", domain: "fixture-company-raw-initial.example.test" }
const COMPANY_UPSERT_ACTION = { id: 2403, name: "Fixture Field Value Action Company", domain: "fixture-field-value-action.example.test" }
const COMPANY_UPSERT_RAW = { id: 2404, name: "Fixture Field Value Raw Company", domain: "fixture-field-value-raw.example.test" }
const COMPANY_MERGE_ACTION_PRIMARY = { id: 2405, name: "Fixture Merge Action Primary", domain: "fixture-merge-action-primary.example.test" }
const COMPANY_MERGE_ACTION_DUPLICATE = { id: 2406, name: "Fixture Merge Action Duplicate", domain: "fixture-merge-action-duplicate.example.test" }
const COMPANY_MERGE_RAW_PRIMARY = { id: 2407, name: "Fixture Merge Raw Primary", domain: "fixture-merge-raw-primary.example.test" }
const COMPANY_MERGE_RAW_DUPLICATE = { id: 2408, name: "Fixture Merge Raw Duplicate", domain: "fixture-merge-raw-duplicate.example.test" }
const COMPANY_DELETE_ACTION = { id: 2409, name: "Fixture Company Delete Action", domain: "fixture-company-delete-action.example.test" }
const COMPANY_DELETE_RAW = { id: 2410, name: "Fixture Company Delete Raw", domain: "fixture-company-delete-raw.example.test" }
const COMPANY_LIST_ENTRY_ACTION = { id: 2411, name: "Fixture List Entry Action Company", domain: "fixture-list-entry-action.example.test" }
const COMPANY_LIST_ENTRY_RAW = { id: 2412, name: "Fixture List Entry Raw Company", domain: "fixture-list-entry-raw.example.test" }

const STAGE_OPTIONS = [
  { id: 1, text: "Fixture Stage One", rank: 1 },
  { id: 2, text: "Fixture Stage Two", rank: 2 },
  { id: 3, text: "Fixture Stage Delete Action", rank: 3 },
  { id: 4, text: "Fixture Stage Delete Raw", rank: 4 }
] as const

const LIST_RECORD: ListRecord = {
  id: 3401,
  name: "Fixture List",
  entityType: 1,
  isPublic: false,
  fields: [
    {
      id: "field-201",
      name: "Fixture Stage",
      valueType: "dropdown",
      allowsMultiple: false,
      isRequired: false,
      dropdownOptions: STAGE_OPTIONS.map((option) => ({ ...option }))
    },
    { id: "field-202", name: "Fixture Amount", valueType: "number", allowsMultiple: false, isRequired: false },
    { id: "field-203", name: "Fixture Note", valueType: "text", allowsMultiple: false, isRequired: false }
  ]
}

const ENTRY_UPSERT_ACTION = {
  id: 4401,
  listId: 3401,
  entityId: 2403,
  entityType: 1,
  fields: { "field-201": 1, "field-202": 111111, "field-203": "Fixture Entry Action Initial" }
}
const ENTRY_UPSERT_RAW = {
  id: 4402,
  listId: 3401,
  entityId: 2404,
  entityType: 1,
  fields: { "field-201": 2, "field-202": 222222, "field-203": "Fixture Entry Raw Initial" }
}
const ENTRY_DELETE_ACTION = {
  id: 4403,
  listId: 3401,
  entityId: 2401,
  entityType: 1,
  fields: { "field-201": 1, "field-203": "Fixture Entry Delete Action" }
}
const ENTRY_DELETE_RAW = {
  id: 4404,
  listId: 3401,
  entityId: 2402,
  entityType: 1,
  fields: { "field-201": 2, "field-203": "Fixture Entry Delete Raw" }
}
const ENTRY_MERGE_ACTION = {
  id: 4405,
  listId: 3401,
  entityId: 2406,
  entityType: 1,
  fields: { "field-203": "Fixture Merge Entry Action" }
}
const ENTRY_MERGE_RAW = {
  id: 4406,
  listId: 3401,
  entityId: 2408,
  entityType: 1,
  fields: { "field-203": "Fixture Merge Entry Raw" }
}

const FIELD_UPDATE_ACTION = { id: "field-212", name: "Fixture Field Action Initial", valueType: "text" }
const FIELD_UPDATE_RAW = { id: "field-213", name: "Fixture Field Raw Initial", valueType: "text" }
const FIELD_DELETE_ACTION = { id: "field-216", name: "Fixture Field Delete Action", valueType: "text" }
const FIELD_DELETE_RAW = { id: "field-217", name: "Fixture Field Delete Raw", valueType: "text" }

const PERSON_UPDATE_ACTION = { id: 541, firstName: "Fixture Person Action Initial", lastName: "Synthetic", emails: ["fixture.person.action@example.test"] }
const PERSON_UPDATE_RAW = { id: 542, firstName: "Fixture Person Raw Initial", lastName: "Synthetic", emails: ["fixture.person.raw@example.test"] }
const PERSON_MERGE_ACTION_PRIMARY = {
  id: 543,
  firstName: "Fixture Merge Person Action Primary",
  lastName: "Synthetic",
  emails: ["fixture.merge.person.action.primary@example.test"]
}
const PERSON_MERGE_ACTION_DUPLICATE = {
  id: 544,
  firstName: "Fixture Merge Person Action Duplicate",
  lastName: "Synthetic",
  emails: ["fixture.merge.person.action.duplicate@example.test"]
}
const PERSON_MERGE_RAW_PRIMARY = {
  id: 545,
  firstName: "Fixture Merge Person Raw Primary",
  lastName: "Synthetic",
  emails: ["fixture.merge.person.raw.primary@example.test"]
}
const PERSON_MERGE_RAW_DUPLICATE = {
  id: 546,
  firstName: "Fixture Merge Person Raw Duplicate",
  lastName: "Synthetic",
  emails: ["fixture.merge.person.raw.duplicate@example.test"]
}
const PERSON_DELETE_ACTION = { id: 547, firstName: "Fixture Person Delete Action", lastName: "Synthetic", emails: ["fixture.delete.person.action@example.test"] }
const PERSON_DELETE_RAW = { id: 548, firstName: "Fixture Person Delete Raw", lastName: "Synthetic", emails: ["fixture.delete.person.raw@example.test"] }

const OPPORTUNITY_UPDATE_ACTION = { id: 6401, name: "Fixture Opportunity Action Initial" }
const OPPORTUNITY_UPDATE_RAW = { id: 6402, name: "Fixture Opportunity Raw Initial" }
const OPPORTUNITY_DELETE_ACTION = { id: 6403, name: "Fixture Opportunity Delete Action" }
const OPPORTUNITY_DELETE_RAW = { id: 6404, name: "Fixture Opportunity Delete Raw" }

const NOTE_UPDATE_ACTION = { id: 5401, noteType: "plain", content: "Fixture Note Action Initial" }
const NOTE_UPDATE_RAW = { id: 5402, noteType: "plain", content: "Fixture Note Raw Initial" }
const NOTE_DELETE_ACTION = { id: 5403, noteType: "plain", content: "Fixture Note Delete Action" }
const NOTE_DELETE_RAW = { id: 5404, noteType: "plain", content: "Fixture Note Delete Raw" }

const REMINDER_UPDATE_ACTION = { id: 7401, content: "Fixture Reminder Action Initial" }
const REMINDER_UPDATE_RAW = { id: 7402, content: "Fixture Reminder Raw Initial" }
const REMINDER_DELETE_ACTION = { id: 7403, content: "Fixture Reminder Delete Action" }
const REMINDER_DELETE_RAW = { id: 7404, content: "Fixture Reminder Delete Raw" }

const workCrm = (): SyntheticCrm => ({
  companies: [
    { ...COMPANY_UPDATE_ACTION },
    { ...COMPANY_UPDATE_RAW },
    { ...COMPANY_UPSERT_ACTION },
    { ...COMPANY_UPSERT_RAW },
    { ...COMPANY_MERGE_ACTION_PRIMARY },
    { ...COMPANY_MERGE_ACTION_DUPLICATE },
    { ...COMPANY_MERGE_RAW_PRIMARY },
    { ...COMPANY_MERGE_RAW_DUPLICATE },
    { ...COMPANY_DELETE_ACTION },
    { ...COMPANY_DELETE_RAW },
    { ...COMPANY_LIST_ENTRY_ACTION },
    { ...COMPANY_LIST_ENTRY_RAW }
  ],
  lists: [
    {
      id: LIST_RECORD.id,
      name: LIST_RECORD.name,
      entityType: LIST_RECORD.entityType,
      isPublic: LIST_RECORD.isPublic,
      fields: LIST_RECORD.fields.map((field) => ({
        ...field,
        ...(field.dropdownOptions === undefined ? {} : { dropdownOptions: field.dropdownOptions.map((option) => ({ ...option })) })
      }))
    }
  ],
  listEntries: [
    { ...ENTRY_UPSERT_ACTION, fields: { ...ENTRY_UPSERT_ACTION.fields } },
    { ...ENTRY_UPSERT_RAW, fields: { ...ENTRY_UPSERT_RAW.fields } },
    { ...ENTRY_DELETE_ACTION, fields: { ...ENTRY_DELETE_ACTION.fields } },
    { ...ENTRY_DELETE_RAW, fields: { ...ENTRY_DELETE_RAW.fields } },
    { ...ENTRY_MERGE_ACTION, fields: { ...ENTRY_MERGE_ACTION.fields } },
    { ...ENTRY_MERGE_RAW, fields: { ...ENTRY_MERGE_RAW.fields } }
  ],
  entityFields: {
    "1": [{ ...FIELD_UPDATE_ACTION }, { ...FIELD_UPDATE_RAW }, { ...FIELD_DELETE_ACTION }, { ...FIELD_DELETE_RAW }]
  },
  persons: [
    { ...PERSON_UPDATE_ACTION, emails: [...PERSON_UPDATE_ACTION.emails] },
    { ...PERSON_UPDATE_RAW, emails: [...PERSON_UPDATE_RAW.emails] },
    { ...PERSON_MERGE_ACTION_PRIMARY, emails: [...PERSON_MERGE_ACTION_PRIMARY.emails] },
    { ...PERSON_MERGE_ACTION_DUPLICATE, emails: [...PERSON_MERGE_ACTION_DUPLICATE.emails] },
    { ...PERSON_MERGE_RAW_PRIMARY, emails: [...PERSON_MERGE_RAW_PRIMARY.emails] },
    { ...PERSON_MERGE_RAW_DUPLICATE, emails: [...PERSON_MERGE_RAW_DUPLICATE.emails] },
    { ...PERSON_DELETE_ACTION, emails: [...PERSON_DELETE_ACTION.emails] },
    { ...PERSON_DELETE_RAW, emails: [...PERSON_DELETE_RAW.emails] }
  ],
  opportunities: [{ ...OPPORTUNITY_UPDATE_ACTION }, { ...OPPORTUNITY_UPDATE_RAW }, { ...OPPORTUNITY_DELETE_ACTION }, { ...OPPORTUNITY_DELETE_RAW }],
  notes: [{ ...NOTE_UPDATE_ACTION }, { ...NOTE_UPDATE_RAW }, { ...NOTE_DELETE_ACTION }, { ...NOTE_DELETE_RAW }],
  reminders: [{ ...REMINDER_UPDATE_ACTION }, { ...REMINDER_UPDATE_RAW }, { ...REMINDER_DELETE_ACTION }, { ...REMINDER_DELETE_RAW }],
  interactions: [],
  feedback: [],
  suggestions: [],
  tokens: [],
  nextId: 9000
})

const personalCrm = (): SyntheticCrm => ({
  companies: [
    { id: 9501, name: "Fixture Personal Company", domain: "fixture-personal-company.example.test" },
    { id: 9502, name: "Fixture Personal Entry Action Company", domain: "fixture-personal-entry-action.example.test" },
    { id: 9503, name: "Fixture Personal Update Action Company", domain: "fixture-personal-update-action.example.test" },
    { id: 9504, name: "Fixture Personal Delete Action Company", domain: "fixture-personal-delete-action.example.test" },
    { id: 9505, name: "Fixture Personal Merge Action Primary", domain: "fixture-personal-merge-action-primary.example.test" },
    { id: 9506, name: "Fixture Personal Merge Action Duplicate", domain: "fixture-personal-merge-action-duplicate.example.test" },
    { id: 9507, name: "Fixture Personal Update Raw Company", domain: "fixture-personal-update-raw.example.test" },
    { id: 9508, name: "Fixture Personal Delete Raw Company", domain: "fixture-personal-delete-raw.example.test" },
    { id: 9509, name: "Fixture Personal Merge Raw Primary", domain: "fixture-personal-merge-raw-primary.example.test" },
    { id: 9510, name: "Fixture Personal Merge Raw Duplicate", domain: "fixture-personal-merge-raw-duplicate.example.test" },
    { id: 9511, name: "Fixture Personal Entry Raw Company", domain: "fixture-personal-entry-raw.example.test" },
    { id: 9512, name: "Fixture Personal Reminder Action Company", domain: "fixture-personal-reminder-action.example.test" },
    { id: 9513, name: "Fixture Personal Reminder Raw Company", domain: "fixture-personal-reminder-raw.example.test" },
    { id: 9514, name: "Fixture Personal Upload Raw Company", domain: "fixture-personal-upload-raw.example.test" }
  ],
  lists: [
    {
      id: 3101,
      name: "Personal Watchlist",
      entityType: 1,
      isPublic: false,
      fields: [
        {
          id: "field-101",
          name: "Personal Priority",
          valueType: "dropdown",
          allowsMultiple: false,
          isRequired: false,
          dropdownOptions: [
            { id: 1, text: "Watch", rank: 1 },
            { id: 2, text: "Passed", rank: 2 },
            { id: 3, text: "Personal Stage Delete Action", rank: 3 },
            { id: 4, text: "Personal Stage Delete Raw", rank: 4 }
          ]
        },
        { id: "field-102", name: "Personal Amount", valueType: "number", allowsMultiple: false, isRequired: false },
        { id: "field-103", name: "Personal Note", valueType: "text", allowsMultiple: false, isRequired: false }
      ]
    }
  ],
  listEntries: [
    { id: 4101, listId: 3101, entityId: 9501, entityType: 1, fields: { "field-101": 1, "field-103": "Fixture Personal Member" } },
    {
      id: 4102,
      listId: 3101,
      entityId: 9503,
      entityType: 1,
      fields: { "field-101": 1, "field-102": 333, "field-103": "Personal Entry Action Initial" }
    },
    {
      id: 4103,
      listId: 3101,
      entityId: 9507,
      entityType: 1,
      fields: { "field-101": 2, "field-102": 444, "field-103": "Personal Entry Raw Initial" }
    },
    { id: 4104, listId: 3101, entityId: 9504, entityType: 1, fields: { "field-101": 1, "field-103": "Personal Entry Delete Action" } },
    { id: 4105, listId: 3101, entityId: 9508, entityType: 1, fields: { "field-101": 2, "field-103": "Personal Entry Delete Raw" } },
    { id: 4106, listId: 3101, entityId: 9506, entityType: 1, fields: { "field-103": "Personal Entry Merge Action" } },
    { id: 4107, listId: 3101, entityId: 9510, entityType: 1, fields: { "field-103": "Personal Entry Merge Raw" } }
  ],
  entityFields: {
    "0": [{ id: "field-110", name: "Personal Role", valueType: "text" }],
    "1": [
      { id: "field-111", name: "Personal Field Action Initial", valueType: "text" },
      { id: "field-112", name: "Personal Field Raw Initial", valueType: "text" },
      { id: "field-113", name: "Personal Field Delete Action", valueType: "text" },
      { id: "field-114", name: "Personal Field Delete Raw", valueType: "text" }
    ],
    "8": [{ id: "field-115", name: "Personal Check Size", valueType: "number" }]
  },
  persons: [
    { id: 9101, firstName: "Personal Person Action Initial", lastName: "Synthetic", emails: ["personal.person.action@example.test"] },
    { id: 9102, firstName: "Personal Person Raw Initial", lastName: "Synthetic", emails: ["personal.person.raw@example.test"] },
    { id: 9103, firstName: "Personal Merge Action Primary", lastName: "Synthetic", emails: ["personal.merge.action.primary@example.test"] },
    { id: 9104, firstName: "Personal Merge Action Duplicate", lastName: "Synthetic", emails: ["personal.merge.action.duplicate@example.test"] },
    { id: 9105, firstName: "Personal Merge Raw Primary", lastName: "Synthetic", emails: ["personal.merge.raw.primary@example.test"] },
    { id: 9106, firstName: "Personal Merge Raw Duplicate", lastName: "Synthetic", emails: ["personal.merge.raw.duplicate@example.test"] },
    { id: 9107, firstName: "Personal Person Delete Action", lastName: "Synthetic", emails: ["personal.delete.action@example.test"] },
    { id: 9108, firstName: "Personal Person Delete Raw", lastName: "Synthetic", emails: ["personal.delete.raw@example.test"] }
  ],
  opportunities: [
    { id: 9601, name: "Personal Opportunity Action Initial", listId: 3101, companyIds: [9501] },
    { id: 9602, name: "Personal Opportunity Raw Initial", listId: 3101, companyIds: [9503] },
    { id: 9603, name: "Personal Opportunity Delete Action", listId: 3101, companyIds: [9504] },
    { id: 9604, name: "Personal Opportunity Delete Raw", listId: 3101, companyIds: [9508] }
  ],
  notes: [
    { id: 5101, noteType: "plain", content: "Personal Note Action Initial", companyIds: [9501] },
    { id: 5102, noteType: "plain", content: "Personal Note Raw Initial", companyIds: [9503] },
    { id: 5103, noteType: "plain", content: "Personal Note Delete Action", companyIds: [9504] },
    { id: 5104, noteType: "plain", content: "Personal Note Delete Raw", companyIds: [9508] }
  ],
  reminders: [
    { id: 9701, ownerId: 88, reminderType: "one-time", entityId: 9501, entityType: 1, content: "Personal Reminder Action Initial" },
    { id: 9702, ownerId: 88, reminderType: "one-time", entityId: 9503, entityType: 1, content: "Personal Reminder Raw Initial" },
    { id: 9703, ownerId: 88, reminderType: "one-time", entityId: 9504, entityType: 1, content: "Personal Reminder Delete Action" },
    { id: 9704, ownerId: 88, reminderType: "one-time", entityId: 9508, entityType: 1, content: "Personal Reminder Delete Raw" }
  ],
  interactions: [],
  feedback: [],
  suggestions: [],
  tokens: [],
  nextId: 9900
})

const WORK_INITIAL = workCrm()

/** The mutable fixture state: two independent account CRMs plus the meeting data read by `events_list`. */
export const createAffinityFixtureState = (): Record<string, unknown> => ({
  accounts: { work: workCrm(), personal: personalCrm() },
  meetings: {
    work: FIXTURE_MEETINGS.work.map((meeting) => structuredClone(meeting)),
    personal: FIXTURE_MEETINGS.personal.map((meeting) => structuredClone(meeting))
  }
})

const ACTION_INPUTS: Readonly<Record<string, Record<string, unknown>>> = {
  "affinity.create-company": { name: "Fixture Created Company Action", domain: "fixture-created-company-action.example.test" },
  "affinity.send-feedback": { subject: "Fixture Feedback Action", body: "Fixture feedback action body" },
  "affinity.create-field": { name: "Fixture Created Field Action", value_type: "text", entity_type: 1 },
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
  "affinity.create-list": { name: "Fixture Created List Action", entity_type: 1, is_public: false },
  "affinity.create-list-entry": { list_id: 3401, entity_id: 2411 },
  "affinity.create-note": { note_type: "plain", content: "Fixture Created Note Action", company_ids: [2403] },
  "affinity.create-opportunity": { name: "Fixture Created Opportunity Action", list_id: 3401, company_ids: [2405] },
  "affinity.create-person": { first_name: "Fixture Created Person Action", last_name: "Synthetic", emails: ["fixture.created.person.action@example.test"] },
  "affinity.create-reminder": {
    owner_id: 77,
    reminder_type: "one-time",
    entity_id: 2401,
    entity_type: 1,
    content: "Fixture Created Reminder Action"
  },
  "affinity.update-company": { company_id: 2401, name: "Fixture Company Action Updated" },
  "affinity.delete-company": { company_ids: [2409], confirm: true },
  "affinity.merge-companies": { primary_company_id: 2405, duplicate_company_id: 2406, confirm: true },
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
  "affinity.delete-list-entries": { list_id: 3401, list_entry_ids: [4403], confirm: true },
  "affinity.upsert-entity-field-values": {
    entity_type: 1,
    entity_id: 2403,
    upserts: [{ field_id: "field-212", value: "Fixture Action Field Value" }]
  },
  "affinity.upsert-list-entry-field-values": {
    list_id: 3401,
    list_entry_id: 4401,
    upserts: [{ field_id: "field-203", value: "Fixture Entry Action Updated" }]
  },
  "affinity.update-note": { note_id: 5401, content: "Fixture Note Action Updated" },
  "affinity.delete-note": { note_ids: [5403], confirm: true },
  "affinity.update-opportunity": { opportunity_id: 6401, name: "Fixture Opportunity Action Updated" },
  "affinity.delete-opportunity": { opportunity_ids: [6403], confirm: true },
  "affinity.update-person": { person_id: 541, first_name: "Fixture Person Action Updated" },
  "affinity.delete-person": { person_ids: [547], confirm: true },
  "affinity.merge-persons": { primary_person_id: 543, duplicate_person_id: 544, confirm: true },
  "affinity.update-reminder": { reminder_id: 7401, content: "Fixture Reminder Action Updated" },
  "affinity.delete-reminder": { reminder_id: 7403 },
  "affinity.issue-entity-files-upload-token": {
    entity_id: 2401,
    entity_type: 1,
    filename: "fixture-upload-action.txt",
    filesize: 128,
    content_type: "text/plain"
  },
  "affinity.issue-entity-files-download-token": { file_id: 8001 },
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
  "affinity.dismiss-suggested-field-updates": { suggested_field_update_id: "33333333-3333-4333-8333-333333333333", confirm: true },
  "affinity.suggest-field-updates": {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/fixture-note-action"
  },
  "affinity.delete-field": { field_id: "field-216", list_id: null, confirm: true }
}

const RAW_MUTATION_ARGUMENTS: Readonly<Record<string, Record<string, unknown>>> = {
  create_company: { name: "Fixture Created Company Raw", domain: "fixture-created-company-raw.example.test" },
  send_feedback: { subject: "Fixture Feedback Raw", body: "Fixture feedback raw body" },
  create_field: { name: "Fixture Created Field Raw", value_type: "text", entity_type: 1, allows_multiple: true, is_required: true },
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
  create_list: { name: "Fixture Created List Raw", entity_type: 1, is_public: true },
  create_list_entry: { list_id: 3401, entity_id: 2412 },
  create_note: { note_type: "plain", content: "Fixture Created Note Raw", company_ids: [2404] },
  create_opportunity: { name: "Fixture Created Opportunity Raw", list_id: 3401, company_ids: [2407] },
  create_person: { first_name: "Fixture Created Person Raw", last_name: "Synthetic", emails: ["fixture.created.person.raw@example.test"] },
  create_reminder: {
    owner_id: 77,
    reminder_type: "one-time",
    entity_id: 2402,
    entity_type: 1,
    content: "Fixture Created Reminder Raw"
  },
  update_company: { company_id: 2402, domain: "fixture-company-raw-updated.example.test" },
  delete_company: { company_ids: [2410], confirm: true },
  merge_companies: { primary_company_id: 2407, duplicate_company_id: 2408, confirm: true },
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
  delete_list_entries: { list_id: 3401, list_entry_ids: [4404], confirm: true },
  upsert_entity_field_values: {
    entity_type: 1,
    entity_id: 2404,
    upserts: [{ field_id: "field-212", value: "Fixture Raw Field Value" }]
  },
  upsert_list_entry_field_values: {
    list_id: 3401,
    list_entry_id: 4402,
    upserts: [{ field_id: "field-203", value: "Fixture Entry Raw Updated" }]
  },
  update_note: { note_id: 5402, content: "Fixture Note Raw Updated" },
  delete_note: { note_ids: [5404], confirm: true },
  update_opportunity: { opportunity_id: 6402, name: "Fixture Opportunity Raw Updated" },
  delete_opportunity: { opportunity_ids: [6404], confirm: true },
  update_person: { person_id: 542, first_name: "Fixture Person Raw Updated" },
  delete_person: { person_ids: [548], confirm: true },
  merge_persons: { primary_person_id: 545, duplicate_person_id: 546, confirm: true },
  update_reminder: { reminder_id: 7402, content: "Fixture Reminder Raw Updated" },
  delete_reminder: { reminder_id: 7404 },
  issue_entity_files_upload_token: {
    entity_id: 2403,
    entity_type: 1,
    filename: "fixture-upload-raw.txt",
    filesize: 64,
    content_type: "text/plain"
  },
  issue_entity_files_download_token: { file_id: 8002 },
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
  dismiss_suggested_field_updates: { suggested_field_update_id: "44444444-4444-4444-8444-444444444444", confirm: true },
  suggest_field_updates: {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/fixture-note-raw"
  },
  delete_field: { field_id: "field-217", list_id: null, confirm: true }
}

const PERSONAL_ACTION_INPUTS: Readonly<Record<string, Record<string, unknown>>> = {
  "affinity.create-company": { name: "Personal Created Company Action", domain: "personal-created-company-action.example.test" },
  "affinity.send-feedback": { subject: "Personal Feedback Action", body: "Personal feedback action body" },
  "affinity.create-field": { name: "Personal Created Field Action", value_type: "text", entity_type: 1 },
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
  "affinity.create-list": { name: "Personal Created List Action", entity_type: 1, is_public: false },
  "affinity.create-list-entry": { list_id: 3101, entity_id: 9502 },
  "affinity.create-note": { note_type: "plain", content: "Personal Created Note Action", company_ids: [9501] },
  "affinity.create-opportunity": { name: "Personal Created Opportunity Action", list_id: 3101, company_ids: [9501] },
  "affinity.create-person": { first_name: "Personal Created Person Action", last_name: "Synthetic", emails: ["personal.created.person.action@example.test"] },
  "affinity.create-reminder": {
    owner_id: 88,
    reminder_type: "one-time",
    entity_id: 9512,
    entity_type: 1,
    content: "Personal Created Reminder Action"
  },
  "affinity.update-company": { company_id: 9503, name: "Personal Company Action Updated" },
  "affinity.delete-company": { company_ids: [9504], confirm: true },
  "affinity.merge-companies": { primary_company_id: 9505, duplicate_company_id: 9506, confirm: true },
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
  "affinity.delete-list-entries": { list_id: 3101, list_entry_ids: [4104], confirm: true },
  "affinity.upsert-entity-field-values": {
    entity_type: 1,
    entity_id: 9502,
    upserts: [{ field_id: "field-111", value: "Personal Action Field Value" }]
  },
  "affinity.upsert-list-entry-field-values": {
    list_id: 3101,
    list_entry_id: 4102,
    upserts: [{ field_id: "field-103", value: "Personal Entry Action Updated" }]
  },
  "affinity.update-note": { note_id: 5101, content: "Personal Note Action Updated" },
  "affinity.delete-note": { note_ids: [5103], confirm: true },
  "affinity.update-opportunity": { opportunity_id: 9601, name: "Personal Opportunity Action Updated" },
  "affinity.delete-opportunity": { opportunity_ids: [9603], confirm: true },
  "affinity.update-person": { person_id: 9101, first_name: "Personal Person Action Updated" },
  "affinity.delete-person": { person_ids: [9107], confirm: true },
  "affinity.merge-persons": { primary_person_id: 9103, duplicate_person_id: 9104, confirm: true },
  "affinity.update-reminder": { reminder_id: 9701, content: "Personal Reminder Action Updated" },
  "affinity.delete-reminder": { reminder_id: 9703 },
  "affinity.issue-entity-files-upload-token": {
    entity_id: 9503,
    entity_type: 1,
    filename: "personal-upload-action.txt",
    filesize: 228,
    content_type: "text/plain"
  },
  "affinity.issue-entity-files-download-token": { file_id: 8101 },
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
  "affinity.dismiss-suggested-field-updates": { suggested_field_update_id: "77777777-7777-4777-8777-777777777777", confirm: true },
  "affinity.suggest-field-updates": {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/personal-note-action"
  },
  "affinity.delete-field": { field_id: "field-113", list_id: null, confirm: true }
}

const PERSONAL_RAW_ARGUMENTS: Readonly<Record<string, Record<string, unknown>>> = {
  create_company: { name: "Personal Created Company Raw", domain: "personal-created-company-raw.example.test" },
  send_feedback: { subject: "Personal Feedback Raw", body: "Personal feedback raw body" },
  create_field: { name: "Personal Created Field Raw", value_type: "text", entity_type: 1, allows_multiple: true, is_required: true },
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
  create_list: { name: "Personal Created List Raw", entity_type: 1, is_public: true },
  create_list_entry: { list_id: 3101, entity_id: 9511 },
  create_note: { note_type: "plain", content: "Personal Created Note Raw", company_ids: [9501] },
  create_opportunity: { name: "Personal Created Opportunity Raw", list_id: 3101, company_ids: [9501] },
  create_person: { first_name: "Personal Created Person Raw", last_name: "Synthetic", emails: ["personal.created.person.raw@example.test"] },
  create_reminder: {
    owner_id: 88,
    reminder_type: "one-time",
    entity_id: 9513,
    entity_type: 1,
    content: "Personal Created Reminder Raw"
  },
  update_company: { company_id: 9507, domain: "personal-company-raw-updated.example.test" },
  delete_company: { company_ids: [9508], confirm: true },
  merge_companies: { primary_company_id: 9509, duplicate_company_id: 9510, confirm: true },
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
  delete_list_entries: { list_id: 3101, list_entry_ids: [4105], confirm: true },
  upsert_entity_field_values: {
    entity_type: 1,
    entity_id: 9507,
    upserts: [{ field_id: "field-111", value: "Personal Raw Field Value" }]
  },
  upsert_list_entry_field_values: {
    list_id: 3101,
    list_entry_id: 4103,
    upserts: [{ field_id: "field-103", value: "Personal Entry Raw Updated" }]
  },
  update_note: { note_id: 5102, content: "Personal Note Raw Updated" },
  delete_note: { note_ids: [5104], confirm: true },
  update_opportunity: { opportunity_id: 9602, name: "Personal Opportunity Raw Updated" },
  delete_opportunity: { opportunity_ids: [9604], confirm: true },
  update_person: { person_id: 9102, first_name: "Personal Person Raw Updated" },
  delete_person: { person_ids: [9108], confirm: true },
  merge_persons: { primary_person_id: 9105, duplicate_person_id: 9106, confirm: true },
  update_reminder: { reminder_id: 9702, content: "Personal Reminder Raw Updated" },
  delete_reminder: { reminder_id: 9704 },
  issue_entity_files_upload_token: {
    entity_id: 9514,
    entity_type: 1,
    filename: "personal-upload-raw.txt",
    filesize: 164,
    content_type: "text/plain"
  },
  issue_entity_files_download_token: { file_id: 8102 },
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
  dismiss_suggested_field_updates: { suggested_field_update_id: "88888888-8888-4888-8888-888888888888", confirm: true },
  suggest_field_updates: {
    note_id: null,
    meeting_id: null,
    note_url: "https://example.test/personal-note-raw"
  },
  delete_field: { field_id: "field-114", list_id: null, confirm: true }
}

export const AFFINITY_PERSONAL_ACTION_INPUTS = PERSONAL_ACTION_INPUTS
export const AFFINITY_PERSONAL_RAW_ARGUMENTS = PERSONAL_RAW_ARGUMENTS

const workPath = (...segments: string[]): readonly string[] => ["accounts", "work", ...segments]

const workAfter = (update: (work: SyntheticCrm) => void): SyntheticCrm => {
  const next = structuredClone(WORK_INITIAL)
  update(next)
  return next
}

const fullWorkEffect = (tool: string, target: string, update: (work: SyntheticCrm) => void): SyntheticExpectedEffect => ({
  operation: `affinity.${tool}`,
  account: "work",
  target,
  state: { path: workPath(), before: structuredClone(WORK_INITIAL), after: workAfter(update) }
})

const identityEffect = (
  tool: string,
  target: string,
  path: readonly string[],
  identity: Readonly<Record<string, unknown>>,
  before: unknown,
  after?: unknown
): SyntheticExpectedEffect => ({
  operation: `affinity.${tool}`,
  account: "work",
  target,
  state: {
    path,
    identity,
    ...(before === undefined ? {} : { before: structuredClone(before) }),
    ...(after === undefined ? {} : { after: structuredClone(after) })
  }
})

const directEffect = (tool: string, target: string, path: readonly string[], before: unknown, after: unknown): SyntheticExpectedEffect => ({
  operation: `affinity.${tool}`,
  account: "work",
  target,
  state: { path, before: structuredClone(before), after: structuredClone(after) }
})

const LIST_BEFORE = structuredClone(LIST_RECORD)
const listWithStageOptions = (options: readonly unknown[]): unknown => {
  const next = structuredClone(LIST_RECORD) as unknown as { fields: Record<string, unknown>[] }
  const stage = next.fields.find((field) => field["id"] === "field-201")
  if (stage !== undefined) stage["dropdownOptions"] = structuredClone(options)
  return next
}
const STAGE_OPTIONS_INITIAL = STAGE_OPTIONS.map((option) => ({ ...option }))
const stageOptionsWithout = (id: number) => STAGE_OPTIONS_INITIAL.filter((option) => option.id !== id)
const stageOptionsUpdated = (id: number, text: string) => STAGE_OPTIONS_INITIAL.map((option) => (option.id === id ? { ...option, text } : option))

const ENTITY_FIELDS_BEFORE = structuredClone(WORK_INITIAL.entityFields["1"] ?? [])
const entityFieldsWithout = (id: string) => structuredClone(WORK_INITIAL.entityFields["1"] ?? []).filter((field) => field.id !== id)
const firstEmail = (emails: readonly string[]): string => {
  const email = emails[0]
  if (email === undefined) throw new Error("the fixture person must have an email")
  return email
}

const fullWorkCreation = (tool: string, target: string, update: (work: SyntheticCrm) => void) => fullWorkEffect(tool, target, update)

const createFieldObject = (name: string, allowsMultiple: boolean, isRequired: boolean) => ({
  id: "field-9000",
  name,
  valueType: "text",
  allowsMultiple,
  isRequired
})

const expectedEffects: Record<string, SyntheticExpectedEffect> = {
  commit_create_company: fullWorkCreation("create_company", "fixture-created-company-action.example.test", (work) => {
    work.companies.push({ id: 9000, name: "Fixture Created Company Action", domain: "fixture-created-company-action.example.test" })
    work.nextId = 9001
  }),
  "mcp:create_company": fullWorkCreation("create_company", "fixture-created-company-raw.example.test", (work) => {
    work.companies.push({ id: 9000, name: "Fixture Created Company Raw", domain: "fixture-created-company-raw.example.test" })
    work.nextId = 9001
  }),
  commit_send_feedback: fullWorkCreation("send_feedback", "Fixture Feedback Action", (work) => {
    work.feedback.push({ id: 9000, subject: "Fixture Feedback Action", body: "Fixture feedback action body" })
    work.nextId = 9001
  }),
  "mcp:send_feedback": fullWorkCreation("send_feedback", "Fixture Feedback Raw", (work) => {
    work.feedback.push({ id: 9000, subject: "Fixture Feedback Raw", body: "Fixture feedback raw body" })
    work.nextId = 9001
  }),
  commit_create_field: fullWorkCreation("create_field", "Fixture Created Field Action", (work) => {
    work.entityFields["1"]?.push(createFieldObject("Fixture Created Field Action", false, false))
    work.nextId = 9001
  }),
  "mcp:create_field": fullWorkCreation("create_field", "Fixture Created Field Raw", (work) => {
    work.entityFields["1"]?.push(createFieldObject("Fixture Created Field Raw", true, true))
    work.nextId = 9001
  }),
  commit_create_list_field_dropdown_option: fullWorkCreation("create_list_field_dropdown_option", "Fixture Stage Created Action", (work) => {
    const list = work.lists.find((entry) => entry.id === 3401)
    const field = list?.fields.find((entry) => entry.id === "field-201")
    field?.dropdownOptions?.push({ id: 9000, text: "Fixture Stage Created Action", optionType: "dropdown", rank: 5 })
    work.nextId = 9001
  }),
  "mcp:create_list_field_dropdown_option": fullWorkCreation("create_list_field_dropdown_option", "Fixture Stage Created Raw", (work) => {
    const list = work.lists.find((entry) => entry.id === 3401)
    const field = list?.fields.find((entry) => entry.id === "field-201")
    field?.dropdownOptions?.push({ id: 9000, text: "Fixture Stage Created Raw", optionType: "dropdown", rank: 6 })
    work.nextId = 9001
  }),
  commit_create_interaction: fullWorkCreation("create_interaction", "Fixture Interaction Action", (work) => {
    work.interactions.push({
      id: 9000,
      interaction_type: "email",
      date: "2027-01-05T09:00:00Z",
      person_ids: [541],
      content: "Fixture Interaction Action"
    })
    work.nextId = 9001
  }),
  "mcp:create_interaction": fullWorkCreation("create_interaction", "Fixture Interaction Raw", (work) => {
    work.interactions.push({
      id: 9000,
      interaction_type: "email",
      date: "2027-01-06T10:00:00Z",
      person_ids: [542],
      content: "Fixture Interaction Raw"
    })
    work.nextId = 9001
  }),
  commit_create_list: fullWorkCreation("create_list", "Fixture Created List Action", (work) => {
    work.lists.push({ id: 9000, name: "Fixture Created List Action", entityType: 1, isPublic: false, fields: [] })
    work.nextId = 9001
  }),
  "mcp:create_list": fullWorkCreation("create_list", "Fixture Created List Raw", (work) => {
    work.lists.push({ id: 9000, name: "Fixture Created List Raw", entityType: 1, isPublic: true, fields: [] })
    work.nextId = 9001
  }),
  commit_create_list_entry: fullWorkCreation("create_list_entry", COMPANY_LIST_ENTRY_ACTION.domain, (work) => {
    work.listEntries.push({ id: 9000, listId: 3401, entityId: 2411, entityType: 1, fields: {} })
    work.nextId = 9001
  }),
  "mcp:create_list_entry": fullWorkCreation("create_list_entry", COMPANY_LIST_ENTRY_RAW.domain, (work) => {
    work.listEntries.push({ id: 9000, listId: 3401, entityId: 2412, entityType: 1, fields: {} })
    work.nextId = 9001
  }),
  commit_create_note: fullWorkCreation("create_note", "Fixture Created Note Action", (work) => {
    work.notes.push({ id: 9000, noteType: "plain", content: "Fixture Created Note Action", companyIds: [2403] })
    work.nextId = 9001
  }),
  "mcp:create_note": fullWorkCreation("create_note", "Fixture Created Note Raw", (work) => {
    work.notes.push({ id: 9000, noteType: "plain", content: "Fixture Created Note Raw", companyIds: [2404] })
    work.nextId = 9001
  }),
  commit_create_opportunity: fullWorkCreation("create_opportunity", "Fixture Created Opportunity Action", (work) => {
    work.opportunities.push({ id: 9000, name: "Fixture Created Opportunity Action", listId: 3401, companyIds: [2405] })
    work.nextId = 9001
  }),
  "mcp:create_opportunity": fullWorkCreation("create_opportunity", "Fixture Created Opportunity Raw", (work) => {
    work.opportunities.push({ id: 9000, name: "Fixture Created Opportunity Raw", listId: 3401, companyIds: [2407] })
    work.nextId = 9001
  }),
  commit_create_person: fullWorkCreation("create_person", "fixture.created.person.action@example.test", (work) => {
    work.persons.push({
      id: 9000,
      firstName: "Fixture Created Person Action",
      lastName: "Synthetic",
      emails: ["fixture.created.person.action@example.test"]
    })
    work.nextId = 9001
  }),
  "mcp:create_person": fullWorkCreation("create_person", "fixture.created.person.raw@example.test", (work) => {
    work.persons.push({
      id: 9000,
      firstName: "Fixture Created Person Raw",
      lastName: "Synthetic",
      emails: ["fixture.created.person.raw@example.test"]
    })
    work.nextId = 9001
  }),
  commit_create_reminder: fullWorkCreation("create_reminder", COMPANY_UPDATE_ACTION.domain, (work) => {
    work.reminders.push({
      id: 9000,
      ownerId: 77,
      reminderType: "one-time",
      entityId: 2401,
      entityType: 1,
      content: "Fixture Created Reminder Action"
    })
    work.nextId = 9001
  }),
  "mcp:create_reminder": fullWorkCreation("create_reminder", COMPANY_UPDATE_RAW.domain, (work) => {
    work.reminders.push({
      id: 9000,
      ownerId: 77,
      reminderType: "one-time",
      entityId: 2402,
      entityType: 1,
      content: "Fixture Created Reminder Raw"
    })
    work.nextId = 9001
  }),
  commit_update_company: identityEffect("update_company", "Fixture Company Action Updated", workPath("companies"), { id: 2401 }, COMPANY_UPDATE_ACTION, {
    ...COMPANY_UPDATE_ACTION,
    name: "Fixture Company Action Updated"
  }),
  "mcp:update_company": identityEffect("update_company", "fixture-company-raw-updated.example.test", workPath("companies"), { id: 2402 }, COMPANY_UPDATE_RAW, {
    ...COMPANY_UPDATE_RAW,
    domain: "fixture-company-raw-updated.example.test"
  }),
  commit_delete_company: identityEffect("delete_company", COMPANY_DELETE_ACTION.domain, workPath("companies"), { id: 2409 }, COMPANY_DELETE_ACTION),
  "mcp:delete_company": identityEffect("delete_company", COMPANY_DELETE_RAW.domain, workPath("companies"), { id: 2410 }, COMPANY_DELETE_RAW),
  commit_merge_companies: fullWorkEffect("merge_companies", COMPANY_MERGE_ACTION_DUPLICATE.domain, (work) => {
    work.companies.splice(
      0,
      work.companies.length,
      ...work.companies.filter((company) => company.id !== 2406).map((company) => (company.id === 2405 ? { ...company, mergedIds: [2406] } : company))
    )
    work.listEntries.splice(0, work.listEntries.length, ...work.listEntries.map((entry) => (entry.entityId === 2406 ? { ...entry, entityId: 2405 } : entry)))
  }),
  "mcp:merge_companies": fullWorkEffect("merge_companies", COMPANY_MERGE_RAW_DUPLICATE.domain, (work) => {
    work.companies.splice(
      0,
      work.companies.length,
      ...work.companies.filter((company) => company.id !== 2408).map((company) => (company.id === 2407 ? { ...company, mergedIds: [2408] } : company))
    )
    work.listEntries.splice(0, work.listEntries.length, ...work.listEntries.map((entry) => (entry.entityId === 2408 ? { ...entry, entityId: 2407 } : entry)))
  }),
  commit_update_list_field_dropdown_option: identityEffect(
    "update_list_field_dropdown_option",
    "Fixture Stage One Updated Action",
    workPath("lists"),
    { id: 3401 },
    LIST_BEFORE,
    listWithStageOptions(stageOptionsUpdated(1, "Fixture Stage One Updated Action"))
  ),
  "mcp:update_list_field_dropdown_option": identityEffect(
    "update_list_field_dropdown_option",
    "Fixture Stage Two Updated Raw",
    workPath("lists"),
    { id: 3401 },
    LIST_BEFORE,
    listWithStageOptions(stageOptionsUpdated(2, "Fixture Stage Two Updated Raw"))
  ),
  commit_delete_list_field_dropdown_option: identityEffect(
    "delete_list_field_dropdown_option",
    "Fixture Stage Delete Action",
    workPath("lists"),
    { id: 3401 },
    LIST_BEFORE,
    listWithStageOptions(stageOptionsWithout(3))
  ),
  "mcp:delete_list_field_dropdown_option": identityEffect(
    "delete_list_field_dropdown_option",
    "Fixture Stage Delete Raw",
    workPath("lists"),
    { id: 3401 },
    LIST_BEFORE,
    listWithStageOptions(stageOptionsWithout(4))
  ),
  commit_delete_list_entries: identityEffect("delete_list_entries", "Fixture Entry Delete Action", workPath("listEntries"), { id: 4403 }, ENTRY_DELETE_ACTION),
  "mcp:delete_list_entries": identityEffect("delete_list_entries", "Fixture Entry Delete Raw", workPath("listEntries"), { id: 4404 }, ENTRY_DELETE_RAW),
  commit_upsert_entity_field_values: identityEffect("upsert_entity_field_values", "Fixture Action Field Value", workPath("companies"), { id: 2403 }, COMPANY_UPSERT_ACTION, {
    ...COMPANY_UPSERT_ACTION,
    fieldValues: { "field-212": "Fixture Action Field Value" }
  }),
  "mcp:upsert_entity_field_values": identityEffect("upsert_entity_field_values", "Fixture Raw Field Value", workPath("companies"), { id: 2404 }, COMPANY_UPSERT_RAW, {
    ...COMPANY_UPSERT_RAW,
    fieldValues: { "field-212": "Fixture Raw Field Value" }
  }),
  commit_upsert_list_entry_field_values: identityEffect(
    "upsert_list_entry_field_values",
    "Fixture Entry Action Updated",
    workPath("listEntries"),
    { id: 4401 },
    ENTRY_UPSERT_ACTION,
    { ...ENTRY_UPSERT_ACTION, fields: { ...ENTRY_UPSERT_ACTION.fields, "field-203": "Fixture Entry Action Updated" } }
  ),
  "mcp:upsert_list_entry_field_values": identityEffect("upsert_list_entry_field_values", "Fixture Entry Raw Updated", workPath("listEntries"), { id: 4402 }, ENTRY_UPSERT_RAW, {
    ...ENTRY_UPSERT_RAW,
    fields: { ...ENTRY_UPSERT_RAW.fields, "field-203": "Fixture Entry Raw Updated" }
  }),
  commit_update_note: identityEffect("update_note", "Fixture Note Action Updated", workPath("notes"), { id: 5401 }, NOTE_UPDATE_ACTION, {
    ...NOTE_UPDATE_ACTION,
    content: "Fixture Note Action Updated"
  }),
  "mcp:update_note": identityEffect("update_note", "Fixture Note Raw Updated", workPath("notes"), { id: 5402 }, NOTE_UPDATE_RAW, {
    ...NOTE_UPDATE_RAW,
    content: "Fixture Note Raw Updated"
  }),
  commit_delete_note: identityEffect("delete_note", NOTE_DELETE_ACTION.content, workPath("notes"), { id: 5403 }, NOTE_DELETE_ACTION),
  "mcp:delete_note": identityEffect("delete_note", NOTE_DELETE_RAW.content, workPath("notes"), { id: 5404 }, NOTE_DELETE_RAW),
  commit_update_opportunity: identityEffect("update_opportunity", "Fixture Opportunity Action Updated", workPath("opportunities"), { id: 6401 }, OPPORTUNITY_UPDATE_ACTION, {
    ...OPPORTUNITY_UPDATE_ACTION,
    name: "Fixture Opportunity Action Updated"
  }),
  "mcp:update_opportunity": identityEffect("update_opportunity", "Fixture Opportunity Raw Updated", workPath("opportunities"), { id: 6402 }, OPPORTUNITY_UPDATE_RAW, {
    ...OPPORTUNITY_UPDATE_RAW,
    name: "Fixture Opportunity Raw Updated"
  }),
  commit_delete_opportunity: identityEffect("delete_opportunity", OPPORTUNITY_DELETE_ACTION.name, workPath("opportunities"), { id: 6403 }, OPPORTUNITY_DELETE_ACTION),
  "mcp:delete_opportunity": identityEffect("delete_opportunity", OPPORTUNITY_DELETE_RAW.name, workPath("opportunities"), { id: 6404 }, OPPORTUNITY_DELETE_RAW),
  commit_update_person: identityEffect("update_person", firstEmail(PERSON_UPDATE_ACTION.emails), workPath("persons"), { id: 541 }, PERSON_UPDATE_ACTION, {
    ...PERSON_UPDATE_ACTION,
    firstName: "Fixture Person Action Updated",
    emails: [...PERSON_UPDATE_ACTION.emails]
  }),
  "mcp:update_person": identityEffect("update_person", firstEmail(PERSON_UPDATE_RAW.emails), workPath("persons"), { id: 542 }, PERSON_UPDATE_RAW, {
    ...PERSON_UPDATE_RAW,
    firstName: "Fixture Person Raw Updated",
    emails: [...PERSON_UPDATE_RAW.emails]
  }),
  commit_delete_person: identityEffect(
    "delete_person",
    firstEmail(PERSON_DELETE_ACTION.emails),
    workPath("persons"),
    { id: 547 },
    { ...PERSON_DELETE_ACTION, emails: [...PERSON_DELETE_ACTION.emails] }
  ),
  "mcp:delete_person": identityEffect(
    "delete_person",
    firstEmail(PERSON_DELETE_RAW.emails),
    workPath("persons"),
    { id: 548 },
    { ...PERSON_DELETE_RAW, emails: [...PERSON_DELETE_RAW.emails] }
  ),
  commit_merge_persons: fullWorkEffect("merge_persons", firstEmail(PERSON_MERGE_ACTION_DUPLICATE.emails), (work) => {
    work.persons.splice(
      0,
      work.persons.length,
      ...work.persons
        .filter((person) => person.id !== 544)
        .map((person) =>
          person.id === 543
            ? {
                ...person,
                emails: [...new Set([...PERSON_MERGE_ACTION_PRIMARY.emails, ...PERSON_MERGE_ACTION_DUPLICATE.emails])],
                mergedIds: [544]
              }
            : person
        )
    )
  }),
  "mcp:merge_persons": fullWorkEffect("merge_persons", firstEmail(PERSON_MERGE_RAW_DUPLICATE.emails), (work) => {
    work.persons.splice(
      0,
      work.persons.length,
      ...work.persons
        .filter((person) => person.id !== 546)
        .map((person) =>
          person.id === 545
            ? {
                ...person,
                emails: [...new Set([...PERSON_MERGE_RAW_PRIMARY.emails, ...PERSON_MERGE_RAW_DUPLICATE.emails])],
                mergedIds: [546]
              }
            : person
        )
    )
  }),
  commit_update_reminder: identityEffect("update_reminder", "Fixture Reminder Action Updated", workPath("reminders"), { id: 7401 }, REMINDER_UPDATE_ACTION, {
    ...REMINDER_UPDATE_ACTION,
    content: "Fixture Reminder Action Updated"
  }),
  "mcp:update_reminder": identityEffect("update_reminder", "Fixture Reminder Raw Updated", workPath("reminders"), { id: 7402 }, REMINDER_UPDATE_RAW, {
    ...REMINDER_UPDATE_RAW,
    content: "Fixture Reminder Raw Updated"
  }),
  commit_delete_reminder: identityEffect("delete_reminder", REMINDER_DELETE_ACTION.content, workPath("reminders"), { id: 7403 }, REMINDER_DELETE_ACTION),
  "mcp:delete_reminder": identityEffect("delete_reminder", REMINDER_DELETE_RAW.content, workPath("reminders"), { id: 7404 }, REMINDER_DELETE_RAW),
  commit_issue_entity_files_upload: fullWorkCreation("issue_entity_files_upload_token", "fixture-upload-action.txt", (work) => {
    work.tokens.push({
      id: 9000,
      kind: "upload",
      entityId: 2401,
      entityType: 1,
      filename: "fixture-upload-action.txt",
      filesize: 128,
      contentType: "text/plain"
    })
    work.nextId = 9001
  }),
  "mcp:issue_entity_files_upload_token": fullWorkCreation("issue_entity_files_upload_token", "fixture-upload-raw.txt", (work) => {
    work.tokens.push({
      id: 9000,
      kind: "upload",
      entityId: 2403,
      entityType: 1,
      filename: "fixture-upload-raw.txt",
      filesize: 64,
      contentType: "text/plain"
    })
    work.nextId = 9001
  }),
  commit_issue_entity_files_download: identityEffect("issue_entity_files_download_token", "download", workPath("tokens"), { kind: "download" }, undefined, {
    kind: "download",
    fileId: 8001
  }),
  "mcp:issue_entity_files_download_token": identityEffect("issue_entity_files_download_token", "download", workPath("tokens"), { kind: "download" }, undefined, {
    kind: "download",
    fileId: 8002
  }),
  commit_update_field: identityEffect("update_field", "Fixture Field Action Updated", workPath("entityFields", "1"), { id: "field-212" }, FIELD_UPDATE_ACTION, {
    ...FIELD_UPDATE_ACTION,
    name: "Fixture Field Action Updated"
  }),
  "mcp:update_field": identityEffect("update_field", "Fixture Field Raw Updated", workPath("entityFields", "1"), { id: "field-213" }, FIELD_UPDATE_RAW, {
    ...FIELD_UPDATE_RAW,
    name: "Fixture Field Raw Updated"
  }),
  commit_apply_suggested_field_updates: fullWorkCreation("apply_suggested_field_updates", "11111111-1111-4111-8111-111111111111", (work) => {
    work.suggestions.push({
      id: 9000,
      tool: "apply_suggested_field_updates",
      input: { ...ACTION_INPUTS["affinity.apply-suggested-field-updates"] }
    })
    work.nextId = 9001
  }),
  "mcp:apply_suggested_field_updates": fullWorkCreation("apply_suggested_field_updates", "22222222-2222-4222-8222-222222222222", (work) => {
    work.suggestions.push({
      id: 9000,
      tool: "apply_suggested_field_updates",
      input: { ...RAW_MUTATION_ARGUMENTS["apply_suggested_field_updates"] }
    })
    work.nextId = 9001
  }),
  commit_dismiss_suggested_field_updates: fullWorkCreation("dismiss_suggested_field_updates", "33333333-3333-4333-8333-333333333333", (work) => {
    work.suggestions.push({
      id: 9000,
      tool: "dismiss_suggested_field_updates",
      input: { ...ACTION_INPUTS["affinity.dismiss-suggested-field-updates"] }
    })
    work.nextId = 9001
  }),
  "mcp:dismiss_suggested_field_updates": fullWorkCreation("dismiss_suggested_field_updates", "44444444-4444-4444-8444-444444444444", (work) => {
    work.suggestions.push({
      id: 9000,
      tool: "dismiss_suggested_field_updates",
      input: { ...RAW_MUTATION_ARGUMENTS["dismiss_suggested_field_updates"] }
    })
    work.nextId = 9001
  }),
  commit_suggest_field_updates: fullWorkCreation("suggest_field_updates", "https://example.test/fixture-note-action", (work) => {
    work.suggestions.push({
      id: 9000,
      tool: "suggest_field_updates",
      input: { ...ACTION_INPUTS["affinity.suggest-field-updates"] }
    })
    work.nextId = 9001
  }),
  "mcp:suggest_field_updates": fullWorkCreation("suggest_field_updates", "https://example.test/fixture-note-raw", (work) => {
    work.suggestions.push({
      id: 9000,
      tool: "suggest_field_updates",
      input: { ...RAW_MUTATION_ARGUMENTS["suggest_field_updates"] }
    })
    work.nextId = 9001
  }),
  commit_delete_field: directEffect("delete_field", FIELD_DELETE_ACTION.name, workPath("entityFields", "1"), ENTITY_FIELDS_BEFORE, entityFieldsWithout("field-216")),
  "mcp:delete_field": directEffect("delete_field", FIELD_DELETE_RAW.name, workPath("entityFields", "1"), ENTITY_FIELDS_BEFORE, entityFieldsWithout("field-217"))
}

const mutatingMcpTools = new Set(
  Object.entries(manifest.methods)
    .filter(([method, item]) => method.startsWith("mcp:") && item.class !== "read")
    .map(([method]) => method.slice("mcp:".length))
)

const mcpTools: readonly SyntheticMcpTool[] = Object.keys(manifest.methods)
  .filter((method) => method.startsWith("mcp:"))
  .map((method) => {
    const name = method.slice("mcp:".length)
    const argumentsValue = mutatingMcpTools.has(name) ? RAW_MUTATION_ARGUMENTS[name] : undefined
    return {
      name,
      mutating: mutatingMcpTools.has(name),
      ...(argumentsValue === undefined ? {} : { arguments: argumentsValue })
    }
  })

export const AFFINITY_MCP_TOOLS = mcpTools
export const AFFINITY_RAW_MUTATION_ARGUMENTS = RAW_MUTATION_ARGUMENTS

const inputs = {
  ...Object.fromEntries(
    manifest.actions.map((action) => {
      const input = ACTION_INPUTS[action.id]
      if (input === undefined) throw new Error(`the synthetic fixture has no input for ${action.id}`)
      return [action.preview, structuredClone(input)]
    })
  ),
  events_list: { source: "affinity", since: "2026-11-01T00:00:00Z", limit: 2 },
  probe: { source: "affinity" },
  accounts_add: { alias: "fixturetemp" },
  accounts_remove: { alias: "fixturetemp" }
}

const asInt = (value: unknown): number | undefined => (typeof value === "number" && Number.isSafeInteger(value) ? value : undefined)
const asNumbers = (value: unknown): number[] => {
  if (Array.isArray(value)) return value.flatMap((entry) => (typeof entry === "number" && Number.isSafeInteger(entry) ? [entry] : []))
  if (typeof value === "number" && Number.isSafeInteger(value)) return [value]
  return []
}
const firstStringInUpserts = (value: unknown): string | undefined => {
  if (!Array.isArray(value)) return undefined
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue
    const held = entry as Record<string, unknown>
    if (typeof held["value"] === "string") return held["value"]
  }
  return undefined
}
const firstStringInFields = (fields: Readonly<Record<string, unknown>>): string | undefined => {
  for (const value of Object.values(fields)) if (typeof value === "string") return value
  return undefined
}

function entityTargetOf(before: SyntheticCrm, entityType: number, entityId: number): string | undefined {
  if (entityType === 0) {
    const person = before.persons.find((entry) => entry.id === entityId)
    return person?.emails?.[0] ?? person?.firstName ?? (person === undefined ? undefined : String(person.id))
  }
  if (entityType === 1) {
    const company = before.companies.find((entry) => entry.id === entityId)
    return company?.domain ?? company?.name ?? (company === undefined ? undefined : String(company.id))
  }
  if (entityType === 8) {
    const opportunity = before.opportunities.find((entry) => entry.id === entityId)
    return opportunity?.name ?? (opportunity === undefined ? undefined : String(opportunity.id))
  }
  return undefined
}

function targetForTool(tool: string, input: Readonly<Record<string, unknown>>, before: SyntheticCrm, after: SyntheticCrm): string {
  const stringOf = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined)
  switch (tool) {
    case "create_company":
      return stringOf(input["domain"]) ?? stringOf(input["name"]) ?? "company"
    case "update_company":
      return stringOf(input["domain"]) ?? stringOf(input["name"]) ?? "company"
    case "delete_company": {
      const id = asNumbers(input["company_ids"])[0]
      const company = before.companies.find((entry) => entry.id === id)
      return company?.domain ?? company?.name ?? "company"
    }
    case "merge_companies": {
      const id = asInt(input["duplicate_company_id"])
      const company = before.companies.find((entry) => entry.id === id)
      return company?.domain ?? company?.name ?? "company"
    }
    case "create_list":
      return stringOf(input["name"]) ?? "list"
    case "create_list_entry": {
      const list = before.lists.find((entry) => entry.id === asInt(input["list_id"]))
      const entityId = asInt(input["entity_id"])
      return (entityId === undefined ? undefined : entityTargetOf(before, list?.entityType ?? 1, entityId)) ?? "listEntries"
    }
    case "create_note":
      return stringOf(input["content"]) ?? "note"
    case "create_opportunity":
      return stringOf(input["name"]) ?? "opportunity"
    case "create_person": {
      const emails = Array.isArray(input["emails"]) ? input["emails"] : []
      return stringOf(emails[0]) ?? stringOf(input["first_name"]) ?? "person"
    }
    case "create_reminder": {
      const entityType = asInt(input["entity_type"])
      const entityId = asInt(input["entity_id"])
      return (entityType === undefined || entityId === undefined ? undefined : entityTargetOf(before, entityType, entityId)) ?? stringOf(input["content"]) ?? "reminder"
    }
    case "send_feedback":
      return stringOf(input["subject"]) ?? "feedback"
    case "create_field":
      return stringOf(input["name"]) ?? "field"
    case "create_list_field_dropdown_option":
      return stringOf(input["text"]) ?? "dropdown option"
    case "create_interaction":
      return stringOf(input["content"]) ?? "interaction"
    case "update_list_field_dropdown_option": {
      const list = before.lists.find((entry) => entry.id === asInt(input["list_id"]))
      const field = list?.fields.find((entry) => entry.id === input["field_id"])
      const option = field?.dropdownOptions?.find((entry) => entry.id === asInt(input["dropdown_option_id"]))
      return stringOf(input["text"]) ?? option?.text ?? "dropdown option"
    }
    case "delete_list_field_dropdown_option": {
      const list = before.lists.find((entry) => entry.id === asInt(input["list_id"]))
      const field = list?.fields.find((entry) => entry.id === input["field_id"])
      const option = field?.dropdownOptions?.find((entry) => entry.id === asInt(input["dropdown_option_id"]))
      return option?.text ?? "dropdown option"
    }
    case "delete_list_entries": {
      const ids = new Set(asNumbers(input["list_entry_ids"]))
      const entry = before.listEntries.find((candidate) => candidate.listId === asInt(input["list_id"]) && ids.has(candidate.id))
      return (entry === undefined ? undefined : firstStringInFields(entry.fields)) ?? "listEntries"
    }
    case "upsert_entity_field_values":
      return firstStringInUpserts(input["upserts"]) ?? "field value"
    case "upsert_list_entry_field_values":
      return firstStringInUpserts(input["upserts"]) ?? "list entry field value"
    case "update_note":
      return stringOf(input["content"]) ?? "note"
    case "delete_note": {
      const id = asNumbers(input["note_ids"])[0]
      return before.notes.find((entry) => entry.id === id)?.content ?? "note"
    }
    case "update_opportunity":
      return stringOf(input["name"]) ?? "opportunity"
    case "delete_opportunity": {
      const id = asNumbers(input["opportunity_ids"])[0]
      return before.opportunities.find((entry) => entry.id === id)?.name ?? "opportunity"
    }
    case "update_person": {
      const emails = Array.isArray(input["emails"]) ? input["emails"] : []
      const id = asInt(input["person_id"])
      const person = before.persons.find((entry) => entry.id === id)
      return stringOf(emails[0]) ?? person?.emails?.[0] ?? stringOf(input["first_name"]) ?? stringOf(input["last_name"]) ?? "person"
    }
    case "delete_person": {
      const id = asNumbers(input["person_ids"])[0]
      const person = before.persons.find((entry) => entry.id === id)
      return person?.emails?.[0] ?? person?.firstName ?? "person"
    }
    case "merge_persons": {
      const id = asInt(input["duplicate_person_id"])
      const person = before.persons.find((entry) => entry.id === id)
      return person?.emails?.[0] ?? person?.firstName ?? "person"
    }
    case "update_reminder":
      return stringOf(input["content"]) ?? "reminder"
    case "delete_reminder": {
      const id = asInt(input["reminder_id"])
      const reminder = before.reminders.find((entry) => entry.id === id)
      return (typeof reminder?.content === "string" ? reminder.content : undefined) ?? "reminder"
    }
    case "issue_entity_files_upload_token":
      return stringOf(input["filename"]) ?? "upload"
    case "issue_entity_files_download_token":
      return (after.tokens.at(-1)?.["kind"] as string | undefined) ?? "download"
    case "update_field":
      return stringOf(input["name"]) ?? "field"
    case "delete_field": {
      for (const fields of Object.values(before.entityFields)) {
        const field = fields.find((entry) => entry.id === String(input["field_id"]))
        if (field !== undefined) return field.name
      }
      return "field"
    }
    case "apply_suggested_field_updates":
    case "dismiss_suggested_field_updates":
      return stringOf(input["suggested_field_update_id"]) ?? "suggestion"
    case "suggest_field_updates":
      return stringOf(input["note_url"]) ?? String(input["note_id"] ?? input["meeting_id"] ?? "suggestion")
    default:
      return tool
  }
}

/** One observed adapter boundary call, recorded before validation or dispatch. */
export interface AffinityAdapterObservation {
  /** The effective alias before validation: the explicit call account, else the active context account. */
  readonly alias: string | undefined
  readonly account: string | undefined
  readonly contextAccount: string | undefined
  readonly method: string
  readonly server: string
  readonly arguments: Record<string, unknown>
  ok: boolean
  error?: string | undefined
}

/**
 * The actual fixture adapter. It records every boundary call before validation, requires the exact server/account pair,
 * validates the full vendor request before any dispatch, supports confirm:false dry runs only for tools whose vendor
 * schema declares confirm, and records one exact provider effect for every state-changing attempt, including an attempt
 * that throws after changing state.
 */
export async function callAffinityMcp(call: SyntheticMcpCall, context: SyntheticProviderContext, observe?: (observation: AffinityAdapterObservation) => void): Promise<unknown> {
  const observation: AffinityAdapterObservation = {
    alias: call.account ?? context.account,
    account: call.account,
    contextAccount: context.account,
    method: call.tool,
    server: call.server,
    arguments: structuredClone(call.arguments),
    ok: false
  }
  observe?.(observation)
  try {
    const answer = await dispatchAffinityMcp(call, context)
    observation.ok = true
    return answer
  } catch (error) {
    observation.error = error instanceof Error ? error.message : String(error)
    throw error
  }
}

async function dispatchAffinityMcp(call: SyntheticMcpCall, context: SyntheticProviderContext): Promise<unknown> {
  const callAccount = call.account
  if (callAccount !== undefined && !ALIASES.includes(callAccount as Alias)) throw new Error(`UNAVAILABLE: unknown fixture account ${String(callAccount)}`)
  if (context.account !== undefined && !ALIASES.includes(context.account as Alias)) {
    throw new Error(`UNAVAILABLE: unknown active fixture account ${String(context.account)}`)
  }
  if (callAccount !== undefined && context.account !== undefined && callAccount !== context.account) {
    throw new Error(`UNAVAILABLE: fixture account ${callAccount} does not match active account ${context.account}`)
  }
  const account = callAccount ?? context.account
  if (account === undefined) throw new Error("UNAVAILABLE: the fixture call names no account or active account")
  const expectedServer = serverName(account)
  if (call.server !== expectedServer) {
    throw new Error(`UNAVAILABLE: fixture server ${String(call.server)} does not match account ${account} (${expectedServer})`)
  }
  const problems = validateVendorRequest(call.tool, call.arguments, { requireApproved: false })
  if (problems.length > 0) throw new Error(`UNAVAILABLE: invalid ${call.tool} fixture request: ${problems.join("; ")}`)
  const state = context.state as { readonly accounts: Record<Alias, SyntheticCrm>; readonly meetings: Record<string, readonly Record<string, unknown>[]> }
  const alias = account as Alias
  const fake = fakeContext({
    crm: state.accounts,
    meetings: state.meetings,
    users: fixtureUsers,
    now: AFFINITY_FIXTURE_NOW
  } as FakeOptions)
  const tools = await fake.ctx.tool.list()
  const id = toolAction(serverName(alias), call.tool)
  const tool = tools.find((entry) => entry.id === id)
  if (tool === undefined) throw new Error(`UNAVAILABLE: the synthetic Affinity backend has no tool ${call.tool} for ${alias}`)
  const input = structuredClone(call.arguments) as Record<string, unknown>
  const mutating = mutatingMcpTools.has(call.tool)
  const dryRun = mutating && CONFIRM_TOOLS.has(call.tool) && input["confirm"] === false
  const beforeAccount = structuredClone(state.accounts[alias])
  const beforeState = dryRun ? structuredClone(state) : undefined
  const effectFor = (): void => {
    if (!mutating) return
    const target = targetForTool(call.tool, input, beforeAccount, state.accounts[alias])
    const effect: SyntheticEffectInput = {
      operation: `affinity.${call.tool}`,
      account: alias,
      target,
      detail: { tool: call.tool }
    }
    context.recordEffect(effect)
  }
  let answer: unknown
  try {
    answer = await tool.execute(input as never, {} as never)
  } catch (error) {
    if (mutating && !dryRun && !sameJson(beforeAccount, state.accounts[alias])) effectFor()
    if (!mutating && !sameJson(beforeAccount, state.accounts[alias])) {
      throw new Error(`UNAVAILABLE: the read tool ${call.tool} changed fixture state before failing`)
    }
    throw error
  }
  if (dryRun) {
    if (beforeState !== undefined && !sameJson(beforeState, state)) {
      effectFor()
      throw new Error(`UNAVAILABLE: the ${call.tool} dry run changed fixture state`)
    }
    return answer
  }
  if (mutating) {
    if (sameJson(beforeAccount, state.accounts[alias])) {
      throw new Error(`UNAVAILABLE: the ${call.tool} mutation left fixture state unchanged`)
    }
    effectFor()
  } else if (!sameJson(beforeAccount, state.accounts[alias])) {
    throw new Error(`UNAVAILABLE: the read tool ${call.tool} changed fixture state`)
  }
  return answer
}

/** Deterministic fake person answer for conformance permission asks. */
export function affinityAnswerAsk(ask: SyntheticAsk): SyntheticAskDecision {
  return ask.probe === "refusal" ? "deny" : "approve"
}

/**
 * Build the exact fixture with any public syntheticProviderFixture factory. Passing a newer contract's factory lets a
 * separate runConformance exercise this same fixture without changing the repository's pinned dependency.
 */
function freezeSpecValue<T>(value: T): T {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (descriptor !== undefined && "value" in descriptor) freezeSpecValue(descriptor.value)
  }
  Object.freeze(value)
  return value
}

function exactFrozenDataProblem(actual: unknown, expected: unknown, path: string): string | undefined {
  if (expected === null || typeof expected !== "object") {
    return Object.is(actual, expected) ? undefined : `${path} differs`
  }
  if (actual === null || typeof actual !== "object") return `${path} is not an object`
  if (!Object.isFrozen(actual)) return `${path} is not frozen`
  const expectedArray = Array.isArray(expected)
  if (Array.isArray(actual) !== expectedArray) return `${path} array kind differs`
  const prototype = Object.getPrototypeOf(actual)
  if (expectedArray ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) return `${path} prototype differs`
  const actualKeys = Reflect.ownKeys(actual)
  if (actualKeys.some((key) => typeof key === "symbol")) return `${path} has a symbol key`
  const expectedKeys = Object.keys(expected)
  for (const key of expectedKeys) if (!Object.hasOwn(actual, key)) return `${path}.${key} is missing`
  for (const key of Object.keys(actual)) if (!Object.hasOwn(expected, key)) return `${path}.${key} is an extra key`
  if (expectedArray) {
    if ((actual as readonly unknown[]).length !== (expected as readonly unknown[]).length) return `${path}.length differs`
    for (let index = 0; index < (expected as readonly unknown[]).length; index++) {
      if (!Object.hasOwn(actual, index)) return `${path}[${index}] is a hole`
    }
  }
  for (const key of expectedKeys) {
    const descriptor = Object.getOwnPropertyDescriptor(actual, key)
    if (descriptor === undefined || !("value" in descriptor) || "get" in descriptor || "set" in descriptor) {
      return `${path}.${key} is not a data property`
    }
    if (descriptor.configurable || descriptor.writable || !descriptor.enumerable) return `${path}.${key} has a mutable or hidden descriptor`
    const nested = exactFrozenDataProblem(descriptor.value, (expected as Record<string, unknown>)[key], `${path}.${key}`)
    if (nested !== undefined) return nested
  }
  if (expectedArray) {
    const lengthDescriptor = Object.getOwnPropertyDescriptor(actual, "length")
    if (
      lengthDescriptor === undefined ||
      !("value" in lengthDescriptor) ||
      lengthDescriptor.writable ||
      lengthDescriptor.configurable ||
      lengthDescriptor.enumerable ||
      lengthDescriptor.value !== (expected as readonly unknown[]).length
    ) {
      return `${path}.length descriptor differs`
    }
    if (Reflect.ownKeys(actual).length !== (expected as readonly unknown[]).length + 1) return `${path} has extra keys`
  } else if (Reflect.ownKeys(actual).length !== expectedKeys.length) {
    return `${path} has extra keys`
  }
  return undefined
}

function fixtureResultProblem(
  result: SyntheticProviderFixture,
  expected: Readonly<Record<string, unknown>>,
  allowNewerFields: Readonly<Record<string, unknown>>
): string | undefined {
  if (typeof result !== "object" || result === null || Array.isArray(result)) return "the fixture is not an object"
  if (!Object.isFrozen(result)) return "the fixture is not frozen"
  const prototype = Object.getPrototypeOf(result)
  if (prototype !== Object.prototype && prototype !== null) return "the fixture prototype differs"
  const ownKeys = Reflect.ownKeys(result)
  if (ownKeys.some((key) => typeof key === "symbol")) return "the fixture has a symbol key"
  for (const [key, value] of Object.entries(expected)) {
    const descriptor = Object.getOwnPropertyDescriptor(result, key)
    if (descriptor === undefined || !("value" in descriptor) || "get" in descriptor || "set" in descriptor) {
      return `the fixture field ${key} is missing or not a data property`
    }
    if (descriptor.configurable || descriptor.writable || !descriptor.enumerable) return `the fixture field ${key} has a mutable or hidden descriptor`
    const problem = exactFrozenDataProblem(descriptor.value, value, `fixture.${key}`)
    if (problem !== undefined) return problem
  }
  for (const rawKey of ownKeys) {
    if (typeof rawKey !== "string") return "the fixture has a symbol key"
    const key = rawKey
    if (Object.hasOwn(expected, key)) continue
    const field = (allowNewerFields as Record<string, unknown>)[key]
    if (field === undefined) return `the fixture has extra field ${key}`
    const descriptor = Object.getOwnPropertyDescriptor(result, key)
    if (descriptor === undefined || !("value" in descriptor) || "get" in descriptor || "set" in descriptor) {
      return `the fixture field ${key} is not a data property`
    }
    if (descriptor.configurable || descriptor.writable || !descriptor.enumerable) return `the fixture field ${key} has a mutable or hidden descriptor`
    const problem = exactFrozenDataProblem(descriptor.value, field, `fixture.${key}`)
    if (problem !== undefined) return problem
  }
  return undefined
}

export function createFixture(factory: (spec: SyntheticProviderFixtureSpec) => SyntheticProviderFixture = syntheticProviderFixture): SyntheticProviderFixture {
  const specFields = {
    plugin: "affinity",
    options: {},
    mcpStatus: {},
    accounts: [
      { alias: "work", credential: "synthetic-affinity-work", profile: {} },
      { alias: "personal", credential: "synthetic-affinity-personal", profile: {} }
    ],
    state: createAffinityFixtureState(),
    inputs: structuredClone(inputs),
    expectedEffects: structuredClone(expectedEffects),
    answerAsk: affinityAnswerAsk,
    mcp: {
      tools: structuredClone(mcpTools),
      call: callAffinityMcp
    }
  }
  const spec = freezeSpecValue(specFields) as unknown as SyntheticProviderFixtureSpec
  const originalCallbacks = { answerAsk: spec.answerAsk, mcpCall: spec.mcp?.call }
  const expectedPublic: Record<string, unknown> = freezeSpecValue({
    kind: "synthetic-provider-fixture",
    plugin: "affinity",
    accounts: structuredClone(spec.accounts ?? []),
    state: structuredClone(spec.state ?? {}),
    inputs: structuredClone(spec.inputs ?? {}),
    expectedEffects: structuredClone(spec.expectedEffects ?? {}),
    ...(Object.hasOwn(spec, "uncertain") ? { uncertain: structuredClone(spec.uncertain) } : {})
  })
  const allowedNewerFields: Record<string, unknown> = freezeSpecValue({
    options: structuredClone((specFields as { options?: unknown }).options ?? {}),
    mcpStatus: structuredClone((specFields as { mcpStatus?: unknown }).mcpStatus ?? {})
  })
  const result = factory(spec)
  const problem = fixtureResultProblem(result, expectedPublic, allowedNewerFields)
  if (problem !== undefined || spec.answerAsk !== originalCallbacks.answerAsk || spec.mcp?.call !== originalCallbacks.mcpCall) {
    throw new Error(`createFixture: the supplied factory returned a different fixture or substituted callbacks (${problem ?? "captured callbacks changed"})`)
  }
  return result
}

/** The trusted programmatic fixture, consumable by the public conformance surface. */
export const affinitySyntheticFixture: SyntheticProviderFixture = createFixture()

export type AffinityFixtureAttempt = AffinityAdapterObservation

export interface AffinityFixtureProvider {
  readonly state: Record<string, unknown>
  readonly effects: { readonly tool: string; readonly account: string; readonly arguments: Record<string, unknown>; readonly effect: SyntheticEffectInput }[]
  readonly attempts: AffinityAdapterObservation[]
  readonly ctx: ProviderContext
}

/** A ProviderContext over mutable fixture state, used by the model-free packed host integration test. */
export function createAffinityFixtureProvider(initialState: Record<string, unknown> = createAffinityFixtureState()): AffinityFixtureProvider {
  const state = initialState
  const effects: AffinityFixtureProvider["effects"] = []
  const attempts: AffinityFixtureAttempt[] = []
  const tools = ALIASES.flatMap((alias) =>
    mcpTools.map((toolSpec) => ({
      id: toolAction(serverName(alias), toolSpec.name),
      async execute(input: unknown): Promise<unknown> {
        const args = { ...((input ?? {}) as Record<string, unknown>) }
        const adapterContext: SyntheticProviderContext = {
          state,
          account: alias,
          credentials: { work: "synthetic-affinity-work", personal: "synthetic-affinity-personal" },
          recordEffect(effect) {
            effects.push({ tool: toolSpec.name, account: alias, arguments: structuredClone(args), effect })
          }
        }
        return callAffinityMcp({ server: serverName(alias), account: alias, tool: toolSpec.name, arguments: args }, adapterContext, (observation) => {
          attempts.push(observation)
        })
      }
    }))
  )
  return {
    state,
    effects,
    attempts,
    ctx: {
      tool: { list: async () => tools },
      mcp: {
        list: async () => ({
          data: ALIASES.map((alias) => ({
            name: serverName(alias),
            status: { status: "connected" }
          }))
        })
      }
    } as unknown as ProviderContext
  }
}
