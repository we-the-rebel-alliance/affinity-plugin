/**
 * The plugin's server entry: one `register` call wires its methods through the contract's doors, and the `accounts`
 * module registers one Affinity MCP server per static or dynamic alias. The two skills are read from
 * `skills/<id>/SKILL.md` and registered through `createQuietSurface` so a disconnected plugin registers none.
 *
 * Affinity's MCP tools stay its own: the manifest declares read tools as `mcp:<tool>` rows and no code here writes a
 * pass-through tool. The plugin's own work is its reads (`accounts_list`, `events_list`, `probe`), its dynamic account
 * controls (`accounts_add`, `accounts_remove`), its `status`, and the preview and commit handlers that wrap each
 * write-capable tool as a declared action. It passes the kit's shared MCP action allowance to `register`, refreshed as
 * dynamic accounts change, so the inner vendor call of an in-flight action commit (or preview dry run) runs without a
 * second question while direct calls to the vendor's own write tools ask every time; it installs no tool execute hook
 * and receives no webhook, so there is no nudge to emit.
 */
import { Plugin } from "@opencode/plugin"
import { type AccountSignal, accountStatuses, accountsOf, createQuietSurface, hasConnectedAccount } from "@we-the-rebel-alliance/plugin-contract/accounts"
import { assertHost, createMcpActionAllowance, type McpActionAllowance, register } from "@we-the-rebel-alliance/plugin-contract/register"
import { accountDetailsFor, registerAffinityAccounts } from "./accounts.ts"
import { createDailyCallBudget, readDailyCallLimit } from "./daily-limit.ts"
import { createHandlers } from "./handlers/index.ts"
import { manifest, version } from "./manifest.ts"
import { RAW_WRITE_ROUTES } from "./mcp-routes.ts"
import { createPersistedOwners } from "./owner-cache.ts"
import { createProvider } from "./provider/index.ts"
import { readSkills, registerSkills } from "./skills.ts"

/** An `McpActionAllowance` that refreshes whenever dynamic accounts are added or removed. */
function dynamicMcpAllowance(getAliases: () => readonly string[]): McpActionAllowance {
  let cachedKey = ""
  let cached: McpActionAllowance | undefined
  const current = (): McpActionAllowance => {
    const aliases = getAliases()
    const key = JSON.stringify([...aliases].sort())
    if (cached === undefined || key !== cachedKey) {
      cachedKey = key
      cached = createMcpActionAllowance({
        plugin: manifest.plugin.name,
        aliases,
        manifest,
        routes: RAW_WRITE_ROUTES
      })
    }
    return cached
  }
  return {
    dispatch: (callId, action) => current().dispatch(callId, action),
    allows: (callId, action) => current().allows(callId, action),
    routeFor: (actionOrTool) => current().routeFor(actionOrTool),
    get actions() {
      return current().actions
    }
  }
}

export default Plugin.define({
  id: manifest.plugin.name,
  async setup(ctx) {
    assertHost(ctx, manifest)
    // Check every skill before anything registers, so a malformed file fails setup with one clear error.
    const skills = readSkills()
    const options = (ctx.options ?? {}) as Record<string, unknown>
    const dailyCallLimit = readDailyCallLimit(options)
    const dailyBudget = createDailyCallBudget({ storage: ctx.storage, limit: dailyCallLimit })
    const plan = accountsOf(manifest, options)
    const authRevision = new Map<string, number>()
    const credentialRevision = async (alias: string) => {
      const details = await accountDetailsFor(ctx, alias)
      return [details.integrationID ?? "", details.credentialID ?? "", details.active ? "active" : "inactive", String(authRevision.get(alias) ?? 0)].join(":")
    }
    const owners = createPersistedOwners(ctx.storage, async (alias) => {
      const details = await accountDetailsFor(ctx, alias)
      if (!details.active || !details.integrationID || !details.credentialID) return undefined
      return { integrationID: details.integrationID, credentialID: details.credentialID }
    })
    let getAliases = (): readonly string[] => (plan.ok ? plan.value.accounts.map((account) => account.alias) : [])
    const allowance = dynamicMcpAllowance(() => getAliases())
    const provider = createProvider(ctx, allowance)

    let syncSkillSurface: (() => Promise<void>) | undefined
    const accounts = await registerAffinityAccounts(ctx, manifest, options, {
      onRevoke: (alias) => {
        authRevision.set(alias, (authRevision.get(alias) ?? 0) + 1)
        owners.clear(alias)
      },
      onStatusChange: async () => {
        await syncSkillSurface?.()
      }
    })
    getAliases = () => accounts.profiles().map((account) => account.alias)

    const currentStatuses = async () => {
      const profiles = accounts.profiles()
      const signals: Record<string, AccountSignal> = {}
      for (const profile of profiles) {
        const state = await provider.serverState(profile.alias).catch(() => ({ state: "unknown" as const }))
        signals[profile.alias] = state.state === "connected" ? { state: "ready" } : state.state === "needs_auth" ? { state: "needs_sign_in" } : { state: "error" }
      }
      return accountStatuses(profiles, signals)
    }

    const skillSurface = await createQuietSurface({
      connected: hasConnectedAccount(await currentStatuses()),
      register: async () => {
        const reg = await registerSkills(ctx, skills)
        return () => reg.dispose()
      }
    })
    syncSkillSurface = async () => {
      await skillSurface.setConnected(hasConnectedAccount(await currentStatuses()))
    }

    const registration = await register(
      ctx,
      manifest,
      createHandlers({
        provider,
        hostVersion: ctx.app.version,
        accountProblems: [...accounts.problems, ...(plan.ok ? [] : plan.problems)],
        profiles: plan.ok ? plan.value.accounts : [],
        getAccounts: () => accounts.profiles(),
        dynamicAccounts: accounts,
        onStatuses: async (statuses) => {
          await skillSurface.setConnected(hasConnectedAccount(statuses))
        },
        owners,
        dailyBudget,
        accountDetails: (alias) => accountDetailsFor(ctx, alias),
        credentialRevision
      }),
      {
        telemetry: { version },
        mcpGuard: allowance,
        getAccounts: () => accounts.profiles()
      }
    )
    return async () => {
      syncSkillSurface = undefined
      await accounts.dispose()
      await skillSurface.dispose()
      await registration.dispose()
    }
  }
})
