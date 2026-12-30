/**
 * The repository style, as `how-we-work/repository-style.md` states it: the README's sections and contract, the docs
 * site and its job, the workflow that publishes it, the OpenCode release the plugin runs on, and no legacy word in
 * prose. This test keeps them true on every pull request, so a page that drifts from the manifest fails the gate.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { parse as parseYaml } from "yaml"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const exists = (path: string): boolean => existsSync(join(ROOT, path))

const SECTIONS = ["What it does", "Contract", "Highlights", "30-second start", "Documentation", "Capabilities", "Errors", "Development", "Release", "Licence"] as const

/** The five lines every README's contract holds, in the standard's order. */
const CONTRACT = ["For", "Not for", "Publishes", "Consumes", "Run by"] as const

/** The standard's legacy words, in prose: a fenced block, a comment and inline code are removed first. */
const APP = ["Jel", "ly"].join("")
const LEGACY: readonly { readonly what: string; readonly pattern: RegExp }[] = [
  {
    what: "an old repository path",
    pattern: new RegExp(`(?<!@)\\bjoe-broadhead/(?:opencode-[a-z0-9-]+|messaging|hey${APP.toLowerCase()}-deploy|[a-z0-9-]+-plugin)\\b`)
  },
  { what: "an old package name", pattern: /(?<![\w/@])opencode-mem(?:ory)?\b/ },
  { what: "a package name outside code", pattern: /@joe-broadhead\/[a-z0-9-]+/ },
  { what: "the app's old name", pattern: new RegExp(`\\bhey[\\s-]*${APP}\\b`, "i") },
  { what: "the app's old name, capitalised", pattern: new RegExp(`\\b${APP}\\b`) },
  { what: "the messaging product's old name", pattern: /\bParley\b/ },
  { what: "the memory product's old name", pattern: /\bMneme\b/ },
  { what: "an old artifacts name", pattern: new RegExp(`\\b${["to", "qan artifacts"].join("")}\\b`, "i") },
  { what: "history", pattern: /\b(?:split from|formerly|moved from|renamed from)\b/i }
]

/** The prose of a file: code blocks, HTML comments and inline code say nothing about a legacy word. */
function prose(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/`[^`\n]*`/g, "")
}

/** Every Markdown file below a directory, relative to the repository root. */
function markdownFiles(directory: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(join(ROOT, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`
    if (entry.isDirectory()) found.push(...markdownFiles(path))
    else if (entry.name.endsWith(".md")) found.push(path)
  }
  return found
}

/** The file that a relative link in the README names, or nothing when it leaves the repository. */
function localTarget(target: string): string | undefined {
  if (target.startsWith("http://") || target.startsWith("https://") || target.startsWith("mailto:") || target.startsWith("#")) return undefined
  const path = target.split("#")[0]?.split("?")[0] ?? ""
  return path === "" ? undefined : path
}

