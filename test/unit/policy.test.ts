/**
 * Confirmation policy for the raw MCP tools and the declared action commits under plugin-contract v0.8.3.
 *
 * Permissions are allow-by-default under `options.access: "all"`: every non-denied method runs without forcing a
 * prompt, `ask-changes` asks for mutating methods, `read-only` denies them, and explicit user OpenCode rules and
 * manifest `effect: "deny"` still apply. The manifest keeps `effect: "ask"` declarations on every raw write, action
 * commit and dynamic account mutation as policy metadata. The shared MCP action allowance separately marks the inner
 * vendor call of an in-flight action commit or preview dry run so it runs without a second question.
 */
import { ACCESS_LEVELS, aliasesFrom, effectFor, evaluate, rulesFor, serverOf, toolAction } from "@we-the-rebel-alliance/plugin-contract/access"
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
const MUTATING_RAW = WRITE_TOOLS
const MUTATING_COMMITS = manifest.actions.map((action) => action.commit)
const MUTATING_OWN = ["affinity.accounts_add", "affinity.accounts_remove"]

describe("the confirmation policy", () => {
  test("keeps the ask declaration on every raw write, action commit and dynamic account mutation, and no read or preview", () => {
    const narrowed = Object.entries(manifest.methods)
      .filter(([, item]) => item.effect !== undefined)
      .map(([method, item]) => [method, item.effect])
      .sort()
    const expected = [
      ["accounts_add", "ask"] as const,
      ["accounts_remove", "ask"] as const,
      ...MUTATING_RAW.map((tool) => [`mcp:${tool}`, "ask"] as const),
      ...MUTATING_COMMITS.map((method) => [`${method}`, "ask"] as const)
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

  test("allows every non-denied method at access all, and asks for mutations at ask-changes, on every alias", () => {
    for (const level of ACCESS_LEVELS) {
      const rules = rulesFor(manifest, level, aliases)
      const expected = level === "all" ? "allow" : level === "ask-changes" ? "ask" : "deny"
      for (const alias of aliases) {
        for (const tool of MUTATING_RAW) expect(evaluate(rules, actionFor(alias, tool)), `${alias} ${tool} at ${level}`).toBe(expected)
        for (const method of MUTATING_COMMITS) expect(evaluate(rules, `affinity.${method}`, "*"), `${alias} ${method} at ${level}`).toBe(expected)
        expect(evaluate(rules, actionFor(alias, "get_lists")), `${alias} read at ${level}`).toBe("allow")
        expect(evaluate(rules, actionFor(alias, "send_feedback")), `${alias} send at ${level}`).toBe(expected)
      }
      for (const method of MUTATING_OWN) expect(evaluate(rules, method, "*"), `${method} at ${level}`).toBe(expected)
      expect(evaluate(rules, "affinity.events_list", "*")).toBe("allow")
      expect(evaluate(rules, "affinity.preview_create_company", "*")).toBe("allow")
    }
    expect(actionFor("work", "send_feedback")).toBe("affinity-work_send_feedback")
    expect(actionFor("personal", "send_feedback")).toBe("affinity-personal_send_feedback")
    expect(toolAction("affinity", "create_company")).toBe("affinity_create_company")
  })

  test("effect: ask never widens all, and a user deny rule still wins", () => {
    const rules = rulesFor(manifest, "all", aliases)
    expect(evaluate(rules, "affinity.commit_send_feedback", "*")).toBe("allow")
    expect(evaluate(rules, actionFor("work", "delete_company"))).toBe("allow")
    const denied = [...rules, { action: "affinity.commit_send_feedback", resource: "*", effect: "deny" as const }]
    expect(evaluate(denied, "affinity.commit_send_feedback", "*")).toBe("deny")
    expect(effectFor(manifest.methods["mcp:send_feedback"]!, "all")).toBe("allow")
    expect(effectFor(manifest.methods["mcp:send_feedback"]!, "ask-changes")).toBe("ask")
    expect(effectFor(manifest.methods["mcp:send_feedback"]!, "read-only")).toBe("deny")
    expect(effectFor({ class: "write", effect: "deny" }, "all")).toBe("deny")
  })

  test("holds read-only as the hard ceiling at every class", () => {
    const rules = rulesFor(manifest, "read-only", aliases)
    for (const alias of aliases) {
      for (const tool of ["create_company", "delete_company", "send_feedback", "create_list", "issue_entity_files_download_token"]) {
        expect(evaluate(rules, actionFor(alias, tool)), `${alias} ${tool}`).toBe("deny")
      }
      expect(evaluate(rules, actionFor(alias, "get_lists"))).toBe("allow")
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
