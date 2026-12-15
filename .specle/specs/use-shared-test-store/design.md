# Design: Use the shared test secrets store

## Overview and architecture

Retain the existing Python keyring and Node secrets CLI modules. Make the local real-provider integration command run from the project checkout against `backend/private/secrets.sqlite3` and its existing GPG envelope. It uses only the `ui-test` provider, its namespace and its account database. It does not generate a local GPG identity, copy the project or replace the store. Continue using the existing provider operations and test-owned fixtures.

```text
Local: integration command -> ui-test provider -> project shared secrets store
CI:    provision test GPG identity + store + auth-guide -> same integration command
Store-specific tests -> disposable stores and test keys
```

Before any provider teardown or mutation, require that the local store and envelope exist and can be opened, with a safe failure if they cannot. Preserve the existing store, its envelope and `ui-dev` entries. Test cleanup is restricted to the test profile; it must confirm the test provider has stopped before removing its account database. The existing test endpoint remains loopback only. Do not remove or regenerate the developer's store or GPG identity as part of a test run.

The current real-provider suite initialises and tears down `ui-test`, which is test-owned. Existing test credentials and account data may be replaced; `ui-dev` and the default auth-guide namespace are outside its scope. Keep credentials and database keys out of output, including assertion failure diagnostics. Compare secret values as booleans before asserting.

## CI provisioning

A dedicated CI environment supplies auth-guide, Node dependencies, uv, GPG and SQLCipher prerequisites. Install a pinned compatible auth-guide release from PyPI using `uv tool install` in CI. Make the repository-owned keyring backend available to the installed tool environment, and adjust the provider controller as needed to invoke the installed tool in CI while retaining its local development workflow and profile isolation. Document the selected version and invocation.

Create a runner-local GPG identity and initialise the runner's project store once before invoking the same functionality test command. Provisioning may use the keyring's normal first-write behaviour; no developer private data or identity is required. Keep CI secrets and generated data out of Git, logs and published artifacts. Fail the job when provisioning or the integration command fails. Clean up the test provider and runner-owned files after use. The CI store is isolated from the developer's real store but is the test job's shared store, not a separate store created inside the functionality test runner.

## Interfaces, data and failures

Retain `npm run test:integration` as the application-facing entry point and existing provider CLI interfaces. The shared store schema and service/username namespace mapping are unchanged. Missing database, missing envelope, failed GPG unlock or invalid store must stop the run with a concise safe diagnostic and leave existing files intact. Provider failures must remain visible without printing credentials or decrypted material. CI setup failures must fail the job.

## Verification

Ensure any synthetic development-namespace marker is removed even if test-provider teardown fails. Use public interfaces and existing test scripts. Exercise the provider integration suite against a local existing store and verify that a test reset preserves a separate development profile; use synthetic data where needed. Continue focused Python and Node module tests against disposable stores. Run relevant project checks. Lint and, where available, trial-run CI configuration locally; do not add formal tests for CI configuration.

## Capability impact

**Updated: Isolated local auth-guide providers.** Preserve provider isolation and profile lifecycle guarantees; specify that local application integration tests use the existing shared secrets store and the test-owned `ui-test` namespace. CI uses a separately provisioned runner-local store. No change to current capability files until completion.
