# Requirements

## Requirement: isolated provider identities

The project SHALL operate local auth-guide providers only through the named identities `ui-dev` and `ui-test`.

Each lifecycle operation SHALL pass an explicit namespace and configuration directory under `backend/`. Development and test mutable state, including database content, SHALL be separated and ignored by Git. The ignored state SHALL be laid out so it can be replicated with the project's controlled file-synchronisation workflow.

The lifecycle controller SHALL persist a Git-ignored, non-secret identity document for each provider containing its namespace, project-relative configuration directory, and canonical loopback address. Before every lifecycle operation, it SHALL load and validate that document against the selected fixed identity and fail before invoking auth-guide when its namespace, configuration path, or canonical address differs.

The controller SHALL remove every inherited `AG_*` variable for each `ui-test` auth-guide invocation so integration tests remain loopback-bound and reproducible. It SHALL preserve explicit development overrides for `ui-dev`, allowing a developer to expose that development-only provider to another authorised system.

#### Scenarios

- **Given** a development operation, **when** the controller invokes auth-guide, **then** it uses `ui-dev` and its dedicated project-controlled configuration path.
- **Given** a test operation, **when** the controller invokes auth-guide, **then** it uses `ui-test` and distinct mutable state beneath `backend/`.
- **Given** mismatched or incomplete provider identity state, **when** an operation is requested, **then** the controller fails before invoking auth-guide.
- **Given** inherited `AG_CONFIG`, `AG_CONFIGDIR`, `AG_LISTEN`, or other `AG_*` values, **when** a `ui-test` operation invokes auth-guide, **then** none are present in the child environment and the test provider retains its canonical loopback identity.
- **Given** explicit `AG_*` development overrides, **when** a `ui-dev` operation invokes auth-guide, **then** the controller preserves them for cross-system development.
- **Given** an auth-guide installation using its default namespace, **when** a local-provider operation runs, **then** that installation and its files are not read, changed, started, or stopped by this workflow.

## Requirement: Keychain-backed credentials and portable provider material

The project SHALL keep live provider credentials and auth-guide's selected Keychain entries out of tracked files, application configuration, logs, and URLs. `tools/secrets-cli` SHALL be the sole encrypted portable store for `ui-dev` and `ui-test` credentials, database keys, and TLS private material; its ignored root `private/` store is the portable recovery boundary.

The lifecycle controller SHALL deterministically derive or read the selected provider's auth-guide Keychain references, then capture and restore only those entries through the secrets CLI. It SHALL not inspect, modify, or enumerate entries for the default namespace or any other provider. The decryption key and stored values SHALL not enter Git, application configuration, logs, URLs, or command arguments.

The workflow SHALL support locally validating the provider's HTTPS endpoint with its test trust material. It SHALL not disable TLS validation or make machine-wide certificate-trust changes.

When `ui-test` is reset, the controller SHALL read the selected TLS private-key references before removing certificate metadata, then remove exactly those Keychain and portable-store values alongside the prior database key and fixture credentials. It SHALL not enumerate or remove secrets from another provider.

#### Scenarios

- **Given** provider bootstrap completes, **when** administrator or fixture credentials are needed later, **then** the controller retrieves them from the macOS Keychain without printing their values.
- **Given** the secrets CLI's encrypted store and its decryption key have replicated to another authorised development machine, **when** the developer restores the selected provider after replication has settled, **then** its required Keychain entries and TLS material become available without requiring access to the originating machine's Keychain.
- **Given** a selected provider's Keychain entries are absent, **when** an operation requires them, **then** the controller gives explicit restore guidance and does not silently replace the provider identity.
- **Given** an HTTPS contract request, **when** it connects to a local provider, **then** it validates the provider certificate with the local test trust material.
- **Given** lifecycle or test output, **when** it is displayed, **then** it contains no credential or bearer-token values.
- **Given** a repeated `ui-test` reset, **when** the old certificate metadata is retired, **then** its referenced TLS private-key material is removed from both local and portable selected-provider storage.

## Requirement: reproducible real-server testing

