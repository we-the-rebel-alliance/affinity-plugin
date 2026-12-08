/**
 * The lockfile's advisory floors: what `npm ci` installs must be past every advisory that names an affected release
 * range. The test reads the committed lockfile rather than an audit, so an advisory cannot be ignored or allow-listed
 * and a falling back resolution fails the gate.
 *
 * cross-spawn 7.0.0 to 7.0.6 carries GHSA-ghv9-86vm-4v8m (CVE-2026-137199, command injection on Windows when spawning
 * batch files); 7.1.0 is the first release past it, and the manifest asks for 7.1.2.
 */
import { readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const read = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), "utf8"))

interface Lockfile {
  readonly packages?: Record<string, { readonly version?: string }>
}

interface Package {
  readonly overrides?: Record<string, string>
}

/** A version as three numbers, so a floor compares without a dependency of its own. */
function version(text: string): readonly [number, number, number] {
  const [major = 0, minor = 0, patch = 0] = text.split(".").map((part) => Number.parseInt(part, 10))
  return [major, minor, patch]
}

/** Whether `candidate` is at or above `floor`. */
function atLeast(candidate: string, floor: string): boolean {
  const left = version(candidate)
  const right = version(floor)
  for (const at of [0, 1, 2] as const) {
    if (left[at] !== right[at]) return left[at] > right[at]
  }
  return true
}

/** Every lockfile entry whose package is `name`, with the path npm keyed it by. */
function entries(lockfile: Lockfile, name: string): { readonly path: string; readonly version: string }[] {
  return Object.entries(lockfile.packages ?? {}).flatMap(([path, entry]) => {
    const settled = path.split("node_modules/").pop() ?? ""
    return settled === name && entry.version !== undefined ? [{ path, version: entry.version }] : []
  })
}

describe("the devDependencies", () => {
  interface Manifest {
    readonly devDependencies?: Record<string, string>
  }

  /** Every `@opencode/*` package the sources, tests and scripts import, by package name. */
  function imported(): Set<string> {
    const found = new Set<string>()
    const files = ["src", "test", "scripts"].flatMap((directory) =>
      readdirSync(join(ROOT, directory), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(?:ts|mjs)$/.test(entry.name))
        .map((entry) => join(entry.parentPath, entry.name))
    )
    for (const file of files) {
      for (const match of readFileSync(file, "utf8").matchAll(/["'](@opencode\/[a-z-]+)(?:\/[^"']*)?["']/g)) {
        if (match[1] !== undefined) found.add(match[1])
      }
    }
    return found
  }

  test("name every @opencode package the repository imports, and no other", () => {
    const pkg = read("package.json") as Manifest
    const declared = Object.keys(pkg.devDependencies ?? {}).filter((name) => name.startsWith("@opencode/"))
    expect([...imported()].sort()).toEqual([...declared].sort())
  })
})

describe("the lockfile", () => {
  test("resolves no cross-spawn below 7.1.0, the first release past GHSA-ghv9-86vm-4v8m", () => {
    const found = entries(read("package-lock.json") as Lockfile, "cross-spawn")
    expect(found.length, "the lockfile resolves cross-spawn at all").toBeGreaterThan(0)
    expect(found.filter((entry) => !atLeast(entry.version, "7.1.0")).map((entry) => `${entry.path} resolves ${entry.version}`)).toEqual([])
  })

  test("holds cross-spawn at 7.1.2 with an override, because a dependency pins 7.0.6 exactly", () => {
    const pkg = read("package.json") as Package
    expect(pkg.overrides?.["cross-spawn"]).toBe("7.1.2")
  })
})
