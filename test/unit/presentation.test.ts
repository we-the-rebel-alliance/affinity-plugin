/**
 * Host-owned sign-in and connection screens: the sidecar is neutral, the requested scopes match the OAuth challenge,
 * an unfamiliar scope stays visible and escaped, and verified scopes replace requested scopes only after a matching
 * probe observation for the selected alias.
 */
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { type ConnectionTarget, connectionPage, connectionView, parsePresentation } from "@we-the-rebel-alliance/plugin-contract/presentation"
import { describe, expect, test } from "vitest"
import { OAUTH_SCOPE } from "../../src/accounts.ts"
import { manifest } from "../../src/manifest.ts"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const load = (path: string): Record<string, unknown> => JSON.parse(readFileSync(join(ROOT, path), "utf8")) as Record<string, unknown>
const rawPresentation = load("presentation.v1.json")
const presentation = parsePresentation(rawPresentation, manifest)

interface ScreenFixture {
  readonly label: string
  readonly input: {
    readonly stage: "review"
    readonly account: string
    readonly scopes: readonly string[]
    readonly theme?: "auto" | "light" | "dark"
    readonly brand?: { readonly name: string; readonly accent?: string }
  }
  readonly expect: {
    readonly stage: string
    readonly provider: string
    readonly title: string
    readonly accountLabel: string
    readonly account: string
    readonly brand?: string
    readonly access: readonly { readonly scope: string; readonly description: string }[]
  }
}

const target: ConnectionTarget = {
  host: "host-1",
  subject: "person-1",
  workspace: "workspace-1",
  provider: "affinity",
  alias: "work",
  attempt: "attempt-1"
}

describe("the connection sidecar", () => {
  test("matches the v2 manifest, stays neutral and describes every requested scope", () => {
    expect(presentation.schemaVersion).toBe(1)
    expect(presentation.provider).toEqual({ id: "affinity", label: "Affinity" })
    expect(presentation.connection?.setup).toEqual({ kind: "provider_registration", audience: "admin" })
    expect(presentation.connection?.instructions ?? "").toContain("requested mcp scopes")
    const scopes = OAUTH_SCOPE.split(" ")
    expect(Object.keys(presentation.connection?.scopeDescriptions ?? {}).sort()).toEqual([...scopes].sort())
    for (const description of Object.values(presentation.connection?.scopeDescriptions ?? {})) expect(description.trim()).not.toBe("")
    expect(JSON.stringify(rawPresentation)).not.toContain("Northwind")
  })

  test("renders the neutral and alternate-brand fixtures without leaking a host brand into the neutral screen", () => {
    const fixtures = ["fixtures/presentation/neutral.json", "fixtures/presentation/alternate-brand.json"].map((path) => load(path) as unknown as ScreenFixture)
    expect(fixtures.map((fixture) => fixture.label)).toEqual(["neutral", "alternate-brand"])
    for (const fixture of fixtures) {
      const input = { presentation, ...fixture.input }
      const view = connectionView(input)
      expect(view, fixture.label).toMatchObject({
        stage: fixture.expect.stage,
        provider: fixture.expect.provider,
        title: fixture.expect.title,
        accountLabel: fixture.expect.accountLabel,
        account: fixture.expect.account,
        access: fixture.expect.access
      })
      const page = connectionPage(input)
      expect(page, fixture.label).toContain('lang="en-GB"')
      expect(page, fixture.label).toContain('data-stage="review"')
      expect(page, fixture.label).toContain(`Requested access (${fixture.input.scopes.length})`)
      if (fixture.expect.brand === undefined) expect(page, fixture.label).not.toContain("Northwind Desk")
      else {
        expect(page, fixture.label).toContain(fixture.expect.brand)
        expect(page, fixture.label).toContain('data-theme="dark"')
        expect(page, fixture.label).toContain("--accent:#3454bc")
      }
    }
  })

  test("keeps an unfamiliar scope visible and escapes text in the page", () => {
    const input = { presentation, stage: "review" as const, scopes: ["mcp.read", "mcp.<hidden>"], title: "<Host & Co>" }
    const view = connectionView(input)
    expect(view.access).toEqual([
      { scope: "mcp.read", description: "Read CRM data available to your account, including meetings and companies." },
      { scope: "mcp.<hidden>", description: "mcp.<hidden>" }
    ])
    const page = connectionPage(input)
    expect(page).toContain("mcp.&lt;hidden&gt;")
    expect(page).toContain("&lt;Host &amp; Co&gt;")
    expect(page).not.toContain("<hidden>")
    expect(page).not.toContain("<script")
  })

  test("shows verified granted scopes after a matching probe, and refuses a wrong account", () => {
    const verified = { target, state: "ready" as const, grantedScopes: ["mcp.read"] }
    const connected = connectionView({ presentation, stage: "connected", target, observation: verified, scopes: OAUTH_SCOPE.split(" ") })
    expect(connected.stage).toBe("connected")
    expect(connected.access).toEqual([{ scope: "mcp.read", description: "Read CRM data available to your account, including meetings and companies." }])
    expect(connectionPage({ presentation, stage: "connected", target, observation: verified })).toContain("Granted access (1)")

    const wrongAlias = { ...verified, target: { ...target, alias: "personal" } }
    expect(connectionView({ presentation, stage: "connected", target, observation: wrongAlias }).stage).toBe("failed")
    const wrongSubject = { ...verified, target: { ...target, subject: "person-2" } }
    expect(connectionView({ presentation, stage: "connected", target, observation: wrongSubject }).stage).toBe("failed")
    // A callback without a fresh observation is still verifying, never connected.
    expect(connectionView({ presentation, stage: "received", target }).stage).toBe("received")
    expect(connectionView({ presentation, stage: "connected", target }).stage).toBe("verifying")
  })
})
