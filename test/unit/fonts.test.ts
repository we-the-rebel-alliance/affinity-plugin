/**
 * The docs site sets code in OpenMono and text in Inter, both self-hosted under `docs/fonts/` (principles decision
 * 0040). Each face is pinned by the SHA-256 its attribution carries, the theme's own font loader is off, and no page,
 * stylesheet or theme names a font host. A replaced face fails here rather than changing the site's voice.
 */
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8")
const sha256 = (path: string): string =>
  createHash("sha256")
    .update(readFileSync(join(ROOT, path)))
    .digest("hex")

/** The faces each directory serves, with the hash its attribution pins. */
const FACES = {
  openmono: {
    "OpenMono-Regular.woff2": "ad22946d643f79cd1e25e2df49f69b129ea9f720bdb9fb8019c1fa6a42894aa1",
    "OpenMono-Italic.woff2": "d990e6fe61dcd5778e145165e3c2e8c413b4bcb042762ccaab85a150b26bf25d",
    "OpenMono-SemiBold.woff2": "a1cd79ec9f6224e1bf867b9fb4af90360556ed81b35a60e73e4550a35c7efbfb",
    "OpenMono-Bold.woff2": "7d1023ccfa1a01bf78d41198f9b34eccb872a89811812bbbfb9b63a67c9ad575"
  },
  inter: {
    "InterVariable.woff2": "693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3",
    "InterVariable-Italic.woff2": "e564f652916db6c139570fefb9524a77c4d48f30c92928de9db19b6b5c7a262a"
  }
} as const

describe("the self-hosted typefaces", () => {
  test("keeps every face at the bytes its attribution pins", () => {
    for (const [directory, faces] of Object.entries(FACES)) {
      const attribution = read(`docs/fonts/${directory}/ATTRIBUTION.md`)
      for (const [face, digest] of Object.entries(faces)) {
        expect(sha256(`docs/fonts/${directory}/${face}`), face).toBe(digest)
        expect(attribution, face).toContain(digest)
      }
      expect(read(`docs/fonts/${directory}/OFL.txt`)).toContain("SIL OPEN FONT LICENSE")
    }
  })

  test("declares each face in the stylesheet and sets code in OpenMono", () => {
    const stylesheet = read("docs/stylesheets/extra.css")
    for (const [directory, faces] of Object.entries(FACES)) {
      for (const face of Object.keys(faces)) {
        expect(stylesheet, face).toContain(`url("../fonts/${directory}/${face}")`)
      }
    }
    expect(stylesheet).toContain('--md-code-font: "OpenMono"')
    expect(stylesheet).toContain('--md-text-font: "Inter"')
    expect(stylesheet).toMatch(/\.md-typeset code,[\s\S]*font-feature-settings: "kern", "calt";/)
  })

  test("turns the theme's font loader off and asks no font host", () => {
    expect(read("mkdocs.yml")).toMatch(/^\s{2}font: false$/m)
    const pages = ["README.md", "mkdocs.yml", "docs/stylesheets/extra.css", "docs/index.md"]
    for (const path of pages) {
      expect(read(path), path).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|fonts\.bunny\.net|fontsource/)
    }
    expect(read("package.json")).not.toMatch(/@fontsource|typeface-/)
  })
})
