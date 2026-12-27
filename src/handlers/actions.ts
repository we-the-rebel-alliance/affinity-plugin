/**
 * The declared actions: one preview and one commit for every write-capable Affinity tool.
 *
 * Affinity's own tools write; this plugin adds no write of its own. Each action wraps the vendor tool in the contract's
 * preview-then-commit pair (contract §8): the preview shows the exact account, targets, recipients and full payload
 * without writing, and binds the verified tenant, CRM user and credential revision into the plan; the commit re-reads
 * that sign-in freshly and compares the binding before it checks the write scope and runs the vendor tool. A plan is
 * minted, bound and spent once by the register, so an app can show it and confirm it with a host-signed grant, and an
 * agent can reach the same write through its permission ask.
 *
 * The action id is `affinity.<tool>` in its dotted, hyphenated form, the preview is `preview_<tool>` and the commit is
 * `commit_<tool>`, with `_token` dropped from the two file-token names. The commit's input is the contract's `{ planId }`;
 * the vendor input travels in the plan, never in the commit call.
 */
import type { HandlerTable, MethodCall, MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { RegisterError, refusal, refusalOf } from "@we-the-rebel-alliance/plugin-contract/register"
import { manifest } from "../manifest.ts"
import type { Provider } from "../provider/index.ts"
import { QUOTA_COST_SCHEMA, quotaCost } from "./quota.ts"
import { type ActionBinding, type CredentialRevision, requireScope, sameBinding, signInBinding, WRITE_SCOPE } from "./scope.ts"

/** What a commit failure tells the person when Affinity may already have applied the change. */
const CHECK_FIRST = "Check Affinity for the change before starting a new preview; do not retry automatically."
/** The contract's bounds on the confirm lines a preview may show. */
const CHANGE_LINES_MAX = 20
const CHANGE_LINE_MAX = 500

/** A person-readable name for a vendor tool: `create_company` reads "create company". */
const human = (tool: string): string => tool.replaceAll("_", " ")

/** Exact JSON on one line, with line separators escaped so a value cannot forge another change line. */
function safeValue(value: unknown): string {
  const shown = JSON.stringify(value) ?? String(value)
  return shown.replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")
}

/** Trim a trailing unmatched backslash so slicing a JSON string never leaves a half-escape. */
function trimTrailingBackslash(value: string): string {
  let end = value.length
  while (end > 0 && value[end - 1] === "\\") end -= 1
  return (value.length - end) % 2 === 1 ? value.slice(0, -1) : value
}

/** Keep a single line within `CHANGE_LINE_MAX`, ending with an ellipsis when cut. */
function boundedLine(prefix: string, body: string): string {
  const clean = body
    .replace(/\s+/g, " ")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
    .trim()
  const full = `${prefix}${clean}`
  if (full.length <= CHANGE_LINE_MAX) return full
  const suffix = "…"
  const budget = Math.max(0, CHANGE_LINE_MAX - prefix.length - suffix.length)
  let head = clean.slice(0, budget)
  if (head.length > 0 && head.charCodeAt(head.length - 1) >= 0xd800 && head.charCodeAt(head.length - 1) <= 0xdbff) {
    head = head.slice(0, -1)
  }
  return `${prefix}${head.trimEnd()}${suffix}`
}

/** One field line for the preview: exact JSON when it fits, or its first part and length with the whole value in `output`. */
function fieldLine(name: string, value: unknown): string {
  const full = safeValue(value)
  const exact = `${name}: ${full}`
  if (exact.length <= CHANGE_LINE_MAX) return exact
  const isArray = Array.isArray(value)
  const length = typeof value === "string" ? value.length : isArray ? value.length : full.length
  const unit = isArray ? (length === 1 ? "item" : "items") : length === 1 ? "character" : "characters"
  const suffix = `… (${length.toLocaleString("en-US")} ${unit}, whole ${isArray ? "list" : "text"} in \`output\`)`
  const prefix = `${name}: `
  const budget = Math.max(0, CHANGE_LINE_MAX - prefix.length - suffix.length)
  let head = trimTrailingBackslash(full.slice(0, budget))
  if (head.length > 0 && head.charCodeAt(head.length - 1) >= 0xd800 && head.charCodeAt(head.length - 1) <= 0xdbff) {
    head = head.slice(0, -1)
  }
  return `${prefix}${head}${suffix}`
}

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined

/** Read the structured object from a vendor tool result, or its JSON text when structured output is absent. */
function answerPayload(answer: unknown): Record<string, unknown> | undefined {
  const top = asRecord(answer)
  if (top === undefined) return undefined
  const output = asRecord(top["output"])
  if (output !== undefined) return output
  if (Array.isArray(top["content"])) {
    for (const part of top["content"]) {
      const entry = asRecord(part)
      if (typeof entry?.["text"] !== "string") continue
      try {
        const parsed = asRecord(JSON.parse(entry["text"]))
        if (parsed !== undefined) return parsed
      } catch {
        // Non-JSON text part.
      }
    }
  }
  return top
}

/** Format an id or short list of ids for the lead sentence so the target fits in the first 160 characters. */
function formatIds(value: unknown): string | undefined {
  if (typeof value === "number" || typeof value === "string") return String(value)
  if (!Array.isArray(value) || value.length === 0) return undefined
  const shown = value.slice(0, 5).map((item) => String(item))
  const rest = value.length - shown.length
  return rest > 0 ? `${shown.join(", ")} (+${rest} more)` : shown.join(", ")
}

const QUOTA_LINE = "Affinity calls use the firm's shared monthly API quota; the per-call USD price is unknown."

/** Short target-first first line: what happens, to whom, and what cannot be undone. */
function leadLine(effects: readonly string[], tool: string, account: string, output: Readonly<Record<string, unknown>>): string {
  const count = (key: string): number => (Array.isArray(output[key]) ? (output[key] as unknown[]).length : 0)
  const noun = (key: string, singular: string, plural: string): string => (count(key) === 1 ? singular : plural)
  switch (tool) {
    case "delete_company": {
      const ids = formatIds(output["company_ids"])
      return `Delete ${ids === undefined ? "companies" : `${noun("company_ids", "company", "companies")} ${ids}`} in ${account} for the whole firm. This cannot be undone.`
    }
    case "delete_person": {
      const ids = formatIds(output["person_ids"])
      return `Delete ${ids === undefined ? "people" : `${noun("person_ids", "person", "people")} ${ids}`} in ${account} for the whole firm. This cannot be undone.`
    }
    case "delete_note": {
      const ids = formatIds(output["note_ids"])
      return `Delete ${ids === undefined ? "notes" : `${noun("note_ids", "note", "notes")} ${ids}`} in ${account} for the whole firm. This cannot be undone.`
    }
    case "delete_opportunity": {
      const ids = formatIds(output["opportunity_ids"])
      return `Delete ${ids === undefined ? "opportunities" : `${noun("opportunity_ids", "opportunity", "opportunities")} ${ids}`} in ${account} for the whole firm. This cannot be undone.`
    }
    case "delete_list_entries": {
      const ids = formatIds(output["list_entry_ids"])
      const list = output["list_id"] !== undefined ? ` from list ${String(output["list_id"])}` : ""
      return `Remove ${ids === undefined ? "list entries" : `${noun("list_entry_ids", "list entry", "list entries")} ${ids}`}${list} in ${account}. This cannot be undone.`
    }
    case "delete_field": {
      const field = output["field_id"] !== undefined ? ` ${String(output["field_id"])}` : ""
      const scope = output["list_id"] !== undefined && output["list_id"] !== null ? ` on list ${String(output["list_id"])}` : output["field_id"] !== undefined ? " (global)" : ""
      return `Delete field${field}${scope} in ${account} for the whole firm. This cannot be undone.`
    }
    case "delete_list_field_dropdown_option": {
      const option = output["dropdown_option_id"] !== undefined ? ` ${String(output["dropdown_option_id"])}` : ""
      const field = output["field_id"] !== undefined ? ` from ${String(output["field_id"])}` : ""
      const list = output["list_id"] !== undefined ? ` on list ${String(output["list_id"])}` : ""
      return `Delete dropdown option${option}${field}${list} in ${account}. This cannot be undone.`
    }
    case "delete_reminder": {
      const reminder = output["reminder_id"] !== undefined ? ` ${String(output["reminder_id"])}` : ""
      return `Delete reminder${reminder} in ${account}. This cannot be undone.`
    }
    case "merge_companies": {
      const primary = output["primary_company_id"]
      const duplicate = output["duplicate_company_id"]
      if (primary !== undefined && duplicate !== undefined) {
        return `Merge duplicate company ${String(duplicate)} into primary ${String(primary)} in ${account}. This cannot be undone.`
      }
      return `Merge companies in ${account} for the whole firm. This cannot be undone.`
    }
    case "merge_persons": {
      const primary = output["primary_person_id"]
      const duplicate = output["duplicate_person_id"]
      if (primary !== undefined && duplicate !== undefined) {
        return `Merge duplicate person ${String(duplicate)} into primary ${String(primary)} in ${account}. This cannot be undone.`
      }
      return `Merge people in ${account} for the whole firm. This cannot be undone.`
    }
    case "create_note": {
      const sharing = output["sharing_type"]
      if (sharing === "private") return `Create private note (only you and, for a meeting, its internal attendees can read it) in ${account}'s shared CRM.`
      if (sharing === "shared") return `Create shared note (selected people/teams) in ${account}'s shared CRM. Other people or Affinity itself will see it.`
      if (sharing === "public") return `Create public note (everyone in the firm can read it) in ${account}'s shared CRM. Other people or Affinity itself will see it.`
      return `Create note (${output["parent_note_id"] == null ? "firm default sharing" : "a reply, shared like its root note"}) in ${account}'s shared CRM. Other people or Affinity itself will see it.`
    }
    case "update_note": {
      const note = output["note_id"] !== undefined ? ` ${String(output["note_id"])}` : ""
      const sharing = output["sharing_type"]
      const visibility =
        sharing === "private"
          ? " (private: only you and, for a meeting, its internal attendees can read it)"
          : sharing === "shared"
            ? " (shared with selected people/teams)"
            : sharing === "public"
              ? " (public: everyone in the firm can read it)"
              : ""
      return `Update note${note}${visibility} in ${account}'s shared CRM.${sharing === "private" ? "" : " Other people or Affinity itself will see it."}`
    }
    default: {
      const consequences: string[] = []
      if (effects.includes("notify")) consequences.push("Other people or Affinity itself will see it.")
      if (effects.includes("spend")) consequences.push("This may cost money.")
      if (effects.includes("irreversible")) consequences.push("This cannot be undone.")
      return boundedLine("", `Run Affinity's ${human(tool)} in the ${account} account's shared CRM.${consequences.length === 0 ? "" : ` ${consequences.join(" ")}`}`)
    }
  }
}

/** One true sentence saying what else is lost, replaced, or defaulted by the vendor tool. */
function lossWarning(tool: string, output: Readonly<Record<string, unknown>>): string | undefined {
  const replaces = (keys: readonly (readonly [string, string])[]): string | undefined => {
    const present = keys.filter(([key]) => Array.isArray(output[key]))
    if (present.length === 0) return undefined
    const labels = present.map(([, label]) => label)
    const clearing = present.some(([key]) => (output[key] as unknown[]).length === 0)
    const listText = labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`
    return clearing ? `Replaces the whole list of ${listText} (an empty list clears it).` : `Replaces the whole list of ${listText}; omitted ones are removed.`
  }
  switch (tool) {
    case "delete_company":
      return "Also deletes list entries on all lists, field values and tagged reminders. Notes, files, people and opportunities are kept."
    case "delete_person":
      return "Also deletes list entries on all lists, field values, tagged reminders, notes they wrote and person field values pointing to them. Other notes, files, emails and meetings are kept."
    case "delete_note":
      return "Also deletes attached files and, for a root note, every reply under it. Attached people, companies and opportunities are kept."
    case "delete_opportunity":
      return "Also removes its list entry. Deleting the opportunity cannot be undone."
    case "delete_list_entries":
      return "Removes only the list membership on company or person lists; the underlying entities are kept."
    case "delete_field":
      return "Also deletes every value set on this field across all records that use it."
    case "delete_list_field_dropdown_option":
      return "Also removes this option from every list entry that has it selected."
    case "merge_companies":
      return "Moves the duplicate company's data onto the primary and deletes or hides the duplicate (or replaces both when a global company is involved)."
    case "merge_persons":
      return "Moves the duplicate person's data (notes, list entries, relationships) onto the primary and deletes the duplicate."
    case "update_company":
      return replaces([["person_ids", "people"]])
    case "update_person":
      return replaces([
        ["emails", "email addresses"],
        ["company_ids", "companies"]
      ])
    case "update_note":
      return replaces([
        ["person_ids", "people"],
        ["company_ids", "companies"],
        ["opportunity_ids", "opportunities"],
        ["share_with_person_ids", "shared people"],
        ["share_with_team_ids", "shared teams"]
      ])
    case "update_opportunity": {
      const replace = replaces([
        ["company_ids", "companies"],
        ["person_ids", "people"]
      ])
      if (output["is_restricted"] === true) {
        return replace === undefined
          ? "Restricting an opportunity cannot be undone through this tool."
          : `${replace} Restricting an opportunity cannot be undone through this tool.`
      }
      return replace
    }
    case "create_note":
      return output["sharing_type"] == null && output["parent_note_id"] == null ? "Without sharing_type, the organization's default sharing setting applies." : undefined
    case "create_opportunity":
      return output["restricted"] === true ? "Only users on the allow list can see a restricted opportunity." : undefined
    default:
      return undefined
  }
}

/** Summarise names, counts and warning returned by Affinity's `confirm: false` dry run. */
function dryRunLines(answer: unknown): string[] {
  const payload = answerPayload(answer)
  if (payload === undefined) return []
  const parts: string[] = []
  const names: string[] = []
  for (const key of ["companies_preview", "persons_preview", "opportunities_preview", "entries_preview"]) {
    const items = payload[key]
    if (!Array.isArray(items)) continue
    for (const item of items) {
      const entry = asRecord(item)
      if (entry === undefined) continue
      const label = entry["name"] ?? entry["display_name"] ?? entry["title"]
      const id = entry["id"]
      if (typeof label === "string" && label.trim() !== "") names.push(id !== undefined ? `${label.trim()} (${String(id)})` : label.trim())
      else if (id !== undefined) names.push(String(id))
    }
  }
  for (const [key, role] of [
    ["primary_company", "primary"],
    ["duplicate_company", "duplicate"],
    ["primary_person", "primary"],
    ["duplicate_person", "duplicate"]
  ] as const) {
    const entry = asRecord(payload[key])
    if (entry === undefined) continue
    const label = typeof entry["name"] === "string" && entry["name"].trim() !== "" ? entry["name"].trim() : undefined
    const id = entry["id"]
    if (label !== undefined) names.push(`${role}: ${label}${id !== undefined ? ` (${String(id)})` : ""}`)
    else if (id !== undefined) names.push(`${role}: ${String(id)}`)
  }
  for (const key of ["field", "dropdown_option"]) {
    const entry = asRecord(payload[key])
    if (entry === undefined) continue
    const label = typeof entry["name"] === "string" ? entry["name"].trim() : typeof entry["text"] === "string" ? entry["text"].trim() : undefined
    if (label !== undefined && label !== "") names.push(`${key.replaceAll("_", " ")}: ${label}`)
  }
  if (typeof payload["list_name"] === "string" && payload["list_name"].trim() !== "") parts.push(`list: ${payload["list_name"].trim()}`)
  if (names.length > 0) parts.push(`targets: ${names.join(", ")}`)
  if (typeof payload["total"] === "number") parts.push(`total: ${payload["total"]}`)
  if (typeof payload["records_with_values"] === "number") parts.push(`records with values: ${payload["records_with_values"]}`)
  if (typeof payload["records_with_option"] === "number") parts.push(`records with option: ${payload["records_with_option"]}`)
  if (typeof payload["global_count"] === "number" && payload["global_count"] > 0) parts.push(`global (cannot delete): ${payload["global_count"]}`)
  if (typeof payload["internal_count"] === "number" && payload["internal_count"] > 0) parts.push(`internal (cannot delete): ${payload["internal_count"]}`)
  const related = asRecord(payload["related_totals"])
  if (related !== undefined && typeof related["list_entries"] === "number") {
    parts.push(`list entries deleted: ${related["list_entries"]}${related["partial"] === true ? " (partial)" : ""}`)
  }
  if (typeof payload["summary"] === "string" && payload["summary"].trim() !== "") parts.push(payload["summary"].trim())
  const lines: string[] = []
  if (parts.length > 0) lines.push(boundedLine("Affinity preview: ", parts.join("; ")))
  if (typeof payload["warning"] === "string" && payload["warning"].trim() !== "") lines.push(boundedLine("Affinity warning: ", payload["warning"]))
  return lines
}

/**
 * The reviewable disclosure: target-first lead sentence, any side-loss or replacement warning, Affinity's dry-run
 * names/counts when available, one line per field (shortening over-long values while keeping the whole value in
 * `output`), and the shared quota sentence last.
 */
function disclosure(effects: readonly string[], tool: string, account: string, output: Readonly<Record<string, unknown>>, dryRun: readonly string[] = []): string[] {
  const lines = [leadLine(effects, tool, account, output)]
  const loss = lossWarning(tool, output)
  if (loss !== undefined) lines.push(boundedLine("", loss))
  lines.push(...dryRun)
  const fields = Object.entries(output).filter(([name, value]) => name !== "account" && value !== undefined)
  if (lines.length + fields.length + 1 > CHANGE_LINES_MAX) {
    throw new RegisterError(
      refusal(
        "INPUT_INVALID",
        `${human(tool)} has ${fields.length} fields, more than the ${CHANGE_LINES_MAX - lines.length - 1} a preview can disclose beside its effect lines`,
        "Split the change into smaller calls so every target and field is shown."
      )
    )
  }
  for (const [name, value] of fields) lines.push(fieldLine(name, value))
  lines.push(QUOTA_LINE)
  return lines
}

/** The one answer shape every commit validates: the account, Affinity's result, its call cost and the untrusted mark. */
const ACTION_ANSWER = {
  type: "object",
  properties: {
    account: { type: "string", title: "Account" },
    output: { title: "Output" },
    cost: QUOTA_COST_SCHEMA,
    trust: { type: "string", enum: ["untrusted"], title: "Trust" }
  },
  required: ["account", "output", "cost", "trust"],
  additionalProperties: false
} as const

/** The plan a preview wrote, checked before the commit runs the vendor tool. */
function plannedOf(call: MethodCall, tool: string): Record<string, unknown> {
  const plan = call.plan
  const output = typeof plan === "object" && plan !== null && !Array.isArray(plan) ? (plan as { output?: unknown }).output : undefined
  if (typeof output !== "object" || output === null || Array.isArray(output)) {
    throw new RegisterError(refusal("PLAN_INVALID", `${tool}'s plan carries no call to commit`, "Preview the action again, then commit the planId it answers."))
  }
  return output as Record<string, unknown>
}

/** The exact verified sign-in binding the preview stored in its private plan data. */
function plannedBinding(call: MethodCall, tool: string): ActionBinding {
  const plan = call.plan
  const binding = typeof plan === "object" && plan !== null && !Array.isArray(plan) ? (plan as { binding?: unknown }).binding : undefined
  const record = typeof binding === "object" && binding !== null && !Array.isArray(binding) ? (binding as Record<string, unknown>) : undefined
  const values = record === undefined ? undefined : [record["account"], record["tenant"], record["user"], record["email"], record["credentialRevision"]]
  if (values === undefined || values.some((value) => typeof value !== "string" || value === "")) {
    throw new RegisterError(
      refusal("PLAN_INVALID", `${tool}'s plan carries no sign-in binding`, "Preview the action again so the plan binds the verified sign-in, then commit its planId.")
    )
  }
  return {
    account: values[0] as string,
    tenant: values[1] as string,
    user: values[2] as string,
    email: values[3] as string,
    credentialRevision: values[4] as string
  }
}

/** A commit failure that is not a refusal before dispatch is treated as an uncertain outcome, never an invitation to retry. */
function uncertain(error: unknown): never {
  const held = refusalOf(error)
  if (held !== undefined && (held.code === "PERMISSION_DENIED" || held.code === "SCOPE_MISSING" || held.code === "NEEDS_SIGN_IN")) throw error
  const code = held?.code ?? "UNAVAILABLE"
  const fallback = error instanceof Error ? (error.message.split(/\r?\n/, 1)[0] ?? "the commit failed") : String(error)
  const what = held?.what ?? (fallback === "" ? "the commit failed" : fallback)
  const details =
    held === undefined
      ? {}
      : {
          ...(held.account === undefined ? {} : { account: held.account }),
          ...(held.shortfall === undefined ? {} : { shortfall: held.shortfall }),
          ...(held.retryAfterSec === undefined ? {} : { retryAfterSec: held.retryAfterSec })
        }
  throw new RegisterError(refusal(code, what, CHECK_FIRST, details))
}

/** Options the handler table gives the action handlers. */
export interface ActionOptions {
  /** A non-secret host credential/account revision for the alias, read again before dispatch. */
  readonly credentialRevision?: CredentialRevision | undefined
}

/** Every action's preview and commit handler, in the names the manifest declares. */
export function actionHandlers(provider: Provider, options: ActionOptions = {}): HandlerTable {
  const handlers: Record<string, MethodHandler> = {}
  for (const action of manifest.actions) {
    const tool = action.id.slice("affinity.".length).replaceAll("-", "_")
    const input = action.input as { properties?: Record<string, unknown>; required?: string[] }
    const confirms = input.properties?.["confirm"] !== undefined
    const properties = { ...(input.properties ?? {}) }
    delete properties["account"]
    const required = (input.required ?? []).filter((name) => name !== "account")
    const previewInput = {
      ...action.input,
      properties,
      required
    }
    handlers[action.preview] = {
      description: `Preview Affinity's ${human(tool)} write: show exactly what it will change in the shared CRM, without writing.`,
      input: previewInput,
      output: ACTION_ANSWER,
      async run(callInput, call) {
        const output = { account: call.account, ...callInput, ...(confirms ? { confirm: true } : {}) }
        let changes = disclosure(action.effects, tool, call.account, output)
        const { binding } = await signInBinding(provider, call.account, call, options.credentialRevision)
        let called = 1
        const hasRequired = required.every((name) => name === "confirm" || callInput[name] !== undefined)
        if (confirms && hasRequired) {
          called = 2
          const dryRunAnswer = await provider.call(call.account, tool, { ...callInput, confirm: false }, call)
          const dryRun = dryRunLines(dryRunAnswer)
          if (dryRun.length > 0) changes = disclosure(action.effects, tool, call.account, output, dryRun)
        }
        return {
          method: action.commit,
          binding,
          output,
          changes,
          cost: quotaCost(called),
          trust: "untrusted" as const
        }
      }
    }
    handlers[action.commit] = {
      description: `Commit a previewed Affinity ${human(tool)} write.`,
      input: { type: "object", properties: {}, additionalProperties: false },
      output: ACTION_ANSWER,
      async run(_input, call) {
        const planned = plannedOf(call, tool)
        if (planned["account"] !== call.account) {
          throw new RegisterError(
            refusal("PLAN_INVALID", `${tool}'s plan belongs to another account`, "Preview the action again for this account, then commit the planId it answers.")
          )
        }
        const binding = plannedBinding(call, tool)
        if (binding.account !== call.account) {
          throw new RegisterError(
            refusal("PLAN_INVALID", `${tool}'s plan belongs to another account`, "Preview the action again for this account, then commit the planId it answers.")
          )
        }
        const { account: _account, binding: _binding, ...vendorInput } = planned
        if (confirms) vendorInput["confirm"] = true
        const current = await signInBinding(provider, call.account, call, options.credentialRevision)
        if (!sameBinding(binding, current.binding)) {
          throw new RegisterError(
            refusal(
              "PLAN_INVALID",
              `${tool}'s plan was previewed for another sign-in or credential revision`,
              "Preview the action again for the current verified sign-in, then commit the new planId."
            )
          )
        }
        requireScope(current.user, WRITE_SCOPE, call.account)
        let output: unknown
        try {
          output = await provider.call(call.account, tool, vendorInput, call)
        } catch (error) {
          uncertain(error)
        }
        return { account: call.account, output, cost: quotaCost(2), trust: "untrusted" as const }
      }
    }
  }
  return handlers
}
