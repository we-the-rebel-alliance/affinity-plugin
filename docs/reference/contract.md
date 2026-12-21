# Contract

The same five lines as the README, in full: what this repository is for, where its concerns end, what it publishes,
what it consumes, and who runs it.

## For

The OpenCode plugin for Affinity CRM, for a person at a venture or private-capital firm who works in OpenCode. It puts
the firm's Affinity in the agent's hands: the meetings the person took part in, read as a cursor-based feed; the firm's
companies, read as a list snapshot; and Affinity's own 103 MCP tools to search, read and change what the person is
allowed to see. Several accounts can be signed in at once, one per alias.

## Not for

- Affinity's product, HTTP API or hosted MCP server. Affinity holds them; the plugin reaches them only through the MCP
  server that OpenCode lists.
- The OpenCode host, its sign-in and its permission rules. OpenCode holds them; the plugin registers into the host and
  never holds a credential.
- The plugin standard, its manifest schema, its account and register helpers, its error codes and its conformance
  suite. [`plugin-contract`](https://github.com/we-the-rebel-alliance/plugin-contract) holds them.
- The deployment of our services. `deploy` holds it, and it does not install this plugin.

## Publishes

A release is a tag `vX.Y.Z` on `master`, and the release workflow creates one GitHub Release with:

- the npm tarball `we-the-rebel-alliance-affinity-plugin-X.Y.Z.tgz`, whose plugin manifest is schema version `1`
  (`capabilities.version`) and whose host range is the OpenCode plugin API `>=2.5.1 <2.7.0`;
- `conformance.json`, the plugin-contract conformance report, for plugin-contract v0.0.0-beta;
- `SHA256SUMS`, the SHA-256 digest of the tarball and the report.

Nothing is published to npm. A consumer installs the tarball from the GitHub Release, or pins the tag
`github:we-the-rebel-alliance/affinity-plugin#vX.Y.Z`.

## Consumes

- [`plugin-contract`](https://github.com/we-the-rebel-alliance/plugin-contract) at tag `v0.0.0-beta`, commit
  `06404083bb6a9f201e05c95410afefcbee0ca570`: its manifest schema, its account and register helpers, its error codes,
  its source and output schemas and its conformance suite. The plugin imports only its published subpaths and copies
  none of its code.
- OpenCode's plugin API at `2.6.4`: `@opencode/plugin` and `@opencode/sdk`, pinned by exact version and integrity digest
  in `package-lock.json`; `@opencode/client` arrives with both as their own dependency. The plugin uses no other OpenCode
  surface.
- Affinity's hosted MCP server at `https://mcp.affinity.co/mcp`, reached through OpenCode's tool and MCP domains. The
  person signs in to each alias's server through OpenCode; the plugin never holds the credential.

## Run by

The OpenCode hosts that install it: the managed host and a person's OpenCode, from the tagged tarball. `deploy` does not
install or run it.
