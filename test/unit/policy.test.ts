/**
 * Decision 0060, phase 0: `send_feedback` is the one pass-through tool that may never run silently.
 *
 * Its manifest method carries `effect: "ask"`, and the contract only ever narrows with that field. `rulesFor` keeps the
 * level's own answer for every other method and turns this tool's `allow` at `access: "all"` into `ask`, while
 * `evaluate` is what OpenCode's permission engine answers for the tool. The test proves the emitted rule and the
 * evaluated effect on every alias and at every access level, so an agent can never send feedback on its own initiative.
 */
import { ACCESS_LEVELS, aliasesFrom, evaluate, rulesFor, serverOf, toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"

const OPTIONS = { accounts: { work: {}, personal: {} } }
const aliases = aliasesFrom(OPTIONS)

/** The action OpenCode gives one pass-through tool on one alias, as the contract's `toolAction` builds it. */
function actionFor(alias: string, tool = "send_feedback"): string {
  const server = serverOf(manifest.plugin.name, alias, aliases)
  if (!server.ok) throw new Error(`${alias}: ${server.problems.join("; ")}`)
  return toolAction(server.value, tool)
}

describe("the send_feedback policy", () => {
  test("is the one method narrowed to ask, and it stays a send", () => {
    const narrowed = Object.entries(manifest.methods).filter(([, item]) => item.effect !== undefined)
    expect(narrowed.map(([method, item]) => [method, item.effect])).toEqual([["mcp:send_feedback", "ask"]])
    expect(manifest.methods["mcp:send_feedback"]?.class).toBe("send")
  })

  test("emits an ask rule at access all and ask-changes, on every alias", () => {
    for (const level of ["all", "ask-changes"] as const) {
      const rules = rulesFor(manifest, level, aliases)
      for (const alias of aliases) expect(rules).toContainEqual({ action: actionFor(alias), resource: "*", effect: "ask" })
    }
    expect(actionFor("work")).toBe("affinity-work_send_feedback")
    expect(actionFor("personal")).toBe("affinity-personal_send_feedback")
  })

  test("evaluates to ask at access all, so the tool cannot run on the agent's own initiative", () => {
    const rules = rulesFor(manifest, "all", aliases)
    for (const alias of aliases) expect(evaluate(rules, actionFor(alias))).toBe("ask")
    // The same level leaves another write-capable tool at allow: the ask is this method's own, not a leak from its class.
    expect(evaluate(rules, actionFor("work", "create_company"))).toBe("allow")
  })

  test("holds at every access level and never loosens one", () => {
    expect([...ACCESS_LEVELS]).toEqual(["all", "ask-changes", "read-only"])
    const expected = { all: "ask", "ask-changes": "ask", "read-only": "deny" } as const
    for (const level of ACCESS_LEVELS) {
      const rules = rulesFor(manifest, level, aliases)
      for (const alias of aliases) expect(evaluate(rules, actionFor(alias)), `${alias} at ${level}`).toBe(expected[level])
    }
  })
})
