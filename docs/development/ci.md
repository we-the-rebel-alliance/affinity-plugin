# CI

Every check runs on the organisation's own runners: the `boxd-public` scale set for this public repository. The gates are
the organisation's reusable plugin workflow and repository check in `we-the-rebel-alliance/.github`, run from `master`,
and every action they run is pinned by commit there.

## The required check

`ci` is the one required check. The calling job is `plugin`, because a called workflow's checks report as
`<caller> / <callee>`, and the ruleset needs a check named exactly `ci`. The `ci` job needs `plugin`, `pack`, `docs`,
`brand` and `repo-check`, so any failed job fails `ci` as well.

| Job | Runs |
| --- | --- |
| `plugin` | the reusable plugin CI: `check` (lint, typecheck, the committed bundle, the tests, `plugin-kit check` and the generated docs check), `docs` (`mkdocs build --strict`), `actionlint`, `install` in OpenCode 2.6.7, and its own `ci` aggregate |
| `pack` | `npm run test:pack`, the one step of the local gate the reusable `check` does not run |
| `docs` | `mkdocs build --strict`, then proves the built site carries its OpenMono and Inter faces and asks no font host |
| `brand` | `bash scripts/brand-guard --self-test` and `bash scripts/brand-guard`, so no product brand enters the tree |
| `repo-check` | the reusable repository check: the organisation's repository standard against this checkout |
| `ci` | passes only when `plugin`, `pack`, `docs`, `brand` and `repo-check` passed |

The workflow also runs on `merge_group`, so a merge queue waits for the same gate, and its concurrency group cancels a
superseded pull request run but never a push to `master`.

The gate is the same one a person runs locally with `npm ci --ignore-scripts && npm run check` and
`mkdocs build --strict`; see [Testing](testing.md). `plugin-kit check` in that gate is separate from the vitest suites:
its T1 host gate can use a trusted programmatic synthetic provider fixture, but the CLI invocation in CI cannot import a
fixture path, so its provider-dependent T1 checks remain unproven there.

## The other workflows

- `release` calls the reusable plugin release on a tag `v*`, pinned to the commit this repository reviewed. It checks
  that the tag is on `master` and names `package.json`'s version, runs `plugin-kit check --json` on the committed
  `dist/`, packs the tarball, writes bare-name `SHA256SUMS`, checks the files against it, and creates a non-draft GitHub
  Release. See [Release](release.md).
- `docs` has a `build` job and a `deploy` job, both on `boxd-public`. A push to `master` that touches `docs/**`,
  `mkdocs.yml` or `README.md`, and a manual run, build the site strictly; the `build` job installs the pinned docs
  requirements, runs `mkdocs build --strict`, and uploads the Pages artefact. Only a push to `master` deploys it to
  GitHub Pages, so a manual run from another branch builds and stops. Every Pages action is pinned to a full commit.
  The workflow sets `NODE_EXTRA_CA_CERTS` to the runner's CA bundle, because `actions/configure-pages`,
  `upload-pages-artifact` and `deploy-pages` are Node actions and the runner intercepts TLS. The master turns Pages on;
  until then the site is not served.

## Pull requests

A pull request from a fork waits for approval before its jobs run. CI checks `master` and every pull request; it never
pushes to a branch.
