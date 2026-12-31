/**
 * The current checkout's built entry on OpenCode 2.6.7, run separately as the control for the pinned release suite.
 */
import { version } from "../../src/manifest.ts"
import { describeRelease } from "../support/release.ts"

describeRelease({
  name: "the current checkout control on OpenCode 2.6.7",
  entry: new URL("../../dist/index.js", import.meta.url).href,
  expectedVersion: version
})
