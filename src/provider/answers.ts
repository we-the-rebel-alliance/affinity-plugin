/**
 * What Affinity's MCP tools answer, and nothing else. Only these functions know Affinity's field names, which are those
 * of Affinity's API v2, the API its MCP server calls:
 *
 * - `get_meetings`: a page `{ data: [Meeting], pagination: { nextUrl } }`, each meeting
 *   `{ id, title, startTime, createdAt, creator, organizer, attendeesPreview: { data: [Attendee], totalCount } }`, an
 *   attendee `{ emailAddress, person: { id, firstName, lastName, primaryEmailAddress } | null }`. The next page's
 *   cursor is the `cursor` query parameter of `nextUrl`, or a `nextCursor` beside it;
 * - `get_current_user`: `{ tenant: { id, name, subdomain }, user: { id, firstName, lastName, emailAddress }, grant: { type, scopes, createdAt } }`;
 * - `search_all_companies`: a page `{ data: [Company], pagination, total_count? }`, a company `{ id, name, domain }`.
 *
 * Each reader takes the answer's structured output or its JSON text, at the top level or one level down, and returns
 * nothing rather than guess, so a shape this plugin does not read is unknown, never zero. Email addresses are read only
 * to tell whether the signed-in person took part in a meeting; none leaves this module. Affinity's meeting has no link,
 * so none is read. Affinity previews at most 100 attendees, so a person past the preview of a larger meeting, or invited
 * by an alias, is not matched to it.
 */
import { secretKinds } from "@we-the-rebel-alliance/plugin-contract/events"

/** The `list` input `events_list` takes for the companies snapshot. */
export const COMPANIES_LIST = "companies"
/** The most companies one provider page asks for. */
export const COMPANIES_PAGE_SIZE = 50
/** The most provider pages one snapshot reads before it marks itself incomplete. */
export const SNAPSHOT_MAX_CALLS = 10

/** An answer of one vendor tool: its structured output, its text, or both. */
interface Answer {
  readonly output?: unknown
  readonly content?: unknown
}

/** A person Affinity names on a meeting: their Affinity person id, and their name when Affinity gives one. */
interface MeetingPerson {
  readonly role: "organizer" | "creator" | "attendee"
  readonly id: string
  readonly name?: string
}

/** One meeting, as the source lists it. */
export interface MeetingFacts {
  /** Affinity's meeting id, digits. */
  readonly id: string
  readonly title?: string
  /** Epoch milliseconds: the meeting's start. */
  readonly time?: number
  /** Epoch milliseconds: when the meeting was added to Affinity, which can be after it started (a meeting logged late). */
  readonly created?: number
  /** The organizer, the creator and the attendees Affinity matched to a person record, in that order. */
  readonly people: readonly MeetingPerson[]
  /** Every email address on the meeting, lowercase: only to tell the signed-in person's meetings apart. */
  readonly emails: ReadonlySet<string>
}

/** A get_meetings page: its meetings, and the cursor of the next page when Affinity has one. */
interface MeetingsPage {
  readonly meetings: readonly MeetingFacts[]
  readonly next?: string
}

/** Who is signed in to Affinity, from get_current_user. */
export interface CurrentUser {
  /** The organisation id exactly as the provider sent it, as a string. */
  readonly tenantId: string
  readonly tenantName?: string
  readonly tenantSubdomain?: string
  /** The subject id exactly as the provider sent it, as a string. */
  readonly userId: string
  readonly email: string
  readonly name?: string
  /** The grant's scopes, present only when the provider returned a valid scope list. */
  readonly scopes?: readonly string[]
  /** The grant's kind and creation time, preserved as provider evidence of the credential revision when present. */
  readonly grantType?: string
  readonly grantCreatedAt?: string
}

/** One company, as the snapshot shows it: Affinity's id, the name, and the primary domain when Affinity gives one. */
export interface CompanyFacts {
  readonly id: string
  readonly name: string
  readonly domain?: string
}

/** One page of `search_all_companies`: its companies, its next cursor if any, and whether provider pagination remains. */
export interface CompaniesPage {
  readonly companies: readonly CompanyFacts[]
  readonly next?: string
  readonly hasMore: boolean
  readonly totalCount?: number
}

