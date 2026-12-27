/**
 * Routes for the raw Affinity write tools that duplicate declared actions.
 *
 * Each raw tool name maps to its declared action id. The shared allowance resolves that id to the action's preview and
 * commit through the manifest, so a direct raw write names the matching plan and commit.
 */
import type { McpActionRouteInput } from "@we-the-rebel-alliance/plugin-contract/register"
import { manifest } from "./manifest.ts"

/** Every raw Affinity write a declared action also makes, mapped to that action's id. */
export const RAW_WRITE_ROUTES: Readonly<Record<string, McpActionRouteInput>> = Object.fromEntries(
  manifest.actions.map((action) => [action.id.slice("affinity.".length).replaceAll("-", "_"), action.id])
)
