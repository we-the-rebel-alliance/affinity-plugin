/**
 * The built bundle in the real OpenCode 2.6.7 host (the kit's `createHost`): its id, its namespace, every own method,
 * its RPC methods, its per-alias access rules and a status that validates.
 *
 * The kit's T1 is the hard gate and runs the same host; this test keeps a fast, readable proof beside it, and it is the
 * one place a test asserts what a person's agent actually sees.
 */

import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { evaluate } from "@we-the-rebel-alliance/plugin-contract/access"
import { createHost } from "@we-the-rebel-alliance/plugin-contract/kit"
import { afterAll, describe, expect, test } from "vitest"
import { manifest } from "../../src/manifest.ts"

const DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), "..", "..")

/** The version this checkout builds, so a bump changes one line. */
const PACKAGE_VERSION = (JSON.parse(readFileSync(join(DIRECTORY, "package.json"), "utf8")) as { version: string }).version
const OPTIONS = { access: "all", accounts: { work: {}, personal: {} } }
const OPEN = [{ action: "*", resource: "*", effect: "allow" as const }]

const host = await createHost({ directory: DIRECTORY, version: "2.6.7", pluginId: "affinity", options: OPTIONS })
afterAll(async () => {
  await host.close()
})

describe("the plugin on OpenCode 2.6.7", () => {
  test("loads under its manifest's name and namespace", () => {
    expect(host.failure).toBeUndefined()
    expect(host.refusal).toBeUndefined()
    expect(host.definition?.id).toBe("affinity")
    expect(host.namespace).toEqual({ name: "affinity", description: manifest.plugin.summary })
  })

  test("registers exactly its own methods as tools, and every one in Code Mode", () => {
    const own = Object.keys(manifest.methods)
      .filter((method) => !method.startsWith("mcp:"))
      .sort()
    expect(host.tools.map((tool) => tool.id).sort()).toEqual(own.map((method) => `affinity_${method}`))
    for (const tool of host.tools) {
      expect(tool.namespace).toBe("affinity")
      expect(tool.permission).toBe(`affinity.${String(tool.id).slice("affinity_".length)}`)
      expect(tool.codemode).not.toBe(false)
    }
  })

  test("registers the same methods over RPC, with no bus event", () => {
    const own = Object.keys(manifest.methods)
      .filter((method) => !method.startsWith("mcp:"))
      .sort()
    expect(host.rpc?.id).toBe("affinity")
    expect([...(host.rpc?.methods ?? [])].sort()).toEqual(own)
    expect(host.rpc?.events).toEqual([])
  })

  test("answers status over RPC with a validating answer", async () => {
    const answer = await host.call("status", {}, { rules: OPEN })
    expect(answer.ok).toBe(true)
    if (!answer.ok) return
    const status = answer.output as { name: string; version: string; host: unknown; state: string; accounts: { alias: string; state: string }[]; nextStep: string | null }
    expect(status.name).toBe("affinity")
    expect(status.version).toBe(PACKAGE_VERSION)
    expect(status.host).toEqual({
      version: "2.6.7",
      range: "2.6.7",
      tested: [],
      note: "OpenCode 2.6.7 is the supported target for affinity, and has not been recorded as tested yet."
    })
    // No Affinity sign-in exists in this host: the honest state is "sign in", or an error while the host is still connecting.
    expect(["needs_sign_in", "error"]).toContain(status.state)
    expect(status.accounts.map((account) => account.alias)).toEqual(["work", "personal"])
    for (const account of status.accounts) expect(["needs_sign_in", "error"]).toContain(account.state)
    expect(typeof status.nextStep).toBe("string")
  })

  test("asks for the account over RPC, and refuses an alias it does not serve", async () => {
    const missing = await host.call("events_list", {}, { rules: OPEN })
    expect(missing).toMatchObject({ ok: false, code: "ACCOUNT_REQUIRED" })
    const unknown = await host.call("events_list", { account: "nobodyhere" }, { rules: OPEN })
    expect(unknown).toMatchObject({ ok: false, code: "ACCOUNT_UNKNOWN" })
  })

  test("puts the method's action and its operations through the host's real permission gate", async () => {
    // No Affinity server is connected in this host, so the handler refuses after the gate: a refusal that is not
    // PERMISSION_DENIED proves the gate allowed `<alias>:<operation>` under an allow rule.
    const allowed = await host.call("events_list", { account: "work" }, { rules: OPEN, askProbe: "approval" })
    expect(allowed.ok).toBe(false)
    if (!allowed.ok) expect(allowed.code).not.toBe("PERMISSION_DENIED")

    const denied = await host.call("events_list", { account: "work" }, { rules: [{ action: "affinity.events_list", resource: "*", effect: "deny" }], askProbe: "refusal" })
    expect(denied).toMatchObject({ ok: false, code: "PERMISSION_DENIED" })
  })

  test("installs per-alias allow-by-default rules, with ask-changes asking and read-only denying mutations", { timeout: 30_000 }, async () => {
    const rules = host.agents.find((agent) => agent.id === "build")?.permissions ?? []
    expect(rules.length).toBeGreaterThan(0)
    expect(evaluate(rules, "affinity.events_list", "*")).toBe("allow")
    expect(evaluate(rules, "affinity-work_get_lists", "*")).toBe("allow")
    // Access all allows every non-denied method by default under plugin-contract v0.8.3.
    expect(evaluate(rules, "affinity-work_create_company", "*")).toBe("allow")
    expect(evaluate(rules, "affinity.commit_create_company", "*")).toBe("allow")
    expect(evaluate(rules, "affinity-personal_delete_company", "*")).toBe("allow")
    expect(evaluate(rules, "affinity.commit_delete_company", "*")).toBe("allow")
    expect(evaluate(rules, "affinity-work_send_feedback", "*")).toBe("allow")
    expect(evaluate(rules, "affinity.commit_send_feedback", "*")).toBe("allow")

    const ask = await createHost({ directory: DIRECTORY, version: "2.6.7", pluginId: "affinity", options: { ...OPTIONS, access: "ask-changes" } })
    try {
      const held = ask.agents.find((agent) => agent.id === "build")?.permissions ?? []
      expect(evaluate(held, "affinity.events_list", "*")).toBe("allow")
      expect(evaluate(held, "affinity-work_get_lists", "*")).toBe("allow")
      expect(evaluate(held, "affinity-work_create_company", "*")).toBe("ask")
      expect(evaluate(held, "affinity.commit_create_company", "*")).toBe("ask")
      expect(evaluate(held, "affinity-work_send_feedback", "*")).toBe("ask")
      expect(evaluate(held, "affinity.commit_send_feedback", "*")).toBe("ask")
    } finally {
      await ask.close()
    }

    const readOnly = await createHost({ directory: DIRECTORY, version: "2.6.7", pluginId: "affinity", options: { ...OPTIONS, access: "read-only" } })
    try {
      const held = readOnly.agents.find((agent) => agent.id === "build")?.permissions ?? []
      expect(evaluate(held, "affinity.events_list", "*")).toBe("allow")
      expect(evaluate(held, "affinity-work_get_lists", "*")).toBe("allow")
      expect(evaluate(held, "affinity-work_create_company", "*")).toBe("deny")
      expect(evaluate(held, "affinity.commit_create_company", "*")).toBe("deny")
      expect(evaluate(held, "affinity-work_send_feedback", "*")).toBe("deny")
      expect(evaluate(held, "affinity.commit_send_feedback", "*")).toBe("deny")
      expect(evaluate(held, "affinity.commit_delete_company", "*")).toBe("deny")
    } finally {
      await readOnly.close()
    }
  })
})