/** One row of the contract's `table` snapshot: the company id, name and primary domain. */
export interface CompanyRow {
  readonly id: string
  readonly company: string
  readonly domain: string | null
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** The text of a tool result, or its output when that is already text. */
function resultText(result: Answer): string {
  if (typeof result.output === "string") return result.output
  if (typeof result.content === "string") return result.content
  if (Array.isArray(result.content)) {
    return result.content.flatMap((part) => (record(part) && part.type === "text" && typeof part.text === "string" ? [part.text] : [])).join("\n")
  }
  return ""
}

/** A text that holds a JSON value, parsed; undefined when it is anything else, Markdown included. */
function jsonText(text: string): unknown {
  const trimmed = text.trim()
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return undefined
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    return undefined
  }
}

/**
 * The answer's JSON objects: its structured output, then its text parsed, each with the objects one level down. A
 * server may wrap its text as `{ "result": "<text>" }`: that text is read when it is JSON, never guessed at when it is not.
 */
function objects(result: Answer): Record<string, unknown>[] {
  const found: unknown[] = [result.output]
  found.push(jsonText(resultText(result)))
  for (const value of [...found]) {
    const wrapped = record(value) && typeof value.result === "string" ? jsonText(value.result) : undefined
    if (wrapped !== undefined) found.push(wrapped)
  }
  return found.filter(record).flatMap((value) => [value, ...Object.values(value).filter(record)])
}

/** The answer's top-level arrays, for a tool that answers a bare list. */
function lists(result: Answer): unknown[][] {
  const found: unknown[] = [result.output, jsonText(resultText(result))]
  return found.filter(Array.isArray)
}

const EMAIL = /^[^\s@/]+@[^\s@/]+$/
const DIGITS = /^[1-9][0-9]{0,18}$/
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})$/

const nonEmpty = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined)
const idOf = (value: unknown) => {
  const id = typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? String(value) : nonEmpty(value)
  return id !== undefined && DIGITS.test(id) ? id : undefined
}
/** True when a string holds a control character, which an identity or a scope line cannot carry. */
const hasControl = (value: string): boolean =>
  [...value].some((char) => {
    const code = char.charCodeAt(0)
    return code < 0x20 || code === 0x7f
  })
/**
 * An identity value kept exactly as the provider sent it, as a string. Whitespace and control characters would break
 * the scheme-qualified owner id, so such a value is refused rather than trimmed or rewritten.
 */
const identityOf = (value: unknown): string | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  if (typeof value !== "string" || value.length === 0 || value.length > 300) return undefined
  return /\s/.test(value) || hasControl(value) ? undefined : value
}
/** A scope line, kept exactly as the provider sent it; empty, control-bearing or overlong values are not scopes. */
const scopeOf = (value: unknown): string | undefined => {
  if (typeof value !== "string" || value.length === 0 || value.length > 256) return undefined
  return hasControl(value) ? undefined : value
}
const emailOf = (value: unknown) => {
  const email = nonEmpty(value)?.toLowerCase()
  return email !== undefined && EMAIL.test(email) ? email : undefined
}
const timeOf = (value: unknown) => {
  const text = nonEmpty(value)
  if (text === undefined || !ISO_WITH_ZONE.test(text)) return undefined
  const time = Date.parse(text)
  return Number.isFinite(time) ? time : undefined
}
const nameOf = (first: unknown, last: unknown) => [nonEmpty(first), nonEmpty(last)].filter(Boolean).join(" ") || undefined

/** One attendee: its person, when Affinity matched one, and its email addresses. */
function attendee(value: unknown, role: MeetingPerson["role"], emails: Set<string>): MeetingPerson | undefined {
  if (!record(value)) return undefined
  const person = record(value.person) ? value.person : undefined
  for (const email of [value.emailAddress, person?.primaryEmailAddress, ...(Array.isArray(person?.emailAddresses) ? person.emailAddresses : [])]) {
    const address = emailOf(email)
    if (address) emails.add(address)
  }
  const id = idOf(person?.id)
  if (id === undefined) return undefined
  const name = nameOf(person?.firstName, person?.lastName)
  return { role, id, ...(name ? { name } : {}) }
}

