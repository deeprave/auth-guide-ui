# Requirements

## Requirement: one interoperable encrypted store

The secrets CLI SHALL operate directly on the SQLCipher database consumed by the custom keyring backend. Records SHALL preserve service and account isolation so values written by the CLI are available through the backend's public keyring interface, and vice versa.

#### Scenarios

- **Given** an initialised shared store, **when** the CLI stores a value for a service and account, **then** the keyring backend can resolve that same value.
- **Given** a value written through the keyring backend, **when** the CLI retrieves the corresponding service and account, **then** it returns that value only.
- **Given** similarly named records in different services or accounts, **when** one record is changed or deleted, **then** the other records remain unchanged.

## Requirement: GPG-protected database access

For record access and backup, the CLI SHALL recover the database key in memory from the existing `backend/private/secrets-key.gpg` envelope. It SHALL open `backend/private/secrets.sqlite3` with creation disabled and verify that the key opens the database with the expected schema. Record commands and backup SHALL apply the same schema validation before accessing records. The Python keyring owns ordinary first-write creation. Explicit CLI restore may recreate a missing database.

#### Scenarios

- **Given** the Python keyring has created the database and envelope, **when** a CLI record command runs, **then** it opens the database with the recovered key and performs the requested operation without Keytar or another platform credential store.
- **Given** the database is missing, **when** a CLI record command runs, **then** the command fails with guidance to initialise it through the Python keyring and leaves the database absent.
- **Given** a missing or unusable envelope, wrong key, or invalid store, **when** a record command runs, **then** the CLI fails with safe recovery guidance and preserves the existing files. It does not generate a replacement key.

## Requirement: safe public CLI behaviour

The CLI SHALL offer set, get, metadata inspection, and deletion against the shared keyring record model. It SHALL validate identifiers, keep values out of arguments and diagnostics, and expose only the requested value on successful retrieval.

#### Scenarios

- **Given** a value supplied on standard input, **when** a set command succeeds, **then** the value is stored without appearing in command arguments or diagnostics.
- **Given** a successful get command, **when** a caller captures standard output, **then** it receives only the requested value.
- **Given** an invalid identifier or unavailable record, **when** a command is run, **then** it fails without exposing unrelated values.

## Requirement: standalone backup and restore

The CLI SHALL provide a standalone `backup` command that exports schema and data as separate logical SQL streams from one consistent database snapshot. It SHALL retain the outputs as separate GPG-encrypted SQL files under the ignored private boundary. No plaintext dump or binary database copy is retained. Backup SHALL sync the staging directory after writing both encrypted files and before publishing it. If publication succeeds but the final parent-directory sync fails, backup SHALL report a distinct warning that the backup was published and durability could not be confirmed.

The CLI SHALL provide a standalone `restore` command that recreates a missing encrypted database from the backup schema and data. It SHALL reuse a valid existing envelope when available, or generate a compatible key and save its GPG-encrypted envelope on disk. The restored database SHALL validate and open with that key. No key or record enters an operating-system credential store.

#### Scenarios

- **Given** an existing valid store, **when** backup succeeds, **then** the schema and data are separately recoverable as SQL from the encrypted backup.
- **Given** a valid backup and missing database, **when** restore succeeds, **then** the database contains the backed-up schema and records and the Python keyring can read it.
- **Given** an existing database, unusable envelope or invalid backup, **when** restore is requested, **then** it fails safely and preserves existing state. A failure before restore publication is committed removes only files published by the current attempt. Once publication is committed, a staging cleanup error does not change the successful result.

## Requirement: behavioural compatibility evidence

The CLI SHALL have focused behavioural tests through its public commands for record operations, unsafe or missing store state, backup and restore round trips, recovery failure and interoperability with the Python keyring. Tests SHALL use isolated encrypted stores and a GPG test double. One executable-level test SHALL pass a synthetic UTF-8 value to `set` through stdin and check that `get` returns the exact bytes on stdout. Assertions SHALL use the CLI boundary.

## Requirement: local-provider backend selection

Every auth-guide command launched for `ui-dev` or `ui-test` SHALL explicitly select the custom keyring backend and repository-owned private state. This includes certificate initialisation, provider initialisation, normal lifecycle operations, and detached server processes.

#### Scenarios

