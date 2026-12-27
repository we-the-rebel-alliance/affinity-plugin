/**
 * Company and list discovery, alias selection, field forms and synthetic CRM state.
 *
 * These tests drive the plugin's real provider client over the mutable synthetic CRM in `test/conformance/fake.ts`.
 * Reads and writes therefore go through the same alias-derived MCP tool ids the host uses, and a write's effect is
 * checked in the synthetic state rather than inferred from the request alone.
 */
import { describe, expect, test } from "vitest"
import { createProvider } from "../../src/provider/index.ts"
import { fakeContext } from "../conformance/fake.ts"
import { callOf, refusalOf } from "./helpers.ts"

/** One provider answer's parsed output, after the fake transport returns it. */
async function call(provider: ReturnType<typeof createProvider>, alias: string, tool: string, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const answer = await provider.call(alias, tool, input, callOf(alias))
  if (typeof answer.output !== "object" || answer.output === null || Array.isArray(answer.output)) throw new Error(`${tool} did not answer an object`)
  return answer.output as Record<string, unknown>
}

const itemsOf = (answer: Record<string, unknown>) => (Array.isArray(answer["data"]) ? (answer["data"] as Record<string, unknown>[]) : [])

describe("company and list discovery", () => {
  test("finds a company by name or domain and reads its full record on the selected alias", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const matches = await call(provider, "work", "search_companies_top_matches", { search_criteria: { search: { term: "Harbour" } }, limit: 5 })
    expect(itemsOf(matches).map((company) => company["id"])).toEqual([2002])
    expect(itemsOf(matches)[0]).toMatchObject({ name: "Harbour Capital", domain: "harbour.example.test" })

    const detail = await call(provider, "work", "get_company_info", { company_id: 2002 })
    expect(detail["data"]).toMatchObject({ id: 2002, name: "Harbour Capital", domain: "harbour.example.test" })

    const fromPersonal = fakeContext()
    const personal = createProvider(fromPersonal.ctx)
    const personalLists = await call(personal, "personal", "get_lists", {})
    expect(itemsOf(personalLists).map((list) => list["name"])).toEqual(["Watchlist"])
    // The same numeric id belongs to another alias's CRM, never to work's.
    await expect(call(personal, "personal", "get_company_info", { company_id: 2001 })).rejects.toThrow(/^UNAVAILABLE: /)
    expect(fromPersonal.calls.map((entry) => entry.alias)).toEqual(["personal", "personal"])
  })

  test("discovers lists, list fields and dropdown forms, with the accessible labels and required flags", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const lists = await call(provider, "work", "get_lists", { term: "pipe" })
    expect(itemsOf(lists)).toHaveLength(1)
    expect(itemsOf(lists)[0]).toMatchObject({ id: 3001, name: "Pipeline", entityType: 1 })
    expect(itemsOf(lists)[0]?.["isPublic"]).toBe(false)

    const fields = await call(provider, "work", "get_list_fields", { list_id: 3001 })
    expect(itemsOf(fields)).toEqual([
      expect.objectContaining({ id: "field-1", name: "Stage", valueType: "dropdown", isRequired: true }),
      expect.objectContaining({ id: "field-2", name: "Check Size", valueType: "number", isRequired: false }),
      expect.objectContaining({ id: "field-3", name: "Sectors", valueType: "dropdown", allowsMultiple: true })
    ])
    const options = await call(provider, "work", "get_list_field_dropdown_options", { list_id: 3001, field_id: "field-1" })
    expect(itemsOf(options).map((option) => option["text"])).toEqual(["New", "In Review", "Won"])

    const entityFields = await call(provider, "work", "get_entity_fields", { entity_type: 1 })
    expect(itemsOf(entityFields).map((field) => field["name"])).toContain("Status")
    const entityOptions = await call(provider, "work", "get_entity_field_dropdown_options", { entity_type: 1, field_id: "field-14" })
    expect(itemsOf(entityOptions).map((option) => option["text"])).toEqual(["Active", "Archived"])

    const entries = await call(provider, "work", "search_list_entries", { list_id: 3001, search_criteria: { term: "Northwind" } })
    expect(itemsOf(entries).map((entry) => entry["id"])).toEqual([4001])
    expect(itemsOf(entries)[0]?.["fields"]).toMatchObject({ "field-1": 2, "field-2": 2500000 })
  })
})