The project SHALL provide an opt-in integration workflow using the `ui-test` provider. Each requested integration run SHALL reset only that provider's database and lifecycle state, then bootstrap and establish reproducible fixtures, including administrator and non-administrator identities.

The integration suite SHALL retrieve the real provider's OpenAPI document and cover authentication, one permitted management operation, and one denied operation. Unit tests SHALL not require the provider to be running.

#### Scenarios

- **Given** the test provider is prepared, **when** the integration suite runs, **then** it exercises the real HTTPS auth-guide endpoint rather than a mocked transport.
- **Given** the test provider is absent or its identity is invalid, **when** the integration suite is requested, **then** it fails with clear bootstrap or configuration guidance.
- **Given** a test fixture database is missing, **when** setup is run, **then** the workflow can establish the required fixtures reproducibly without modifying development or production provider data.
- **Given** an integration run begins after a previous test run, **when** test setup runs, **then** it replaces only `ui-test` state and reapplies its fixtures without reading or modifying `ui-dev` or default-provider data.

## Requirement: ephemeral development datasets

The `ui-dev` provider SHALL be treated as ephemeral. The workflow SHALL offer explicit export and import operations for intentionally selected development datasets when a developer needs to preserve or reapply them. A dataset operation SHALL target only `ui-dev` and include the paired provider-secret material through the secrets CLI; each named dataset SHALL retain independent portable secret material so a later export cannot replace the material needed by an earlier dataset. It SHALL not operate on `ui-test`, the default namespace, or production state.

Export SHALL create an ignored GPG-encrypted SQL schema-and-data dump rather than copy the live SQLite database or its sidecars. The dump SHALL use the configured recipient from the secrets CLI's ignored manifest. Plaintext SQL SHALL exist only transiently during the controlled export/import process and SHALL be removed on success or failure. Import SHALL restore the selected dataset's portable secrets before decrypting and recreating the selected development database from that dump. Dataset files are deliberately private local state and SHALL not be committed.

#### Scenarios

- **Given** a development provider contains a dataset worth retaining, **when** the developer explicitly exports it, **then** the resulting local dataset can later be imported into the same selected `ui-dev` identity without exposing its secrets.
- **Given** two named development datasets are exported in sequence, **when** the earlier dataset is imported, **then** its own paired portable secret material is restored rather than the later dataset's material.
- **Given** an export is requested while development state exists, **when** the dataset is created, **then** it contains a GPG-encrypted logical SQL dump and no copied SQLite database, sidecar, or retained plaintext dump.
- **Given** an import or export request names `ui-test` or a non-local identity, **when** the workflow validates the request, **then** it fails before accessing provider data.

## Requirement: explicit lifecycle and documentation

The project SHALL offer explicit commands for bootstrap, start, status, stop, portable-seed backup and restore, and contract verification. Documentation SHALL explain the development and test identities, local-state boundaries, Keychain and portable-seed handling, the requirement to use one machine per provider at a time, and a reset procedure that targets only the selected local-provider data.

#### Scenarios

- **Given** a developer follows the documented setup, **when** they select the development or test provider, **then** they can complete the workflow without relying on default auth-guide state.
- **Given** a reset is requested, **when** the selected provider data is removed, **then** no other namespace, default provider, system trust store, or production file is affected.

## Requirement: ignored generated provider state

The project SHALL ignore every generated SQLite database file and its SQLite sidecars beneath local provider roots, including the primary database, write-ahead log, and shared-memory files. Safe configuration templates and documentation remain tracked.

#### Scenario

- **Given** SQLite creates a write-ahead log or shared-memory sidecar for a local provider database, **when** Git evaluates the provider root, **then** the generated state is ignored.

## Requirement: Linux CI Keytar prerequisites

GitLab jobs that install or load Keytar SHALL use the patch-pinned Node 26 Trixie image and install `libsecret-1-dev`, `pkg-config`, `python3`, `make`, and `g++` before the relevant `npm ci` invocation. Included security jobs retain their own images and are not required to use this environment.

#### Scenario

- **Given** the root or secrets CLI quality job runs on a fresh Linux runner, **when** it installs dependencies and loads Keytar through the quality suites, **then** the native build and libsecret prerequisites are available.
