# Requirements

## Requirement: isolated provider identities

The project SHALL operate local auth-guide providers only through the named identities `ui-dev` and `ui-test`.

Each lifecycle operation SHALL pass an explicit namespace and configuration directory under `backend/`. Development and test mutable state, including database content, SHALL be separated and ignored by Git. The ignored state SHALL be laid out so it can be replicated with the project's controlled file-synchronisation workflow.

The lifecycle controller SHALL validate its persisted identity before invoking auth-guide and fail safely when the configured namespace, configuration path, or loopback endpoint does not match the selected provider.

#### Scenarios

- **Given** a development operation, **when** the controller invokes auth-guide, **then** it uses `ui-dev` and its dedicated project-controlled configuration path.
- **Given** a test operation, **when** the controller invokes auth-guide, **then** it uses `ui-test` and distinct mutable state beneath `backend/`.
- **Given** mismatched or incomplete provider identity state, **when** an operation is requested, **then** the controller fails before invoking auth-guide.
- **Given** an auth-guide installation using its default namespace, **when** a local-provider operation runs, **then** that installation and its files are not read, changed, started, or stopped by this workflow.

## Requirement: Keychain-backed credentials and portable seed material

The project SHALL keep the live provider credentials in the macOS Keychain, not in tracked files, application configuration, logs, or URLs. It SHALL maintain an ignored encrypted portable seed store beneath `backend/` from which the required Keychain entries, credentials, and TLS private material can be restored on another authorised development machine. The decryption key and seed contents SHALL not enter Git, application configuration, logs, or URLs.

The workflow SHALL support locally validating the provider's HTTPS endpoint with its test trust material. It SHALL not disable TLS validation or make machine-wide certificate-trust changes.

#### Scenarios

- **Given** provider bootstrap completes, **when** administrator or fixture credentials are needed later, **then** the controller retrieves them from the macOS Keychain without printing their values.
- **Given** the encrypted portable seed store and its decryption key have replicated to another authorised development machine, **when** the developer restores the selected provider after replication has settled, **then** its required Keychain entries and TLS material become available without requiring access to the originating machine's Keychain.
- **Given** a selected provider's Keychain entries are absent, **when** an operation requires them, **then** the controller gives explicit restore guidance and does not silently replace the provider identity.
- **Given** an HTTPS contract request, **when** it connects to a local provider, **then** it validates the provider certificate with the local test trust material.
- **Given** lifecycle or test output, **when** it is displayed, **then** it contains no credential or bearer-token values.

## Requirement: reproducible real-server testing

The project SHALL provide an opt-in integration workflow using the `ui-test` provider. It SHALL bootstrap or otherwise establish reproducible test fixtures as needed, including administrator and non-administrator identities.

The integration suite SHALL retrieve the real provider's OpenAPI document and cover authentication, one permitted management operation, and one denied operation. Unit tests SHALL not require the provider to be running.

#### Scenarios

- **Given** the test provider is prepared, **when** the integration suite runs, **then** it exercises the real HTTPS auth-guide endpoint rather than a mocked transport.
- **Given** the test provider is absent or its identity is invalid, **when** the integration suite is requested, **then** it fails with clear bootstrap or configuration guidance.
- **Given** a test fixture database is missing, **when** setup is run, **then** the workflow can establish the required fixtures reproducibly without modifying development or production provider data.

## Requirement: explicit lifecycle and documentation

The project SHALL offer explicit commands for bootstrap, start, status, stop, portable-seed backup and restore, and contract verification. Documentation SHALL explain the development and test identities, local-state boundaries, Keychain and portable-seed handling, the requirement to use one machine per provider at a time, and a reset procedure that targets only the selected local-provider data.

#### Scenarios

- **Given** a developer follows the documented setup, **when** they select the development or test provider, **then** they can complete the workflow without relying on default auth-guide state.
- **Given** a reset is requested, **when** the selected provider data is removed, **then** no other namespace, default provider, system trust store, or production file is affected.
