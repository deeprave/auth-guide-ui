# Requirements

## Requirement: local-provider backend selection

Every auth-guide command launched for `ui-dev` or `ui-test` SHALL explicitly select the custom keyring backend and repository-owned private state. This includes certificate initialisation, provider initialisation, normal lifecycle operations, and detached server processes.

#### Scenarios

- **Given** the `ui-test` provider is bootstrapped or started, **when** auth-guide requests a provider secret, **then** it reads or writes through the custom backend rather than the platform keyring.
- **Given** a provider command runs outside the local-provider controller, **when** no local backend selection is supplied, **then** auth-guide retains its default keyring behaviour.
- **Given** either local provider is selected, **when** its process starts, **then** it uses only its own namespace and configuration directory.

## Requirement: one-time provider setup

Before starting a selected provider, the wrapper SHALL check its account database and corresponding key. If both exist, it SHALL silently skip setup. If both are absent, it SHALL use the native auth-guide CLI to initialise the selected provider, including any required migration and CA prerequisites. It SHALL capture one-time administrator credentials and save them securely through the shared encrypted store without logging them. Setup SHALL fail with actionable guidance on mismatched database/key state and SHALL never run a restore by default.

#### Scenarios

- **Given** a fresh profile with no account database or key, **when** it starts, **then** auth-guide prepares the provider and initial admin, the generated credentials are available in the encrypted store, and the server starts.
- **Given** the account database and key exist, **when** the profile starts, **then** it skips setup without recreating the database, changing credentials, or attempting a restore.
- **Given** only one of the database and key exists, **when** normal launch checks the profile, **then** it reports the condition without deleting, recreating, or restoring state.

## Requirement: explicit provider teardown

Teardown SHALL identify the selected local provider, stop it and confirm it is no longer running before deleting its account database and SQLite sidecars. Only after database removal succeeds SHALL it delete the exact matching account database key from the shared store. It SHALL leave TLS material, the shared SQLCipher secrets database and GPG envelope, the other profile, and production state intact.

#### Scenarios

- **Given** a running selected provider, **when** teardown succeeds, **then** the process is stopped and only that provider's account database, sidecars and corresponding database key are removed.
- **Given** shutdown or database removal fails, **when** teardown reports failure, **then** it retains the database key so any remaining database can still be opened.

## Requirement: preserved isolation and reproducibility

The integration SHALL preserve the observable local-provider guarantees: `ui-test` is resettable, fixture-backed, and localhost-bound; `ui-dev` remains independently usable for development; neither may use the default auth-guide namespace, production files, or an OS credential store. The integration test harness owns fixture provisioning. Secrets CLI backup and restore remain independent of provider lifecycle.

Both profiles SHALL use the same profile-scoped setup and teardown operations. The integration test harness SHALL call them for `ui-test` around its tests and own fixture provisioning. Developers SHALL be able to call them on demand for `ui-dev` and use a running `ui-dev` without resetting it. The two profiles SHALL retain distinct default HTTPS endpoints, `ui-dev` on localhost port 9443 and `ui-test` on localhost port 9444.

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
