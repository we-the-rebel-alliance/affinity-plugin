/**
 * A fake Affinity MCP transport with a small, mutable synthetic CRM.
 *
 * The real handlers run over it: the provider lists tools from `ctx.tool.list()` and executes them, exactly as it does
 * over OpenCode's own executors. Read tools look up the synthetic CRM state and write tools change it, so tests can
 * prove list edits, field forms and effects against state rather than a canned receipt. Each answer is Affinity's API
 * v2 shape as its MCP server returns it: a page `{ data, pagination }` with an opaque `cursor` in
 * `pagination.nextUrl`, a whoami `{ tenant, user, grant }`, and a companies page. Each call gets a request id, as the
 * vendor's answer does, and a failure is an MCP `Tool.Error` whose message carries that id. Every organisation, person,
 * address, meeting, company, list and field is invented on example.test, and the secrets are assembled at runtime so
 * no credential-shaped text is committed.
 */
import { readFileSync } from "node:fs"
import { Error as ToolError } from "@opencode/plugin/promise/tool"
import { toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { serverName } from "../../src/accounts.ts"
import type { ProviderContext } from "../../src/provider/index.ts"

/** Every vendor tool the manifest declares, so a commit's wrapper finds the tool the preview planned. */
const TOOLS = (JSON.parse(readFileSync(new URL("../unit/affinity-tools-list.json", import.meta.url), "utf8")) as { tools: readonly { name: string }[] }).tools.map(
  (tool) => tool.name
)

/** The clock every deterministic recording uses. */
export const NOW = Date.parse("2026-11-13T12:00:00.000Z")

/** A fake API key, assembled at runtime: the file itself holds no credential. */
const FAKE_KEY = `sk-${"conform"}${"ance4"}${"Kq7Tz"}${"2Lm9Rp"}${"4Vw8Bn"}${"3Cd6Fg"}`
/** A meeting title that holds the fake key, refused for a secret rather than listed. */
export const SECRET_TITLE = `Handover notes ${FAKE_KEY}`
/** A company whose name holds the fake key, left out of the list. */
export const SECRET_COMPANY = `Northwind ${FAKE_KEY}`
/** A list, person, opportunity, note and reminder that hold the fake key, each left out of its snapshot. */
export const SECRET_NAME = `Stealth ${FAKE_KEY}`
export const SECRET_NOTE = `Watchlist notes ${FAKE_KEY}`
export const SECRET_REMINDER = `Follow up on ${FAKE_KEY}`

/** One alias's whoami answer: the shapes `get_current_user` returns. */
export function whoami(tenant: number | string, tenantName: string, user: number | string, first: string, last: string, email: string, scopes: readonly string[]) {
  return {
    tenant: { id: tenant, name: tenantName, subdomain: tenantName.toLowerCase().replaceAll(" ", "-") },
    user: { id: user, firstName: first, lastName: last, emailAddress: email },
    grant: { type: "access-token", scopes, createdAt: "2026-11-01T09:00:00Z" }
  }
}

/** The `work` alias: an example firm and the person signed in to it. */
export const WORK_USER = whoami(4821, "Example Ventures", 77, "Pilot", "Owner", "pilot.owner@example.com", ["mcp", "mcp.read", "offline_access"])
/** The `personal` alias: a second, read-only sign-in. */
export const PERSONAL_USER = whoami(9001, "Owner Family Office", 88, "Pilot", "Owner", "pilot@example.com", ["mcp.read"])

/** A person Affinity matched: an id and an address, and no name, so the recording carries no personal data. */
const person = (id: number, email: string) => ({ person: { id, primaryEmailAddress: email } })

/** The `work` meetings, in Affinity's answer shape. A colleague's meeting and a secret-bearing title are not listed. */
export const WORK_MEETINGS = [
  {
    id: 1000,
    title: "Quarterly LP update",
    startTime: "2026-11-03T10:00:00Z",
    endTime: "2026-11-03T11:00:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    createdAt: "2026-10-20T08:00:00Z",
    attendeesPreview: { data: [{ emailAddress: "kofi@example.test", ...person(501, "kofi@example.test") }], totalCount: 2 }
  },
  {
    id: 1001,
    title: "Intro: Northwind Robotics",
    startTime: "2026-11-12T09:00:00Z",
    endTime: "2026-11-12T09:30:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    createdAt: "2026-11-10T07:00:00Z",
    attendeesPreview: { data: [{ emailAddress: "ana@example.test", ...person(502, "ana@example.test") }], totalCount: 1 }
  },
  {
    id: 1002,
    title: "Board prep",
    startTime: "2026-11-12T16:00:00Z",
    endTime: "2026-11-12T17:00:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    createdAt: "2026-11-05T09:00:00Z",
    attendeesPreview: { data: [], totalCount: 0 }
  },
  {
    id: 1003,
    title: "A colleague's call",
    startTime: "2026-11-10T11:00:00Z",
    endTime: "2026-11-10T11:30:00Z",
    creator: null,
    organizer: { emailAddress: "dana@example.test", ...person(9002, "dana@example.test") },
    createdAt: "2026-11-02T09:00:00Z",
    attendeesPreview: { data: [{ emailAddress: "rowan@example.test", ...person(503, "rowan@example.test") }], totalCount: 2 }
  },
  {
    id: 1004,
    title: SECRET_TITLE,
    startTime: "2026-11-04T09:00:00Z",
    endTime: "2026-11-04T09:30:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    createdAt: "2026-10-25T09:00:00Z",
    attendeesPreview: { data: [], totalCount: 0 }
  },
  {
    id: 1005,
    title: "Stand-up",
    startTime: "2026-11-13T11:30:00Z",
    endTime: "2026-11-13T12:30:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    createdAt: "2026-11-12T09:00:00Z",
    attendeesPreview: { data: [], totalCount: 0 }
  },
  {
    id: 1006,
    title: "Next week's offsite",
    startTime: "2026-11-20T09:00:00Z",
    endTime: "2026-11-20T10:00:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    createdAt: "2026-11-11T09:00:00Z",
    attendeesPreview: { data: [], totalCount: 0 }
  },
  {
    id: 1007,
    title: "Call with Harbour LP",
    startTime: "2026-11-12T13:00:00Z",
    endTime: "2026-11-12T13:30:00Z",
    creator: null,
    organizer: { emailAddress: "pilot.owner@example.com", ...person(9001, "pilot.owner@example.com") },
    // Added to Affinity after `now` in the first listing: only a later listing sees it.
    createdAt: "2026-11-13T12:30:00Z",
    attendeesPreview: { data: [], totalCount: 0 }
  }
]

/** The `personal` alias's one meeting. */
export const PERSONAL_MEETINGS = [
  {
    id: 2000,
    title: "Weekend planning",
    startTime: "2026-11-11T18:00:00Z",
    endTime: "2026-11-11T18:30:00Z",
    creator: null,
    organizer: { emailAddress: "pilot@example.com", ...person(9003, "pilot@example.com") },
    createdAt: "2026-11-09T18:00:00Z",
    attendeesPreview: { data: [{ emailAddress: "rowan@example.test", ...person(503, "rowan@example.test") }], totalCount: 1 }
  }
]

/** The companies page `search_all_companies` answers: one secret-bearing name and one nameless entry are left out. */
export const COMPANIES = {
  data: [
    { id: 2001, name: "Northwind Robotics", domain: "northwind.example.test" },
    { id: 2002, name: "Harbour Capital", domain: "harbour.example.test" },
    { id: 2003, name: SECRET_COMPANY, domain: "secret.example.test" },
    { id: 2004, domain: "nameless.example.test" }
  ],
  pagination: { prevUrl: null, nextUrl: null }
}

/** One field value sent with a create call. */
export interface FieldValueInput {
  readonly id: string
  readonly type: string
  readonly data: unknown
}

/** One synthetic company record. */
export interface CompanyRecord {
  readonly id: number
  readonly name?: string
  readonly domain?: string
  readonly personIds?: number[]
  readonly fields?: readonly FieldValueInput[]
  /** Internal synthetic marker naming the duplicate ids merged into this primary. */
  mergedIds?: number[]
}

/** One dropdown option on a synthetic field. */
export interface DropdownOption {
  readonly id: number
  readonly text: string
  readonly optionType?: string
  readonly color?: string
  readonly statusCategory?: string
  readonly rank?: number
  readonly winRate?: number | null
}

/** One field on a synthetic list or entity type. */
export interface FieldRecord {
  readonly id: string
  readonly name: string
  readonly valueType: string
  readonly allowsMultiple?: boolean
  readonly isRequired?: boolean
  readonly description?: string
  readonly dropdownOptions?: DropdownOption[]
}

/** One synthetic list. */
export interface ListRecord {
  readonly id: number
  readonly name: string
  readonly entityType: number
  readonly isPublic: boolean
  readonly fields: FieldRecord[]
}

/** One synthetic list entry. */
export interface ListEntryRecord {
  readonly id: number
  readonly listId: number
  readonly entityId: number
  readonly entityType: number
  readonly fields: Record<string, unknown>
}

/** One synthetic person. */
export interface PersonRecord {
  readonly id: number
  firstName?: string
  lastName?: string
  emails?: string[]
  companyIds?: number[]
  fields?: readonly FieldValueInput[]
  mergedIds?: number[]
}

/** One synthetic opportunity or deal. */
export interface OpportunityRecord {
  readonly id: number
  name?: string
  listId?: number
  companyIds?: number[]
  personIds?: number[]
  restricted?: boolean
  fields?: readonly FieldValueInput[]
}

/** One synthetic note. */
export interface NoteRecord {
  readonly id: number
  noteType?: string
  content?: string
  personIds?: number[]
  companyIds?: number[]
  opportunityIds?: number[]
  meetingId?: number
  parentNoteId?: number
  sharingType?: string
  shareWithPersonIds?: number[]
  shareWithTeamIds?: number[]
}

/** One synthetic reminder. */
export interface ReminderRecord {
  readonly id: number
  ownerId?: number
  reminderType?: string
  entityId?: number
  entityType?: number
  content?: string | null
  dueDate?: string | null
  resetType?: string | null
  reminderDays?: number | null
  isCompleted?: boolean | null
}

/** The mutable synthetic CRM state for one account alias. */
export interface SyntheticCrm {
  readonly companies: CompanyRecord[]
  readonly lists: ListRecord[]
  readonly listEntries: ListEntryRecord[]
  readonly entityFields: Record<string, FieldRecord[]>
  readonly persons: PersonRecord[]
  readonly opportunities: OpportunityRecord[]
  readonly notes: NoteRecord[]
  readonly reminders: ReminderRecord[]
  readonly interactions: Record<string, unknown>[]
  readonly feedback: { readonly id: number; readonly subject: string; readonly body: string }[]
  readonly suggestions: Record<string, unknown>[]
  readonly tokens: Record<string, unknown>[]
  nextId: number
}

function seedCrm(alias: "work" | "personal"): SyntheticCrm {
  if (alias === "personal") {
    return {
      companies: [{ id: 2101, name: "Rosewood Family Office", domain: "rosewood.example.test" }],
      lists: [
        {
          id: 3101,
          name: "Watchlist",
          entityType: 1,
          isPublic: false,
          fields: [
            {
              id: "field-101",
              name: "Priority",
              valueType: "dropdown",
              allowsMultiple: false,
              isRequired: true,
              dropdownOptions: [
                { id: 1, text: "Watch" },
                { id: 2, text: "Passed" }
              ]
            }
          ]
        }
      ],
      listEntries: [{ id: 4101, listId: 3101, entityId: 2101, entityType: 1, fields: { "field-101": 1 } }],
      entityFields: {
        "0": [{ id: "field-110", name: "Role", valueType: "text" }],
        "1": [{ id: "field-111", name: "Notes", valueType: "text" }],
        "8": [{ id: "field-112", name: "Check Size", valueType: "number" }]
      },
      persons: [{ id: 9101, firstName: "Rowan", lastName: "Vale", emails: ["rowan@example.test"] }],
      opportunities: [],
      notes: [{ id: 5101, noteType: "plain", content: "Personal watchlist note", companyIds: [2101] }],
      reminders: [],
      interactions: [],
      feedback: [],
      suggestions: [],
      tokens: [],
      nextId: 8000
    }
  }
  return {
    companies: COMPANIES.data.map((entry) => ({ ...entry })),
    lists: [
      {
        id: 3001,
        name: "Pipeline",
        entityType: 1,
        isPublic: false,
        fields: [
          {
            id: "field-1",
            name: "Stage",
            valueType: "dropdown",
            allowsMultiple: false,
            isRequired: true,
            description: "The deal stage in the pipeline.",
            dropdownOptions: [
              { id: 1, text: "New", rank: 1 },
              { id: 2, text: "In Review", rank: 2 },
              { id: 3, text: "Won", rank: 3 }
            ]
          },
          { id: "field-2", name: "Check Size", valueType: "number", allowsMultiple: false, isRequired: false, description: "The proposed check size in USD." },
          {
            id: "field-3",
            name: "Sectors",
            valueType: "dropdown",
            allowsMultiple: true,
            isRequired: false,
            description: "Sectors the opportunity covers.",
            dropdownOptions: [
              { id: 1, text: "Fintech" },
              { id: 2, text: "Health" }
            ]
          }
        ]
      },
      {
        id: 3002,
        name: "Investors",
        entityType: 1,
        isPublic: false,
        fields: [
          {
            id: "field-4",
            name: "Relationship",
            valueType: "dropdown",
            allowsMultiple: false,
            isRequired: false,
            dropdownOptions: [
              { id: 1, text: "Prospect" },
              { id: 2, text: "Active" }
            ]
          }
        ]
      },
      { id: 3003, name: SECRET_NAME, entityType: 1, isPublic: false, fields: [] }
    ],
    listEntries: [
      {
        id: 4001,
        listId: 3001,
        entityId: 2001,
        entityType: 1,
        fields: { "field-1": 2, "field-2": 2500000, "field-3": [1] }
      },
      { id: 4002, listId: 3001, entityId: 2002, entityType: 1, fields: { "field-1": 1 } },
      { id: 4004, listId: 3002, entityId: 2002, entityType: 1, fields: { "field-4": 2 } }
    ],
    entityFields: {
      "0": [
        { id: "field-10", name: "Title", valueType: "text" },
        { id: "field-11", name: "Email", valueType: "text" }
      ],
      "1": [
        { id: "field-12", name: "Description", valueType: "text" },
        { id: "field-13", name: "Website", valueType: "text" },
        {
          id: "field-14",
          name: "Status",
          valueType: "dropdown",
          allowsMultiple: false,
          dropdownOptions: [
            { id: 1, text: "Active" },
            { id: 2, text: "Archived" }
          ]
        }
      ],
      "8": [
        { id: "field-15", name: "Check Size", valueType: "number" },
        { id: "field-16", name: "Stage", valueType: "text" }
      ]
    },
    persons: [
      { id: 9001, firstName: "Pilot", lastName: "Owner", emails: ["pilot.owner@example.com"] },
      { id: 501, firstName: "Kofi", lastName: "Boateng", emails: ["kofi@example.test"] },
      { id: 502, firstName: "Ana", lastName: "Silva", emails: ["ana@example.test"] },
      { id: 509, firstName: "Masked", lastName: SECRET_NAME, emails: ["masked@example.test"] }
    ],
    opportunities: [
      { id: 6001, name: "Northwind Series A", listId: 3001, companyIds: [2001] },
      { id: 6002, name: "Harbour Fund II", listId: 3002, companyIds: [2002] },
      { id: 6003, name: SECRET_NAME, listId: 3001, companyIds: [2001] }
    ],
    notes: [
      { id: 5001, noteType: "plain", content: "Intro call follow-up", companyIds: [2001], personIds: [502] },
      { id: 5002, noteType: "plain", content: SECRET_NOTE, companyIds: [2001] }
    ],
    reminders: [
      { id: 7001, ownerId: 77, reminderType: "one-time", content: "Follow up with Northwind", dueDate: "2026-11-20", isCompleted: false },
      { id: 7002, ownerId: 77, reminderType: "one-time", content: SECRET_REMINDER, isCompleted: false }
    ],
    interactions: [],
    feedback: [],
    suggestions: [],
    tokens: [],
    nextId: 8000
  }
}

/** How the fake answers: its page size, a failure for one tool, unreadable text, the clock, and the calls it saw. */
export interface FakeOptions {
  /** Meetings per page, below what the caller asks. */
  readonly pageSize?: number | undefined
  /** Affinity's own failure text for one tool, thrown as a `Tool.Error` without a cause. */
  readonly fail?: { readonly tool: string; readonly message: string } | undefined
  /** `get_meetings` answers this text instead of a page. */
  readonly unreadable?: string | undefined
  /** `search_all_companies` answers this text instead of a page. */
  readonly unreadableCompanies?: string | undefined
  /** `get_current_user` answers this text instead of the whoami. */
  readonly unreadableUser?: string | undefined
  /** The clock: a meeting added after it does not exist yet. */
  readonly now?: number | undefined
  /** Every call, in order: the alias, the vendor tool, its input, and the request id the answer carried. */
  readonly calls?: { readonly alias: string; readonly tool: string; readonly input: Record<string, unknown>; readonly requestId: string }[] | undefined
  /** The server state each alias reports; `connected` by default. */
  readonly state?: "connected" | "pending" | "needs_auth" | "failed" | "disabled" | "missing" | undefined
  /** The meetings each alias answers, in Affinity's shape; the built-in invented sets by default. */
  readonly meetings?: Readonly<Record<string, readonly Record<string, unknown>[]>> | undefined
  /** The companies page `search_all_companies` answers, when a test needs its own set. */
  readonly companies?: readonly CompanyRecord[] | undefined
  /** The people `search_persons` answers, when a test needs its own page set. */
  readonly persons?: readonly PersonRecord[] | undefined
  /** The reminders `get_reminders` answers, when a test needs its own page set. */
  readonly reminders?: readonly ReminderRecord[] | undefined
  /** A custom whoami answer per alias, when a test needs exact ids, missing scopes or another grant shape. */
  readonly users?: Readonly<Partial<Record<"work" | "personal", unknown>>> | undefined
  /** Mutable CRM state to drive, when a test supplies its own fixture state instead of the seeded default. */
  readonly crm?: Record<"work" | "personal", SyntheticCrm> | undefined
  /** Answer one tool with a failure after its synthetic state change, to prove an uncertain commit is visible. */
  readonly failAfterEffect?: { readonly tool: string; readonly message: string } | undefined
}

/** Fresh mutable synthetic CRM state for the two aliases, usable by a programmatic provider fixture. */
export function createSyntheticCrmState(): Record<"work" | "personal", SyntheticCrm> {
  return { work: seedCrm("work"), personal: seedCrm("personal") }
}

/** One recorded call: the alias, the vendor tool, its input and the request id. */
export interface FakeCall {
  readonly alias: string
  readonly tool: string
  readonly input: Record<string, unknown>
  readonly requestId: string
}

/** What one provider call answered: the tool's result, as OpenCode's executor returns it. */
export interface FakeAnswer {
  readonly output: unknown
  readonly content?: readonly { readonly type: "text"; readonly text: string }[]
}

const MEETING_KEYS = /^(startTime|createdAt)(>=|<=|>|<)(\S+Z)$/

/** The meeting a filter's text keeps: Affinity's filter language, `a & b`, with disjuncts joined by ` | `. */
export function matcher(filter: unknown): (meeting: Record<string, unknown>) => boolean {
  const text = String(filter)
  const conditions = (text.includes(" | ") ? text.split(" | ").map((part) => /^\((.*)\)$/.exec(part)?.[1]) : [text]).map((part) =>
    part?.split(" & ").map((condition) => {
      const match = MEETING_KEYS.exec(condition)
      if (match === null || match[1] === undefined || match[2] === undefined || match[3] === undefined) {
        throw new ToolError({ message: `Invalid filter_expr: ${text}` })
      }
      return { field: match[1], op: match[2], bound: match[3] }
    })
  )
  if (conditions.some((clause) => clause === undefined)) {
    throw new ToolError({ message: `Invalid filter_expr: ${text}` })
  }
  const holds = (value: number, op: string, bound: number) => (op === ">=" ? value >= bound : op === "<=" ? value <= bound : op === ">" ? value > bound : value < bound)
  return (meeting) => conditions.some((clause) => clause?.every((match) => holds(Date.parse(String(meeting[match.field])), match.op, Date.parse(match.bound))) === true)
}

/** A get_meetings answer: matching meetings, newest first as Affinity may answer, paged by an opaque cursor. */
function meetingsAnswer(meetings: readonly Record<string, unknown>[], input: Record<string, unknown>, options: FakeOptions): string {
  const passes = matcher(input["filter_expr"])
  const clock = options.now ?? NOW
  const matching = meetings.filter((meeting) => Date.parse(String(meeting["createdAt"])) <= clock && passes(meeting))
  matching.sort((left, right) => Date.parse(String(right["startTime"])) - Date.parse(String(left["startTime"])))
  const size = Math.min(Number(input["limit"] ?? 100), options.pageSize ?? 100)
  const offset =
    input["cursor"] === undefined
      ? 0
      : Number(
          Buffer.from(String(input["cursor"]), "base64url")
            .toString("utf8")
            .replace(/^after:/, "")
        )
  const data = matching.slice(offset, offset + size)
  const next = offset + size < matching.length ? Buffer.from(`after:${offset + size}`).toString("base64url") : undefined
  return JSON.stringify({ data, pagination: { prevUrl: null, nextUrl: next === undefined ? null : `https://api.affinity.co/v2/meetings?cursor=${next}&limit=${size}` } })
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)
const asInt = (value: unknown): number | undefined => (typeof value === "number" && Number.isSafeInteger(value) ? value : undefined)
const asNumbers = (value: unknown): number[] => {
  if (Array.isArray(value)) return value.flatMap((entry) => (typeof entry === "number" && Number.isSafeInteger(entry) ? [entry] : []))
  if (typeof value === "number" && Number.isSafeInteger(value)) return [value]
  if (typeof value === "string" && /^[0-9]+$/.test(value)) return [Number(value)]
  return []
}
const termOf = (criteria: unknown): string | undefined => {
  if (typeof criteria === "string") return criteria.trim() || undefined
  if (!isRecord(criteria)) return undefined
  const search = criteria["search"]
  if (typeof search === "string") return search.trim() || undefined
  if (isRecord(search)) {
    const inner = search["term"]
    if (typeof inner === "string") return inner.trim() || undefined
  }
  for (const key of ["term", "query", "value"]) {
    const value = criteria[key]
    if (typeof value === "string") return value.trim() || undefined
  }
  return undefined
}
const pageOf = <T>(
  items: readonly T[],
  input: Record<string, unknown>,
  defaultLimit = 50
): { data: T[]; pagination: { prevUrl: null; nextUrl: string | null }; total_count: number } => {
  const limit = Math.max(1, Math.min(100, Number(input["limit"] ?? defaultLimit) || defaultLimit))
  const offset =
    input["cursor"] === undefined
      ? 0
      : Number(
          Buffer.from(String(input["cursor"]), "base64url")
            .toString("utf8")
            .replace(/^after:/, "")
        ) || 0
  const data = items.slice(offset, offset + limit).map((item) => structuredClone(item))
  const next = offset + data.length < items.length ? Buffer.from(`after:${offset + data.length}`).toString("base64url") : null
  return { data, pagination: { prevUrl: null, nextUrl: next === null ? null : `https://api.affinity.co/v2/synthetic?cursor=${next}` }, total_count: items.length }
}
const tokenPageOf = <T>(
  items: readonly T[],
  input: Record<string, unknown>,
  defaultSize = 50
): { data: T[]; pagination: { prevPageToken: null; nextPageToken: string | null }; total_count: number } => {
  const limit = Math.max(1, Math.min(100, Number(input["page_size"] ?? defaultSize) || defaultSize))
  const offset =
    input["page_token"] === undefined
      ? 0
      : Number(
          Buffer.from(String(input["page_token"]), "base64url")
            .toString("utf8")
            .replace(/^after:/, "")
        ) || 0
  const data = items.slice(offset, offset + limit).map((item) => structuredClone(item))
  const next = offset + data.length < items.length ? Buffer.from(`after:${offset + data.length}`).toString("base64url") : null
  return { data, pagination: { prevPageToken: null, nextPageToken: next }, total_count: items.length }
}
const companyMatches = (company: CompanyRecord, term: string | undefined) => {
  if (term === undefined) return true
  const needle = term.toLowerCase()
  return (company.name?.toLowerCase().includes(needle) ?? false) || (company.domain?.toLowerCase().includes(needle) ?? false)
}
const fieldsWithIds = (fields: readonly FieldRecord[]) => fields.map((field) => structuredClone(field))
const upsertMap = (upserts: unknown): Record<string, unknown> => {
  if (isRecord(upserts)) return structuredClone(upserts)
  if (!Array.isArray(upserts)) return {}
  const updated: Record<string, unknown> = {}
  for (const entry of upserts) {
    if (!isRecord(entry)) continue
    const key = entry["field_id"] ?? entry["fieldId"] ?? entry["id"]
    if (typeof key !== "string" && typeof key !== "number") continue
    if (Object.hasOwn(entry, "value")) updated[String(key)] = structuredClone(entry["value"])
    else if (Object.hasOwn(entry, "values")) updated[String(key)] = structuredClone(entry["values"])
    else if (Object.hasOwn(entry, "field_value")) updated[String(key)] = structuredClone(entry["field_value"])
  }
  return updated
}

/** The two servers and the tools the provider looks up; `crm` exposes each alias's synthetic state for assertions. */
export function fakeContext(options: FakeOptions = {}): {
  readonly ctx: ProviderContext
  readonly calls: FakeCall[]
  readonly crm: Record<"work" | "personal", SyntheticCrm>
} {
  const calls: FakeCall[] = []
  const aliases = ["work", "personal"] as const
  const meetings: Record<string, readonly Record<string, unknown>[]> = options.meetings ?? { work: WORK_MEETINGS, personal: PERSONAL_MEETINGS }
  const users: Record<string, unknown> = { work: options.users?.work ?? WORK_USER, personal: options.users?.personal ?? PERSONAL_USER }
  const crm = options.crm ?? createSyntheticCrmState()
  if (options.companies !== undefined) crm.work.companies.splice(0, crm.work.companies.length, ...options.companies.map((entry) => ({ ...entry })))
  if (options.persons !== undefined) crm.work.persons.splice(0, crm.work.persons.length, ...options.persons.map((entry) => ({ ...entry })))
  if (options.reminders !== undefined) crm.work.reminders.splice(0, crm.work.reminders.length, ...options.reminders.map((entry) => ({ ...entry })))
  let requests = 0
  const next = (state: SyntheticCrm) => state.nextId++

  const hasOwnInput = (input: Record<string, unknown>, key: string): boolean => Object.hasOwn(input, key)
  function fail(message: string, requestId: string): never {
    throw new ToolError({ message: `${message} (request ${requestId})` })
  }
  const positiveIdOrZero = (value: unknown, what: string, requestId: string): number => {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) fail(`${what} must be a non-negative integer`, requestId)
    return value as number
  }
  const positiveId = (value: unknown, what: string, requestId: string): number => {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) fail(`${what} must be a positive integer`, requestId)
    return value as number
  }
  const positiveIds = (value: unknown, what: string, requestId: string): number[] => {
    if (!Array.isArray(value) || value.length === 0) fail(`${what} must be a non-empty array of positive integers`, requestId)
    return (value as unknown[]).map((entry, index) => positiveId(entry, `${what}[${index}]`, requestId))
  }
  const stringList = (value: unknown, what: string, requestId: string): string[] => {
    if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) fail(`${what} must be an array of strings`, requestId)
    return [...(value as string[])]
  }
  const cloneFields = (value: unknown, what: string, requestId: string): FieldValueInput[] | undefined => {
    if (value === undefined || value === null) return undefined
    if (!Array.isArray(value)) fail(`${what} must be an array`, requestId)
    return structuredClone(value as FieldValueInput[])
  }
  const entityExists = (state: SyntheticCrm, entityType: number, entityId: number): boolean => {
    if (entityType === 0) return state.persons.some((entry) => entry.id === entityId)
    if (entityType === 1) return state.companies.some((entry) => entry.id === entityId)
    if (entityType === 8) return state.opportunities.some((entry) => entry.id === entityId)
    return false
  }
  const requireEntity = (state: SyntheticCrm, entityType: number, entityId: number, requestId: string): void => {
    if (![0, 1, 8].includes(entityType)) fail(`entity_type must be 0, 1 or 8`, requestId)
    if (!entityExists(state, entityType, entityId)) fail(`Affinity has no entity ${entityId} of type ${entityType}`, requestId)
  }
  const requirePerson = (state: SyntheticCrm, id: number, requestId: string): PersonRecord => {
    const found = state.persons.find((entry) => entry.id === id)
    if (found === undefined) fail(`Affinity has no person ${id}`, requestId)
    return found as PersonRecord
  }
  const requireCompany = (state: SyntheticCrm, id: number, requestId: string): CompanyRecord => {
    const found = state.companies.find((entry) => entry.id === id)
    if (found === undefined) fail(`Affinity has no company ${id}`, requestId)
    return found as CompanyRecord
  }
  const requireOpportunity = (state: SyntheticCrm, id: number, requestId: string): OpportunityRecord => {
    const found = state.opportunities.find((entry) => entry.id === id)
    if (found === undefined) fail(`Affinity has no opportunity ${id}`, requestId)
    return found as OpportunityRecord
  }
  const requireNote = (state: SyntheticCrm, id: number, requestId: string): NoteRecord => {
    const found = state.notes.find((entry) => entry.id === id)
    if (found === undefined) fail(`Affinity has no note ${id}`, requestId)
    return found as NoteRecord
  }
  const requireReminder = (state: SyntheticCrm, id: number, requestId: string): ReminderRecord => {
    const found = state.reminders.find((entry) => entry.id === id)
    if (found === undefined) fail(`Affinity has no reminder ${id}`, requestId)
    return found as ReminderRecord
  }

  const companyById = (state: SyntheticCrm, id: number, requestId: string) => {
    const company = state.companies.find((entry) => entry.id === id)
    if (company === undefined) throw new ToolError({ message: `Affinity has no company ${id} (request ${requestId})` })
    return company
  }
  const listById = (state: SyntheticCrm, id: number, requestId: string) => {
    const list = state.lists.find((entry) => entry.id === id)
    if (list === undefined) throw new ToolError({ message: `Affinity has no list ${id} (request ${requestId})` })
    return list
  }
  const fieldIn = (state: SyntheticCrm, listId: number | undefined, entityType: unknown, fieldId: string | number, requestId: string): FieldRecord | undefined => {
    if (listId !== undefined) {
      const list = listById(state, listId, requestId)
      return list.fields.find((field) => field.id === fieldId)
    }
    const key = String(entityType ?? 1)
    return (state.entityFields[key] ?? []).find((field) => field.id === fieldId)
  }

  const listEntryById = (state: SyntheticCrm, listId: number, id: number, requestId: string) => {
    listById(state, listId, requestId)
    const entry = state.listEntries.find((item) => item.listId === listId && item.id === id)
    if (entry === undefined) throw new ToolError({ message: `Affinity has no list entry ${id} in list ${listId} (request ${requestId})` })
    return entry
  }

  const answerOf = (alias: "work" | "personal", tool: string, input: Record<string, unknown>, requestId: string): unknown => {
    const state = crm[alias]
    if (tool === "get_current_user") return options.unreadableUser ?? users[alias]
    if (tool === "get_meetings") return options.unreadable ?? meetingsAnswer(meetings[alias] ?? [], input, options)
    if (tool === "search_all_companies") {
      if (options.unreadableCompanies !== undefined) return options.unreadableCompanies
      const term = termOf(input["search_criteria"])
      return pageOf(
        state.companies.filter((company) => companyMatches(company, term)),
        input,
        50
      )
    }
    if (tool === "search_companies_top_matches") {
      const term = termOf(input["search_criteria"]) ?? (typeof input["query"] === "string" ? input["query"].trim() : undefined)
      const listIds = asNumbers(input["list_ids"])
      let found = state.companies.filter((company) => companyMatches(company, term))
      if (listIds.length > 0) {
        const allowed = new Set(state.listEntries.filter((entry) => listIds.includes(entry.listId)).map((entry) => entry.entityId))
        found = found.filter((company) => allowed.has(company.id))
      }
      return { ...pageOf(found, input, 5), top_matches: found.slice(0, Number(input["limit"] ?? 5)).map((company) => structuredClone(company)) }
    }
    if (tool === "get_company_info") {
      const id = asInt(input["company_id"])
      if (id === undefined) throw new ToolError({ message: `get_company_info needs company_id (request ${requestId})` })
      const company = companyById(state, id, requestId)
      const fields = input["field_types"] === undefined && input["field_ids"] === undefined ? undefined : fieldsWithIds(state.entityFields["1"] ?? [])
      return { data: { ...structuredClone(company), ...(fields === undefined ? {} : { fields }) } }
    }
    if (tool === "get_company_list_entries") {
      const id = asInt(input["company_id"])
      if (id === undefined) throw new ToolError({ message: `get_company_list_entries needs company_id (request ${requestId})` })
      companyById(state, id, requestId)
      const entries = state.listEntries.filter((entry) => entry.entityType === 1 && entry.entityId === id)
      return pageOf(entries, input, 100)
    }
    if (tool === "get_lists") {
      const term = termOf(input["term"]) ?? (typeof input["term"] === "string" ? input["term"].trim() : undefined)
      const lists = state.lists.filter((list) => term === undefined || list.name.toLowerCase().includes(term.toLowerCase()))
      return pageOf(
        lists.map((list) => ({ id: list.id, name: list.name, entityType: list.entityType, isPublic: list.isPublic })),
        input,
        100
      )
    }
    if (tool === "get_list_info") {
      const id = asInt(input["list_id"])
      if (id === undefined) throw new ToolError({ message: `get_list_info needs list_id (request ${requestId})` })
      const list = listById(state, id, requestId)
      return { data: { id: list.id, name: list.name, entityType: list.entityType, isPublic: list.isPublic } }
    }
    if (tool === "get_list_fields") {
      const id = asInt(input["list_id"])
      if (id === undefined) throw new ToolError({ message: `get_list_fields needs list_id (request ${requestId})` })
      const list = listById(state, id, requestId)
      const filter = typeof input["filter"] === "string" ? input["filter"].toLowerCase() : undefined
      const fields = list.fields.filter((field) => filter === undefined || field.name.toLowerCase().includes(filter))
      return pageOf(fields, input, 100)
    }
    if (tool === "get_entity_fields") {
      const key = String(input["entity_type"] ?? "1")
      const fields = state.entityFields[key] ?? []
      const filter = typeof input["filter"] === "string" ? input["filter"].toLowerCase() : undefined
      return pageOf(
        fields.filter((field) => filter === undefined || field.name.toLowerCase().includes(filter)),
        input,
        100
      )
    }
    if (tool === "get_list_field_dropdown_options") {
      const listId = asInt(input["list_id"])
      const fieldId = input["field_id"]
      if (listId === undefined || (typeof fieldId !== "string" && typeof fieldId !== "number"))
        throw new ToolError({ message: `get_list_field_dropdown_options needs list_id and field_id (request ${requestId})` })
      const field = fieldIn(state, listId, 1, fieldId, requestId)
      if (field === undefined) throw new ToolError({ message: `Affinity has no field ${String(fieldId)} in list ${listId} (request ${requestId})` })
      return pageOf(field.dropdownOptions ?? [], input, 100)
    }
    if (tool === "get_entity_field_dropdown_options") {
      const fieldId = input["field_id"]
      if (typeof fieldId !== "string" && typeof fieldId !== "number") throw new ToolError({ message: `get_entity_field_dropdown_options needs field_id (request ${requestId})` })
      const field = fieldIn(state, undefined, input["entity_type"], fieldId, requestId)
      if (field === undefined) throw new ToolError({ message: `Affinity has no entity field ${String(fieldId)} (request ${requestId})` })
      return pageOf(field.dropdownOptions ?? [], input, 100)
    }
    if (tool === "search_list_entries" || tool === "get_single_list_entry") {
      const listId = asInt(input["list_id"])
      if (listId === undefined) throw new ToolError({ message: `${tool} needs list_id (request ${requestId})` })
      listById(state, listId, requestId)
      if (tool === "get_single_list_entry") {
        const id = asInt(input["list_entry_id"])
        if (id === undefined) throw new ToolError({ message: `get_single_list_entry needs list_entry_id (request ${requestId})` })
        return { data: structuredClone(listEntryById(state, listId, id, requestId)) }
      }
      const term = termOf(input["search_criteria"])
      const entries = state.listEntries.filter((entry) => {
        if (entry.listId !== listId) return false
        if (term === undefined) return true
        const company = state.companies.find((item) => item.id === entry.entityId)
        const haystack = `${company?.name ?? ""} ${company?.domain ?? ""} ${JSON.stringify(entry.fields)}`.toLowerCase()
        return haystack.includes(term.toLowerCase())
      })
      return pageOf(entries, input, 100)
    }
    if (tool === "get_users") {
      const term = termOf(input["term"]) ?? (typeof input["term"] === "string" ? input["term"].trim() : undefined)
      const usersList = state.persons.filter((person) => term === undefined || `${person.firstName ?? ""} ${person.lastName ?? ""}`.toLowerCase().includes(term.toLowerCase()))
      return pageOf(usersList, input, 100)
    }
    if (tool === "search_persons") {
      const term = termOf(input["search_criteria"])
      const persons = state.persons
        .filter((person) => term === undefined || `${person.firstName ?? ""} ${person.lastName ?? ""} ${person.emails?.[0] ?? ""}`.toLowerCase().includes(term.toLowerCase()))
        .map((person) => ({
          id: person.id,
          firstName: person.firstName,
          lastName: person.lastName,
          primaryEmailAddress: person.emails?.[0],
          emails: person.emails ?? []
        }))
      return pageOf(persons, input, 50)
    }
    if (tool === "search_opportunities") {
      const term = termOf(input["term"]) ?? (typeof input["term"] === "string" ? input["term"].trim() : undefined)
      const opportunities = state.opportunities.filter((opportunity) => term === undefined || (opportunity.name ?? "").toLowerCase().includes(term.toLowerCase()))
      return tokenPageOf(opportunities, input, 50)
    }
    if (tool === "get_reminders") {
      return tokenPageOf(state.reminders, input, 50)
    }
    if (tool === "query_notes") {
      return pageOf(state.notes, input, 50)
    }
    if (tool === "create_list") {
      const name = typeof input["name"] === "string" ? input["name"] : fail("create_list needs name", requestId)
      const entityType =
        typeof input["entity_type"] === "number" && Number.isSafeInteger(input["entity_type"]) ? input["entity_type"] : fail("create_list needs an integer entity_type", requestId)
      if (![0, 1, 8].includes(entityType)) fail("create_list entity_type must be 0, 1 or 8", requestId)
      const list: ListRecord = { id: next(state), name, entityType, isPublic: input["is_public"] === true, fields: [] }
      state.lists.push(list)
      return { data: { id: list.id, name: list.name, entityType: list.entityType, isPublic: list.isPublic } }
    }
    if (tool === "create_list_entry") {
      const listId = positiveId(input["list_id"], "create_list_entry.list_id", requestId)
      const entityId = positiveId(input["entity_id"], "create_list_entry.entity_id", requestId)
      const list = listById(state, listId, requestId)
      requireEntity(state, list.entityType, entityId, requestId)
      const existing = state.listEntries.find((entry) => entry.listId === listId && entry.entityId === entityId)
      if (existing !== undefined) return { data: structuredClone(existing) }
      const entry: ListEntryRecord = { id: next(state), listId, entityId, entityType: list.entityType, fields: {} }
      state.listEntries.push(entry)
      return { data: structuredClone(entry) }
    }
    if (tool === "delete_list_entries") {
      const listId = positiveId(input["list_id"], "delete_list_entries.list_id", requestId)
      const ids = positiveIds(input["list_entry_ids"], "delete_list_entries.list_entry_ids", requestId)
      const uniqueIds = new Set(ids)
      const list = listById(state, listId, requestId)
      for (const id of uniqueIds)
        if (!state.listEntries.some((entry) => entry.listId === listId && entry.id === id)) fail(`Affinity has no list entry ${id} in list ${listId}`, requestId)
      const matched = state.listEntries.filter((entry) => entry.listId === listId && uniqueIds.has(entry.id))
      if (input["confirm"] === false) {
        return {
          warning: `Removes ${matched.length} entries from ${list.name}.`,
          entries_preview: matched.map((entry) => ({ id: entry.id })),
          total: matched.length,
          list_name: list.name
        }
      }
      const deleted = matched.map((entry) => entry.id)
      const remaining = state.listEntries.filter((entry) => !(entry.listId === listId && uniqueIds.has(entry.id)))
      state.listEntries.splice(0, state.listEntries.length, ...remaining)
      return { deleted: true, deleted_ids: deleted, deleted_count: deleted.length }
    }
    if (tool === "upsert_list_entry_field_values") {
      const listId = positiveId(input["list_id"], "upsert_list_entry_field_values.list_id", requestId)
      const entryId = positiveId(input["list_entry_id"], "upsert_list_entry_field_values.list_entry_id", requestId)
      const list = listById(state, listId, requestId)
      const entry = listEntryById(state, listId, entryId, requestId)
      const upserts = input["upserts"]
      if (!Array.isArray(upserts) || upserts.length === 0) fail("upsert_list_entry_field_values.upserts must be a non-empty array", requestId)
      for (const entryInput of upserts as unknown[]) {
        if (!isRecord(entryInput)) fail("upsert_list_entry_field_values.upserts entries must be objects", requestId)
        const held = entryInput as Record<string, unknown>
        for (const key of Object.keys(held)) if (key !== "field_id" && key !== "value") fail(`upsert_list_entry_field_values.upserts has undeclared ${key}`, requestId)
        if (typeof held["field_id"] !== "string" || !Object.hasOwn(held, "value")) fail("upsert_list_entry_field_values.upserts needs field_id and value", requestId)
        if (!list.fields.some((field) => field.id === held["field_id"])) fail(`Affinity has no field ${String(held["field_id"])} in list ${listId}`, requestId)
      }
      Object.assign(entry.fields, upsertMap(upserts))
      return { data: structuredClone(entry) }
    }
    if (tool === "upsert_entity_field_values") {
      const entityType = positiveIdOrZero(input["entity_type"], "upsert_entity_field_values.entity_type", requestId)
      if (![0, 1, 8].includes(entityType)) fail("upsert_entity_field_values entity_type must be 0, 1 or 8", requestId)
      const entityId = positiveId(input["entity_id"], "upsert_entity_field_values.entity_id", requestId)
      const stateKey = String(entityType)
      if (state.entityFields[stateKey] === undefined) fail(`Affinity has no entity fields for type ${entityType}`, requestId)
      const record =
        entityType === 1
          ? state.companies.find((item) => item.id === entityId)
          : entityType === 0
            ? state.persons.find((item) => item.id === entityId)
            : state.opportunities.find((item) => item.id === entityId)
      if (record === undefined) fail(`Affinity has no entity ${entityId} of type ${entityType}`, requestId)
      const upserts = input["upserts"]
      if (!Array.isArray(upserts) || upserts.length === 0) fail("upsert_entity_field_values.upserts must be a non-empty array", requestId)
      for (const entryInput of upserts as unknown[]) {
        if (!isRecord(entryInput)) fail("upsert_entity_field_values.upserts entries must be objects", requestId)
        const held = entryInput as Record<string, unknown>
        for (const key of Object.keys(held)) if (key !== "field_id" && key !== "value") fail(`upsert_entity_field_values.upserts has undeclared ${key}`, requestId)
        if (typeof held["field_id"] !== "string" || !Object.hasOwn(held, "value")) fail("upsert_entity_field_values.upserts needs field_id and value", requestId)
        if (!(state.entityFields[stateKey] ?? []).some((field) => field.id === held["field_id"]))
          fail(`Affinity has no entity field ${String(held["field_id"])} for type ${entityType}`, requestId)
      }
      Object.assign(record as unknown as Record<string, unknown>, {
        fieldValues: { ...((record as { fieldValues?: Record<string, unknown> }).fieldValues ?? {}), ...upsertMap(upserts) }
      })
      return { data: { entity_type: stateKey, entity_id: entityId, field_values: upsertMap(upserts) } }
    }
    if (tool === "create_company") {
      const name = typeof input["name"] === "string" ? input["name"] : fail("create_company needs name", requestId)
      const personIds = input["person_ids"] === undefined || input["person_ids"] === null ? undefined : positiveIds(input["person_ids"], "create_company.person_ids", requestId)
      for (const id of personIds ?? []) requirePerson(state, id, requestId)
      const fields = cloneFields(input["fields"], "create_company.fields", requestId)
      const company: CompanyRecord = {
        id: next(state),
        name,
        ...(typeof input["domain"] === "string" ? { domain: input["domain"] } : {}),
        ...(personIds === undefined ? {} : { personIds }),
        ...(fields === undefined ? {} : { fields })
      }
      state.companies.push(company)
      return { data: structuredClone(company) }
    }
    if (tool === "update_company") {
      const id = positiveId(input["company_id"], "update_company.company_id", requestId)
      const company = companyById(state, id, requestId)
      const personIdsInput = input["person_ids"]
      let personIds: number[] | undefined
      if (personIdsInput !== undefined && personIdsInput !== null) {
        personIds = positiveIds(personIdsInput, "update_company.person_ids", requestId)
        for (const personId of personIds) requirePerson(state, personId, requestId)
      }
      const updated: CompanyRecord = {
        ...structuredClone(company),
        ...(typeof input["name"] === "string" ? { name: input["name"] } : {}),
        ...(typeof input["domain"] === "string" ? { domain: input["domain"] } : {}),
        ...(personIds === undefined ? {} : { personIds: [...personIds] })
      }
      state.companies.splice(state.companies.indexOf(company), 1, updated)
      return { data: structuredClone(updated) }
    }
    if (tool === "delete_company") {
      const ids = positiveIds(input["company_ids"], "delete_company.company_ids", requestId)
      const uniqueIds = new Set(ids)
      for (const id of uniqueIds) requireCompany(state, id, requestId)
      const matched = state.companies.filter((company) => uniqueIds.has(company.id))
      if (input["confirm"] === false) {
        const listEntries = state.listEntries.filter((entry) => entry.entityType === 1 && uniqueIds.has(entry.entityId)).length
        return {
          warning: `Deletes ${matched.length} companies permanently.`,
          companies_preview: matched.map((company) => ({ id: company.id, name: company.name ?? String(company.id) })),
          total: matched.length,
          related_totals: { list_entries: listEntries, partial: false }
        }
      }
      const deleted = matched.map((company) => company.id)
      const remaining = state.companies.filter((company) => !uniqueIds.has(company.id))
      state.companies.splice(0, state.companies.length, ...remaining)
      return { deleted: true, deleted_ids: deleted, deleted_count: deleted.length }
    }
    if (tool === "merge_companies") {
      const primaryId = positiveId(input["primary_company_id"], "merge_companies.primary_company_id", requestId)
      const duplicateId = positiveId(input["duplicate_company_id"], "merge_companies.duplicate_company_id", requestId)
      if (primaryId === duplicateId) fail("merge_companies needs two different companies", requestId)
      const primary = companyById(state, primaryId, requestId)
      const duplicate = companyById(state, duplicateId, requestId)
      if (input["confirm"] === false) {
        return {
          primary_company: { id: primary.id, name: primary.name ?? String(primary.id) },
          duplicate_company: { id: duplicate.id, name: duplicate.name ?? String(duplicate.id) },
          outcome: "local",
          warning: `Merges company ${duplicate.id} into ${primary.id}.`
        }
      }
      const mergedPrimary: CompanyRecord = { ...structuredClone(primary), mergedIds: [...new Set([...(primary.mergedIds ?? []), duplicateId])] }
      state.companies.splice(
        0,
        state.companies.length,
        ...state.companies.filter((company) => company.id !== duplicateId).map((company) => (company.id === primaryId ? mergedPrimary : company))
      )
      state.listEntries.splice(0, state.listEntries.length, ...state.listEntries.map((entry) => (entry.entityId === duplicateId ? { ...entry, entityId: primary.id } : entry)))
      const { mergedIds: _mergedIds, ...publicPrimary } = structuredClone(mergedPrimary)
      void _mergedIds
      return { data: { ...publicPrimary, merged: [duplicateId] } }
    }
    if (tool === "create_field" || tool === "update_field" || tool === "delete_field") {
      if (tool === "create_field") {
        const name = typeof input["name"] === "string" ? input["name"] : fail("create_field needs name", requestId)
        const valueType = typeof input["value_type"] === "string" && input["value_type"].trim() !== "" ? input["value_type"] : fail("create_field needs value_type", requestId)
        const entityType =
          typeof input["entity_type"] === "number" && Number.isSafeInteger(input["entity_type"]) ? input["entity_type"] : fail("create_field needs integer entity_type", requestId)
        const listId = input["list_id"] === undefined || input["list_id"] === null ? undefined : positiveId(input["list_id"], "create_field.list_id", requestId)
        const list = listId === undefined ? undefined : listById(state, listId, requestId)
        if (list === undefined && ![0, 1, 8].includes(entityType)) fail("create_field entity_type must be 0, 1 or 8", requestId)
        const field: FieldRecord = {
          id: `field-${next(state)}`,
          name,
          valueType,
          allowsMultiple: input["allows_multiple"] === true,
          isRequired: input["is_required"] === true,
          ...(typeof input["description"] === "string" ? { description: input["description"] } : {})
        }
        if (list !== undefined) list.fields.push(field)
        else {
          const key = String(entityType)
          state.entityFields[key] ??= []
          state.entityFields[key].push(field)
        }
        return { data: structuredClone(field) }
      }
      const fieldId = input["field_id"]
      if (typeof fieldId !== "string" && typeof fieldId !== "number") fail(`${tool} needs field_id`, requestId)
      const listId = input["list_id"] === undefined || input["list_id"] === null ? undefined : positiveId(input["list_id"], `${tool}.list_id`, requestId)
      let collection: FieldRecord[]
      if (listId !== undefined) collection = listById(state, listId, requestId).fields
      else {
        const key = Object.keys(state.entityFields).find((id) => (state.entityFields[id] ?? []).some((field) => field.id === String(fieldId)))
        const fields = key === undefined ? undefined : state.entityFields[key]
        if (fields === undefined) fail(`Affinity has no field ${String(fieldId)}`, requestId)
        collection = fields
      }
      const field = collection.find((item) => item.id === String(fieldId))
      if (field === undefined) fail(`Affinity has no field ${String(fieldId)}`, requestId)
      if (tool === "update_field") {
        const updated: FieldRecord = {
          ...field,
          ...(typeof input["name"] === "string" ? { name: input["name"] } : {}),
          ...(typeof input["description"] === "string" ? { description: input["description"] } : input["clear_description"] === true ? { description: "" } : {}),
          ...(typeof input["is_required"] === "boolean" ? { isRequired: input["is_required"] } : {})
        }
        collection.splice(collection.indexOf(field), 1, updated)
        return { data: structuredClone(updated) }
      }
      if (input["confirm"] === false) {
        return {
          warning: `Deletes field ${field.name} and all its values.`,
          field: { id: String(fieldId), name: field.name },
          records_with_values: null
        }
      }
      const fieldKey = String(fieldId)
      const filtered = collection.filter((item) => item.id !== fieldKey)
      collection.splice(0, collection.length, ...filtered)
      for (const entry of state.listEntries) {
        if (Object.hasOwn(entry.fields, fieldKey)) delete entry.fields[fieldKey]
      }
      for (const record of [...state.companies, ...state.persons, ...state.opportunities]) {
        const held = record as unknown as Record<string, unknown>
        if (!isRecord(held.fieldValues) || !Object.hasOwn(held.fieldValues, fieldKey)) continue
        const values = { ...held.fieldValues }
        delete values[fieldKey]
        if (Object.keys(values).length === 0) delete held.fieldValues
        else held.fieldValues = values
      }
      return { deleted: true, field_id: fieldKey }
    }
    if (tool === "create_list_field_dropdown_option" || tool === "update_list_field_dropdown_option" || tool === "delete_list_field_dropdown_option") {
      const listId = positiveId(input["list_id"], `${tool}.list_id`, requestId)
      const fieldId = input["field_id"]
      if (typeof fieldId !== "string" && typeof fieldId !== "number") fail(`${tool} needs field_id`, requestId)
      const field = fieldIn(state, listId, 1, fieldId, requestId)
      if (field === undefined) fail(`Affinity has no field ${String(fieldId)} in list ${listId}`, requestId)
      const options = field.dropdownOptions ?? []
      const publicOption = (option: DropdownOption) => ({
        id: option.id,
        text: option.text,
        ...(option.rank === undefined ? {} : { rank: option.rank }),
        ...(option.color === undefined ? {} : { color: option.color }),
        ...(option.statusCategory === undefined ? {} : { statusCategory: option.statusCategory })
      })
      if (tool === "create_list_field_dropdown_option") {
        const option: DropdownOption = {
          id: next(state),
          text: typeof input["text"] === "string" ? input["text"] : fail("create_list_field_dropdown_option needs text", requestId),
          ...(typeof input["option_type"] === "string" ? { optionType: input["option_type"] } : {}),
          ...(typeof input["rank"] === "number" ? { rank: input["rank"] } : {}),
          ...(typeof input["color"] === "string" ? { color: input["color"] } : {}),
          ...(typeof input["status_category"] === "string" ? { statusCategory: input["status_category"] } : {}),
          ...(input["win_rate"] !== undefined && input["win_rate"] !== null && typeof input["win_rate"] === "number" ? { winRate: input["win_rate"] } : {})
        }
        options.push(option)
        Object.assign(field, { dropdownOptions: options })
        return { data: publicOption(option) }
      }
      const optionId = positiveId(input["dropdown_option_id"], `${tool}.dropdown_option_id`, requestId)
      const option = options.find((item) => item.id === optionId)
      if (option === undefined) fail(`Affinity has no dropdown option ${optionId}`, requestId)
      if (tool === "delete_list_field_dropdown_option") {
        if (input["confirm"] === false) {
          const records = state.listEntries.filter((entry) => {
            if (entry.listId !== listId) return false
            const value = entry.fields[String(fieldId)]
            return Array.isArray(value) ? value.includes(optionId) : value === optionId
          }).length
          return {
            warning: `Deletes dropdown option ${optionId} from ${field.name}.`,
            dropdown_option: { id: optionId, text: option.text },
            records_with_option: records
          }
        }
        const remaining = options.filter((item) => item.id !== optionId)
        Object.assign(field, { dropdownOptions: remaining })
        return { deleted: true, dropdown_option_id: optionId }
      }
      const updated: DropdownOption = {
        ...option,
        ...(typeof input["text"] === "string" ? { text: input["text"] } : {}),
        ...(typeof input["rank"] === "number" ? { rank: input["rank"] } : {}),
        ...(typeof input["color"] === "string" ? { color: input["color"] } : {}),
        ...(typeof input["status_category"] === "string" ? { statusCategory: input["status_category"] } : {}),
        ...(input["win_rate"] !== undefined && input["win_rate"] !== null && typeof input["win_rate"] === "number" ? { winRate: input["win_rate"] } : {})
      }
      options.splice(options.indexOf(option), 1, updated)
      Object.assign(field, { dropdownOptions: options })
      return { data: publicOption(updated) }
    }
    if (tool === "create_person" || tool === "update_person" || tool === "delete_person" || tool === "merge_persons") {
      if (tool === "create_person") {
        const emails = stringList(input["emails"], "create_person.emails", requestId)
        const companyIds =
          input["company_ids"] === undefined || input["company_ids"] === null ? undefined : positiveIds(input["company_ids"], "create_person.company_ids", requestId)
        for (const id of companyIds ?? []) requireCompany(state, id, requestId)
        const fields = cloneFields(input["fields"], "create_person.fields", requestId)
        const record: PersonRecord = {
          id: next(state),
          ...(typeof input["first_name"] === "string" ? { firstName: input["first_name"] } : {}),
          ...(typeof input["last_name"] === "string" ? { lastName: input["last_name"] } : {}),
          emails,
          ...(companyIds === undefined ? {} : { companyIds }),
          ...(fields === undefined ? {} : { fields })
        }
        state.persons.push(record)
        return {
          data: {
            id: record.id,
            ...(record.firstName === undefined ? {} : { firstName: record.firstName }),
            ...(record.lastName === undefined ? {} : { lastName: record.lastName })
          }
        }
      }
      if (tool === "delete_person") {
        const ids = positiveIds(input["person_ids"], "delete_person.person_ids", requestId)
        const uniqueIds = new Set(ids)
        for (const id of uniqueIds) requirePerson(state, id, requestId)
        const matched = state.persons.filter((item) => uniqueIds.has(item.id))
        if (input["confirm"] === false) {
          return {
            warning: `Deletes ${matched.length} people permanently.`,
            persons_preview: matched.map((item) => ({ id: item.id, name: [item.firstName, item.lastName].filter(Boolean).join(" ") || String(item.id) })),
            total: matched.length,
            related_totals: { list_entries: 0, partial: false }
          }
        }
        const deleted = matched.map((item) => item.id)
        state.persons.splice(0, state.persons.length, ...state.persons.filter((item) => !uniqueIds.has(item.id)))
        return { deleted: true, deleted_ids: deleted }
      }
      if (tool === "merge_persons") {
        const primaryId = positiveId(input["primary_person_id"], "merge_persons.primary_person_id", requestId)
        const duplicateId = positiveId(input["duplicate_person_id"], "merge_persons.duplicate_person_id", requestId)
        if (primaryId === duplicateId) fail("merge_persons needs two different people", requestId)
        const primary = requirePerson(state, primaryId, requestId)
        const duplicate = requirePerson(state, duplicateId, requestId)
        if (input["confirm"] === false) {
          return {
            primary_person: { id: primaryId, name: [primary.firstName, primary.lastName].filter(Boolean).join(" ") || String(primaryId) },
            duplicate_person: { id: duplicateId, name: [duplicate.firstName, duplicate.lastName].filter(Boolean).join(" ") || String(duplicateId) },
            warning: `Merges person ${duplicateId} into ${primaryId}.`,
            confirmation_required: true
          }
        }
        const mergedPrimary: PersonRecord = {
          ...structuredClone(primary),
          emails: [...new Set([...(primary.emails ?? []), ...(duplicate.emails ?? [])])],
          ...(primary.companyIds === undefined && duplicate.companyIds === undefined
            ? {}
            : { companyIds: [...new Set([...(primary.companyIds ?? []), ...(duplicate.companyIds ?? [])])] }),
          mergedIds: [...new Set([...(primary.mergedIds ?? []), duplicateId])]
        }
        state.persons.splice(0, state.persons.length, ...state.persons.filter((item) => item.id !== duplicateId).map((item) => (item.id === primaryId ? mergedPrimary : item)))
        state.notes.splice(
          0,
          state.notes.length,
          ...state.notes.map((note) =>
            note.personIds === undefined ? note : { ...note, personIds: [...new Set(note.personIds.map((id) => (id === duplicateId ? primaryId : id)))] }
          )
        )
        state.listEntries.splice(
          0,
          state.listEntries.length,
          ...state.listEntries.map((entry) => (entry.entityType === 0 && entry.entityId === duplicateId ? { ...entry, entityId: primaryId } : entry))
        )
        return { data: { id: primaryId, merged: [duplicateId] } }
      }
      const id = positiveId(input["person_id"], "update_person.person_id", requestId)
      const personRecord = requirePerson(state, id, requestId)
      const updated: PersonRecord = {
        ...structuredClone(personRecord),
        ...(typeof input["first_name"] === "string" ? { firstName: input["first_name"] } : {}),
        ...(typeof input["last_name"] === "string" ? { lastName: input["last_name"] } : {})
      }
      const mutable = updated as unknown as Record<string, unknown>
      if (hasOwnInput(input, "emails")) {
        if (input["emails"] === null) delete mutable["emails"]
        else updated.emails = stringList(input["emails"], "update_person.emails", requestId)
      }
      if (hasOwnInput(input, "company_ids")) {
        if (input["company_ids"] === null) delete mutable["companyIds"]
        else {
          const companyIds = positiveIds(input["company_ids"], "update_person.company_ids", requestId)
          for (const companyId of companyIds) requireCompany(state, companyId, requestId)
          updated.companyIds = companyIds
        }
      }
      state.persons.splice(state.persons.indexOf(personRecord), 1, updated)
      return { data: structuredClone(updated) }
    }
    if (tool === "create_opportunity" || tool === "update_opportunity" || tool === "delete_opportunity") {
      if (tool === "create_opportunity") {
        const name = typeof input["name"] === "string" ? input["name"] : fail("create_opportunity needs name", requestId)
        const listId = positiveId(input["list_id"], "create_opportunity.list_id", requestId)
        listById(state, listId, requestId)
        const companyIds =
          input["company_ids"] === undefined || input["company_ids"] === null ? undefined : positiveIds(input["company_ids"], "create_opportunity.company_ids", requestId)
        for (const id of companyIds ?? []) requireCompany(state, id, requestId)
        const personIds =
          input["person_ids"] === undefined || input["person_ids"] === null ? undefined : positiveIds(input["person_ids"], "create_opportunity.person_ids", requestId)
        for (const id of personIds ?? []) requirePerson(state, id, requestId)
        const fields = cloneFields(input["fields"], "create_opportunity.fields", requestId)
        const record: OpportunityRecord = {
          id: next(state),
          name,
          listId,
          ...(companyIds === undefined ? {} : { companyIds }),
          ...(personIds === undefined ? {} : { personIds }),
          ...(hasOwnInput(input, "restricted") && typeof input["restricted"] === "boolean" ? { restricted: input["restricted"] } : {}),
          ...(fields === undefined ? {} : { fields })
        }
        state.opportunities.push(record)
        return { data: { id: record.id, name: record.name, listId: record.listId } }
      }
      if (tool === "delete_opportunity") {
        const ids = positiveIds(input["opportunity_ids"], "delete_opportunity.opportunity_ids", requestId)
        const uniqueIds = new Set(ids)
        for (const id of uniqueIds) requireOpportunity(state, id, requestId)
        const matched = state.opportunities.filter((item) => uniqueIds.has(item.id))
        if (input["confirm"] === false) {
          return {
            warning: `Deletes ${matched.length} opportunities permanently.`,
            opportunities_preview: matched.map((item) => ({ id: item.id, name: item.name ?? String(item.id) })),
            total: matched.length
          }
        }
        state.opportunities.splice(0, state.opportunities.length, ...state.opportunities.filter((item) => !uniqueIds.has(item.id)))
        return { deleted: true, deleted_ids: matched.map((item) => item.id) }
      }
      const id = positiveId(input["opportunity_id"], "update_opportunity.opportunity_id", requestId)
      const record = requireOpportunity(state, id, requestId)
      const updated: OpportunityRecord = { ...structuredClone(record), ...(typeof input["name"] === "string" ? { name: input["name"] } : {}) }
      const mutable = updated as unknown as Record<string, unknown>
      if (hasOwnInput(input, "company_ids")) {
        if (input["company_ids"] === null) delete mutable["companyIds"]
        else {
          const companyIds = positiveIds(input["company_ids"], "update_opportunity.company_ids", requestId)
          for (const companyId of companyIds) requireCompany(state, companyId, requestId)
          updated.companyIds = companyIds
        }
      }
      if (hasOwnInput(input, "person_ids")) {
        if (input["person_ids"] === null) delete mutable["personIds"]
        else {
          const personIds = positiveIds(input["person_ids"], "update_opportunity.person_ids", requestId)
          for (const personId of personIds) requirePerson(state, personId, requestId)
          updated.personIds = personIds
        }
      }
      if (hasOwnInput(input, "is_restricted")) {
        if (input["is_restricted"] === null) delete mutable["restricted"]
        else if (typeof input["is_restricted"] === "boolean") updated.restricted = input["is_restricted"]
      }
      state.opportunities.splice(state.opportunities.indexOf(record), 1, updated)
      return { data: structuredClone(updated) }
    }
    if (tool === "create_note" || tool === "update_note" || tool === "delete_note") {
      if (tool === "create_note") {
        const noteType = typeof input["note_type"] === "string" ? input["note_type"] : fail("create_note needs note_type", requestId)
        const content = typeof input["content"] === "string" ? input["content"] : fail("create_note needs content", requestId)
        const personIds = input["person_ids"] === undefined || input["person_ids"] === null ? undefined : positiveIds(input["person_ids"], "create_note.person_ids", requestId)
        for (const id of personIds ?? []) requirePerson(state, id, requestId)
        const companyIds = input["company_ids"] === undefined || input["company_ids"] === null ? undefined : positiveIds(input["company_ids"], "create_note.company_ids", requestId)
        for (const id of companyIds ?? []) requireCompany(state, id, requestId)
        const opportunityIds =
          input["opportunity_ids"] === undefined || input["opportunity_ids"] === null ? undefined : positiveIds(input["opportunity_ids"], "create_note.opportunity_ids", requestId)
        for (const id of opportunityIds ?? []) requireOpportunity(state, id, requestId)
        const meetingId = input["meeting_id"] === undefined || input["meeting_id"] === null ? undefined : positiveId(input["meeting_id"], "create_note.meeting_id", requestId)
        if (meetingId !== undefined && !(meetings[alias] ?? []).some((meeting) => meeting["id"] === meetingId)) fail(`Affinity has no meeting ${meetingId}`, requestId)
        const parentNoteId =
          input["parent_note_id"] === undefined || input["parent_note_id"] === null ? undefined : positiveId(input["parent_note_id"], "create_note.parent_note_id", requestId)
        if (parentNoteId !== undefined) requireNote(state, parentNoteId, requestId)
        const shareWithPersonIds =
          input["share_with_person_ids"] === undefined || input["share_with_person_ids"] === null
            ? undefined
            : positiveIds(input["share_with_person_ids"], "create_note.share_with_person_ids", requestId)
        const shareWithTeamIds =
          input["share_with_team_ids"] === undefined || input["share_with_team_ids"] === null
            ? undefined
            : positiveIds(input["share_with_team_ids"], "create_note.share_with_team_ids", requestId)
        const record: NoteRecord = {
          id: next(state),
          noteType,
          content,
          ...(personIds === undefined ? {} : { personIds }),
          ...(companyIds === undefined ? {} : { companyIds }),
          ...(opportunityIds === undefined ? {} : { opportunityIds }),
          ...(meetingId === undefined ? {} : { meetingId }),
          ...(parentNoteId === undefined ? {} : { parentNoteId }),
          ...(typeof input["sharing_type"] === "string" ? { sharingType: input["sharing_type"] } : {}),
          ...(shareWithPersonIds === undefined ? {} : { shareWithPersonIds }),
          ...(shareWithTeamIds === undefined ? {} : { shareWithTeamIds })
        }
        state.notes.push(record)
        return { data: structuredClone(record) }
      }
      if (tool === "delete_note") {
        const ids = positiveIds(input["note_ids"], "delete_note.note_ids", requestId)
        const uniqueIds = new Set(ids)
        for (const id of uniqueIds) requireNote(state, id, requestId)
        const matched = state.notes.filter((item) => uniqueIds.has(item.id))
        if (input["confirm"] === false) {
          return { warning: `Deletes ${matched.length} notes permanently.`, total: matched.length }
        }
        state.notes.splice(0, state.notes.length, ...state.notes.filter((item) => !uniqueIds.has(item.id)))
        return { deleted: true, deleted_ids: matched.map((item) => item.id) }
      }
      const id = positiveId(input["note_id"], "update_note.note_id", requestId)
      const record = requireNote(state, id, requestId)
      const updated: NoteRecord = { ...structuredClone(record), ...(typeof input["content"] === "string" ? { content: input["content"] } : {}) }
      const mutable = updated as unknown as Record<string, unknown>
      if (hasOwnInput(input, "content") && input["content"] === null) delete mutable["content"]
      if (hasOwnInput(input, "person_ids")) {
        if (input["person_ids"] === null) delete mutable["personIds"]
        else {
          const personIds = positiveIds(input["person_ids"], "update_note.person_ids", requestId)
          for (const personId of personIds) requirePerson(state, personId, requestId)
          updated.personIds = personIds
        }
      }
      if (hasOwnInput(input, "company_ids")) {
        if (input["company_ids"] === null) delete mutable["companyIds"]
        else {
          const companyIds = positiveIds(input["company_ids"], "update_note.company_ids", requestId)
          for (const companyId of companyIds) requireCompany(state, companyId, requestId)
          updated.companyIds = companyIds
        }
      }
      if (hasOwnInput(input, "opportunity_ids")) {
        if (input["opportunity_ids"] === null) delete mutable["opportunityIds"]
        else {
          const opportunityIds = positiveIds(input["opportunity_ids"], "update_note.opportunity_ids", requestId)
          for (const opportunityId of opportunityIds) requireOpportunity(state, opportunityId, requestId)
          updated.opportunityIds = opportunityIds
        }
      }
      if (hasOwnInput(input, "sharing_type")) {
        if (input["sharing_type"] === null) delete mutable["sharingType"]
        else if (typeof input["sharing_type"] === "string") updated.sharingType = input["sharing_type"]
      }
      if (hasOwnInput(input, "share_with_person_ids")) {
        if (input["share_with_person_ids"] === null) delete mutable["shareWithPersonIds"]
        else updated.shareWithPersonIds = positiveIds(input["share_with_person_ids"], "update_note.share_with_person_ids", requestId)
      }
      if (hasOwnInput(input, "share_with_team_ids")) {
        if (input["share_with_team_ids"] === null) delete mutable["shareWithTeamIds"]
        else updated.shareWithTeamIds = positiveIds(input["share_with_team_ids"], "update_note.share_with_team_ids", requestId)
      }
      state.notes.splice(state.notes.indexOf(record), 1, updated)
      return { data: structuredClone(updated) }
    }
    if (tool === "create_reminder" || tool === "update_reminder" || tool === "delete_reminder") {
      if (tool === "create_reminder") {
        const ownerId = positiveId(input["owner_id"], "create_reminder.owner_id", requestId)
        if (typeof input["reminder_type"] !== "string" || input["reminder_type"].trim() === "") fail("create_reminder needs reminder_type", requestId)
        const entityId = positiveId(input["entity_id"], "create_reminder.entity_id", requestId)
        const entityType = input["entity_type"]
        if (typeof entityType !== "number" || !Number.isSafeInteger(entityType)) fail("create_reminder needs integer entity_type", requestId)
        requireEntity(state, entityType as number, entityId, requestId)
        const record: ReminderRecord = {
          id: next(state),
          ownerId,
          reminderType: input["reminder_type"] as string,
          entityId,
          entityType: entityType as number,
          ...(hasOwnInput(input, "content") ? { content: input["content"] as string | null } : {}),
          ...(hasOwnInput(input, "due_date") ? { dueDate: input["due_date"] as string | null } : {}),
          ...(hasOwnInput(input, "reset_type") ? { resetType: input["reset_type"] as string | null } : {}),
          ...(hasOwnInput(input, "reminder_days") ? { reminderDays: input["reminder_days"] as number | null } : {}),
          ...(hasOwnInput(input, "is_completed") ? { isCompleted: input["is_completed"] as boolean | null } : {})
        }
        state.reminders.push(record)
        return { data: { id: record.id, ...(typeof input["content"] === "string" ? { content: input["content"] } : {}) } }
      }
      if (tool === "delete_reminder") {
        const id = positiveId(input["reminder_id"], "delete_reminder.reminder_id", requestId)
        requireReminder(state, id, requestId)
        state.reminders.splice(0, state.reminders.length, ...state.reminders.filter((item) => item.id !== id))
        return { deleted: true, reminder_id: id }
      }
      const id = positiveId(input["reminder_id"], "update_reminder.reminder_id", requestId)
      const record = requireReminder(state, id, requestId)
      const updated: ReminderRecord = { ...structuredClone(record) }
      const mutable = updated as unknown as Record<string, unknown>
      if (hasOwnInput(input, "owner_id")) {
        if (input["owner_id"] === null) delete mutable["ownerId"]
        else updated.ownerId = positiveId(input["owner_id"], "update_reminder.owner_id", requestId)
      }
      if (hasOwnInput(input, "reminder_type") && typeof input["reminder_type"] === "string") updated.reminderType = input["reminder_type"]
      if (hasOwnInput(input, "content")) {
        if (input["content"] === null) delete mutable["content"]
        else if (typeof input["content"] === "string") updated.content = input["content"]
      }
      for (const [key, property] of [
        ["due_date", "dueDate"],
        ["reset_type", "resetType"],
        ["reminder_days", "reminderDays"],
        ["is_completed", "isCompleted"]
      ] as const) {
        if (!hasOwnInput(input, key)) continue
        if (input[key] === null) delete mutable[property]
        else (updated as unknown as Record<string, unknown>)[property] = input[key]
      }
      state.reminders.splice(state.reminders.indexOf(record), 1, updated)
      return { data: structuredClone(updated) }
    }
    if (tool === "create_interaction") {
      if (typeof input["interaction_type"] !== "string" || input["interaction_type"].trim() === "") fail("create_interaction needs interaction_type", requestId)
      if (typeof input["date"] !== "string" || input["date"].trim() === "") fail("create_interaction needs date", requestId)
      if (typeof input["content"] !== "string") fail("create_interaction needs content", requestId)
      const personIds = positiveIds(input["person_ids"], "create_interaction.person_ids", requestId)
      for (const id of personIds) requirePerson(state, id, requestId)
      const record = { id: next(state), ...structuredClone(input) }
      state.interactions.push(record)
      return { data: structuredClone(record) }
    }
    if (tool === "send_feedback") {
      if (typeof input["subject"] !== "string" || typeof input["body"] !== "string") fail("send_feedback needs subject and body", requestId)
      const subject = input["subject"] as string
      const body = input["body"] as string
      const record = { id: next(state), subject, body }
      state.feedback.push(record)
      return { id: record.id, sent: true, subject }
    }
    if (tool === "get_calls" || tool === "get_chat_messages" || tool === "get_emails") {
      return pageOf([], input, 20)
    }
    if (tool === "get_interactions_for_entity") {
      const interactionType = input["interaction_type"]
      if (interactionType !== 1 && interactionType !== 2 && interactionType !== 3) {
        fail("get_interactions_for_entity.interaction_type must be 1, 2 or 3", requestId)
      }
      const entityType = positiveIdOrZero(input["entity_type"], "get_interactions_for_entity.entity_type", requestId)
      const entityId = positiveId(input["entity_id"], "get_interactions_for_entity.entity_id", requestId)
      requireEntity(state, entityType, entityId, requestId)
      return {
        next_page_token: null,
        ...(interactionType === 1 ? { events: [] } : interactionType === 2 ? { chat_messages: [] } : { emails: [] })
      }
    }
    if (tool === "get_meetings_for_entity") {
      const entityType = positiveIdOrZero(input["entity_type"], "get_meetings_for_entity.entity_type", requestId)
      const entityId = positiveId(input["entity_id"], "get_meetings_for_entity.entity_id", requestId)
      requireEntity(state, entityType, entityId, requestId)
      return pageOf([], input, 100)
    }
    if (tool === "get_notes_for_entity") {
      const entityType = positiveIdOrZero(input["entity_type"], "get_notes_for_entity.entity_type", requestId)
      const entityId = positiveId(input["entity_id"], "get_notes_for_entity.entity_id", requestId)
      requireEntity(state, entityType, entityId, requestId)
      const notes = state.notes.filter((note) =>
        entityType === 0 ? note.personIds?.includes(entityId) : entityType === 1 ? note.companyIds?.includes(entityId) : note.opportunityIds?.includes(entityId)
      )
      return pageOf(notes, input, 100)
    }
    if (tool === "search_notes") return pageOf(state.notes, input, 100)
    if (tool === "get_person_info") {
      const id = positiveId(input["person_id"], "get_person_info.person_id", requestId)
      return { data: structuredClone(requirePerson(state, id, requestId)) }
    }
    if (tool === "get_persons_info") {
      const ids = positiveIds(input["person_ids"], "get_persons_info.person_ids", requestId)
      return { data: ids.map((id) => structuredClone(requirePerson(state, id, requestId))) }
    }
    if (tool === "get_person_list_entries") {
      const id = positiveId(input["person_id"], "get_person_list_entries.person_id", requestId)
      requirePerson(state, id, requestId)
      return pageOf(
        state.listEntries.filter((entry) => entry.entityType === 0 && entry.entityId === id),
        input,
        100
      )
    }
    if (tool === "get_person_relationships" || tool === "get_company_relationships" || tool === "get_field_value_changes") {
      return pageOf([], input, 100)
    }
    if (tool === "get_entity_files" || tool === "search_files" || tool === "get_saved_views" || tool === "get_saved_view_list_entries") {
      return pageOf([], input, 100)
    }
    if (tool === "get_opportunities_info") {
      return { data: structuredClone(state.opportunities) }
    }
    if (tool === "get_suggested_field_updates_task" || tool === "list_suggested_field_updates" || tool === "list_suggested_field_updates_tasks") {
      return pageOf([], input, 20)
    }
    if (tool === "issue_entity_files_upload_token") {
      const entityId = positiveId(input["entity_id"], "issue_entity_files_upload_token.entity_id", requestId)
      const entityType = input["entity_type"]
      if (typeof entityType !== "number" || !Number.isSafeInteger(entityType)) fail("issue_entity_files_upload_token needs integer entity_type", requestId)
      requireEntity(state, entityType as number, entityId, requestId)
      if (typeof input["filename"] !== "string" || input["filename"].trim() === "") fail("issue_entity_files_upload_token needs filename", requestId)
      const filesize = positiveId(input["filesize"], "issue_entity_files_upload_token.filesize", requestId)
      if (typeof input["content_type"] !== "string" || input["content_type"].trim() === "") fail("issue_entity_files_upload_token needs content_type", requestId)
      const id = next(state)
      state.tokens.push({
        id,
        kind: "upload",
        entityId,
        entityType: entityType as number,
        filename: input["filename"],
        filesize,
        contentType: input["content_type"]
      })
      const expiresAt = options.now === undefined ? "2026-12-01T00:00:00Z" : new Date(options.now + 3_600_000).toISOString().replace(".000Z", "Z")
      return { url: "https://api.affinity.co/files/example-upload", token: `upload-${id}`, expiresAt }
    }
    if (tool === "issue_entity_files_download_token") {
      const fileId = positiveId(input["file_id"], "issue_entity_files_download_token.file_id", requestId)
      state.tokens.push({ kind: "download", fileId })
      const expiresAt = options.now === undefined ? "2026-12-01T00:00:00Z" : new Date(options.now + 3_600_000).toISOString().replace(".000Z", "Z")
      return { url: "https://api.affinity.co/files/example-download", expiresAt }
    }
    if (tool === "apply_suggested_field_updates" || tool === "dismiss_suggested_field_updates" || tool === "suggest_field_updates") {
      if (tool === "suggest_field_updates") {
        const provided = ["note_id", "meeting_id", "note_url"].some((key) => input[key] !== null && input[key] !== undefined)
        if (!provided) fail("suggest_field_updates needs note_id, meeting_id or note_url", requestId)
        if (input["note_id"] !== undefined && input["note_id"] !== null) positiveId(input["note_id"], "suggest_field_updates.note_id", requestId)
        if (input["meeting_id"] !== undefined && input["meeting_id"] !== null) {
          const meetingId = positiveId(input["meeting_id"], "suggest_field_updates.meeting_id", requestId)
          if (!(meetings[alias] ?? []).some((meeting) => meeting["id"] === meetingId)) fail(`Affinity has no meeting ${meetingId}`, requestId)
        }
        if (input["note_url"] !== undefined && input["note_url"] !== null && typeof input["note_url"] !== "string")
          fail("suggest_field_updates.note_url must be a string", requestId)
      } else {
        const id = input["suggested_field_update_id"]
        if (typeof id !== "string" || id.trim() === "") fail(`${tool} needs suggested_field_update_id`, requestId)
        if (input["confirm"] === false) {
          return { summary: "Preview only; nothing changed.", total: 0, warning: "No changes applied yet." }
        }
      }
      const suggestion = { id: next(state), tool, input: structuredClone(input) }
      state.suggestions.push(suggestion)
      return { data: suggestion }
    }
    throw new ToolError({ message: `Affinity fake has no supported reply for ${tool} (request ${requestId})` })
  }

  const tools = aliases.flatMap((alias) =>
    TOOLS.map((tool) => ({
      id: toolAction(serverName(alias), tool),
      async execute(input: unknown, _context: unknown): Promise<FakeAnswer> {
        requests++
        const requestId = `req_${String(requests).padStart(4, "0")}_${tool}`
        const held = (input ?? {}) as Record<string, unknown>
        calls.push({ alias, tool, input: held, requestId })
        if (options.fail?.tool === tool) throw new ToolError({ message: `${options.fail.message} (request ${requestId})` })
        const answer = answerOf(alias, tool, held, requestId)
        if (options.failAfterEffect?.tool === tool) throw new ToolError({ message: `${options.failAfterEffect.message} (request ${requestId})` })
        const text = typeof answer === "string" ? answer : JSON.stringify(answer)
        const parsed = ((): unknown => {
          try {
            return JSON.parse(text) as unknown
          } catch {
            return text
          }
        })()
        return { output: parsed, content: [{ type: "text", text } as const] }
      }
    }))
  )
  const state = options.state ?? "connected"
  const ctx = {
    tool: { list: async () => tools },
    mcp: {
      list: async () => ({
        data:
          state === "missing"
            ? []
            : aliases.map((alias) => ({
                name: serverName(alias),
                status:
                  state === "failed" ? { status: state, error: "the server could not connect" } : state === "needs_auth" ? { status: state, error: "sign in" } : { status: state }
              }))
      })
    }
  }
  return { ctx: ctx as unknown as ProviderContext, calls, crm }
}
