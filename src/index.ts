/**
 * The plugin's server entry: one `register` call wires its methods through the contract's doors, and the `accounts`
 * module registers one Affinity MCP server per alias. The two skills are read from `skills/<id>/SKILL.md` and
 * registered through `ctx.skill.transform`.
 *
 * Affinity's MCP tools stay its own: the manifest declares read tools as `mcp:<tool>` rows and no code here writes a
 * pass-through tool. The plugin's own work is its reads (`accounts_list`, `events_list`, `probe`), its `status`, and the
 * preview and commit handlers that wrap each write-capable tool as a declared action. It passes the kit's shared
 * MCP action allowance to `register`, so the inner vendor call of an in-flight action commit (or preview dry run) runs
 * without a second question while direct calls to the vendor's own write tools ask every time; it installs no tool
 * execute hook and receives no webhook, so there is no nudge to emit.
 */
import { Plugin } from "@opencode/plugin"
import { accountsOf } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { assertHost, createMcpActionAllowance, register } from "@we-the-rebel-alliance/plugin-contract/register"
import { accountDetailsFor, registerAffinityAccounts } from "./accounts.ts"
import { createHandlers } from "./handlers/index.ts"
import { manifest, version } from "./manifest.ts"
import { RAW_WRITE_ROUTES } from "./mcp-routes.ts"
import { createProvider } from "./provider/index.ts"
import { readSkills, registerSkills } from "./skills.ts"

export default Plugin.define({
  id: manifest.plugin.name,
  async setup(ctx) {
    assertHost(ctx, manifest)
    // Check every skill before anything registers, so a malformed file fails setup with one clear error.
    const skills = readSkills()
    const options = (ctx.options ?? {}) as Record<string, unknown>
    const authRevision = new Map<string, number>()
    const accounts = await registerAffinityAccounts(ctx, manifest, options, {
      onRevoke: (alias) => {
        authRevision.set(alias, (authRevision.get(alias) ?? 0) + 1)
      }
    })
    const plan = accountsOf(manifest, options)
    const aliases = plan.ok ? plan.value.accounts.map((account) => account.alias) : ["default"]
    const allowance = createMcpActionAllowance({ plugin: manifest.plugin.name, aliases, manifest, routes: RAW_WRITE_ROUTES })
    const registration = await register(
      ctx,
      manifest,
      createHandlers({
        provider: createProvider(ctx, allowance),
        hostVersion: ctx.app.version,
        accountProblems: [...accounts.problems, ...(plan.ok ? [] : plan.problems)],
        profiles: plan.ok ? plan.value.accounts : [],
        accountDetails: (alias) => accountDetailsFor(ctx, alias),
        credentialRevision: async (alias) => {
          const details = await accountDetailsFor(ctx, alias)
          return [details.integrationID ?? "", details.credentialID ?? "", details.active ? "active" : "inactive", String(authRevision.get(alias) ?? 0)].join(":")
        }
      }),
      { telemetry: { version }, mcpGuard: allowance }
    )
    const skillRegistration = await registerSkills(ctx, skills)
    return async () => {
      await accounts.dispose()
      await skillRegistration.dispose()
      await registration.dispose()
    }
  }
})
