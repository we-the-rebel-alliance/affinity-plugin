/**
 * Confirmation policy for the raw MCP tools and the declared action commits.
 *
 * Every raw write and every action commit carries `effect: "ask"`, which narrows the access level without ever widening
 * it. `rulesFor` emits the contract's rules per alias and `evaluate` is what OpenCode's permission engine answers. The
 * shared MCP action allowance separately marks the inner vendor call of an in-flight action commit or preview dry run
 * so it runs without a second question, while a direct call to the vendor's own write tool asks every time.
 */
import { ACCESS_LEVELS, aliasesFrom, evaluate, rulesFor, serverOf, toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
import { createMcpActionAllowance } from "@we-the-rebel-alliance/plugin-contract/register"
import { describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"
import { RAW_WRITE_ROUTES } from "../../src/mcp-routes.ts"

const OPTIONS = { accounts: { work: {}, personal: {} } }
const aliases = aliasesFrom(OPTIONS)

/** The action OpenCode gives one pass-through tool on one alias, as the contract's `toolAction` builds it. */
function actionFor(alias: string, tool: string): string {
  const server = serverOf(manifest.plugin.name, alias, aliases)
  if (!server.ok) throw new Error(`${alias}: ${server.problems.join("; ")}`)
  return toolAction(server.value, tool)
}

const WRITE_TOOLS = manifest.actions.map((action) => action.id.slice("affinity.".length).replaceAll("-", "_"))
const ASKED_RAW = WRITE_TOOLS
const ASKED_COMMITS = manifest.actions.map((action) => action.commit)

describe("the confirmation policy", () => {
  test("narrows every raw write, action commit and dynamic account mutation, and no read or preview", () => {
    const narrowed = Object.entries(manifest.methods)
      .filter(([, item]) => item.effect !== undefined)
      .map(([method, item]) => [method, item.effect])
      .sort()
    const expected = [
      ["accounts_add", "ask"] as const,
      ["accounts_remove", "ask"] as const,
      ...ASKED_RAW.map((tool) => [`mcp:${tool}`, "ask"] as const),
      ...ASKED_COMMITS.map((method) => [method, "ask"] as const)
    ].sort()
    expect(narrowed).toEqual(expected)
    expect(narrowed).toHaveLength(72)
    expect(manifest.methods["accounts_add"]?.class).toBe("admin")
    expect(manifest.methods["accounts_remove"]?.class).toBe("admin")
    expect(manifest.methods["mcp:send_feedback"]?.class).toBe("send")
    expect(manifest.methods["mcp:create_list"]?.class).toBe("share")
    expect(manifest.methods["mcp:issue_entity_files_download_token"]?.class).toBe("export")
    expect(manifest.methods["mcp:get_lists"]?.effect).toBeUndefined()
    expect(manifest.methods["preview_create_company"]?.effect).toBeUndefined()
  })

  test("emits an ask rule at access all and ask-changes, on every alias", () => {
    for (const level of ["all", "ask-changes"] as const) {
      const rules = rulesFor(manifest, level, aliases)
      for (const alias of aliases) {
        for (const tool of ASKED_RAW) expect(rules).toContainEqual({ action: actionFor(alias, tool), resource: "*", effect: "ask" })
        for (const method of ASKED_COMMITS) expect(rules).toContainEqual({ action: `affinity.${method}`, resource: "*", effect: "ask" })
        expect(rules).toContainEqual({ action: actionFor(alias, "get_lists"), resource: "*", effect: "allow" })
      }
    }
    expect(actionFor("work", "send_feedback")).toBe("affinity-work_send_feedback")
    expect(actionFor("personal", "send_feedback")).toBe("affinity-personal_send_feedback")
    expect(toolAction("affinity", "create_company")).toBe("affinity_create_company")
  })

  test("evaluates every raw write and commit to ask at access all, and every preview and raw read to allow", () => {
    const rules = rulesFor(manifest, "all", aliases)
    for (const alias of aliases) {
      for (const tool of ASKED_RAW) expect(evaluate(rules, actionFor(alias, tool)), `${alias} ${tool}`).toBe("ask")
      for (const method of ASKED_COMMITS) expect(evaluate(rules, `affinity.${method}`, "*"), `${alias} ${method}`).toBe("ask")
      expect(evaluate(rules, actionFor(alias, "get_lists"))).toBe("allow")
    }
    expect(evaluate(rules, "affinity.preview_create_company", "*")).toBe("allow")
  })

  test("holds at every access level and never loosens one", () => {
    expect([...ACCESS_LEVELS]).toEqual(["all", "ask-changes", "read-only"])
    const expected = { all: "ask", "ask-changes": "ask", "read-only": "deny" } as const
    for (const level of ACCESS_LEVELS) {
      const rules = rulesFor(manifest, level, aliases)
      for (const alias of aliases) {
        for (const tool of ASKED_RAW) expect(evaluate(rules, actionFor(alias, tool)), `${alias} ${tool} at ${level}`).toBe(expected[level])
        for (const method of ASKED_COMMITS) expect(evaluate(rules, `affinity.${method}`, "*"), `${alias} ${method} at ${level}`).toBe(expected[level])
        expect(evaluate(rules, actionFor(alias, "get_lists")), `${alias} read at ${level}`).toBe("allow")
      }
    }
  })
})

describe("the shared raw-write allowance", () => {
  test("routes every raw write to its declared action preview and commit", () => {
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases, manifest, routes: RAW_WRITE_ROUTES })
    for (const alias of aliases) {
      for (const tool of WRITE_TOOLS) {
        const action = manifest.actions.find((candidate) => candidate.id === `affinity.${tool.replaceAll("_", "-")}`)
        expect(action).toBeDefined()
        expect(allowance.actions).toContain(actionFor(alias, tool))
        expect(allowance.routeFor(actionFor(alias, tool))).toEqual({ plan: action?.preview, commit: action?.commit })
        expect(allowance.allows("call_direct", actionFor(alias, tool))).toBe(false)
      }
    }
    expect(allowance.routeFor(actionFor("work", "get_lists"))).toBeUndefined()
    expect(allowance.actions).not.toContain(actionFor("work", "get_lists"))
  })

  test("allows only the matched inner call while its action commit is in flight", () => {
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases, manifest, routes: RAW_WRITE_ROUTES })
    const expected = actionFor("work", "create_company")
    const wrongTool = actionFor("work", "create_person")
    const wrongAlias = actionFor("personal", "create_company")
    const release = allowance.dispatch("call_commit", expected)
    expect(allowance.allows("call_commit", expected)).toBe(true)
    expect(allowance.allows("call_commit", wrongTool)).toBe(false)
    expect(allowance.allows("call_commit", wrongAlias)).toBe(false)
    expect(allowance.allows("call_direct", expected)).toBe(false)
    release()
    expect(allowance.allows("call_commit", expected)).toBe(false)
  })

  test("keeps nested and concurrent dispatches independent until every allowance is released", () => {
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases, manifest, routes: RAW_WRITE_ROUTES })
    const workTool = actionFor("work", "create_company")
    const personalTool = actionFor("personal", "create_person")
    const releaseWorkA = allowance.dispatch("call_a", workTool)
    const releaseWorkANested = allowance.dispatch("call_a", workTool)
    const releasePersonalB = allowance.dispatch("call_b", personalTool)

    expect([allowance.allows("call_a", workTool), allowance.allows("call_b", personalTool)]).toEqual([true, true])
    releaseWorkA()
    releaseWorkA()
    expect(allowance.allows("call_a", workTool)).toBe(true)
    expect(allowance.allows("call_b", personalTool)).toBe(true)
    releaseWorkANested()
    expect(allowance.allows("call_a", workTool)).toBe(false)
    expect(allowance.allows("call_b", personalTool)).toBe(true)
    releasePersonalB()
    expect(allowance.allows("call_b", personalTool)).toBe(false)
  })

  test("leaves raw reads and unrelated actions alone", () => {
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases, manifest, routes: RAW_WRITE_ROUTES })
    expect(allowance.routeFor(actionFor("work", "get_lists"))).toBeUndefined()
    expect(allowance.routeFor("other_tool")).toBeUndefined()
    const release = allowance.dispatch("call_other", "other_tool")
    expect(allowance.allows("call_other", "other_tool")).toBe(false)
    release()
  })
})