describe("writes against the synthetic CRM state", () => {
  test("a confirmed list entry changes only the selected alias's synthetic state", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const beforeWork = fake.crm.work.listEntries.length
    const beforePersonal = fake.crm.personal.listEntries.length

    const created = await call(provider, "work", "create_list_entry", { list_id: 3002, entity_id: 2001 })
    expect(created["data"]).toMatchObject({ listId: 3002, entityId: 2001 })
    expect(fake.crm.work.listEntries).toHaveLength(beforeWork + 1)
    expect(fake.crm.work.listEntries.some((entry) => entry.listId === 3002 && entry.entityId === 2001)).toBe(true)
    expect(fake.crm.personal.listEntries).toHaveLength(beforePersonal)
    expect(fake.calls).toHaveLength(1)
    expect(fake.calls[0]).toMatchObject({ alias: "work", tool: "create_list_entry", input: { list_id: 3002, entity_id: 2001 } })

    const entry = fake.crm.work.listEntries.find((item) => item.listId === 3002 && item.entityId === 2001)
    if (entry === undefined) throw new Error("the synthetic list entry was not created")
    await call(provider, "work", "upsert_list_entry_field_values", {
      list_id: 3002,
      list_entry_id: entry.id,
      upserts: [{ field_id: "field-4", value: 1 }]
    })
    expect(fake.crm.work.listEntries.find((item) => item.id === entry.id)?.fields).toEqual({ "field-4": 1 })

    const deleted = await call(provider, "work", "delete_list_entries", { list_id: 3002, list_entry_ids: [entry.id], confirm: true })
    expect(deleted).toMatchObject({ deleted: true, deleted_ids: [entry.id] })
    expect(fake.crm.work.listEntries).toHaveLength(beforeWork)
  })

  test("creating a list and feedback mutate only the account they were written to", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const listBefore = fake.crm.work.lists.length
    const createdList = await call(provider, "work", "create_list", { name: "Secondaries", entity_type: 1, is_public: true })
    expect(createdList["data"]).toMatchObject({ name: "Secondaries", entityType: 1, isPublic: true })
    expect(fake.crm.work.lists).toHaveLength(listBefore + 1)
    expect(fake.crm.personal.lists).toHaveLength(1)

    const feedback = await call(provider, "work", "send_feedback", { subject: "Export", body: "Please add CSV export." })
    expect(feedback).toMatchObject({ sent: true, subject: "Export" })
    expect(fake.crm.work.feedback).toEqual([expect.objectContaining({ subject: "Export", body: "Please add CSV export." })])
    expect(fake.crm.personal.feedback).toEqual([])
  })

  test("an insufficient scope refusal names the account and a sign-in shortfall", async () => {
    const fake = fakeContext({ fail: { tool: "get_meetings", message: "Insufficient scope: meetings.read" } })
    const provider = createProvider(fake.ctx)
    try {
      await provider.call("work", "get_meetings", {}, callOf("work"))
      throw new Error("the call answered instead of refusing")
    } catch (error) {
      expect(error).toMatchObject({
        refusal: {
          code: "SCOPE_MISSING",
          account: "work",
          shortfall: { what: expect.stringContaining("mcp scope"), fix: "sign_in" }
        }
      })
    }
    expect(fake.calls).toHaveLength(1)
  })

  test("a wrong-account call is refused before any provider tool runs", async () => {
    const fake = fakeContext()
    const provider = createProvider(fake.ctx)
    const message = await refusalOf(() => provider.call("nobody", "get_lists", {}, callOf("nobody")))
    expect(message).toMatch(/^UNAVAILABLE: .*affinity-nobody/)
    expect(fake.calls).toEqual([])
  })
})
