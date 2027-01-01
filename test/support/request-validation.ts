/**
 * Independent request validation for the fixture tests.
 *
 * The action schemas come from the installed manifest and the vendor tool schemas come from the recorded Affinity tool
 * list. Neither reads the fixture adapter or the synthetic CRM, so the tests can check the full request, including
 * undeclared top-level and nested arguments, independently of the code under test. The extra semantic rules close the
 * gaps left by the vendor's open schemas (untyped ID arrays, entity types, upserts, file metadata and confirmation).
 */
import { readFileSync } from "node:fs"
import { manifest } from "../../src/manifest.ts"

type Schema = Record<string, unknown>

interface VendorTool {
  readonly name: string
  readonly inputSchema: Schema
}

const TOOLS = (
  JSON.parse(readFileSync(new URL("../unit/affinity-tools-list.json", import.meta.url), "utf8")) as {
    readonly tools: readonly VendorTool[]
  }
).tools

export const VENDOR_TOOL_SCHEMAS: ReadonlyMap<string, Schema> = new Map(TOOLS.map((tool) => [tool.name, tool.inputSchema]))

/** Every vendor tool with a confirmation gate, derived from the recorded vendor schemas rather than an allow list. */
export const CONFIRM_TOOLS: ReadonlySet<string> = new Set(
  TOOLS.filter((tool) => {
    const properties = tool.inputSchema["properties"]
    return typeof properties === "object" && properties !== null && !Array.isArray(properties) && Object.hasOwn(properties, "confirm")
  }).map((tool) => tool.name)
)

const ACTION_SCHEMAS: ReadonlyMap<string, Schema> = new Map(
  manifest.actions.map((action) => {
    const schema = structuredClone(action.input) as Schema
    const properties = schema["properties"]
    if (typeof properties === "object" && properties !== null && !Array.isArray(properties)) {
      delete (properties as Record<string, unknown>)["account"]
    }
    return [action.id, schema]
  })
)

const plain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)
const hasOwn = (value: Record<string, unknown>, key: string): boolean => Object.hasOwn(value, key)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/
const MIME = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

function resolveRef(root: Schema, schema: Schema): Schema | undefined {
  const ref = schema["$ref"]
  if (typeof ref !== "string") return schema
  if (!ref.startsWith("#/$defs/")) return undefined
  const definitions = root["$defs"]
  if (!plain(definitions)) return undefined
  const target = definitions[ref.slice("#/$defs/".length)]
  return plain(target) ? target : undefined
}

function matchesType(type: unknown, value: unknown): boolean {
  switch (type) {
    case "null":
      return value === null
    case "string":
      return typeof value === "string"
    case "boolean":
      return typeof value === "boolean"
    case "integer":
      return typeof value === "number" && Number.isSafeInteger(value)
    case "number":
      return typeof value === "number" && Number.isFinite(value)
    case "array":
      return Array.isArray(value)
    case "object":
      return plain(value)
    default:
      return true
  }
}