function meetingFacts(value: unknown): MeetingFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  if (id === undefined) return undefined
  const emails = new Set<string>()
  const preview = record(value.attendeesPreview) ? value.attendeesPreview.data : value.attendees
  const people = [
    attendee(value.organizer, "organizer", emails),
    attendee(value.creator, "creator", emails),
    ...(Array.isArray(preview) ? preview.map((entry) => attendee(entry, "attendee", emails)) : [])
  ].filter((person): person is MeetingPerson => person !== undefined)
  const title = nonEmpty(value.title)
  const time = timeOf(value.startTime)
  const created = timeOf(value.createdAt)
  return { id, ...(title ? { title } : {}), ...(time === undefined ? {} : { time }), ...(created === undefined ? {} : { created }), people, emails }
}

/** The next page's cursor or token, or the `cursor` query parameter of `nextUrl`, in `pagination` or beside it. */
function nextCursor(page: Record<string, unknown>): string | undefined {
  const pagination = record(page.pagination) ? page.pagination : {}
  const direct =
    nonEmpty(pagination.nextCursor) ??
    nonEmpty(page.nextCursor) ??
    nonEmpty(page.next_cursor) ??
    nonEmpty(pagination.nextPageToken) ??
    nonEmpty(page.nextPageToken) ??
    nonEmpty(pagination.next_page_token) ??
    nonEmpty(page.next_page_token) ??
    nonEmpty(pagination.nextToken) ??
    nonEmpty(page.nextToken) ??
    nonEmpty(pagination.next_token) ??
    nonEmpty(page.next_token)
  if (direct) return direct
  const nextUrl = nonEmpty(pagination.nextUrl) ?? nonEmpty(page.nextUrl)
  if (!nextUrl) return undefined
  try {
    const url = new URL(nextUrl)
    return nonEmpty(url.searchParams.get("cursor")) ?? nonEmpty(url.searchParams.get("page_token")) ?? nonEmpty(url.searchParams.get("pageToken"))
  } catch {
    return undefined
  }
}

/** True when a page names any provider pagination signal, even one this reader cannot follow. */
function hasPagination(page: Record<string, unknown>, next: string | undefined): boolean {
  if (next !== undefined) return true
  const pagination = record(page.pagination) ? page.pagination : {}
  return (
    nonEmpty(pagination.nextUrl) !== undefined ||
    nonEmpty(page.nextUrl) !== undefined ||
    nonEmpty(pagination.nextCursor) !== undefined ||
    nonEmpty(page.nextCursor) !== undefined ||
    nonEmpty(page.next_cursor) !== undefined ||
    nonEmpty(pagination.nextPageToken) !== undefined ||
    nonEmpty(page.nextPageToken) !== undefined ||
    nonEmpty(pagination.next_page_token) !== undefined ||
    nonEmpty(page.next_page_token) !== undefined ||
    nonEmpty(pagination.nextToken) !== undefined ||
    nonEmpty(page.nextToken) !== undefined ||
    nonEmpty(pagination.next_token) !== undefined ||
    nonEmpty(page.next_token) !== undefined
  )
}

/** A get_meetings page; undefined when the answer holds no list of meetings at all, so it cannot be read. */
export function readMeetingsPage(result: Answer): MeetingsPage | undefined {
  for (const page of objects(result)) {
    const list = page.data ?? page.meetings
    if (!Array.isArray(list)) continue
    const next = nextCursor(page)
    return { meetings: list.flatMap((value) => meetingFacts(value) ?? []), ...(next ? { next } : {}) }
  }
  return undefined
}

/** Who is signed in, from get_current_user: the tenant, the user, their email for matching, and the grant's scopes. */
export function readCurrentUser(result: Answer): CurrentUser | undefined {
  for (const answer of objects(result)) {
    const tenant = record(answer.tenant) ? answer.tenant : undefined
    const user = record(answer.user) ? answer.user : undefined
    const tenantId = identityOf(tenant?.id)
    const userId = identityOf(user?.id)
    const email = emailOf(user?.emailAddress)
    if (tenantId === undefined || userId === undefined || email === undefined) continue
    if (`affinity:tenant:${tenantId}:user:${userId}`.length > 320) continue
    const tenantName = nonEmpty(tenant?.name)
    const tenantSubdomain = nonEmpty(tenant?.subdomain)
    const name = nameOf(user?.firstName, user?.lastName)
    const grant = record(answer.grant) ? answer.grant : undefined
    let scopes: string[] | undefined
    if (Array.isArray(grant?.scopes)) {
      const parsed = grant.scopes.map(scopeOf)
      if (parsed.every((scope): scope is string => scope !== undefined)) scopes = [...new Set(parsed)]
    }
    const grantType = nonEmpty(grant?.type)
    const grantCreatedAt = nonEmpty(grant?.createdAt)
    return {
      tenantId,
      ...(tenantName ? { tenantName } : {}),
      ...(tenantSubdomain ? { tenantSubdomain } : {}),
      userId,
      email,
      ...(name ? { name } : {}),
      ...(scopes === undefined ? {} : { scopes }),
      ...(grantType === undefined ? {} : { grantType }),
      ...(grantCreatedAt === undefined ? {} : { grantCreatedAt })
    }
  }
  return undefined
}

