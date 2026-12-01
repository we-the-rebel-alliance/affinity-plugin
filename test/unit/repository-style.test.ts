/**
 * The repository style, as `how-we-work/repository-style.md` states it: the README's sections and contract, the docs
 * site and its job, and no legacy word in prose. `scripts/repository-check` checks the same rules from outside; this
 * test keeps them true between runs, so a pull request that breaks one fails the repository's own gate.
 */
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { parse as parseYaml } from "yaml"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const exists = (path: string): boolean => existsSync(join(ROOT, path))

const SECTIONS = ["What it does", "Contract", "Highlights", "30-second start", "Documentation", "Development", "Release", "Licence"] as const

/** The five lines every README's contract holds, in the standard's order. */
const CONTRACT = ["For", "Not for", "Publishes", "Consumes", "Run by"] as const

/** The standard's legacy words, in prose: a fenced block, a comment and inline code are removed first. */
const APP = ["Jel", "ly"].join("")
const LEGACY: readonly { readonly what: string; readonly pattern: RegExp }[] = [
  { what: "an old repository path", pattern: /(?<!@)\bjoe-broadhead\/(?:opencode-[a-z0-9-]+|messaging|heyjelly-deploy|[a-z0-9-]+-plugin)\b/ },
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
    expect(publishes).toContain(">=2.4.1 <2.5.0")

    const pin = contractPin()
    const consumes = text.get("Consumes") ?? ""
    expect(pin.tag).not.toBe("")
    expect(pin.digest).not.toBe("")
    expect(consumes).toContain(pin.tag)
    expect(consumes).toContain(pin.digest)
    expect(consumes).toContain("mcp.affinity.co")

    const run = text.get("Run by") ?? ""
    expect(run).toContain("OpenCode")
    expect(run).toContain("managed")
    expect(run).toContain("deploy")
  })

  test("says the same in full on the docs site, under Reference", () => {
    expect(exists("docs/reference/contract.md")).toBe(true)
    expect(read("mkdocs.yml")).toContain("Contract: reference/contract.md")
    for (const label of CONTRACT) {
      expect(section(page(), label).trim(), `${label} says something`).not.toBe("")
    }
    const pin = contractPin()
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
  readonly steps?: readonly { readonly run?: string }[]
}

/** A workflow's step scripts, in order across its jobs. */
function stepScripts(path: string): string[] {
  const workflow = parseYaml(read(path)) as { readonly jobs?: Record<string, Job> }
  return Object.values(workflow.jobs ?? {}).flatMap((job) => (job.steps ?? []).map((step) => step.run ?? ""))
}

/** The first step and trimmed line that match the pattern, with the step's place in the workflow. */
function findLine(path: string, pattern: RegExp): { readonly at: number; readonly line: string } | undefined {
  for (const [at, script] of stepScripts(path).entries()) {
    for (const line of script.split("\n")) {
      if (pattern.test(line.trim())) return { at, line: line.trim() }
    }
  }
  return undefined
}

describe("the release", () => {
  test("writes SHA256SUMS with bare names and checks it, so sha256sum -c passes on a download", () => {
    const write = findLine(".github/workflows/release.yml", /sha256sum\b.*> .*SHA256SUMS\)?$/)
    expect(write, "release.yml writes no SHA256SUMS").toBeDefined()
    expect(write?.line, "release.yml writes SHA256SUMS with a folder in each name").toBe("(cd release && sha256sum ./*.tgz ./conformance.json > SHA256SUMS)")
    const check = findLine(".github/workflows/release.yml", /sha256sum -c SHA256SUMS\)?$/)
    expect(check, "release.yml does not check SHA256SUMS").toBeDefined()
    expect(check?.line, "release.yml checks SHA256SUMS somewhere else").toBe("(cd release && sha256sum -c SHA256SUMS)")
    expect(check?.at, "release.yml checks SHA256SUMS before it writes them").toBeGreaterThan(write?.at ?? Number.MAX_SAFE_INTEGER)

    const directory = mkdtempSync(join(tmpdir(), "release-sums-"))
    const download = mkdtempSync(join(tmpdir(), "release-download-"))
    try {
      mkdirSync(join(directory, "release"))
      writeFileSync(join(directory, "release", "example-0.0.0.tgz"), "the tarball")
      writeFileSync(join(directory, "release", "conformance.json"), "{}\n")
      execFileSync("bash", ["-c", `set -euo pipefail\n${write?.line}\n${check?.line}`], { cwd: directory, stdio: "pipe" })
      const sums = readFileSync(join(directory, "release", "SHA256SUMS"), "utf8")
        .trim()
        .split("\n")
      expect(sums, "SHA256SUMS does not name both release files").toHaveLength(2)
      for (const line of sums) {
        const name = line.split(/\s+/).slice(1).join(" ")
        expect(name, `SHA256SUMS names ${name}, not a file beside it`).toMatch(/^\.\/[^/]+$/)
      }
      for (const file of ["example-0.0.0.tgz", "conformance.json", "SHA256SUMS"]) {
        copyFileSync(join(directory, "release", file), join(download, file))
      }
      execFileSync("sha256sum", ["-c", "SHA256SUMS"], { cwd: download, stdio: "pipe" })
    } finally {
      rmSync(directory, { recursive: true, force: true })
      rmSync(download, { recursive: true, force: true })
    }
  })
})

describe("CI", () => {
  test("builds the site strictly on boxd-public, and the required ci check needs it", () => {
    const workflow = parseYaml(read(".github/workflows/ci.yml")) as { readonly jobs?: Record<string, Job> }
    const docs = workflow.jobs?.["docs"]
    expect(docs?.["runs-on"]).toBe("boxd-public")
    expect(docs?.steps?.some((step) => step.run?.includes("mkdocs build --strict"))).toBe(true)
    expect(workflow.jobs?.["ci"]?.needs).toBe("docs")
  })

  test("publishes the site only on a push to master", () => {
    const workflow = parseYaml(read(".github/workflows/docs.yml")) as {
      readonly on?: { readonly push?: { readonly branches?: readonly string[] } }
      readonly permissions?: Record<string, string>
      readonly jobs?: Record<string, Job>
    }
    expect(workflow.on?.push?.branches).toContain("master")
    expect(workflow.permissions?.["pages"]).toBe("write")
    expect(workflow.jobs?.["build"]?.if).toBeUndefined()
    expect(workflow.jobs?.["deploy"]?.needs).toBe("build")
    expect(workflow.jobs?.["deploy"]?.if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/master'")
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
    const lines = prose(read("README.md")).split(/\r?\n/)
    const hits = lines.flatMap((line, index) => (/#\d+/.test(line) || /\bD\d{3,4}\b/.test(line) ? [`README.md:${index + 1}`] : []))
    expect(hits).toEqual([])
  })
})