function checkSchema(root: Schema, rawSchema: Schema, value: unknown, path: string): string[] {
  const schema = resolveRef(root, rawSchema)
  if (schema === undefined) return [`${path} uses an unresolved schema reference`]
  const alternatives = schema["anyOf"]
  if (Array.isArray(alternatives)) {
    if (alternatives.some((branch) => plain(branch) && checkSchema(root, branch, value, path).length === 0)) return []
    return [`${path} does not match any allowed shape`]
  }
  const errors: string[] = []
  const type = schema["type"]
  const types = Array.isArray(type) ? type : type === undefined ? [] : [type]
  if (types.length > 0 && !types.some((entry) => matchesType(entry, value))) {
    errors.push(`${path} has the wrong type`)
    return errors
  }
  if (hasOwn(schema, "const") && value !== schema["const"]) errors.push(`${path} is not the required value`)
  const values = schema["enum"]
  if (Array.isArray(values) && !values.some((entry) => JSON.stringify(entry) === JSON.stringify(value))) {
    errors.push(`${path} is not one of the allowed values`)
  }
  if (typeof value === "string") {
    if (typeof schema["pattern"] === "string" && !new RegExp(schema["pattern"]).test(value)) {
      errors.push(`${path} does not match its required pattern`)
    }
    if (schema["format"] === "uuid" && !UUID.test(value)) errors.push(`${path} is not a UUID`)
    if (schema["format"] === "date" && !DATE.test(value)) errors.push(`${path} is not a date`)
  }
  if (Array.isArray(value)) {
    if (typeof schema["minItems"] === "number" && value.length < schema["minItems"]) errors.push(`${path} has too few items`)
    if (typeof schema["maxItems"] === "number" && value.length > schema["maxItems"]) errors.push(`${path} has too many items`)
    if (plain(schema["items"])) {
      value.forEach((item, index) => {
        errors.push(...checkSchema(root, schema["items"] as Schema, item, `${path}[${index}]`))
      })
    }
  }
  const properties = schema["properties"]
  const additional = schema["additionalProperties"]
  if (plain(value) && (plain(properties) || additional !== undefined || types.includes("object"))) {
    const required = schema["required"]
    if (Array.isArray(required)) {
      for (const key of required) if (typeof key === "string" && !hasOwn(value, key)) errors.push(`${path}.${key} is required`)
    }
    for (const [key, item] of Object.entries(value)) {
      if (plain(properties) && hasOwn(properties, key)) {
        const child = properties[key]
        if (plain(child)) errors.push(...checkSchema(root, child, item, `${path}.${key}`))
      } else if (additional === true) {
        // An explicitly open object accepts any JSON member.
      } else if (plain(additional)) {
        errors.push(...checkSchema(root, additional, item, `${path}.${key}`))
      } else if (plain(properties) || additional === false) {
        errors.push(`${path}.${key} is not a declared argument`)
      }
    }
  }
  return errors
}

function checkSemantics(tool: string, input: Record<string, unknown>, requireApproved: boolean): string[] {
  const errors: string[] = []
  const stringKeys = new Set(["value_type", "option_type", "interaction_type", "note_type", "reminder_type", "reset_type", "direction", "color", "status_category"])
  for (const key of stringKeys) {
    if (!hasOwn(input, key)) continue
    const value = input[key]
    if (key === "reset_type" || key === "direction" || key === "color" || key === "status_category") {
      if (value !== null && (typeof value !== "string" || value.trim() === "")) errors.push(`$.${key} must be a non-empty string`)
    } else if (typeof value !== "string" || value.trim() === "") {
      errors.push(`$.${key} must be a non-empty string`)
    }
  }
  if (hasOwn(input, "entity_type")) {
    const value = input["entity_type"]
    if (typeof value !== "number" || !Number.isSafeInteger(value) || ![0, 1, 8].includes(value)) errors.push("$.entity_type must be 0, 1 or 8")
  }
  const integerIdKeys = new Set([
    "company_id",
    "person_id",
    "list_id",
    "list_entry_id",
    "entity_id",
    "owner_id",
    "reminder_id",
    "note_id",
    "meeting_id",
    "opportunity_id",
    "dropdown_option_id",
    "parent_note_id",
    "file_id",
    "primary_company_id",
    "duplicate_company_id",
    "primary_person_id",
    "duplicate_person_id"
  ])
  for (const key of integerIdKeys) {
    if (!hasOwn(input, key) || input[key] === null || input[key] === undefined) continue
    const value = input[key]
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) errors.push(`$.${key} must be a positive integer`)
  }
  if (hasOwn(input, "field_id")) {
    const value = input["field_id"]
    const validString = typeof value === "string" && value.trim() !== ""
    const validInteger = typeof value === "number" && Number.isSafeInteger(value) && value > 0
    if (!validString && !validInteger) errors.push("$.field_id must be a non-empty string or positive integer")
  }
  const arrayIdKeys = new Set(["company_ids", "person_ids", "list_entry_ids", "note_ids", "opportunity_ids", "share_with_person_ids", "share_with_team_ids"])
  for (const key of arrayIdKeys) {
    if (!hasOwn(input, key) || input[key] === null || input[key] === undefined) continue
    const value = input[key]
    if (!Array.isArray(value) || value.length === 0 || value.some((entry) => typeof entry !== "number" || !Number.isSafeInteger(entry) || entry <= 0)) {
      errors.push(`$.${key} must be a non-empty array of positive integers`)
    }
  }
  if (hasOwn(input, "emails") && input["emails"] !== null) {
    const value = input["emails"]
    if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || !EMAIL.test(entry))) {
      errors.push("$.emails must be an array of email addresses")
    }
  }
  if (hasOwn(input, "filesize")) {
    const value = input["filesize"]
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) errors.push("$.filesize must be a positive integer")
  }
  if (hasOwn(input, "content_type")) {
    const value = input["content_type"]
    if (typeof value !== "string" || !MIME.test(value)) errors.push("$.content_type must be a MIME type")
  }
  if (hasOwn(input, "due_date") && input["due_date"] !== null) {
    const value = input["due_date"]
    if (typeof value !== "string" || !DATE.test(value)) errors.push("$.due_date must be YYYY-MM-DD")
  }
  if (hasOwn(input, "note_url") && input["note_url"] !== null) {
    const value = input["note_url"]
    if (typeof value !== "string") {
      errors.push("$.note_url must be a URL string")
    } else {
      try {
        const url = new URL(value)
        if (url.protocol !== "https:" && url.protocol !== "http:") errors.push("$.note_url must use http or https")
      } catch {
        errors.push("$.note_url must be a URL string")
      }
    }
  }
  if (tool === "suggest_field_updates") {
    const provided = ["note_id", "meeting_id", "note_url"].some((key) => input[key] !== null && input[key] !== undefined)
    if (!provided) errors.push("suggest_field_updates needs note_id, meeting_id or note_url")
  }
  if (tool === "upsert_entity_field_values" || tool === "upsert_list_entry_field_values") {
    const upserts = input["upserts"]
    if (!Array.isArray(upserts) || upserts.length === 0) {
      errors.push("$.upserts must be a non-empty array")
    } else {
      upserts.forEach((entry, index) => {
        if (!plain(entry)) {
          errors.push(`$.upserts[${index}] must be an object`)
          return
        }
        for (const key of Object.keys(entry)) {
          if (key !== "field_id" && key !== "value") errors.push(`$.upserts[${index}].${key} is not a declared argument`)
        }
        if (typeof entry["field_id"] !== "string" || entry["field_id"].trim() === "") errors.push(`$.upserts[${index}].field_id must be a non-empty string`)
        if (!hasOwn(entry, "value")) errors.push(`$.upserts[${index}].value is required`)
        else if (entry["value"] === undefined) errors.push(`$.upserts[${index}].value must be a JSON value, not undefined`)
      })
    }
  }
  if (CONFIRM_TOOLS.has(tool)) {
    if (typeof input["confirm"] !== "boolean") {
      errors.push("$.confirm must be true or false")
    } else if (requireApproved && input["confirm"] !== true) {
      errors.push("$.confirm must be true for an approved mutation")
    }
  } else if (hasOwn(input, "confirm")) {
    errors.push("$.confirm is not a declared argument for this tool")
  }
  return errors
}