/** A primary domain: no space, no address, and short enough for a note. Anything else is left out. */
const domainOf = (value: unknown) => {
  const domain = nonEmpty(value)
  return domain !== undefined && domain.length <= 200 && !/[\s@]/.test(domain) ? domain : undefined
}

function companyOf(value: unknown): CompanyFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  const name = nonEmpty(value.name)
  if (id === undefined || name === undefined) return undefined
  const domain = domainOf(value.domain)
  return { id, name, ...(domain === undefined ? {} : { domain }) }
}

/**
 * A `search_all_companies` page; undefined when the answer holds no list of companies at all, so it cannot be read.
 * An entry without an id or a name is skipped. An empty list is a page. `hasMore` records provider pagination even when
 * its next URL carries no cursor this reader can use, so a snapshot never calls an incomplete read complete.
 */
export function readCompaniesPage(result: Answer): CompaniesPage | undefined {
  const pageOf = (page: Record<string, unknown>, list: unknown[]): CompaniesPage => {
    const pagination = record(page.pagination) ? page.pagination : {}
    const next = nextCursor(page)
    const hasMore = hasPagination(page, next)
    const totalRaw = page.total_count ?? pagination.total_count
    const totalCount = typeof totalRaw === "number" && Number.isSafeInteger(totalRaw) && totalRaw >= 0 ? totalRaw : undefined
    return {
      companies: list.flatMap((value) => companyOf(value) ?? []),
      ...(next === undefined ? {} : { next }),
      hasMore,
      ...(totalCount === undefined ? {} : { totalCount })
    }
  }
  for (const page of objects(result)) {
    const list = page.data ?? page.companies ?? page.items
    if (!Array.isArray(list)) continue
    return pageOf(page, list)
  }
  for (const list of lists(result)) return { companies: list.flatMap((value) => companyOf(value) ?? []), hasMore: false }
  return undefined
}

/** Control characters would escape to six bytes each in JSON and only make a title unreadable. */
const CONTROLS = /\p{Cc}/gu

/** Collapse whitespace and drop control characters, so a cut is a cut of text a person can read. */
const clean = (value: string) => value.replace(CONTROLS, " ").replace(/\s+/g, " ").trim()

/**
 * One row of the companies table: id, name and primary domain as a nullable cell. A name or domain that holds a
 * secret is left out, screened whole and only then cut to the cell length, so a secret that straddles the cut cannot
 * pass as a prefix.
 */
export function companyRow(company: CompanyFacts): CompanyRow | undefined {
  const name = clean(company.name)
  const domain = company.domain === undefined ? undefined : clean(company.domain)
  if (name === "" || secretKinds(name).length > 0 || (domain !== undefined && secretKinds(domain).length > 0)) return undefined
  return { id: company.id, company: name.slice(0, 200), domain: domain === undefined || domain === "" ? null : domain.slice(0, 200) }
}

/** One provider page of records that share a common envelope, with provider pagination evidence. */
export interface RecordPage {
  readonly records: readonly Record<string, unknown>[]
  readonly next?: string
  readonly hasMore: boolean
  readonly totalCount?: number
}

/**
 * A page of records from any list-shaped Affinity tool: its `data` array or a named list (`lists`, `persons`,
 * `opportunities`, `reminders`, `notes`), the next cursor or page token when present, and whether provider pagination
 * remains. Undefined when the answer holds no list at all, so a caller refuses rather than guessing an empty page.
 */
