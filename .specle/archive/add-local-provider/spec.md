# Add local auth-guide provider

## Problem

The UI needs repeatable access to a real, local auth-guide API for development, OpenAPI-contract inspection, and integration testing. It must not use or alter a developer's ordinary auth-guide provider, its default namespace, its production files, or a Docker-managed service.

The existing integration-provider controller establishes some useful isolation checks, but its `.todo/` storage location conflicts with this project's established local-provider policy and it does not yet provide the complete lifecycle, credential, TLS, fixture, or real-server test workflow.

## Intended outcome

Provide an explicit local-provider workflow that runs adjacent auth-guide instances from project-controlled configuration under `backend/`:

- development uses namespace `ui-dev`;
- tests use namespace `ui-test`; and
- their mutable database and provider state are separated and excluded from version control; and
- their macOS Keychain entries, credentials, and TLS private material can be restored from the ignored portable store managed by `tools/secrets-cli` when development moves between machines.

The workflow provides reproducible local development and integration testing without storing credentials in source files or exposing them through logs.

## Scope

- A Node-based lifecycle controller and npm entry points for bootstrap, start, status, stop, and explicit contract verification.
- Isolated auth-guide invocation through the adjacent `../auth-guide` project, passing both the chosen namespace and project-controlled configuration path on every operation.
- Separate development and test storage beneath `backend/`, including ignored mutable state and database content.
- A Git-ignored, non-secret identity seal for each provider, validated before lifecycle work.
- macOS Keychain-backed live provider secrets and test fixtures sufficient for administrator and non-administrator real-server scenarios.
- Deterministic capture and restoration of the selected auth-guide Keychain entries through `tools/secrets-cli`, which is purpose-built for these `ui-dev` and `ui-test` providers.
- Local HTTPS validation using the provider's public trust material, without changing machine-wide trust settings or bypassing certificate validation.
- An opt-in integration suite that verifies the real OpenAPI endpoint and representative permitted and denied operations.
- Documentation of setup, lifecycle, portable-seed boundaries, and safe reset.

## Boundaries

- Do not implement browser authentication or account-management UI in this change.
- Do not modify auth-guide behaviour, use remote/shared test environments, or install a test certificate authority in system trust.
- Do not commit databases, provider state, credentials, private keys, portable-seed contents, or other sensitive generated material. The encrypted portable seed store is deliberately ignored local state, rather than Git-encrypted content.
- Do not touch auth-guide files using its default namespace or any production provider files.
- Unit tests remain independent of a running provider; real-server checks are explicit integration work.
- `ui-dev` may intentionally honour `AG_LISTEN` for cross-system development. `ui-test` must not inherit it.
- `ui-test` must not inherit any `AG_*` configuration override; `ui-dev` may retain development overrides.
- Every named `ui-dev` dataset must retain its paired portable secret material independently of other datasets.
- SQLite database sidecars are generated provider state and must be ignored alongside the primary database.
- Development datasets are logical SQL schema-and-data dumps encrypted with the configured GPG recipient in ignored local storage; they are never raw SQLite database copies, and plaintext exists only transiently during controlled transfer.
- Linux CI uses the patch-pinned Node 26 Trixie image and installs Keytar's native build and libsecret prerequisites before relevant dependency installation.

## Assumptions

- The adjacent auth-guide installation supports distinct configuration directories and namespaces, as established by auth-guide 0.6.0 or later.
- The developer's controlled file-replication arrangement carries ignored `backend/` state and its encrypted portable seed store between systems. A single provider is used from one machine at a time, and replication is allowed to settle before moving to another machine.