/** Validate one action preview request against the manifest schema and the semantic rules. */
export function validateActionRequest(actionId: string, input: unknown, options: { readonly requireApproved?: boolean } = {}): string[] {
  const schema = ACTION_SCHEMAS.get(actionId)
  if (schema === undefined) return [`${actionId} is not a declared action`]
  if (!plain(input)) return ["the request must be an object"]
  const tool = actionId.slice("affinity.".length).replaceAll("-", "_")
  return [...checkSchema(schema, schema, input, "$"), ...checkSemantics(tool, input, options.requireApproved !== false)]
}

/** Validate one vendor tool request against its recorded input schema and the semantic rules. */
export function validateVendorRequest(tool: string, input: unknown, options: { readonly requireApproved?: boolean } = {}): string[] {
  const schema = VENDOR_TOOL_SCHEMAS.get(tool)
  if (schema === undefined) return [`${tool} is not a recorded vendor tool`]
  if (!plain(input)) return ["the request must be an object"]
  return [...checkSchema(schema, schema, input, "$"), ...checkSemantics(tool, input, options.requireApproved !== false)]
}

/** The fixture's action preview input is a commit-ready request; confirmable tools carry confirm: true. */
export function validateFixtureActionInput(actionId: string, input: unknown): string[] {
  return validateActionRequest(actionId, input, { requireApproved: true })
}

/** The fixture's raw MCP mutation arguments are commit-ready requests; confirmable tools carry confirm: true. */
export function validateFixtureRawInput(tool: string, input: unknown): string[] {
  return validateVendorRequest(tool, input, { requireApproved: true })
}
