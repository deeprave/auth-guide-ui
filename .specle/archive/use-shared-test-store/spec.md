# Use the shared test secrets store

## Problem

The Python keyring and Node secrets CLI already share a GPG-unlocked SQLCipher store, partitioned by namespace. Store-specific tests exercise those modules separately. However, the real-provider integration runner copies the project into a temporary directory and generates a separate GPG identity and store even for application-facing provider behaviour.

## Outcome

Run application and provider functionality tests against the existing project secrets store using `ui-test`. Keep secrets-store implementation and its focused tests separate from application tests; store-specific tests may continue to use disposable stores. The test provider retains its own account database, configuration and lifecycle, separate from `ui-dev`.

Support the same functionality tests in CI by provisioning an isolated test store and GPG access for the runner; local development secrets are never required in CI. CI will obtain a pinned compatible auth-guide release from PyPI using `uv tool install`; its store and GPG provisioning are addressed in the design.

## Boundaries and evidence

- The current `npm run test:integration` runner creates a temporary project and GPG identity; the provider contract test starts auth-guide, initialises an administrator and exercises authenticated account and token operations.
- CI currently runs root unit tests, secrets CLI tests and Python keyring tests, but does not run the real-provider integration command.
- This change does not merge provider account databases, change the storage format, or require tests to cover SQLCipher or GPG internals.
- The `ui-test` namespace and test account database are test-owned: integration setup and teardown may recreate their contents. They must leave `ui-dev` data and credentials intact.
- Avoid exposing secrets or committing private store files and credentials. Tests should check observable behaviour through public interfaces.

## Verification direction

Run the relevant module tests and the real-provider functionality tests locally against an existing shared store, and verify the CI test environment can run those functionality tests with its own provisioned store. Check that resetting the test profile preserves development profile data.
