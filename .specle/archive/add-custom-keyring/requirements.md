# Requirements

## Requirement: standard encrypted keyring backend

The project SHALL provide a Python keyring backend that implements the standard `keyring` password operations for a service and username pair. It SHALL persist values only in the project-local SQLCipher secrets database and SHALL keep distinct service or username pairs isolated.

#### Scenarios

- **Given** an initialised private store, **when** a caller stores a value through the public keyring interface and resolves the same service and username, **then** it receives that value.
- **Given** values stored under different services or usernames, **when** one pair is resolved or deleted, **then** the other pair remains unchanged.
- **Given** a value is missing, **when** the public keyring interface resolves it, **then** it reports the standard missing result without manufacturing a replacement.

## Requirement: protected private-store access

The backend SHALL recover the database key from an existing GPG envelope. When a write finds the database missing, the Python backend SHALL create the encrypted store and save the requested value. If the envelope is also absent, it SHALL generate a key and publish its encrypted envelope for the configured GPG recipient. An existing database with missing or unusable key material SHALL produce a safe recovery error.

The GPG recovery subprocess SHALL have a five-minute (300-second) deadline. On timeout, the backend SHALL report the existing safe recovery error without exposing subprocess output or modifying the store.

Before publishing a new envelope or database, the backend SHALL verify that the staged envelope decrypts to the generated database key. If verification fails, both final paths SHALL remain absent and a later write SHALL be able to retry.

The default database and envelope SHALL reside under the Git-ignored `backend/private/` directory. The backend SHALL reject paths that resolve outside that boundary. Initialisation SHALL serialise concurrent writers and preserve existing key material. Public storage errors SHALL provide a local recovery hint without exposing secrets or GPG output.

#### Scenarios

- **Given** a valid encrypted key envelope and encrypted database, **when** the backend starts, **then** it can read and write the existing records.
- **Given** an existing database with an unavailable or undecryptable envelope, **when** the backend accesses it, **then** it fails without creating plaintext data or replacing the database.
- **Given** GPG recovery exceeds its deadline, **when** a public keyring operation awaits recovery, **then** it returns the safe recovery error and preserves existing records.
- **Given** backend access fails, **when** the error is reported, **then** it contains no secret value or database key.
- **Given** either secret file resolves outside `backend/private/`, **when** the backend accesses the store, **then** it rejects the path without using the external target.
- **Given** the database is missing, **when** a caller looks up or deletes a password, **then** the backend reports the normal missing result for that operation.
- **Given** the database is missing, **when** a caller saves a password, **then** the backend creates the database with the key from the existing envelope or generates and encrypts a fresh key if both files are absent. A later public keyring call can read the saved password.

## Requirement: explicit local selection

The backend SHALL be selectable by a local auth-guide process through the standard Python keyring configuration mechanism. Its configuration SHALL bind it to this repository's private state and SHALL not alter the default keyring selection for unrelated processes.

#### Scenarios

- **Given** a local provider process configured to select the backend, **when** auth-guide opens a provider secret, **then** the backend receives the auth-guide namespace as its keyring service.
- **Given** an auth-guide process without the local-provider backend configuration, **when** it runs, **then** its normal keyring selection remains unchanged.

## Requirement: isolated behavioural verification

The backend SHALL have behavioural tests covering public keyring read, write, delete, namespace isolation, and recovery failures against an existing store. Tests SHALL use isolated stores and a GPG test double. They SHALL demonstrate read/write compatibility with a Node-created database and value resolution from a separate consumer using `uv run --with-editable`.

The separate editable-consumer test SHALL constrain dependencies from the checked-in `uv.lock`. Recovery tests SHALL exercise public keyring calls and verify the envelope input at the GPG boundary.