export function readRecordPage(result: Answer, keys: readonly string[]): RecordPage | undefined {
  const named = ["data", ...keys, "items"]
  for (const page of objects(result)) {
    for (const key of named) {
      const list = page[key]
      if (!Array.isArray(list)) continue
      const next = nextCursor(page)
      const pagination = record(page.pagination) ? page.pagination : {}
      const totalRaw = page.total_count ?? pagination.total_count
      const totalCount = typeof totalRaw === "number" && Number.isSafeInteger(totalRaw) && totalRaw >= 0 ? totalRaw : undefined
      return {
        records: list.filter(record),
        ...(next === undefined ? {} : { next }),
        hasMore: hasPagination(page, next),
        ...(totalCount === undefined ? {} : { totalCount })
      }
    }
  }
  for (const list of lists(result)) {
    const records = list.filter(record)
    if (records.length === 0 && list.length > 0) continue
    return { records, hasMore: false }
  }
  return undefined
}

/** One list of the firm's Affinity lists, with its entity kind and visibility flag. */
export interface ListFacts {
  readonly id: string
  readonly name: string
  readonly entityType?: string | number
  readonly isPublic?: boolean
}

/** One row of the lists table. */
export interface ListRow {
  readonly id: string
  readonly list: string
  readonly entity_type: string | number | null
  readonly public: boolean | null
}

function listOf(value: unknown): ListFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  const name = nonEmpty(value.name)
  if (id === undefined || name === undefined) return undefined
  const rawType = value.entityType ?? value.entity_type
  const entityType = typeof rawType === "number" && Number.isFinite(rawType) ? rawType : nonEmpty(rawType)
  return {
    id,
    name,
    ...(entityType === undefined ? {} : { entityType }),
    ...(typeof value.isPublic === "boolean" ? { isPublic: value.isPublic } : typeof value.is_public === "boolean" ? { isPublic: value.is_public } : {})
  }
}

/** A `get_lists` page, undefined when the answer holds no list array. */
export function readListsPage(
  result: Answer
): { readonly lists: readonly ListFacts[]; readonly next?: string; readonly hasMore: boolean; readonly totalCount?: number } | undefined {
  const page = readRecordPage(result, ["lists"])
  if (page === undefined) return undefined
  return {
    lists: page.records.flatMap((entry) => listOf(entry) ?? []),
    ...(page.next === undefined ? {} : { next: page.next }),
    hasMore: page.hasMore,
    ...(page.totalCount === undefined ? {} : { totalCount: page.totalCount })
  }
}

/** One row of the lists table: id, name, entity kind and visibility, with a secret-bearing name left out. */
export function listRow(list: ListFacts): ListRow | undefined {
  const name = clean(list.name)
  if (name === "" || secretKinds(name).length > 0) return undefined
  return { id: list.id, list: name.slice(0, 200), entity_type: list.entityType ?? null, public: list.isPublic ?? null }
}

/** One person of the firm's Affinity CRM, with the primary address when Affinity gives one. */
export interface PersonFacts {
  readonly id: string
  readonly name: string
  readonly email?: string
}

/** One row of the people table. */
export interface PersonRow {
  readonly id: string
  readonly person: string
  readonly email: string | null
}

function personOf(value: unknown): PersonFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  if (id === undefined) return undefined
  const directName = nonEmpty(value.name) ?? nonEmpty(value.fullName)
  const name = directName ?? nameOf(value.firstName ?? value.first_name, value.lastName ?? value.last_name)
  const rawEmail = value.primaryEmailAddress ?? value.primary_email_address ?? value.emailAddress ?? value.email_address ?? value.email
  const email = Array.isArray(value.emails) ? value.emails[0] : rawEmail
  const address = emailOf(email)
  if (name === undefined && address === undefined) return undefined
  return { id, name: name ?? address ?? id, ...(address === undefined ? {} : { email: address }) }
}

/** A `search_persons` page, undefined when the answer holds no person list. */
export function readPersonsPage(
  result: Answer
): { readonly persons: readonly PersonFacts[]; readonly next?: string; readonly hasMore: boolean; readonly totalCount?: number } | undefined {
  const page = readRecordPage(result, ["persons", "people"])
  if (page === undefined) return undefined
  return {
    persons: page.records.flatMap((entry) => personOf(entry) ?? []),
    ...(page.next === undefined ? {} : { next: page.next }),
    hasMore: page.hasMore,
    ...(page.totalCount === undefined ? {} : { totalCount: page.totalCount })
  }
}

