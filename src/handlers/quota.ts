/**
 * Affinity's shared monthly API quota is measured in MCP calls, not US dollars.
 *
 * Both sources declare `metered` with no price units: the per-call USD price is unknown, never free or zero. Every
 * plugin answer that calls Affinity reports its exact dispatched MCP calls in `cost`, identity checks included, as
 * call counts only. A vendor tool may make further provider calls inside its own execution; the plugin does not invent
 * a dollar bound for them.
 */
const QUOTA_UNIT = "call"

/** The cost shape every quota-bearing answer declares: exact Affinity MCP call counts, with no USD amount. */
export const QUOTA_COST_SCHEMA = {
  type: "object",
  properties: {
    units: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        properties: {
          per: { type: "string", minLength: 1 },
          count: { type: "integer", minimum: 0 }
        },
        required: ["per", "count"],
        additionalProperties: false
      }
    }
  },
  required: ["units"],
  additionalProperties: false
} as const

/** One answer's exact Affinity MCP calls, as quota units with no USD price. */
export function quotaCost(calls: number): { readonly units: readonly { readonly per: string; readonly count: number }[] } {
  return { units: [{ per: QUOTA_UNIT, count: calls }] }
}
