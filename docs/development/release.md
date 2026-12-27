# Release

Releases are tags, not npm packages. A consumer pins the tag:

```sh
opencode plugin add github:we-the-rebel-alliance/affinity-plugin#v0.0.0-beta.5
```

`v0.0.0-beta.5` is a beta release for OpenCode 2.6.7.

## Cutting a release

A release is prepared in one pull request, `chore(release): prepare vX.Y.Z`, with:

- the version in `package.json` and `package-lock.json`;
- the `CHANGELOG.md` section;
- `npx plugin-kit docs` if the manifest changed.

An annotated tag `v<version>` on a green commit of `master` starts `release.yml`, which calls the organisation's reusable
plugin release and:

1. checks that the tag is on `master` and names the package's version;
2. writes the conformance report from the committed `dist/` and packs the tarball;
3. writes `SHA256SUMS` beside them and checks the files against it;
4. creates a non-draft GitHub Release with the tarball, `conformance.json` and `SHA256SUMS`.

`SHA256SUMS` names each file by its bare name, so `sha256sum -c SHA256SUMS` passes in the folder a person downloads.

## The version line

The beta line starts at `0.0.0-beta`. While the plugin is `0.x`, a minor release may break. Only the latest release is
supported, and the security policy says so.