/** One row of the people table: id, name and primary email, left out when the name or address holds a secret. */
export function personRow(person: PersonFacts): PersonRow | undefined {
  const name = clean(person.name)
  const email = person.email === undefined ? undefined : clean(person.email)
  if (name === "" || secretKinds(name).length > 0 || (email !== undefined && secretKinds(email).length > 0)) return undefined
  return { id: person.id, person: name.slice(0, 200), email: email === undefined || email === "" ? null : email.slice(0, 200) }
}

/** One opportunity (deal) of the firm's Affinity CRM. */
export interface OpportunityFacts {
  readonly id: string
  readonly name: string
  readonly listId?: string
  readonly companyIds: readonly string[]
}

/** One row of the opportunities table. */
export interface OpportunityRow {
  readonly id: string
  readonly opportunity: string
  readonly list: string | null
  readonly companies: string | null
}

function idsFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const ids: string[] = []
  for (const entry of value) {
    const id = record(entry) ? idOf(entry.id) : idOf(entry)
    if (id !== undefined && !ids.includes(id)) ids.push(id)
  }
  return ids
}

function opportunityOf(value: unknown): OpportunityFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  if (id === undefined) return undefined
  const name = nonEmpty(value.name) ?? nonEmpty(value.displayName)
  if (name === undefined) return undefined
  const listRef = record(value.list) ? value.list.id : undefined
  const rawList = value.listId ?? value.list_id ?? listRef
  const listId = idOf(rawList)
  const companyIds = idsFrom(value.companyIds ?? value.company_ids ?? value.companies)
  return { id, name, ...(listId === undefined ? {} : { listId }), companyIds }
}

/** A `search_opportunities` page, undefined when the answer holds no opportunity list. */
export function readOpportunitiesPage(
  result: Answer
): { readonly opportunities: readonly OpportunityFacts[]; readonly next?: string; readonly hasMore: boolean; readonly totalCount?: number } | undefined {
  const page = readRecordPage(result, ["opportunities", "deals"])
  if (page === undefined) return undefined
  return {
    opportunities: page.records.flatMap((entry) => opportunityOf(entry) ?? []),
    ...(page.next === undefined ? {} : { next: page.next }),
    hasMore: page.hasMore,
    ...(page.totalCount === undefined ? {} : { totalCount: page.totalCount })
  }
}

/** One row of the opportunities table: id, deal name, list and attached company ids, with secret names left out. */
export function opportunityRow(opportunity: OpportunityFacts): OpportunityRow | undefined {
  const name = clean(opportunity.name)
  if (name === "" || secretKinds(name).length > 0) return undefined
  const companies = opportunity.companyIds.join(", ")
  return {
    id: opportunity.id,
    opportunity: name.slice(0, 200),
    list: opportunity.listId ?? null,
    companies: companies === "" ? null : companies.slice(0, 200)
  }
}

/** One reminder from Affinity's CRM. */
export interface ReminderFacts {
  readonly id: string
  readonly content?: string
  readonly reminderType?: string
  readonly dueDate?: string
  readonly isCompleted?: boolean
}

/** One item of the reminders list snapshot. */
export interface ReminderItem {
  readonly id: string
  readonly text: string
  readonly done?: boolean
  readonly note?: string
  readonly due?: string
}

const DUE_DATE = /^(?:\d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2}))$/

function reminderOf(value: unknown): ReminderFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  if (id === undefined) return undefined
  const content = nonEmpty(value.content) ?? nonEmpty(value.text) ?? nonEmpty(value.title)
  const reminderType = nonEmpty(value.reminderType) ?? nonEmpty(value.reminder_type)
  const rawDue = nonEmpty(value.dueDate) ?? nonEmpty(value.due_date) ?? nonEmpty(value.due)
  const dueDate = rawDue !== undefined && DUE_DATE.test(rawDue) ? rawDue : undefined
  const completedRaw = value.isCompleted ?? value.is_completed ?? value.completed
  const isCompleted = typeof completedRaw === "boolean" ? completedRaw : undefined
  return {
    id,
    ...(content === undefined ? {} : { content }),
    ...(reminderType === undefined ? {} : { reminderType }),
    ...(dueDate === undefined ? {} : { dueDate }),
    ...(isCompleted === undefined ? {} : { isCompleted })
  }
}

