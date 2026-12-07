/**
 * The declared actions' handlers, beside the register: a preview writes nothing, the commit runs the vendor tool once,
 * and every commit answer carries the account, the vendor result and `trust: "untrusted"`. Affinity's tools whose
 * `confirm` defaults to false are forced to `confirm: true` at commit, so a confirmed delete or merge is not its dry run.
 */
import type { HandlerTable, MethodCall } from "@we-the-rebel-alliance/plugin-contract/register"
import { describe, expect, test } from "vitest"
import { createHandlers } from "../../src/handlers/index.ts"
import { manifest } from "../../src/manifest.ts"
import type { Provider, ToolResult } from "../../src/provider/index.ts"
import { callOf, profiles } from "./helpers.ts"

interface Call {
  readonly alias: string
  readonly tool: string
  readonly input: Readonly<Record<string, unknown>>
}

/** A provider that records every vendor call and answers the receipt its kind would. */
function fakeProvider(): { readonly provider: Provider; readonly calls: Call[] } {
  const calls: Call[] = []
  return {
    calls,
    provider: {
      async call(alias, tool, input) {
        calls.push({ alias, tool, input })
        return { output: { id: 1, tool, ...input }, content: [{ type: "text", text: JSON.stringify({ tool }) }] } as ToolResult
      },
      async serverState(alias) {
        return { name: `affinity-${alias}`, state: "connected" }
      }
    }
  }
}

function tableFor(provider: Provider): HandlerTable {
  return createHandlers({ provider, hostVersion: "2.4.1", accountProblems: [], profiles: profiles(), now: () => 0 })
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
  test("previews the exact call and writes nothing", async () => {
    const { provider, calls } = fakeProvider()
    const preview = (await handlerFor(tableFor(provider), "preview_create_company").run({ name: "Northwind" }, callOf("work"))) as {
      readonly method: string
      readonly output: Record<string, unknown>
      readonly changes: readonly string[]
      readonly trust: string
    }
    expect(preview).toMatchObject({ method: "commit_create_company", trust: "untrusted", output: { account: "work", name: "Northwind" } })
    expect(preview.changes[0]).toContain("create company")
    expect(preview.changes).toContain("name: Northwind")
    expect(calls).toEqual([])
  })

  test("commits the plan once, with the account, the vendor result and the untrusted mark", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const preview = await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))
    const answer = await handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(preview))
    expect(answer).toMatchObject({
      account: "work",
      trust: "untrusted",
      output: { output: { id: 1, tool: "create_company", name: "Northwind" } }
    })
    expect(calls).toEqual([{ alias: "work", tool: "create_company", input: { name: "Northwind" } }])
  })

  test("refuses a commit with no plan, and a plan for another account", async () => {
    const { provider } = fakeProvider()
    const table = tableFor(provider)
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, callOf("work"))).rejects.toThrow(/^PLAN_INVALID: /)
    const preview = (await handlerFor(table, "preview_create_company").run({ name: "Northwind" }, callOf("work"))) as Record<string, unknown>
    const other = { ...preview, output: { ...(preview["output"] as Record<string, unknown>), account: "personal" } }
    await expect(handlerFor(table, "commit_create_company").run({ planId: "plan_1" }, commitCall(other, "work"))).rejects.toThrow(/^PLAN_INVALID: .*another account/)
  })

  test("forces confirm true on a tool whose confirm defaults to false, in the preview and the commit", async () => {
    const { provider, calls } = fakeProvider()
    const table = tableFor(provider)
    const preview = (await handlerFor(table, "preview_delete_note").run({ note_ids: [17] }, callOf("work"))) as {
      readonly output: Record<string, unknown>
      readonly changes: readonly string[]
    }
    expect(preview.output).toMatchObject({ account: "work", note_ids: [17], confirm: true })
    expect(preview.changes).toContain("confirm: true")
    await handlerFor(table, "commit_delete_note").run({ planId: "plan_1" }, commitCall(preview))
    expect(calls).toEqual([{ alias: "work", tool: "delete_note", input: { note_ids: [17], confirm: true } }])
  })

  test("names what a notify and an irreversible change reaches, and clips a long field line", async () => {
    const { provider } = fakeProvider()
    const table = tableFor(provider)
    const notify = (await handlerFor(table, "preview_send_feedback").run({ subject: "Hello", body: "Body" }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(notify.changes[0]).toContain("Other people or Affinity itself")
    const irreversible = (await handlerFor(table, "preview_delete_company").run({ company_ids: [1] }, callOf("work"))) as {
      readonly changes: readonly string[]
    }
    expect(irreversible.changes[0]).toContain("cannot be undone")
    const long = "x".repeat(600)
    const clipped = (await handlerFor(table, "preview_create_company").run({ name: long }, callOf("work"))) as { readonly changes: readonly string[] }
    expect(clipped.changes.every((line) => line.length <= 500)).toBe(true)
  })

  test("gives every action one output schema that both the preview and the commit satisfy", () => {
    for (const action of manifest.actions) {
      expect(action.output, action.id).toMatchObject({ type: "object", additionalProperties: true })
    }
  })
})
