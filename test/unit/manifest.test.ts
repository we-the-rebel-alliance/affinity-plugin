/**
 * The manifest: valid under `checkManifest`, complete against the recorded vendor tool list, and classified as the
 * inventory classifies it (contract §§4, 6, 7, 8, 16).
 *
 * The recorded list is the live tool list the phase-0.5 inventory captured (`test/unit/affinity-tools-list.json`, 103
 * tools with their annotations). This test is what keeps the manifest and the vendor's server in step: a tool Affinity
 * adds stays out of agent prompts until someone classifies it, and a tool it retires cannot linger in the manifest.
 */
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { checkManifest, type Manifest, manifestHash } from "@we-the-rebel-alliance/plugin-contract/manifest"
import { describe, expect, test } from "vitest"
import { handlersFor } from "./helpers.ts"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { name: string; version: string; capabilities: Manifest; scripts: Record<string, string> }
const manifest = pkg.capabilities
/** The options schema's properties, as the tests read them. */
const OPTIONS = ((manifest.options as { properties?: Record<string, Record<string, unknown>> }).properties ?? {}) as Record<string, Record<string, unknown>>
const recorded = (
  JSON.parse(readFileSync(join(ROOT, "test", "unit", "affinity-tools-list.json"), "utf8")) as { tools: readonly { name: string; annotations: { readOnlyHint: boolean } }[] }
).tools

/** The inventory's classes for the 35 tools whose `readOnlyHint` is false. */
const NON_READ: Readonly<Record<string, string>> = {
  create_company: "write",
  create_field: "write",
  create_list_field_dropdown_option: "write",
  create_interaction: "write",
  create_list_entry: "write",
  create_note: "write",
  create_opportunity: "write",
  create_person: "write",
  create_reminder: "write",
  issue_entity_files_upload_token: "write",
  update_company: "write",
  update_list_field_dropdown_option: "write",
  upsert_entity_field_values: "write",
  upsert_list_entry_field_values: "write",
  update_note: "write",
  update_opportunity: "write",
  update_person: "write",
  update_reminder: "write",
  update_field: "write",
  apply_suggested_field_updates: "write",
  dismiss_suggested_field_updates: "write",
  suggest_field_updates: "write",
  create_list: "share",
  issue_entity_files_download_token: "export",
  delete_company: "delete",
  delete_list_field_dropdown_option: "delete",
  delete_list_entries: "delete",
  delete_note: "delete",
  delete_opportunity: "delete",
  delete_person: "delete",
  delete_reminder: "delete",
  delete_field: "delete",
  merge_companies: "delete",
  merge_persons: "delete",
  send_feedback: "send"
}

/** The class the inventory gives one vendor tool. */
function classOf(tool: string, readOnly: boolean): string {
  if (readOnly) return "read"
  const held = NON_READ[tool]
  if (held === undefined) throw new Error(`${tool} is not read-only and the inventory does not classify it`)
  return held
}