/** A `get_reminders` page, undefined when the answer holds no reminder list. */
export function readRemindersPage(
  result: Answer
): { readonly reminders: readonly ReminderFacts[]; readonly next?: string; readonly hasMore: boolean; readonly totalCount?: number } | undefined {
  const page = readRecordPage(result, ["reminders"])
  if (page === undefined) return undefined
  return {
    reminders: page.records.flatMap((entry) => reminderOf(entry) ?? []),
    ...(page.next === undefined ? {} : { next: page.next }),
    hasMore: page.hasMore,
    ...(page.totalCount === undefined ? {} : { totalCount: page.totalCount })
  }
}

/** One item of the reminders list snapshot; a content value with a secret is left out. */
export function reminderItem(reminder: ReminderFacts): ReminderItem | undefined {
  const text = clean(reminder.content ?? reminder.reminderType ?? `Reminder ${reminder.id}`)
  const note = reminder.reminderType === undefined ? undefined : clean(reminder.reminderType)
  if (text === "" || secretKinds(text).length > 0 || (note !== undefined && secretKinds(note).length > 0)) return undefined
  return {
    id: reminder.id,
    text: text.slice(0, 200),
    ...(reminder.isCompleted === undefined ? {} : { done: reminder.isCompleted }),
    ...(note === undefined || note === "" ? {} : { note: note.slice(0, 200) }),
    ...(reminder.dueDate === undefined ? {} : { due: reminder.dueDate })
  }
}

/** One note from Affinity's CRM. */
export interface NoteFacts {
  readonly id: string
  readonly noteType?: string
  readonly content?: string
  readonly companyIds: readonly string[]
  readonly personIds: readonly string[]
  readonly opportunityIds: readonly string[]
}

/** One row of the notes table. */
export interface NoteRow {
  readonly id: string
  readonly note: string
  readonly type: string | null
  readonly companies: string | null
  readonly people: string | null
  readonly opportunities: string | null
}

function noteOf(value: unknown): NoteFacts | undefined {
  if (!record(value)) return undefined
  const id = idOf(value.id)
  if (id === undefined) return undefined
  const content = nonEmpty(value.content) ?? nonEmpty(value.text) ?? nonEmpty(value.body)
  const noteType = nonEmpty(value.noteType) ?? nonEmpty(value.note_type) ?? nonEmpty(value.type)
  if (content === undefined && noteType === undefined) return undefined
  return {
    id,
    ...(noteType === undefined ? {} : { noteType }),
    ...(content === undefined ? {} : { content }),
    companyIds: idsFrom(value.companyIds ?? value.company_ids ?? value.companies),
    personIds: idsFrom(value.personIds ?? value.person_ids ?? value.persons ?? value.people),
    opportunityIds: idsFrom(value.opportunityIds ?? value.opportunity_ids ?? value.opportunities)
  }
}

/** A `query_notes` page, undefined when the answer holds no note list. */
export function readNotesPage(
  result: Answer
): { readonly notes: readonly NoteFacts[]; readonly next?: string; readonly hasMore: boolean; readonly totalCount?: number } | undefined {
  const page = readRecordPage(result, ["notes"])
  if (page === undefined) return undefined
  return {
    notes: page.records.flatMap((entry) => noteOf(entry) ?? []),
    ...(page.next === undefined ? {} : { next: page.next }),
    hasMore: page.hasMore,
    ...(page.totalCount === undefined ? {} : { totalCount: page.totalCount })
  }
}

const joinedIds = (ids: readonly string[]): string | null => (ids.length === 0 ? null : ids.join(", ").slice(0, 200))

/** One row of the notes table: id, content excerpt, type and attached entity ids, with secret text left out. */
export function noteRow(note: NoteFacts): NoteRow | undefined {
  const content = clean(note.content ?? note.noteType ?? "")
  const type = note.noteType === undefined ? undefined : clean(note.noteType)
  if (secretKinds(content).length > 0 || (type !== undefined && secretKinds(type).length > 0)) return undefined
  return {
    id: note.id,
    note: content.slice(0, 200),
    type: type === undefined || type === "" ? null : type.slice(0, 200),
    companies: joinedIds(note.companyIds),
    people: joinedIds(note.personIds),
    opportunities: joinedIds(note.opportunityIds)
  }
}
