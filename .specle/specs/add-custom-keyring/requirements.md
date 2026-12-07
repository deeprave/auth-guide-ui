# Requirements

## Requirement: standard encrypted keyring backend

The project SHALL provide a Python keyring backend that implements the standard `keyring` password operations for a service and username pair. It SHALL persist values only in the project-local SQLCipher secrets database and SHALL keep distinct service or username pairs isolated.

#### Scenarios

- **Given** an initialised private store, **when** a caller stores a value through the public keyring interface and resolves the same service and username, **then** it receives that value.
- **Given** values stored under different services or usernames, **when** one pair is resolved or deleted, **then** the other pair remains unchanged.
- **Given** a value is missing, **when** the public keyring interface resolves it, **then** it reports the standard missing result without manufacturing a replacement.

## Requirement: protected private-store access

The backend SHALL open the database only with the database key recovered from the ignored GPG-protected private material. It SHALL reject a missing, invalid, or non-decryptable key without creating an alternative store or disclosing key material.

The GPG recovery subprocess SHALL have a five-minute (300-second) deadline. On timeout, the backend SHALL report the existing safe recovery error without exposing subprocess output or modifying the store.

The default database and envelope SHALL reside under the Git-ignored `backend/private/` directory. The backend SHALL reject paths that resolve outside that boundary, and operational access SHALL open an existing database with creation disabled. Public storage errors SHALL provide a local recovery hint without exposing secrets or GPG output.

#### Scenarios

- **Given** a valid encrypted key envelope and encrypted database, **when** the backend starts, **then** it can read and write the existing records.
- **Given** the key envelope is unavailable or cannot be decrypted, **when** the backend is selected, **then** it fails without creating plaintext data or replacing the existing database.
- **Given** GPG recovery exceeds its deadline, **when** a public keyring operation awaits recovery, **then** it returns the safe recovery error and preserves existing records.
- **Given** backend access fails, **when** the error is reported, **then** it contains no secret value or database key.
- **Given** either secret file resolves outside `backend/private/`, **when** the backend accesses the store, **then** it rejects the path without using the external target.
- **Given** the database is missing, **when** a caller accesses the store, **then** the caller receives a recovery hint and no database is created.

## Requirement: explicit local selection

The backend SHALL be selectable by a local auth-guide process through the standard Python keyring configuration mechanism. Its configuration SHALL bind it to this repository's private state and SHALL not alter the default keyring selection for unrelated processes.

#### Scenarios

- **Given** a local provider process configured to select the backend, **when** auth-guide opens a provider secret, **then** the backend receives the auth-guide namespace as its keyring service.
- **Given** an auth-guide process without the local-provider backend configuration, **when** it runs, **then** its normal keyring selection remains unchanged.

## Requirement: isolated behavioural verification

The backend SHALL have behavioural tests covering public keyring read, write, delete, namespace isolation, and recovery failures against an existing store. Tests SHALL use isolated stores and a GPG test double. They SHALL demonstrate read/write compatibility with a Node-created database and value resolution from a separate consumer using `uv run --with-editable`.

The separate editable-consumer test SHALL constrain dependencies from the checked-in `uv.lock`. Recovery tests SHALL exercise public keyring calls and verify the envelope input at the GPG boundary.
