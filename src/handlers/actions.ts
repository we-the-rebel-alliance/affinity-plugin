/**
 * The declared actions: one preview and one commit for every write-capable Affinity tool.
 *
 * Affinity's own tools write; this plugin adds no write of its own. Each action wraps the vendor tool in the contract's
 * preview-then-commit pair (contract §8): the preview answers the exact call, with the account and every field the
 * person is about to change, and writes nothing; the commit reads that plan and runs the vendor tool as the account the
 * plan recorded. A plan is minted, bound and spent once by the register, so an app can show it and confirm it with a
 * host-signed grant, and an agent can reach the same write through its permission ask.
 *
 * The action id is `affinity.<tool>` in its dotted, hyphenated form, the preview is `preview_<tool>` and the commit is
 * `commit_<tool>`, with `_token` dropped from the two file-token names. The commit's input is the contract's `{ planId }`;
 * the vendor input travels in the plan, never in the commit call.
 */
import type { HandlerTable, MethodCall, MethodHandler } from "@we-the-rebel-alliance/plugin-contract/register"
import { RegisterError, refusal } from "@we-the-rebel-alliance/plugin-contract/register"
import { manifest } from "../manifest.ts"
import type { Provider } from "../provider/index.ts"

/** A person-readable name for a vendor tool: `create_company` reads "create company". */
const human = (tool: string): string => tool.replaceAll("_", " ")

/** What a change reaches, in one line a person can read before confirming. */
function reaches(effect: string, tool: string, account: string): string {
  if (effect === "irreversible") return `Run Affinity's ${human(tool)} in the ${account} account's shared CRM. This cannot be undone.`
  if (effect === "notify") return `Run Affinity's ${human(tool)} in the ${account} account's shared CRM. Other people or Affinity itself will see it.`
  return `Run Affinity's ${human(tool)} in the ${account} account's shared CRM. A later write can change it back.`
}

/** The fields a person reviews, in a stable order, clipped to what a change line may carry. */
function fieldLines(input: Readonly<Record<string, unknown>>): string[] {
  const lines: string[] = []
  for (const [name, value] of Object.entries(input)) {
    if (name === "account" || value === undefined) continue
    const shown = typeof value === "string" ? value : JSON.stringify(value)
    const line = `${name}: ${shown}`
    lines.push(line.length <= 500 ? line : `${line.slice(0, 497)}...`)
    if (lines.length >= 19) break
  }
  return lines
}

/** The one answer shape every commit validates: the account, Affinity's result, and the contract's untrusted mark. */
const ACTION_ANSWER = {
  type: "object",
  properties: {
    account: { type: "string", title: "Account" },
    output: { title: "Output" },
    trust: { type: "string", enum: ["untrusted"], title: "Trust" }
  },
  required: ["account", "output", "trust"],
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

/** Every action's preview and commit handler, in the names the manifest declares. */
export function actionHandlers(provider: Provider): HandlerTable {
  const handlers: Record<string, MethodHandler> = {}
  for (const action of manifest.actions) {
    const tool = action.id.slice("affinity.".length).replaceAll("-", "_")
    const input = action.input as { properties?: Record<string, unknown>; required?: string[] }
    const confirms = input.properties?.["confirm"] !== undefined
    const properties = { ...(input.properties ?? {}) }
    delete properties["account"]
    const previewInput = {
      ...action.input,
      properties,
      required: (input.required ?? []).filter((name) => name !== "account")
    }
    handlers[action.preview] = {
      description: `Preview Affinity's ${human(tool)} write: show exactly what it will change, without writing.`,
      input: previewInput,
      output: ACTION_ANSWER,
      async run(callInput, call) {
        const output = { account: call.account, ...callInput, ...(confirms ? { confirm: true } : {}) }
        return {
          method: action.commit,
          output,
          changes: [reaches(action.effect, tool, call.account), ...fieldLines(output)],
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
        const { account: _account, ...vendorInput } = planned
        if (confirms) vendorInput["confirm"] = true
        const output = await provider.call(call.account, tool, vendorInput, call)
        return { account: call.account, output, trust: "untrusted" as const }
      }
    }
  }
  return handlers
}
