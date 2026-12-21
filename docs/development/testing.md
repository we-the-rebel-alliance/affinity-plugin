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
| `test/unit` | the manifest against the recorded 103-tool list, the provider's names and error codes, the meetings page and its cursor, probe, status, accounts, the access policy that makes `send_feedback` ask, the skills loader and every refusal's shape |
| `test/conformance` | the real handlers over a fake Affinity transport for `work` and `personal`, recorded into `fixtures/conformance.json` |
| `test/host` | the real OpenCode 2.6.4 host: `plugin`, `mcp` and `skills` load the built bundle for its id, namespace, tools, RPC, status, access rules and skills list; `actions` and `events` drive the handlers and `register` over a fake Affinity transport, through `act` and the real RPC door |
| `test/pack` | the tarball `npm pack` builds, and that its entry loads |

## Fixtures

`fixtures/conformance.json` is the plugin's evidence to the conformance kit, recorded for the two synthetic aliases
`work` and `personal`. `test/conformance/fixture.test.ts` drives the real handlers over the fake Affinity MCP transport
in `test/conformance/fake.ts`, rebuilds the fixture and fails on any drift. Regenerate it with:

```sh
UPDATE_FIXTURES=1 npx vitest run test/conformance
```

Read the diff before committing it: the fixture must carry no credential and no person's data. `npx plugin-kit record
--check` says whether it does. When a real account is used instead of the fake, record with
`npx plugin-kit record --account work`, which redacts credentials, emails, phone numbers and home directories.

## The contract pin

`package.json` pins the contract to `git+https://github.com/we-the-rebel-alliance/plugin-contract.git#v0.0.0-beta`, and
`package-lock.json` resolves it to `06404083bb6a9f201e05c95410afefcbee0ca570`. Move the pin to the contract's next
release tag; never follow a branch, and never copy a contract module into this repository.

The lock records the contract's repository over `git+https`, so a runner and a person fetch it without an SSH key.

## Contributing

[CONTRIBUTING.md](https://github.com/we-the-rebel-alliance/affinity-plugin/blob/master/CONTRIBUTING.md) has the pull
request rules, the manifest-first order for a new capability and the release steps.
