/**
 * The plugin's server entry: one `register` call wires its methods through the contract's doors, and the `accounts`
 * module registers one Affinity MCP server per alias. The two skills are read from `skills/<id>/SKILL.md` and
 * registered through `ctx.skill.transform`.
 *
 * Affinity's MCP tools stay its own: the manifest declares read tools as `mcp:<tool>` rows and no code here writes a
 * pass-through tool. The plugin's own work is its reads (`accounts_list`, `events_list`, `probe`), its `status`, and the
 * preview and commit handlers that wrap each write-capable tool as a declared action. It installs no per-request hook: it
 * makes no write of its own and receives no webhook, so there is no nudge to emit.
 */
import { Plugin } from "@opencode/plugin"
import { accountsOf } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { assertHost, register } from "@we-the-rebel-alliance/plugin-contract/register"
import { accountDetailsFor, registerAffinityAccounts } from "./accounts.ts"
import { createIdentityCache } from "./handlers/events.ts"
import { createHandlers } from "./handlers/index.ts"
import { manifest, version } from "./manifest.ts"
import { createProvider } from "./provider/index.ts"
import { readSkills, registerSkills } from "./skills.ts"

export default Plugin.define({
  id: manifest.plugin.name,
  async setup(ctx) {
    assertHost(ctx, manifest)
    // Check every skill before anything registers, so a malformed file fails setup with one clear error.
    const skills = readSkills()
    const options = (ctx.options ?? {}) as Record<string, unknown>
    const identityCache = createIdentityCache()
    const accounts = await registerAffinityAccounts(ctx, manifest, options, {
      onRevoke: (alias) => {
        identityCache.delete(alias)
      }
    })
    const plan = accountsOf(manifest, options)
    const registration = await register(
      ctx,
      manifest,
      createHandlers({
        provider: createProvider(ctx),
        hostVersion: ctx.app.version,
        accountProblems: [...accounts.problems, ...(plan.ok ? [] : plan.problems)],
        profiles: plan.ok ? plan.value.accounts : [],
        accountDetails: (alias) => accountDetailsFor(ctx, alias, identityCache.get(alias)?.owner.label),
        identityCache
      }),
      { telemetry: { version } }
    )
    const skillRegistration = await registerSkills(ctx, skills)
    return async () => {
      await accounts.dispose()
      await skillRegistration.dispose()
      await registration.dispose()
    }
  }
})
