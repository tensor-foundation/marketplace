# Contributing to Marketplace

This is a quick guide to help you contribute to Marketplace.

## Getting started

The root folder has a private `package.json` containing a few scripts and JavaScript dependencies that help generate IDLs; clients and start a local validator. First, [ensure you have pnpm installed](https://pnpm.io/installation) and run the following command to install the dependencies.

```sh
pnpm install
```

You will then have access to the following commands.

- `pnpm programs:build` - Build all programs and fetch all dependant programs.
- `pnpm programs:test` - Test all programs.
- `pnpm programs:debug` - Test all programs with logs enabled.
- `pnpm programs:clean` - Clean all built and fetched programs.
- `pnpm clients:rust:test` -  Run the Rust client tests.
- `pnpm clients:js:test` -  Run the JS client tests.
- `pnpm generate` - Shortcut for `pnpm generate:idls && pnpm generate:clients`.
- `pnpm generate:idls` - Generate IDLs for all programs, as configured in the `configs/shank.cjs` file.
- `pnpm generate:clients` - Generate clients using Kinobi, as configured in the `configs/kinobi.cjs` file.
- `pnpm validator` - Start a local validator using Amman, as configured in the `configs/validator.cjs` file.
- `pnpm validator:debug` - Start a local validator using Amman with logs enabled, as configured in the `configs/validator.cjs` file.
- `pnpm validator:stop` - Stop the local validator.
- `pnpm validator:logs` - Show the logs of the local validator.

## Managing clients

Each client has its own README with instructions on how to get started. You can find them in the `clients` folder.

- [JavaScript client](./clients/js/README.md)
- [Rust client](./clients/rust/README.md)

In order to generate the clients, run the following command.

```sh
pnpm generate
```

You will need to run `pnpm generate` to re-generate the clients when something changes in the program(s).

## Managing dependencies

A new release has to be at least 7 days old before this project uses it. Most malicious releases are found and removed within that time.

### npm packages

pnpm enforces this with `minimumReleaseAge` in `pnpm-workspace.yaml`. Every folder with a `package.json` needs its own copy of that file, because pnpm does not apply the settings of a parent folder.

- `pnpm install`, `pnpm add` and `pnpm update` only accept versions that are old enough. `pnpm install` also checks the versions that are already in `pnpm-lock.yaml`. For a version that is too new, pnpm fails, or in a terminal asks whether to add it to `minimumReleaseAgeExclude`. Answer no unless it is a security fix that cannot wait (see below).
- Install scripts are blocked. If a new package has one, `pnpm install` fails until you list the package under `allowBuilds`. Use `false` unless the package does not work without its script, and read the script before you use `true`.
- If a security fix cannot wait, add that exact version to `minimumReleaseAgeExclude` and explain why in your pull request. Remove the entry once the version is 7 days old.

`pnpm audit` lists the packages with known vulnerabilities. To fix one:

1. Run `pnpm update <package>`.
2. If the old version is still there, `pnpm why <package>` shows which package asks for it. Update that one.
3. If that does not help either, add a line to `overrides` in `pnpm-workspace.yaml`, with a comment that names the package asking for the old version, and check that this package still works.
4. If no version has a fix, add the advisory to `audit.ignore` in the same file and explain why it does no harm here.

Do not use `pnpm audit --fix`. It also accepts versions that are less than 7 days old.

### Crates

Cargo 1.100 and newer enforce this with `global-min-publish-age` in `.cargo/config.toml`. Older versions ignore the setting, so use a recent one to add or update a crate, and change one crate at a time:

```sh
cargo +stable update -p <crate>
```

Recent versions also change `version = 3` at the top of `Cargo.lock` to `version = 4`, which the Rust 1.68 toolchain of `cargo build-sbf` cannot read. Change it back before you commit.

If a security fix cannot wait, select that exact version and explain why in your pull request:

```sh
CARGO_RESOLVER_INCOMPATIBLE_PUBLISH_AGE=allow cargo +stable update -p <crate> --precise <version>
```

[cargo-deny](https://embarkstudios.github.io/cargo-deny/) checks where the crates come from and which ones may run a build script, and it reports known security advisories. The root folder and `clients/rust` each have a `deny.toml` with the rules for their lockfile. Run it in both folders:

```sh
cargo deny --locked check bans sources
cargo deny --locked --exclude-dev check advisories
```

`--exclude-dev` leaves out the crates that only tests use.

### Checks

The "Dependencies" workflow runs on every pull request to `main`, and once a week because new vulnerabilities also turn up when nothing changes here. It fails if a version is too young, if a crate comes from an unknown source or has an unlisted build script, or if an npm package has a high or critical vulnerability. Vulnerabilities in crates are only reported.

To check the age of the crates, the workflow looks up the publish date of every locked version, because Cargo does not check the ones that are already in a lockfile. You can run that check with `node scripts/check-cargo-lock.mjs`. If a crate version cannot wait, also add it to `EXCEPTIONS` in that script.

## Setting up CI/CD using GitHub actions

Most of the CI/CD should already be set up for you and the `.github/.env` file can be used to tweak the variables of the workflows.

However, the "Publish JS Client" workflow — configured in `.github/workflows/publish-js-client.yml` — requires a few more steps to work. See the [CONTRIBUTING.md file of the JavaScript client](./clients/js/CONTRIBUTING.md#setting-up-github-actions) for more information.

Similarly, the "Publish Rust Client" workflow — configured in `.github/workflows/publish-rust-client.yml` — requires a few more steps to work. See the [CONTRIBUTING.md file of the Rust client](./clients/rust/CONTRIBUTING.md#setting-up-github-actions) for more information.