describe("the manifest", () => {
  test("is a valid v2 manifest", () => {
    const checked = checkManifest(manifest)
    if (!checked.ok) throw new Error(checked.problems.join("\n"))
    expect(checked.ok).toBe(true)
    expect(manifestHash(manifest)).toMatch(/^sha256:[0-9a-f]{64}$/)
  })

  test("has no script npm runs while preparing a git dependency, and a bundle script", () => {
    // npm prepares a git dependency that has any of these by running `npm install` inside it, which fails when OpenCode
    // installs the package ("git dep preparation failed"). The built entry is committed instead, and `bundle` is a
    // plain script.
    for (const name of ["build", "prepack", "prepare", "preinstall", "install", "postinstall"]) expect(pkg.scripts).not.toHaveProperty(name)
    expect(typeof pkg.scripts["bundle"]).toBe("string")
    expect(pkg.scripts["check"]).toContain("npm run bundle")
    expect(pkg.scripts["check"]).toContain("git diff --exit-code dist/")
  })

  test("declares exactly the manifest's own keys", () => {
    expect(Object.keys(manifest).sort()).toEqual(["accounts", "actions", "events", "methods", "options", "plugin", "sources", "version"])
    expect(manifest.version).toBe(2)
    expect(manifest.plugin.name).toBe("affinity")
    expect(manifest.plugin.vendor).toEqual({ id: "affinity", name: "Affinity", domain: "affinity.co" })
    expect(manifest.plugin.host).toEqual({ opencode: "2.6.7", tested: [] })
    expect(pkg.name).toBe("@we-the-rebel-alliance/affinity-plugin")
    expect(pkg.version).toBe("0.0.10")
  })

  test("keeps the namespace line within the fixed budget", () => {
    expect(manifest.plugin.summary.length).toBeLessThanOrEqual(300)
    expect(manifest.plugin.summary.length).toBeLessThanOrEqual(400)
    expect(manifest.plugin.summary).not.toMatch(/[\r\n]/)
  })

  test("keeps every tool description within 300 single-line characters", () => {
    const descriptions: readonly (readonly [string, string])[] = [
      ...Object.entries(handlersFor().handlers).map(([name, handler]) => [name, handler.description] as const),
      ...manifest.actions.map((action) => [action.id, action.description] as const)
    ]
    expect(descriptions.length).toBeGreaterThan(0)
    for (const [name, description] of descriptions) {
      expect(description.length, name).toBeLessThanOrEqual(300)
      expect(description, name).not.toMatch(/[\r\n]/)
    }
  })

  test("declares the accounts mechanism and the profile's one field", () => {
    expect(manifest.accounts).toEqual({ via: "mcp", profile: { $ref: "#/options/properties/accounts/additionalProperties" }, owner: "affinity" })
    const profile = (OPTIONS["accounts"]?.["additionalProperties"] ?? {}) as Record<string, unknown>
    expect(profile["additionalProperties"]).toBe(false)
    const clientId = ((profile["properties"] ?? {}) as Record<string, Record<string, unknown>>)["clientId"]
    expect(clientId?.["type"]).toBe("string")
    expect(clientId?.["title"]).toBe("OAuth client ID")
    expect(clientId?.["description"]).toContain("Optional")
    expect(clientId?.["pattern"]).toBe("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
    expect(profile["required"]).toBeUndefined()
  })

  test("offers the three access levels, default all, and refuses an unknown option", () => {
    const options = manifest.options as unknown as Record<string, unknown>
    expect(options["additionalProperties"]).toBe(false)
    const access = (OPTIONS["access"] ?? {}) as Record<string, unknown>
    expect(access["enum"]).toEqual(["all", "ask-changes", "read-only"])
    expect(access["default"]).toBe("all")
    const untested = (OPTIONS["allowUntestedHost"] ?? {}) as Record<string, unknown>
    expect(untested["default"]).toBe(false)
    const dailyCallLimit = (OPTIONS["dailyCallLimit"] ?? {}) as Record<string, unknown>
    expect(dailyCallLimit).toMatchObject({ type: "integer", minimum: 11, maximum: 1_000_000, default: 60 })
    const oauth = (OPTIONS["oauth"] ?? {}) as Record<string, unknown>
    expect(oauth["type"]).toBe("object")
    expect(oauth["additionalProperties"]).toBe(false)
    expect(oauth["required"]).toEqual(["redirectUri"])
    const oauthProps = (oauth["properties"] ?? {}) as Record<string, Record<string, unknown>>
    expect(oauthProps["clientId"]).toMatchObject({ type: "string", minLength: 1, format: "uri" })
    expect(oauthProps["redirectUri"]).toMatchObject({ type: "string", minLength: 1, format: "uri" })
  })

  test("classifies every one of the vendor's 103 tools, and nothing it does not have", () => {
    const vendor = new Set(recorded.map((tool) => tool.name))
    const declared = Object.keys(manifest.methods).filter((method) => method.startsWith("mcp:"))
    expect(declared).toHaveLength(103)
    expect(manifest.methods["mcp:*"]).toBeUndefined()
    expect(new Set(declared.map((method) => method.slice("mcp:".length)))).toEqual(vendor)
    for (const tool of recorded) {
      const row = manifest.methods[`mcp:${tool.name}`]
      expect(row, tool.name).toBeDefined()
      expect(row?.class, tool.name).toBe(classOf(tool.name, tool.annotations.readOnlyHint))
      expect(row?.accounts, tool.name).toBe("none")
      expect(row?.operations, tool.name).toEqual([tool.name])
    }
  })

  test("has 179 rows: 6 own methods, 70 action wrappers and 103 pass-through tools", () => {
    expect(Object.keys(manifest.methods)).toHaveLength(179)
    const counts: Record<string, number> = {}
    for (const [method, item] of Object.entries(manifest.methods)) {
      if (!method.startsWith("mcp:")) continue
      counts[item.class] = (counts[item.class] ?? 0) + 1
    }
    expect(counts).toEqual({ read: 68, write: 22, send: 1, share: 1, delete: 10, export: 1 })
    expect(Object.keys(manifest.methods).filter((method) => method.startsWith("preview_") || method.startsWith("commit_"))).toHaveLength(70)
    expect(manifest.methods["status"]).toEqual({ class: "read", accounts: "none" })
    expect(manifest.methods["accounts_list"]).toEqual({ class: "read", accounts: "none" })
    expect(manifest.methods["accounts_add"]).toEqual({ class: "admin", accounts: "none", effect: "ask" })
    expect(manifest.methods["accounts_remove"]).toEqual({ class: "admin", accounts: "none", effect: "ask" })
    expect(manifest.methods["events_list"]).toEqual({
      class: "read",
      accounts: "optional",
      operations: ["get_current_user", "get_meetings", "search_all_companies", "get_lists", "search_persons", "search_opportunities", "get_reminders", "query_notes"]
    })
    expect(manifest.methods["probe"]).toEqual({ class: "read", accounts: "optional", operations: ["get_current_user"] })
  })

  test("declares one working preview-and-commit action for each write-capable tool", () => {
    const nonRead = recorded.filter((tool) => !tool.annotations.readOnlyHint)
    const effects = (tool: string): readonly string[] => {
      const cls = classOf(tool, false)
      if (tool === "send_feedback") return ["notify", "irreversible"]
      if (tool === "create_list") return ["notify", "irreversible"]
      if (cls === "delete" || cls === "export") return ["irreversible"]
      return ["notify"]
    }
    expect(manifest.actions).toHaveLength(35)
    expect(manifest.actions.map((action) => action.id)).toEqual(nonRead.map((tool) => `affinity.${tool.name.replaceAll("_", "-")}`))
    for (const tool of nonRead) {
      const action = manifest.actions.find((item) => item.id === `affinity.${tool.name.replaceAll("_", "-")}`)
      expect(action, tool.name).toBeDefined()
      if (action === undefined) continue
      expect(action.effects, tool.name).toEqual(effects(tool.name))
      expect(action.title.trim(), tool.name).not.toBe("")
      expect(action.title.length, tool.name).toBeLessThanOrEqual(80)
      expect(action.description.trim(), tool.name).not.toBe("")
      expect(action.description.length, tool.name).toBeLessThanOrEqual(300)
      expect(action.description, tool.name).not.toMatch(/[\r\n]/)
      expect(action.reversible, tool.name).toBe(false)
      const base = tool.name.replace(/_token$/, "")
      expect(action.preview, tool.name).toBe(`preview_${base}`)
      expect(action.commit, tool.name).toBe(`commit_${base}`)
      expect(manifest.methods[action.preview]).toMatchObject({
        class: "read",
        plans: true,
        accounts: "optional",
        operations: [tool.name, "get_current_user"]
      })
      expect(manifest.methods[action.preview]?.effect, tool.name).toBeUndefined()
      expect(manifest.methods[action.commit]).toMatchObject({
        class: classOf(tool.name, false),
        accounts: "optional",
        commits: action.preview,
        operations: [tool.name, "get_current_user"]
      })
      expect(manifest.methods[action.commit]?.effect, tool.name).toBe("ask")
    }
  })

  test("marks every raw write, action commit and dynamic account mutation for an explicit ask, and leaves reads and previews unasked", () => {
    const asked = new Set<string>(["accounts_add", "accounts_remove"])
    for (const action of manifest.actions) {
      asked.add(action.commit)
      asked.add(`mcp:${action.id.slice("affinity.".length).replaceAll("-", "_")}`)
    }
    expect(asked.size).toBe(72)
    for (const [method, item] of Object.entries(manifest.methods)) {
      if (asked.has(method)) expect(item.effect, method).toBe("ask")
      else expect(item.effect, method).toBeUndefined()
    }
    expect(manifest.actions.every((action) => !action.effects.includes("local"))).toBe(true)
  })

  test("gives every action input property a title, at every depth", () => {
    const untitled = (schema: unknown, path = ""): string[] => {
      if (Array.isArray(schema)) return schema.flatMap((value, index) => untitled(value, `${path}[${index}].`))
      if (schema === null || typeof schema !== "object") return []
      const record = schema as Record<string, unknown>
      const found: string[] = []
      const properties = record["properties"]
      if (properties !== null && typeof properties === "object" && !Array.isArray(properties)) {
        for (const [name, child] of Object.entries(properties)) {
          if (
            child === null ||
            typeof child !== "object" ||
            Array.isArray(child) ||
            typeof (child as { title?: unknown }).title !== "string" ||
            ((child as { title: string }).title ?? "").trim() === ""
          ) {
            found.push(`${path}properties.${name}`)
          }
          found.push(...untitled(child, `${path}properties.${name}.`))
        }
      }
      for (const key of ["items", "anyOf", "oneOf", "allOf", "additionalProperties"]) {
        if (record[key] !== undefined && record[key] !== false) found.push(...untitled(record[key], `${path}${key}.`))
      }
      return found
    }
    for (const action of manifest.actions) expect(untitled(action.input), action.id).toEqual([])
    // Ambiguous fields double as accessible form labels with a short description.
    for (const action of manifest.actions) {
      for (const name of ["confirm", "entity_type", "value_type", "is_public"]) {
        const field = (action.input as { properties?: Record<string, Record<string, unknown>> }).properties?.[name]
        if (field !== undefined) expect(field["description"], `${action.id}.${name}`).toBeTruthy()
      }
    }
  })

  test("keeps every own method free of an agent or pinned shortcut and every pass-through row a vendor operation", () => {
    for (const [method, item] of Object.entries(manifest.methods)) {
      expect(item, `${method}.agent`).not.toHaveProperty("agent")
      expect(item, `${method}.pinned`).not.toHaveProperty("pinned")
      if (!method.startsWith("mcp:")) continue
      expect(item.plans, `${method}.plans`).toBeUndefined()
      expect(item.commits, `${method}.commits`).toBeUndefined()
      expect(item.operations, method).toEqual([method.slice("mcp:".length)])
    }
  })

  test("keeps the inventory's four contested classes", () => {
    expect(manifest.methods["mcp:create_list"]?.class).toBe("share")
    expect(manifest.methods["mcp:issue_entity_files_download_token"]?.class).toBe("export")
    expect(manifest.methods["mcp:issue_entity_files_upload_token"]?.class).toBe("write")
    expect(manifest.methods["mcp:merge_companies"]?.class).toBe("delete")
    expect(manifest.methods["mcp:merge_persons"]?.class).toBe("delete")
    expect(manifest.methods["mcp:update_field"]?.class).toBe("write")
    expect(manifest.methods["mcp:create_field"]?.class).toBe("write")
    expect(manifest.methods["mcp:delete_field"]?.class).toBe("delete")
    expect(manifest.methods["mcp:send_feedback"]?.class).toBe("send")
    expect(manifest.methods["mcp:send_feedback"]?.effect).toBe("ask")
  })

  test("declares seven classified sources whose operations their method also declares", () => {
    expect(manifest.sources.map((source) => source.id)).toEqual([
      "affinity.meetings",
      "affinity.companies",
      "affinity.lists",
      "affinity.people",
      "affinity.opportunities",
      "affinity.reminders",
      "affinity.notes"
    ])
    for (const source of manifest.sources) {
      expect(source.service).toEqual({ id: "affinity.crm", label: "CRM" })
      expect(source.cost).toEqual({ class: "metered" })
      expect(source.cost).not.toHaveProperty("units")
      expect(source.dailyLimit).toEqual({ limit: 60, unit: "call" })
      expect(source.maxBytes).toBe(65536)
      expect(source.signals).toBeUndefined()
      expect(source.identityService).toBeUndefined()
      expect(source.private).toBe(true)
      expect(source.scope).toBeUndefined()
      const operations = manifest.methods[source.method]?.operations ?? []
      for (const operation of source.operations ?? []) expect(operations).toContain(operation)
    }
    expect(manifest.sources[0]).toMatchObject({
      kind: "events",
      category: "meeting",
      reads: "meeting",
      method: "events_list",
      input: { source: "affinity" },
      cadence: { suggestMinutes: 2 }
    })
    expect(manifest.sources[1]).toMatchObject({
      kind: "snapshot",
      category: "work",
      output: "table",
      method: "events_list",
      input: { source: "affinity", list: "companies" },
      cadence: { suggestMinutes: 2 }
    })
    expect(manifest.sources[2]).toMatchObject({
      kind: "snapshot",
      category: "work",
      output: "table",
      input: { source: "affinity", list: "lists" },
      operations: ["get_current_user", "get_lists"]
    })
    expect(manifest.sources[3]).toMatchObject({
      kind: "snapshot",
      category: "work",
      output: "table",
      input: { source: "affinity", list: "people" },
      operations: ["get_current_user", "search_persons"]
    })
    expect(manifest.sources[4]).toMatchObject({
      kind: "snapshot",
      category: "work",
      output: "table",
      input: { source: "affinity", list: "opportunities" },
      operations: ["get_current_user", "search_opportunities"]
    })
    expect(manifest.sources[5]).toMatchObject({
      kind: "snapshot",
      category: "work",
      output: "list",
      input: { source: "affinity", list: "reminders" },
      operations: ["get_current_user", "get_reminders"]
    })
    expect(manifest.sources[6]).toMatchObject({
      kind: "snapshot",
      category: "document",
      output: "table",
      input: { source: "affinity", list: "notes" },
      operations: ["get_current_user", "query_notes"]
    })
  })

  test("declares no bus event or signal: raw pass-through writes are not observed", () => {
    expect(manifest.events).toEqual({})
    expect(manifest.sources.every((source) => source.signals === undefined)).toBe(true)
  })

  test("maps meeting events to the actions a person takes on a meeting with specific kind and ids", () => {
    const byId = Object.fromEntries(manifest.actions.map((action) => [action.id, action]))
    expect(byId["affinity.create-note"]?.appliesTo).toEqual({
      sources: ["affinity.meetings"],
      events: [{ kind: "meeting", input: { meeting_id: "ids.meeting_id" }, promptField: "content" }]
    })
    expect(byId["affinity.suggest-field-updates"]?.appliesTo).toEqual({
      sources: ["affinity.meetings"],
      events: [{ kind: "meeting", input: { meeting_id: "ids.meeting_id" } }]
    })
    const mapped = manifest.actions.filter((action) => action.appliesTo?.events !== undefined)
    expect(mapped.map((action) => action.id)).toEqual(["affinity.create-note", "affinity.suggest-field-updates"])
    for (const action of mapped) {
      for (const binding of action.appliesTo?.events ?? []) {
        expect(binding.kind).toBe("meeting")
        for (const value of Object.values(binding.input)) expect(value).toBe("ids.meeting_id")
      }
    }
  })
})
