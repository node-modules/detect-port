# Contributing to detect-port

- Fork the project, make a change, and send a pull request;
- Have a look at code style now before starting;
- Make sure the tests case (`$ npm test`) pass before sending a pull request;

## Releasing

Merging a pull request does not publish anything unless it changes the version.

1. Create a branch from `master` and run `npm version patch --no-git-tag-version`, or choose `minor`, `major` or an exact version.
2. Add the changes to `CHANGELOG.md` and open a pull request into `master`.
3. Merge it after CI passes. The `Release` workflow then publishes the version to npm with the `latest` tag (`next` for a prerelease) and creates the GitHub release.

If a release fails, re-run its failed jobs in GitHub Actions. It skips a version that is already on npm.

Never publish from a local machine: such a version has no provenance ([#64](https://github.com/node-modules/detect-port/issues/64)). `publishConfig.provenance` in `package.json` makes a local `npm publish` fail. npm accepts the workflow as a trusted publisher by its file name, so keep the name `release.yml`.
