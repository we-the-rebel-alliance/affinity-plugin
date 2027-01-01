# Testing

You need Node 24.

```sh
npm ci --ignore-scripts
npm run check
```

`npm run check` is the whole gate, in the order CI runs it:

| Step | What it proves |
| --- | --- |
| `npm run lint` | `@biomejs/biome` finds no lint error |
| `npm run typecheck` | the sources and tests typecheck under strict settings |
| `npm run bundle` | `dist/index.js` is bundled from `src/index.ts` with esbuild, and the committed file must match (`git diff --exit-code dist/`) |
| `npm test` | every suite: the unit, conformance and host tests |
| `npm run conformance` | `plugin-kit check`: conformance T0 and T1, the recorded fixture, accounts, status, the forbidden scan and no bundled kit |
| `npx plugin-kit docs --check` | every generated doc section is current |
| `npm run test:pack` | the tarball holds the package, both skills, the assets, `README.md` and `LICENSE`, and its entry loads |

## The suites

| Suite | Proves |
| --- | --- |
| `test/unit` | the v2 manifest against the recorded 103-tool list, quota metering declarations and description length budgets, provider names, error codes and scope shortfalls, the meetings page, its cursor and byte bounds, fresh auth with no owner, address or scope reuse, the seven source snapshots' pagination, screening and completeness, probe's exact tenant and subject and scope evidence, status, accounts and revocation, action plan binding and reauth refusal, bounded payload disclosure with full values in `output`, confirmation policy and nested raw-write allowance concurrency, synthetic CRM discovery and state, connection screens, the skills loader and every refusal's shape |
| `test/conformance` | the real handlers over a mutable synthetic Affinity CRM for `work` and `personal`, recorded into `fixtures/conformance.json`, including the effect-free previews, state-changing commits and a late-added meeting resumed from its cursor over an overlapping window |
| `test/host` | the real OpenCode 2.6.7 host: `plugin`, `mcp` and `skills` load the built bundle for its id, namespace, tools, RPC, status, access rules and skills list; `actions` and `events` drive the handlers and `register` over a synthetic provider, through `act` and the real RPC door, including a confirmed list change, a credential-revision refusal, a read-only scope refusal, another account's grant refusal and a declined feedback request; `release` loads the pinned v0.0.10 released entry against the synthetic CRM, maps every commit to one counted effect, replay, ask and deny refusal, proves lost-result retry across restart, durable uncertain company, note and list writes with no second dispatch across restart, dynamic account removal and deterministic-clock event cursor resumption over an overlap; `release-control` runs the same scenarios against the current checkout separately |
| `test/pack` | the tarball `npm pack` builds, its manifest is v2, and that its entry loads |

## Fixtures

`fixtures/conformance.json` is the plugin's evidence to the conformance kit, recorded for the two synthetic aliases
`work` and `personal`. `test/conformance/fixture.test.ts` drives the real handlers over the mutable synthetic Affinity
MCP CRM in `test/conformance/fake.ts`, rebuilds the fixture and fails on any drift. `fixtures/presentation/` holds the
neutral and alternate-brand connection screen fixtures. `fixtures/release-v0.0.10/` holds the pinned released entry,
manifest and skills; `test/host/release.test.ts` checks its digest and version before running the release report
scenarios, and `test/host/release-control.test.ts` runs the same scenarios against the current checkout separately.
`test/conformance/synthetic-fixture.ts` builds the trusted programmatic synthetic provider fixture with hand-selected
requests, accounts, targets and complete before/after state transitions for all 35 action commits and all 35 raw MCP
mutation tools. `test/conformance/synthetic-fixture.test.ts` drives the actual adapter and wrong-answer controls, and
`test/host/synthetic-fixture.test.ts` drives it through the model-free packed SDK host for the pinned v0.0.10 entry and
the current checkout. The pinned contract v0.8.3 conformance worker is not run: it lacks MCP server status and model-free
activation, and its direct mutation probe cannot record effects for account add and remove handlers. The fixture still
provides the account add and remove input pair for RPC confirmation and leaves that generic worker gap visible.
Regenerate the conformance fixture with:

```sh
UPDATE_FIXTURES=1 npx vitest run test/conformance
```

Read the diff before committing it: the fixture must carry no credential and no person's data. `npx plugin-kit record
--check` says whether it does. When a real account is used instead of the fake, record with
`npx plugin-kit record --account work`, which redacts credentials, emails, phone numbers and home directories.

## The contract pin

`package.json` pins `@we-the-rebel-alliance/plugin-contract` `v0.8.3`, at commit `cccf84a31421717b335bde9f7d06bf86e5a863ec`.
Never follow a branch, and never copy a contract module into this
repository.

The lock records the contract's repository over `git+https`, so a runner and a person fetch it without an SSH key.

## Contributing

[CONTRIBUTING.md](https://github.com/we-the-rebel-alliance/affinity-plugin/blob/master/CONTRIBUTING.md) has the pull
request rules, the manifest-first order for a new capability and the release steps.