- **Given** the `ui-test` provider is bootstrapped or started, **when** auth-guide requests a provider secret, **then** it reads or writes through the custom backend rather than the platform keyring.
- **Given** a provider command runs outside the local-provider controller, **when** no local backend selection is supplied, **then** auth-guide retains its default keyring behaviour.
- **Given** either local provider is selected, **when** its process starts, **then** it uses only its own namespace and configuration directory.

## Requirement: one-time provider setup

Before starting a selected provider, the wrapper SHALL check its account database and corresponding key. If both exist, it SHALL silently skip setup. If both are absent, it SHALL use the native auth-guide CLI to initialise the selected provider, including database schema and CA prerequisites. It SHALL capture one-time administrator credentials and save them securely through the shared encrypted store without logging them. Setup SHALL fail with actionable guidance on mismatched database/key state and SHALL never run a restore by default.

If the initial administrator credentials or account database key cannot be retained, setup SHALL clearly report the loss and stop. When auth-guide reports a recognised keyring error during initialisation, setup SHALL provide a fixed diagnostic without revealing credentials or personal information. It SHALL leave further action to the developer.

#### Scenarios

- **Given** a fresh profile with no account database or key, **when** it starts, **then** auth-guide prepares the provider and initial admin, the generated credentials are available in the encrypted store, and the server starts.
- **Given** the account database and key exist, **when** the profile starts, **then** it skips setup without recreating the database, changing credentials, or attempting a restore.
- **Given** initial credentials cannot be saved, **when** setup fails, **then** it clearly reports the lost credentials and stops.
- **Given** only one of the database and key exists, **when** normal launch checks the profile, **then** it reports the condition without deleting, recreating, or restoring state.

## Requirement: explicit provider teardown

Teardown SHALL identify the selected local provider, stop it and confirm it is no longer running before deleting its account database and SQLite sidecars, including any rollback journal. Only after database removal succeeds SHALL it delete the exact matching account database key from the shared store. It SHALL leave TLS material, the shared SQLCipher secrets database and GPG envelope, the other profile, and production state intact.

#### Scenarios

- **Given** a running selected provider, **when** teardown succeeds, **then** the process is stopped and only that provider's account database, sidecars and corresponding database key are removed.
- **Given** shutdown or database removal fails, **when** teardown reports failure, **then** it retains the database key so any remaining database can still be opened.

## Requirement: preserved isolation and reproducibility

The integration SHALL preserve the observable local-provider guarantees: `ui-test` is resettable, fixture-backed, and localhost-bound; `ui-dev` remains independently usable for development; neither may use the default auth-guide namespace, production files, or an OS credential store. The integration test harness owns fixture provisioning. Secrets CLI backup and restore remain independent of provider lifecycle.

Both profiles SHALL use the same profile-scoped setup and teardown operations. The integration test harness SHALL call them for `ui-test` around its tests and own fixture provisioning. Developers SHALL be able to call them on demand for `ui-dev` and use a running `ui-dev` without resetting it. The two profiles SHALL have separate account databases and distinct database keys. They SHALL retain distinct default HTTPS endpoints, `ui-dev` on localhost port 9443 and `ui-test` on localhost port 9444.

#### Scenarios

- **Given** the test workflow runs, **when** it resets `ui-test`, **then** the provider is rebuilt with the expected fixtures without changing `ui-dev` state.
- **Given** a developer configures a development listen override, **when** `ui-dev` starts, **then** it can use that override while `ui-test` ignores it.
- **Given** an authorised machine has the replicated private state, **when** it starts either local provider, **then** it can use the shared store without a platform credential prompt.

## Requirement: profile-bound developer CLI

Provide an explicit developer entry point for native auth-guide CLI commands against `ui-dev`. It SHALL use the development namespace, storage directory, management endpoint and Python keyring. It SHALL reject profile-changing arguments or environment overrides that would redirect the command to another instance while retaining the supported development listen override for server launch.

#### Scenarios

- **Given** both providers are running, **when** a developer invokes a management command through the dev entry point, **then** it targets `ui-dev` and leaves `ui-test` state untouched.
- **Given** the integration harness tears down `ui-test` while `ui-dev` runs, **when** the dev frontend or CLI accesses its provider, **then** the dev provider remains available.

## Requirement: public workflow verification

The project SHALL verify the integration through public provider and auth-guide behaviour, including backend selection, encrypted credential availability, server start, authenticated request handling, and test-provider isolation. Tests SHALL avoid implementation-detail coupling and shall not depend on production state.