/** A section's body, from its heading to the next heading of the same level. */
function section(text: string, heading: string): string {
  const heads = [...text.matchAll(/^(#{1,6})\s+(.+)$/gm)]
  const at = heads.findIndex((match) => (match[2] ?? "").trim() === heading)
  if (at < 0) return ""
  const level = (heads[at]?.[1] ?? "").length
  const start = (heads[at]?.index ?? 0) + (heads[at]?.[0].length ?? 0)
  const next = heads.slice(at + 1).find((match) => (match[1] ?? "").length <= level)
  return text.slice(start, next?.index ?? text.length)
}

/** The README's contract lines, each label with its text: fences and comments go, code spans stay. */
function contractLines(text: string): { readonly label: string; readonly text: string }[] {
  const body = section(
    text
      .replace(/```[\s\S]*?```/g, "")
      .replace(/~~~[\s\S]*?~~~/g, "")
      .replace(/<!--[\s\S]*?-->/g, ""),
    "Contract"
  )
  return CONTRACT.flatMap((label) => {
    const match = new RegExp(`^\\s*[-*]\\s+\\*\\*${label}:\\*\\*(.*(?:\\n[ \\t]+\\S.*)*)`, "m").exec(body)
    return match ? [{ label, text: (match[1] ?? "").trim() }] : []
  })
}

/** The contract's pin, read from the manifest and the lockfile it installs from. */
function contractPin(): { readonly tag: string; readonly digest: string } {
  const pkg = JSON.parse(read("package.json")) as { readonly devDependencies?: Record<string, string> }
  const lock = JSON.parse(read("package-lock.json")) as { readonly packages?: Record<string, { readonly resolved?: string }> }
  const spec = pkg.devDependencies?.["@we-the-rebel-alliance/plugin-contract"] ?? ""
  const resolved = lock.packages?.["node_modules/@we-the-rebel-alliance/plugin-contract"]?.resolved ?? ""
  return { tag: spec.split("#")[1] ?? "", digest: resolved.split("#")[1] ?? "" }
}

describe("the README", () => {
  const readme = read("README.md")
  const text = prose(readme)

  test("has a title that is the product, not the package", () => {
    const title = /^#\s+(.+)$/m.exec(text)?.[1]?.trim() ?? ""
    expect(title).toBe("Affinity plugin for OpenCode")
  })

  test("has the standard's sections, in the standard's order", () => {
    const heads = [...text.matchAll(/^##\s+(.+)$/gm)].map((match) => (match[1] ?? "").trim().toLowerCase())
    const at = SECTIONS.map((section) => heads.findIndex((head) => head.startsWith(section.toLowerCase())))
    expect(at.filter((index) => index < 0)).toEqual([])
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  test("names every relative link, and each one resolves", () => {
    const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)]
      .map((match) => match[1] ?? "")
      .map(localTarget)
      .filter((target): target is string => target !== undefined)
    expect(links.length).toBeGreaterThan(0)
    expect(links.filter((target) => !exists(target))).toEqual([])
  })
})

describe("the contract", () => {
  const readme = read("README.md")
  const lines = contractLines(readme)
  const page = (): string => (exists("docs/reference/contract.md") ? read("docs/reference/contract.md") : "")

  test("is in the README right after What it does, in its five labelled lines", () => {
    const heads = [...prose(readme).matchAll(/^##\s+(.+)$/gm)].map((match) => (match[1] ?? "").trim())
    expect(heads[heads.indexOf("What it does") + 1]).toBe("Contract")
    expect(lines.map((line) => line.label)).toEqual([...CONTRACT])
    expect(lines.filter((line) => line.text === "")).toEqual([])
  })

  test("names the release artefacts, the pin and the hosts that run it", () => {
    const text = new Map(lines.map((line) => [line.label, line.text]))
    const publishes = text.get("Publishes") ?? ""
    for (const artefact of [".tgz", "conformance.json", "SHA256SUMS"]) expect(publishes).toContain(artefact)
    expect(publishes).toContain("capabilities.version")
    expect(publishes).toContain("manifest schema `2`")
    expect(publishes).toContain("2.6.7")

    const pin = contractPin()
    const consumes = text.get("Consumes") ?? ""
    expect(pin.tag).not.toBe("")
    expect(pin.digest).not.toBe("")
    expect(consumes).toContain(pin.tag)
    expect(consumes).toContain(pin.digest)
    expect(consumes).toContain("mcp.affinity.co")

    const run = text.get("Run by") ?? ""
    expect(run).toContain("OpenCode")
  })

  test("names the same tag and commit in every page that carries the pin", () => {
    const pin = contractPin()
    expect(pin.tag).toMatch(/^(?:v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|[0-9a-f]{40})$/)
    expect(pin.digest).toMatch(/^[0-9a-f]{40}$/)
    const pages = ["README.md", "docs/reference/contract.md", "CONTRIBUTING.md", "docs/development/testing.md"]
    for (const path of pages) {
      expect(read(path), path).toContain(pin.tag)
      expect(read(path), path).toContain(pin.digest)
    }
    // The README's Publishes line names the conformance report's contract version or commit.
    expect(contractLines(readme).find((line) => line.label === "Publishes")?.text ?? "").toContain(pin.tag)
  })

  test("says the same in full on the docs site, under Reference", () => {
    expect(exists("docs/reference/contract.md")).toBe(true)
    expect(read("mkdocs.yml")).toContain("Contract: reference/contract.md")
    for (const label of CONTRACT) {
      expect(section(page(), label).trim(), `${label} says something`).not.toBe("")
    }
    const pin = contractPin()
    expect(section(page(), "Publishes")).toContain(pin.tag)
    expect(section(page(), "Consumes")).toContain(pin.tag)
    expect(page()).toContain(pin.digest)
    for (const artefact of [".tgz", "conformance.json", "SHA256SUMS"]) expect(page()).toContain(artefact)
    expect(page()).toContain("mcp.affinity.co")
  })
})

describe("the docs site", () => {
  test("has the four sections and the pages the README links", () => {
    for (const directory of ["docs/getting-started", "docs/guides", "docs/reference", "docs/development"]) {
      expect(markdownFiles(directory), `${directory} holds a page`).not.toEqual([])
    }
    for (const page of [
      "docs/index.md",
      "docs/getting-started/installation.md",
      "docs/getting-started/quickstart.md",
      "docs/guides/changes.md",
      "docs/reference/errors.md",
      "docs/development/testing.md",
      "docs/development/ci.md",
      "docs/development/release.md"
    ]) {
      expect(exists(page), `${page} exists`).toBe(true)
    }
  })

  test("is Material on the standard's theme, with its own nav", () => {
    const config = read("mkdocs.yml")
    expect(config).toContain("name: material")
    expect(config).toContain("site_name: affinity-plugin")
    expect(config).toContain("repo_url: https://github.com/we-the-rebel-alliance/affinity-plugin")
    for (const section of ["Getting started:", "Guides:", "Reference:", "Development:"]) expect(config).toContain(section)
    for (const asset of ["docs/stylesheets/extra.css", "docs/javascripts/mermaid-init.js"]) expect(exists(asset), `${asset} exists`).toBe(true)
  })

  test("is strict, names its repository and keeps the tables extension", () => {
    const config = read("mkdocs.yml")
    expect(config).toMatch(/^strict: true$/m)
    expect(config).toMatch(/^repo_name: affinity-plugin$/m)
    expect(config).toMatch(/^\s+- tables$/m)
  })

  test("names every relative link on every page, and each one resolves", () => {
    const pages = markdownFiles("docs")
    expect(pages.length).toBeGreaterThan(0)
    const broken: string[] = []
    for (const page of pages) {
      const text = read(page)
        .replace(/```[\s\S]*?```/g, "")
        .replace(/`[^`\n]*`/g, "")
      for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        const target = localTarget(match[1] ?? "")
        if (target === undefined) continue
        if (!exists(join(dirname(page), target))) broken.push(`${page}: ${target}`)
      }
    }
    expect(broken).toEqual([])
  })

  test("pins every requirement with ==", () => {
    const requirements = read("docs/requirements.txt")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"))
    expect(requirements).not.toEqual([])
    expect(requirements.filter((line) => !line.includes("=="))).toEqual([])
  })
})

interface Job {
  readonly needs?: string | readonly string[]
  readonly if?: string
  readonly "runs-on"?: string
  readonly uses?: string
  readonly permissions?: Record<string, string>
  readonly with?: Record<string, unknown>
  readonly steps?: readonly { readonly run?: string; readonly uses?: string }[]
}

/** The organisation's reusable workflows, each at the ref this repository runs it from. */
const reusable = (name: string): string => `we-the-rebel-alliance/.github/.github/workflows/${name}@master`

/** The commit of `we-the-rebel-alliance/.github` the release workflow is pinned to. */
const RELEASE = "676c58ee37ae4d3661ffca68150f37bfe84adabc"

describe("the reusable workflows", () => {
  test("CI calls the reusable plugin CI on the public runner, install included, on the tested host", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as {
      readonly on?: { readonly merge_group?: unknown; readonly push?: { readonly branches?: readonly string[] } }
      readonly concurrency?: { readonly group?: string; readonly "cancel-in-progress"?: string }
      readonly jobs?: Record<string, Job>
    }
    const plugin = workflow.jobs?.["plugin"]
    expect(plugin?.uses).toBe(reusable("reusable-plugin-ci.yml"))
    expect(plugin?.with).toEqual({ runner: "boxd-public", install: true, "opencode-version": "2.6.7" })
    expect(plugin?.["runs-on"]).toBeUndefined()
    expect(workflow.on?.push?.branches).toEqual(["master"])
    expect(workflow.on?.merge_group).toBeDefined()
    expect(workflow.concurrency?.group).toBe("ci-${{ github.workflow }}-${{ github.ref }}")
    expect(workflow.concurrency?.["cancel-in-progress"]).toBe("${{ github.ref != 'refs/heads/master' }}")
  })

  test("CI runs the organisation's repository check on the public runner", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as { readonly jobs?: Record<string, Job> }
    const check = workflow.jobs?.["repo-check"]
    expect(check?.uses).toBe(reusable("reusable-repository-check.yml"))
    expect(check?.with).toEqual({ runner: "boxd-public", kind: "plugin" })
    expect(check?.["runs-on"]).toBeUndefined()
  })

  test("the pack check stays its own job, because the reusable check does not run it", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as { readonly jobs?: Record<string, Job> }
    const pack = workflow.jobs?.["pack"]
    expect(pack?.["runs-on"]).toBe("boxd-public")
    expect(pack?.steps?.map((step) => step.run)).toContain("npm run test:pack")
  })

  test("reports the one required check, named exactly ci, and it needs every other job", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as { readonly jobs?: Record<string, Job> }
    const ci = workflow.jobs?.["ci"]
    expect(ci?.if).toBe("always()")
    expect(ci?.needs).toEqual(["plugin", "pack", "docs", "brand", "repo-check"])
    expect(ci?.["runs-on"]).toBe("boxd-public")
  })

  test("release calls the reusable plugin release, pinned, with contents: write", () => {
    const workflow = parseYaml(read(".github/workflows/release.yml")) as {
      readonly on?: { readonly push?: { readonly tags?: readonly string[] } }
      readonly jobs?: Record<string, Job>
    }
    const release = workflow.jobs?.["release"]
    expect(release?.uses).toBe(`we-the-rebel-alliance/.github/.github/workflows/reusable-plugin-release.yml@${RELEASE}`)
    expect(release?.with).toEqual({ runner: "boxd-public" })
    expect(release?.permissions?.["contents"]).toBe("write")
    expect(workflow.on?.push?.tags).toEqual(["v*"])
  })

  test("the docs job builds strictly and proves the self-hosted faces", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as { readonly jobs?: Record<string, Job> }
    const docs = workflow.jobs?.["docs"]
    expect(docs?.["runs-on"]).toBe("boxd-public")
    const runs = docs?.steps?.map((step) => step.run ?? "").join("\n") ?? ""
    expect(runs).toContain("mkdocs build --strict")
    expect(runs).toContain("--md-code-font")
  })

  test("the brand job runs the guard the ci check needs", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as { readonly jobs?: Record<string, Job> }
    const brand = workflow.jobs?.["brand"]
    expect(brand?.["runs-on"]).toBe("boxd-public")
    expect(brand?.steps?.map((step) => step.run).filter((run) => run !== undefined)).toEqual(["bash scripts/brand-guard --self-test", "bash scripts/brand-guard"])
    expect(exists("scripts/brand-guard")).toBe(true)
    expect(exists("scripts/brand-allowlist.json")).toBe(true)
  })

  test("docs publishes the built site to Pages with every action pinned, on a push to master", () => {
    const workflow = parseYaml(read(".github/workflows/docs.yml")) as {
      readonly on?: { readonly push?: { readonly branches?: readonly string[] }; readonly workflow_dispatch?: unknown }
      readonly jobs?: Record<string, Job>
    }
    const build = workflow.jobs?.["build"]
    const deploy = workflow.jobs?.["deploy"]
    expect(build?.["runs-on"]).toBe("boxd-public")
    expect(deploy?.["runs-on"]).toBe("boxd-public")
    expect(deploy?.["needs"]).toBe("build")
    expect(deploy?.["if"]).toContain("refs/heads/master")
    expect(deploy?.permissions).toEqual({ pages: "write", "id-token": "write" })
    const uses = [...(build?.steps ?? []), ...(deploy?.steps ?? [])].map((step) => step.uses ?? "").filter((value) => value !== "")
    for (const action of ["actions/checkout@", "actions/configure-pages@", "actions/upload-pages-artifact@", "actions/deploy-pages@"]) {
      expect(
        uses.some((value) => value.startsWith(action) && /@[0-9a-f]{40}$/.test(value)),
        action
      ).toBe(true)
    }
    expect(workflow.on?.push?.branches).toEqual(["master"])
    expect(workflow.on?.workflow_dispatch).toBeDefined()
  })

  test("docs publishes with the runner's CA bundle, so the Pages actions trust its TLS", () => {
    const workflow = parseYaml(read(".github/workflows/docs.yml")) as { readonly env?: Record<string, string> }
    expect(workflow.env?.["NODE_EXTRA_CA_CERTS"]).toBe("/etc/ssl/certs/ca-certificates.crt")
  })
})

describe("the OpenCode release", () => {
  /** The exact beta host the manifest names, with its binary-evidence list. */
  const pkg = JSON.parse(read("package.json")) as {
    readonly capabilities: { readonly plugin: { readonly host: { readonly opencode: string; readonly tested: readonly string[] } } }
  }
  const host = pkg.capabilities.plugin.host
  const supported = host.opencode

  /** Every page whose prose names the host it runs on, and the workflow that installs it. */
  const pages = ["README.md", "AGENTS.md", "CONTRIBUTING.md", "vitest.config.ts", ...markdownFiles("docs")]
  /** A release number written where a page names the host: `OpenCode 2.6.7`, `the real 2.6.7 host`, `at 2.6.7`. */
  const NAMED = /(?:OpenCode|host|real|at)\s+`?(2\.\d+\.\d+)`?/g

  test("names the supported beta release wherever a page names the host it runs on", () => {
    expect(supported).toBe("2.6.7")
    expect(host.tested.every((release) => release === supported)).toBe(true)
    const stale: string[] = []
    for (const path of pages) {
      const text = read(path).replace(/```[\s\S]*?```/g, "")
      for (const match of text.matchAll(NAMED)) {
        if (match[1] !== supported) stale.push(`${path}: ${match[0]}`)
      }
    }
    expect(stale).toEqual([])
  })

  test("states the exact host in the README, the package manifest and the docs", () => {
    expect(read("README.md")).toContain(supported)
    expect(read("docs/reference/contract.md")).toContain(supported)
    expect(read("docs/getting-started/installation.md")).toContain(supported)
    expect(read(".github/workflows/ci.yml")).toContain('opencode-version: "2.6.7"')
  })
})

describe("the organisation's defaults", () => {
  test("live in .github, not here", () => {
    for (const path of [".github/ISSUE_TEMPLATE/bug.yml", ".github/ISSUE_TEMPLATE/feature.yml", ".github/PULL_REQUEST_TEMPLATE.md", "SECURITY.md"]) {
      expect(exists(path), `${path} duplicates a default owned by .github`).toBe(false)
    }
  })
})

describe("the package", () => {
  const pkg = JSON.parse(read("package.json")) as {
    readonly private?: unknown
    readonly description?: string
    readonly version?: string
    readonly devDependencies?: Record<string, string>
  }
  const lock = JSON.parse(read("package-lock.json")) as {
    readonly version?: string
    readonly packages?: Record<string, { readonly version?: string; readonly resolved?: string; readonly devDependencies?: Record<string, string> }>
  }

  test("is private, with a short description and no trailing full stop", () => {
    expect(pkg.private).toBe(true)
    expect(pkg.description).toBeDefined()
    expect((pkg.description ?? "").length).toBeLessThanOrEqual(120)
    expect(pkg.description ?? "").not.toMatch(/\.$/)
  })

  test("resolves the contract over https, so no workflow rewrites an ssh URL", () => {
    const spec = pkg.devDependencies?.["@we-the-rebel-alliance/plugin-contract"] ?? ""
    expect(spec).toMatch(/^git\+https:\/\/github\.com\/we-the-rebel-alliance\/plugin-contract\.git#(?:v|[0-9a-f]{40}$)/)
    expect(lock.packages?.["node_modules/@we-the-rebel-alliance/plugin-contract"]?.resolved).toMatch(/^git\+https:\/\//)
    expect(read("package-lock.json")).not.toMatch(/git\+ssh:/)
    for (const workflow of [".github/workflows/ci.yml", ".github/workflows/release.yml"]) {
      expect(read(workflow), `${workflow} still rewrites the contract's ssh URL`).not.toMatch(/insteadOf/)
    }
  })

  test("names the package version in the manifest, the lockfile and the changelog", () => {
    const version = pkg.version ?? ""
    expect(version).toMatch(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)
    expect(version).toBe("0.0.11")
    expect(lock.version).toBe(version)
    expect(lock.packages?.[""]?.version).toBe(version)
    expect(lock.packages?.[""]?.devDependencies?.["@we-the-rebel-alliance/plugin-contract"]).toBe(pkg.devDependencies?.["@we-the-rebel-alliance/plugin-contract"])
    expect(read("CHANGELOG.md")).toMatch(new RegExp(`^## \\[?${version.replaceAll(".", "\\.")}\\]? (?:- |\\()\\d{4}-\\d{2}-\\d{2}\\)?$`, "m"))
  })
})

describe("the standard's links", () => {
  test("every plugin-contract page a file links names one under docs/reference/", () => {
    const pages = markdownFiles("docs")
    const files = ["README.md", "AGENTS.md", "CONTRIBUTING.md", ...pages]
    const links = files.flatMap((file) =>
      [...read(file).matchAll(/https:\/\/github\.com\/we-the-rebel-alliance\/plugin-contract\/blob\/[^/\s)]+\/([^\s)#]+)/g)].map((match) => ({ file, page: match[1] ?? "" }))
    )
    expect(links.length).toBeGreaterThan(0)
    expect(links.filter(({ page }) => !page.startsWith("docs/reference/"))).toEqual([])
  })
})

describe("the product names", () => {
  /** The words a standalone repository never carries, assembled so this test does not carry them either. */
  const BRANDS = [["jel", "ly"].join(""), ["to", "qan"].join(""), ["ru", "ne"].join("")]
  const [first, second, compact] = BRANDS
  const BRAND = new RegExp(`(?:${first}|${second})|(^|[^a-z0-9])${compact}s?([^a-z0-9]|$)`, "i")
  const SKIP = new Set([".git", "node_modules", ".venv", "site", "coverage", ".pack-test", "release"])
  const BINARY = /\.(?:png|woff2|tgz)$/

  /** Every tracked-looking text file below a directory, relative to the repository root. */
  function textFiles(directory: string): string[] {
    const found: string[] = []
    for (const entry of readdirSync(join(ROOT, directory), { withFileTypes: true })) {
      if (SKIP.has(entry.name)) continue
      const path = directory === "." ? entry.name : `${directory}/${entry.name}`
      if (entry.isDirectory()) found.push(...textFiles(path))
      else if (!BINARY.test(entry.name)) found.push(path)
    }
    return found
  }

  test("appear nowhere in the tree, the built bundle included", () => {
    const hits = textFiles(".").filter((path) => BRAND.test(path) || BRAND.test(read(path)))
    expect(hits).toEqual([])
  })
})

describe("the legacy words", () => {
  const metadata = ["README.md", "mkdocs.yml", "AGENTS.md", "CONTRIBUTING.md", "SECURITY.md", "package.json"].filter(exists)
  const docs = markdownFiles("docs").filter((path) => !/^docs\/(?:decisions|adr|adrs)\//.test(path))

  test("appear in no README, docs page or metadata file", () => {
    const hits: string[] = []
    for (const path of [...metadata, ...docs]) {
      const lines = prose(read(path)).split(/\r?\n/)
      for (const { what, pattern } of LEGACY) {
        const at = lines.findIndex((line) => pattern.test(line))
        if (at >= 0) hits.push(`${path}:${at + 1}: ${what}`)
      }
    }
    expect(hits).toEqual([])
  })

  test("and neither does an issue, decision or pull request number in the README", () => {
    // A link destination such as `#30-second-start` is an anchor, not a number a person reads in the prose.
    const lines = prose(read("README.md"))
      .replace(/\]\([^)\s]*\)/g, "]")
      .split(/\r?\n/)
    const hits = lines.flatMap((line, index) => (/#\d+/.test(line) || /\bD\d{3,4}\b/.test(line) ? [`README.md:${index + 1}`] : []))
    expect(hits).toEqual([])
  })
})
