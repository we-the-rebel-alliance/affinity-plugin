/**
 * The pinned v0.0.10 released entry on OpenCode 2.6.7 against the isolated synthetic CRM double. The release digest and
 * package version are checked before the release report scenarios run; the current checkout control runs separately in
 * `release-control.test.ts`.
 */
import { describeRelease } from "../support/release.ts"

describeRelease({
  name: "the pinned v0.0.10 release on OpenCode 2.6.7",
  entry: new URL("../../fixtures/release-v0.0.10/dist/index.js", import.meta.url).href,
  expectedVersion: "0.0.10",
  expectedDigest: "04ccad9c231c1693be055cee2b49558f9eab746ab07aa0192668ff0e413b5140"
})
