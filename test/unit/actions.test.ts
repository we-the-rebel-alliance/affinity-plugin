/**
 * The declared actions' handlers: a preview binds the exact verified sign-in and credential revision, shows the full
 * bounded disclosure of every target, recipient and payload field, and writes nothing. The commit re-reads the current
 * sign-in and credential revision, refuses a changed binding before dispatch, then checks the write scope and runs the
 * vendor tool once. Every commit answer carries the account, the vendor result and `trust: "untrusted"`.
 */
import { createMcpActionAllowance, type HandlerTable, type MethodCall, RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import { describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import { RAW_WRITE_ROUTES } from "../../src/mcp-routes.ts"
import { createProvider, type Provider, type ToolResult } from "../../src/provider/index.ts"
import { WORK_USER } from "../conformance/fake.ts"
import { callOf, profiles } from "./helpers.ts"

interface Call {
  readonly alias: string
  readonly tool: string
  readonly input: Readonly<Record<string, unknown>>
}

/** The whoami answer with a test's scope list, keeping every other field as the synthetic work account. */
function userWithScopes(scopes: readonly string[]) {
  return { ...WORK_USER, grant: { ...WORK_USER.grant, scopes } }
}

/** The synthetic work user with a changed verified identity. */
function otherUser() {
  return {
    ...WORK_USER,
    tenant: { ...WORK_USER.tenant, id: 5150, name: "Other Firm" },
    user: { ...WORK_USER.user, id: 91, emailAddress: "other.person@example.test" }
  }
}

/** A provider that records every vendor call, answers the receipt its kind would, and lets a test change its user. */
function fakeProvider(options: { readonly scopes?: readonly string[]; readonly failWrite?: boolean } = {}): {
  readonly provider: Provider
  readonly calls: Call[]
  setUser(user: typeof WORK_USER): void
} {
  const calls: Call[] = []
  let user = options.scopes === undefined ? WORK_USER : userWithScopes(options.scopes)
  return {
    calls,
    setUser(next) {
      user = next
    },
    provider: {
      async call(alias, tool, input) {
        calls.push({ alias, tool, input })
        if (tool === "get_current_user") {
          return { output: user, content: [{ type: "text", text: JSON.stringify(user) }] } as ToolResult
        }
        if (options.failWrite === true) throw new Error("Affinity timed out after the request was sent")
        return { output: { id: 1, tool, ...input }, content: [{ type: "text", text: JSON.stringify({ tool }) }] } as ToolResult
      },
      async serverState(alias) {
        return { name: `affinity-${alias}`, state: "connected" }
      }
    }
  }
}

function tableFor(provider: Provider, credentialRevision?: (account: string) => Promise<string | undefined>): HandlerTable {
  return createHandlers({
    provider,
    hostVersion: "2.6.7",
    accountProblems: [],
    profiles: profiles(),
    ...(credentialRevision === undefined ? {} : { credentialRevision }),
    now: () => 0
  })
}

/** One declared handler, or the error a test must not hide. */
function handlerFor(table: HandlerTable, name: string) {
  const handler = table[name]
  if (handler === undefined) throw new Error(`the handler table has no ${name}`)
  return handler
}

/** A commit call with the preview answer as its plan. */
function commitCall(preview: unknown, account = "work"): MethodCall {
  return { ...callOf(account), plan: preview }
}

describe("the action handlers", () => {
  test("previews the exact call, binds the verified sign-in and writes nothing", async () => {
    const { provider, calls } = fakeProvider()
    const preview = (await handlerFor(tableFor(provider), "preview_create_company").run({ name: "Northwind" }, callOf("work"))) as {
      readonly method: string
      readonly output: Record<string, unknown>
      readonly binding: Record<string, string>
      readonly changes: readonly string[]
      readonly cost: { readonly units: readonly { readonly per: string; readonly count: number }[] }
      readonly trust: string
    }
    expect(preview).toMatchObject({
      method: "commit_create_company",
      trust: "untrusted",
      output: { account: "work", name: "Northwind" },
      binding: { account: "work", tenant: "4821", user: "77", email: "pilot.owner@example.com" },
      cost: { units: [{ per: "call", count: 1 }] }
    })
    expect(preview.binding?.["credentialRevision"]).toContain("access-token")
    expect(preview.changes[0]).toContain("create company")
    expect(preview.changes[0]).toContain("shared CRM")
    expect(preview.changes.at(-1)).toContain("monthly API quota")
    expect(preview.changes.at(-1)).toContain("per-call USD price is unknown")
    expect(preview.changes).toContain('name: "Northwind"')
    expect(calls).toEqual([{ alias: "work", tool: "get_current_user", input: {} }])
  })

  test("commits the plan once, after rechecking the binding and write scope, with the account, result and untrusted mark", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    const answer = await handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))
    expect(answer).toMatchObject({
      account: "work",
      trust: "untrusted",
      output: { output: { id: 1, tool: "create_company", name: "Northwind" } },
      cost: { units: [{ per: "call", count: 2 }] }
    })
    expect(calls).toEqual([
      { alias: "work", tool: "get_current_user", input: {} },
      { alias: "work", tool: "get_current_user", input: {} },
      { alias: "work", tool: "create_company", input: { name: "Northwind" } }
    ])
  })

  test("refuses a commit with no plan, no binding, or a plan for another account before dispatch", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, callOf("work"))).rejects.toThrow(/^PLAN_INVALID: /)
    const preview = (await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))) as Record<string, unknown>
    calls.splice(0, calls.length)
    const other = { ...preview, output: { ...(preview["output"] as Record<string, unknown>), account: "personal" } }
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(other, "work"))).rejects.toThrow(/^PLAN_INVALID: .*another account/)
    const { binding: _binding, ...unbound } = preview
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(unbound, "work"))).rejects.toMatchObject({
      refusal: { code: "PLAN_INVALID" }
    })
    expect(calls).toEqual([])
  })

  test("refuses a plan whose verified user, tenant or email changed before dispatch", async () => {
    const { provider, calls, setUser } = fakeProvider()
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    setUser(otherUser())
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))).rejects.toMatchObject({
      refusal: { code: "PLAN_INVALID" }
    })
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "get_current_user"])
  })

  test("refuses after a credential revision change, before dispatch", async () => {
    const { provider, calls } = fakeProvider()
    let revision = "credential-v1"
    const table = tableFor(provider, async () => revision)
    const preview = (await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))) as {
      readonly binding: { readonly credentialRevision: string }
    }
    expect(preview.binding.credentialRevision).toContain("credential-v1")
    revision = "credential-v2"
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))).rejects.toMatchObject({
      refusal: { code: "PLAN_INVALID" }
    })
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "get_current_user"])
  })

  test("refuses a read-only sign-in before dispatch, with SCOPE_MISSING and a sign-in shortfall", async () => {
    const { provider, calls } = fakeProvider({ scopes: ["mcp.read"] })
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    let failure: unknown
    try {
      await handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))
    } catch (error) {
      failure = error
    }
    expect(failure).toMatchObject({
      refusal: {
        code: "SCOPE_MISSING",
        account: "work",
        shortfall: { what: "Affinity: allow changes for the work account", fix: "sign_in" }
      }
    })
    expect(failure instanceof Error ? failure.message : String(failure)).toMatch(/^SCOPE_MISSING: .*mcp scope/)
    expect(calls).toEqual([
      { alias: "work", tool: "get_current_user", input: {} },
      { alias: "work", tool: "get_current_user", input: {} }
    ])
  })

  test("refuses before dispatch when the sign-in reports no grant scope list", async () => {
    const { provider, calls } = fakeProvider({ scopes: [] })
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))).rejects.toMatchObject({
      refusal: { code: "SCOPE_MISSING", account: "work", shortfall: { fix: "sign_in" } }
    })
    expect(calls.map((call) => call.tool)).toEqual(["get_current_user", "get_current_user"])
  })

  test("treats a failure after dispatch as uncertain and gives no automatic retry guidance", async () => {
    const { provider } = fakeProvider({ failWrite: true })
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    let message = ""
    try {
      await handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))
    } catch (error) {
      message = error instanceof Error ? error.message : String(error)
    }
    expect(message).toMatch(/^UNAVAILABLE: /)
    expect(message).toContain("Check Affinity for the change before starting a new preview")
    expect(message).toContain("do not retry automatically")
    expect(message).not.toMatch(/Try again/i)
  })

  test("runs a confirm:false dry run during preview for confirmation-gated tools and forces confirm true on commit", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const preview = (await handlerFor(table, "preview_delete_note").run({ note_ids: [17] }, callOf("work"))) as {
      readonly output: Record<string, unknown>
      readonly changes: readonly string[]
      readonly cost: { readonly units: readonly { readonly per: string; readonly count: number }[] }
    }
    expect(preview.output).toMatchObject({ account: "work", note_ids: [17], confirm: true })
    expect(preview.cost).toEqual({ units: [{ per: "call", count: 2 }] })
    expect(preview.changes).toContain("confirm: true")
    expect(calls).toEqual([
      { alias: "work", tool: "get_current_user", input: {} },
      { alias: "work", tool: "delete_note", input: { note_ids: [17], confirm: false } }
    ])
    await handlerFor(table, "commit_delete_note").run({ planId: "plan_1" }, commitCall(preview))
    expect(calls.at(-1)).toEqual({ alias: "work", tool: "delete_note", input: { note_ids: [17], confirm: true } })
  })

  test("shows Affinity's dry-run names, counts and warning in the preview for delete and merge tools", async () => {
    const calls: Call[] = []
    const dryRunProvider: Provider = {
      async call(alias, tool, input) {
        calls.push({ alias, tool, input })
        if (tool === "get_current_user") {
          return { output: WORK_USER, content: [{ type: "text", text: JSON.stringify(WORK_USER) }] } as ToolResult
        }
        if (tool === "delete_company" && input["confirm"] === false) {
          return {
            output: {
              warning: "Deletes 2 companies permanently.",
              companies_preview: [
                { id: 41, name: "Northwind Robotics" },
                { id: 42, name: "Harbour Capital" }
              ],
              total: 2,
              related_totals: { list_entries: 3, partial: false }
            },
            content: []
          } as ToolResult
        }
        if (tool === "merge_persons" && input["confirm"] === false) {
          return {
            output: {
              warning: "Merges duplicate person into primary.",
              primary_person: { id: 4, name: "Ada Lovelace" },
              duplicate_person: { id: 9, name: "A. Lovelace" }
            },
            content: []
          } as ToolResult
        }
        return { output: { ok: true }, content: [] } as ToolResult
      },
      async serverState(alias) {
        return { name: `affinity-${alias}`, state: "connected" }
      }
    }
    const table = tableFor(dryRunProvider)
    const del = (await handlerFor(table, "preview_delete_company").run({ company_ids: [41, 42] }, callOf("work"))) as {
      readonly changes: readonly string[]
      readonly cost: { readonly units: readonly { readonly per: string; readonly count: number }[] }
    }
    expect(del.changes[0]).toBe("Delete companies 41, 42 in work for the whole firm. This cannot be undone.")
    expect(del.changes[0]?.length).toBeLessThan(160)
    expect(del.changes[1]).toContain("list entries")
    expect(del.changes[1]).toContain("field values")
    expect(del.changes[1]).toContain("reminders")
    expect(del.changes.some((line) => line.includes("Northwind Robotics (41)") && line.includes("Harbour Capital (42)"))).toBe(true)
    expect(del.changes.some((line) => line.includes("total: 2") && line.includes("list entries deleted: 3"))).toBe(true)
    expect(del.changes.some((line) => line.includes("Deletes 2 companies permanently."))).toBe(true)
    expect(del.changes.at(-1)).toContain("monthly API quota")
    expect(del.cost).toEqual({ units: [{ per: "call", count: 2 }] })

    const merge = (await handlerFor(table, "preview_merge_persons").run({ primary_person_id: 4, duplicate_person_id: 9 }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(merge.changes[0]).toBe("Merge duplicate person 9 into primary 4 in work. This cannot be undone.")
    expect(merge.changes[0]?.length).toBeLessThan(160)
    expect(merge.changes.some((line) => line.includes("primary: Ada Lovelace (4)") && line.includes("duplicate: A. Lovelace (9)"))).toBe(true)
    expect(merge.changes.some((line) => line.includes("Merges duplicate person into primary."))).toBe(true)
    expect(calls.filter((call) => call.tool === "delete_company" || call.tool === "merge_persons")).toEqual([
      { alias: "work", tool: "delete_company", input: { company_ids: [41, 42], confirm: false } },
      { alias: "work", tool: "merge_persons", input: { primary_person_id: 4, duplicate_person_id: 9, confirm: false } }
    ])
  })

  test("authorizes the preview confirm:false dry run with the action allowance token so direct raw calls still require a prompt", async () => {
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases: ["work"], manifest, routes: RAW_WRITE_ROUTES })
    const seen: { id: string; allowed: boolean; confirm: unknown }[] = []
    const ctx = {
      mcp: { list: async () => ({ data: [{ name: "affinity-work", status: { status: "connected" } }] }) },
      tool: {
        list: async () => [
          {
            id: "affinity-work_get_current_user",
            execute: async () => ({ output: WORK_USER, content: [] })
          },
          {
            id: "affinity-work_delete_company",
            execute: async (input: Record<string, unknown>, toolCtx: { id: string }) => {
              seen.push({ id: toolCtx.id, allowed: allowance.allows(toolCtx.id, "affinity-work_delete_company"), confirm: input["confirm"] })
              return { output: { warning: "Deletes 1 company.", companies_preview: [{ id: 41, name: "Northwind" }], total: 1 }, content: [] }
            }
          }
        ]
      }
    } as unknown as Parameters<typeof createProvider>[0]
    const provider = createProvider(ctx, allowance)
    const preview = (await handlerFor(tableFor(provider), "preview_delete_company").run({ company_ids: [41] }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(seen).toHaveLength(1)
    expect(seen[0]?.allowed).toBe(true)
    expect(seen[0]?.confirm).toBe(false)
    expect(allowance.allows(seen[0]?.id ?? "", "affinity-work_delete_company")).toBe(false)
    expect(allowance.allows("direct_raw_call", "affinity-work_delete_company")).toBe(false)
    expect(preview.changes.some((line) => line.includes("Northwind (41)"))).toBe(true)
  })

  test("warns when update actions replace whole lists and supports newly added vendor fields", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const updatePerson = (await handlerFor(table, "preview_update_person").run({ person_id: 12, emails: ["new@example.test"], company_ids: [] }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(updatePerson.changes.some((line) => line.includes("Replaces the whole list of email addresses and companies"))).toBe(true)
    expect(updatePerson.changes.some((line) => line.includes("empty list clears it"))).toBe(true)

    const updateCompany = (await handlerFor(table, "preview_update_company").run({ company_id: 5, person_ids: [1, 2] }, callOf("work"))) as { readonly changes: readonly string[] }
    expect(updateCompany.changes.some((line) => line.includes("Replaces the whole list of people"))).toBe(true)

    const note = (await handlerFor(table, "preview_create_note").run({ note_type: 0, content: "Private note", company_ids: [5], sharing_type: "private" }, callOf("work"))) as {
      readonly output: Record<string, unknown>
      readonly changes: readonly string[]
    }
    expect(note.output).toMatchObject({ sharing_type: "private" })
    expect(note.changes[0]).toContain("private note")
    expect(note.changes).toContain('sharing_type: "private"')

    const sharedNote = (await handlerFor(table, "preview_create_note").run(
      { note_type: 0, content: "Team note", company_ids: [5], sharing_type: "shared", share_with_person_ids: [11], share_with_team_ids: [22] },
      callOf("work")
    )) as { readonly output: Record<string, unknown>; readonly changes: readonly string[] }
    expect(sharedNote.output).toMatchObject({ sharing_type: "shared", share_with_person_ids: [11], share_with_team_ids: [22] })

    await handlerFor(table, "commit_create_note").run({ planId: "plan_1" }, commitCall(note))
    expect(calls.at(-1)).toEqual({
      alias: "work",
      tool: "create_note",
      input: { note_type: 0, content: "Private note", company_ids: [5], sharing_type: "private" }
    })

    const updateOpp = (await handlerFor(table, "preview_update_opportunity").run({ opportunity_id: 7, is_restricted: true }, callOf("work"))) as {
      readonly output: Record<string, unknown>
      readonly changes: readonly string[]
    }
    expect(updateOpp.output).toMatchObject({ is_restricted: true })
    expect(updateOpp.changes.some((line) => line.includes("cannot be undone"))).toBe(true)

    const createOpp = (await handlerFor(table, "preview_create_opportunity").run(
      { name: "Deal", list_id: 3, restricted: true, fields: [{ id: "field-1", type: "text", data: "Seed" }] },
      callOf("work")
    )) as { readonly output: Record<string, unknown> }
    expect(createOpp.output).toMatchObject({ restricted: true, fields: [{ id: "field-1", type: "text", data: "Seed" }] })

    const createCompany = (await handlerFor(table, "preview_create_company").run(
      { name: "Northwind", fields: [{ id: "field-2", type: "text", data: "Fund I" }] },
      callOf("work")
    )) as { readonly output: Record<string, unknown> }
    expect(createCompany.output).toMatchObject({ fields: [{ id: "field-2", type: "text", data: "Fund I" }] })

    const createPerson = (await handlerFor(table, "preview_create_person").run(
      { first_name: "Ada", last_name: "Lovelace", emails: ["ada@example.test"], fields: [{ id: "field-3", type: "text", data: "Partner" }] },
      callOf("work")
    )) as { readonly output: Record<string, unknown> }
    expect(createPerson.output).toMatchObject({ fields: [{ id: "field-3", type: "text", data: "Partner" }] })

    const createField = (await handlerFor(table, "preview_create_field").run(
      { name: "Thesis", value_type: "text", entity_type: 1, description: "Core thesis" },
      callOf("work")
    )) as { readonly output: Record<string, unknown> }
    expect(createField.output).toMatchObject({ description: "Core thesis" })
  })

  test("discloses every exact target, recipient and field in full, escaping line separators", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const content = `Line one\nLine two ${"x".repeat(300)}`
    const preview = (await handlerFor(table, "preview_create_note").run({ note_type: "plain", content, company_ids: [2001, 2002] }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(preview.changes).toContain(`content: ${JSON.stringify(content)}`)
    expect(preview.changes).toContain("company_ids: [2001,2002]")
    expect(preview.changes.some((line) => /[\r\n]/.test(line))).toBe(false)
    expect(preview.changes.every((line) => line.length <= 500)).toBe(true)
    expect(calls).toHaveLength(1)
    const reminder = (await handlerFor(table, "preview_create_reminder").run(
      { owner_id: 77, reminder_type: "one-time", entity_id: 2001, entity_type: 1, content: "Follow up" },
      callOf("work")
    )) as {
      readonly changes: readonly string[]
    }
    expect(reminder.changes).toContain("owner_id: 77")
    expect(reminder.changes).toContain("entity_id: 2001")
  })

  test("shortens long values in changes with their length while keeping the whole text in output, and still refuses too many fields", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const longNote = `Meeting summary. ${"x".repeat(3000)}`
    const preview = (await handlerFor(table, "preview_create_note").run({ note_type: 0, content: longNote, company_ids: [41] }, callOf("work"))) as {
      readonly output: Record<string, unknown>
      readonly changes: readonly string[]
    }
    expect(preview.output["content"]).toBe(longNote)
    const contentLine = preview.changes.find((line) => line.startsWith("content: "))
    expect(contentLine).toBeDefined()
    expect(contentLine?.length).toBeLessThanOrEqual(500)
    expect(contentLine).toContain("Meeting summary.")
    expect(contentLine).toContain(`(${longNote.length.toLocaleString("en-US")} characters, whole text in \`output\`)`)
    await handlerFor(table, "commit_create_note").run({ planId: "plan_1" }, commitCall(preview))
    expect(calls.at(-1)).toEqual({
      alias: "work",
      tool: "create_note",
      input: { note_type: 0, content: longNote, company_ids: [41] }
    })

    calls.splice(0, calls.length)
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`field_${index}`, index]))
    await expect(handlerFor(table, "preview_create_company").run(many, callOf("work"))).rejects.toMatchObject({
      refusal: { code: "INPUT_INVALID" }
    })
    expect(calls).toEqual([])
  })

  test("names what a shared CRM change reaches and makes no undo claim", async () => {
    const { provider } = fakeProvider()
    const table = tableFor(provider)
    const notify = (await handlerFor(table, "preview_send_feedback").run({ subject: "Hello", body: "Body" }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(notify.changes[0]).toContain("Other people or Affinity itself")
    const shared = (await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(shared.changes[0]).toContain("shared CRM")
    expect(shared.changes[0]).toContain("Other people or Affinity itself will see it.")
    expect(shared.changes[0]).not.toContain("later write")
    const irreversible = (await handlerFor(table, "preview_delete_company").run({ company_ids: [1] }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(irreversible.changes[0]).toContain("cannot be undone")
  })

  test("gives every action one output schema that both the preview and the commit satisfy", () => {
    for (const action of manifest.actions) {
      expect(action.output, action.id).toMatchObject({ type: "object", additionalProperties: true })
    }
  })

  test("previews all 35 actions without a write call and states each truthful combined effect", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    expect(manifest.actions).toHaveLength(35)
    for (const action of manifest.actions) {
      const before = calls.length
      const preview = (await handlerFor(table, action.preview).run({}, callOf("work"))) as {
        readonly method: string
        readonly changes: readonly string[]
        readonly binding: unknown
        readonly cost: { readonly units: readonly { readonly per: string; readonly count: number }[] }
      }
      expect(preview.method, action.id).toBe(action.commit)
      expect(calls.slice(before), action.id).toEqual([{ alias: "work", tool: "get_current_user", input: {} }])
      expect(preview.binding, action.id).toBeDefined()
      expect(preview.cost, action.id).toEqual({ units: [{ per: "call", count: 1 }] })
      expect(action.effects, action.id).not.toContain("local")
      expect(action.effects, action.id).not.toContain("spend")
      expect(preview.changes.length, action.id).toBeLessThanOrEqual(20)
      expect(
        preview.changes.every((line) => line.length <= 500),
        action.id
      ).toBe(true)
      const line = preview.changes[0] ?? ""
      const quotaLine = preview.changes.at(-1) ?? ""
      expect(quotaLine, action.id).toContain("monthly API quota")
      if (action.effects.includes("notify")) expect(line, action.id).toContain("Other people or Affinity itself will see it.")
      if (action.effects.includes("irreversible")) expect(line, action.id).toContain("This cannot be undone.")
      expect(line, action.id).not.toContain("later write")
    }
  })

  test("runs each of the 35 commits once with the account and binding from the plan", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    for (const action of manifest.actions) {
      const before = calls.length
      const preview = (await handlerFor(table, action.preview).run({}, callOf("work"))) as { readonly cost?: unknown }
      expect(preview.cost, action.id).toEqual({ units: [{ per: "call", count: 1 }] })
      expect(calls, action.id).toHaveLength(before + 1)
      const commit = (await handlerFor(table, action.commit).run({ planId: "plan_1" }, commitCall(preview))) as { readonly cost?: unknown }
      expect(commit.cost, action.id).toEqual({ units: [{ per: "call", count: 2 }] })
      expect(calls, action.id).toHaveLength(before + 3)
      expect(calls.at(-2), action.id).toEqual({ alias: "work", tool: "get_current_user", input: {} })
      expect(calls.at(-1), action.id).toMatchObject({ alias: "work", tool: action.id.slice("affinity.".length).replaceAll("-", "_") })
    }
  })

  test("preserves retryAfterSec on an uncertain RATE_LIMITED commit failure", async () => {
    const provider: Provider = {
      serverState: async (alias) => ({ name: `affinity-${alias}`, state: "connected" }),
      call: async (_alias, tool) => {
        if (tool === "get_current_user") return { output: WORK_USER, content: [] } as unknown as ToolResult
        throw new RegisterError(refusal("RATE_LIMITED", "rate limit exceeded", "Call it again later.", { retryAfterSec: 30 }))
      }
    }
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    let caught: unknown
    try {
      await handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))
    } catch (error) {
      caught = error
    }
    expect((caught as { refusal?: { code?: string; retryAfterSec?: number; next?: string } })?.refusal).toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSec: 30
    })
    expect((caught as { refusal?: { next?: string } })?.refusal?.next).toContain("do not retry automatically")
  })
})
