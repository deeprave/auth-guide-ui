# Requirements

## Application integration tests use the shared store

Local application and provider functionality tests SHALL use the project's existing encrypted secrets database and GPG envelope under `backend/private/`, accessing the `ui-test` namespace. They SHALL NOT create a separate secrets database or GPG identity solely to run those functionality tests.

- **Given** the project store is available, **when** the real-provider integration tests run, **then** they use its `ui-test` credentials and exercise auth-guide functionality.
- **Given** the store or its GPG key is unavailable, **when** the integration tests start, **then** they report the problem without replacing the existing store or exposing secrets.

## Test profile isolation

The test harness SHALL own `ui-test` provider setup, fixtures and teardown, including its account database and test credentials. These operations SHALL preserve `ui-dev` credentials, account database and configuration in the shared environment.

- **Given** existing `ui-dev` credentials and provider state, **when** the test profile is initialised and reset, **then** the development state remains available and unchanged.
- **Given** an initialised test provider, **when** functionality tests run, **then** they exercise real authenticated provider behaviour using test-owned data.

## Secrets-store test boundary

Keyring and secrets CLI tests SHALL remain separate from application functionality tests. Tests specifically exercising store creation, access, backup, restore or failure behaviour MAY use disposable databases and test keys. They SHALL test the project's observable behaviour rather than the internals of third-party storage or encryption libraries.

## CI execution

CI SHALL provision an isolated secrets store and GPG access for the real-provider functionality tests, and run those tests without relying on a developer's private store or GPG identity. It SHALL keep credentials and keys out of Git and logs and make a failing integration test fail its CI job.

- **Given** a fresh CI runner, **when** the integration job is provisioned, **then** it can initialise and exercise the `ui-test` provider using the runner's own store and GPG identity.
- **Given** a failing provider integration test, **when** the CI job runs it, **then** the job reports failure.
