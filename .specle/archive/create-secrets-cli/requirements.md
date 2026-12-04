# Requirements

## Requirement: independent private storage boundary

The repository SHALL ignore the whole root `/private/` directory. The secrets CLI SHALL use that directory by default for all generated encrypted-store and key-envelope material.

The secrets CLI SHALL be an independent Node/TypeScript npm project beneath `tools/secrets-cli/`, with its own package metadata and dependencies. It SHALL use `@journeyapps/sqlcipher` as its SQLCipher binding and SHALL not add a Python/UV runtime requirement or change the SvelteKit root into a workspace.

#### Scenarios

- **Given** a developer checks repository status after initialising a secrets store, **when** private-store files exist, **then** Git does not present them as untracked or staged content.
- **Given** a developer installs or runs the secrets CLI, **when** they use its documented npm command from the repository, **then** it uses the tool's own Node project rather than the SvelteKit dependency tree.

## Requirement: encrypted environment-scoped records

The CLI SHALL store records identified by the pair of an environment and a key. Each record SHALL contain an opaque value and a UTC update timestamp. It SHALL use `@journeyapps/sqlcipher` with a randomly generated 32-byte encryption key; it SHALL not fall back to plaintext SQLite.

Setting a value SHALL create or replace the matching record and update its timestamp. Retrieving a value SHALL return only that record's value. Metadata inspection SHALL identify the environment, key, and update timestamp without exposing the value.

#### Scenarios

- **Given** an initialised store, **when** a value is set for environment `ui-dev` and a key, **then** retrieving that environment/key pair returns the stored value.
- **Given** records with the same key in distinct environments, **when** one environment's value is retrieved, **then** the value from the other environment is not returned.
- **Given** a value is replaced, **when** metadata is inspected, **then** its update timestamp reflects the replacement and the previous value is not returned.
- **Given** a requested environment/key pair does not exist, **when** retrieval is attempted, **then** the command exits unsuccessfully without emitting a value.

## Requirement: local key and portable recovery

On macOS, the CLI SHALL retain the live SQLCipher store key in Keychain under a documented, stable service and account identity. It SHALL create an ignored GPG-encrypted envelope of that same key for a configured recipient, without exposing the plaintext key in command arguments, output, logs, or diagnostics.

The CLI SHALL provide an explicit restore operation that decrypts the local envelope and creates or verifies the matching Keychain entry. A missing Keychain entry SHALL result in restore guidance; the CLI SHALL not silently generate a replacement key for an existing store.

#### Scenarios

- **Given** a newly initialised store, **when** the Keychain and private directory are inspected through the documented interfaces, **then** the live key is available in Keychain and the portable envelope is present only beneath ignored `private/` storage.
- **Given** an authorised second machine with the replicated private directory and the required GPG identity, **when** the restore operation runs, **then** it creates or verifies the Keychain entry and permits access to the existing encrypted records.
- **Given** the Keychain entry is absent for an existing store, **when** a store operation is requested, **then** it fails with restore guidance and does not create a different key or overwrite the encrypted database.
- **Given** the GPG envelope cannot be decrypted, **when** restore is attempted, **then** the command fails without modifying Keychain or the encrypted store.

## Requirement: safe command-line behaviour

The CLI SHALL offer explicit commands for initialise, set, get, metadata inspection, delete, and Keychain restore. It SHALL validate environment and key identifiers, reject unsafe store paths, and return actionable non-secret error messages.

Value input for set SHALL be read from standard input. A successful get command SHALL write only the requested value to standard output so callers can deliberately consume it. All diagnostics SHALL be written without secret values.

#### Scenarios

- **Given** a valid value on standard input, **when** a set command is run with an environment and key, **then** it stores the value without placing it in the process arguments or diagnostic output.
- **Given** a successful get operation, **when** a caller captures standard output, **then** it receives only the stored value and diagnostics remain empty.
- **Given** an invalid identifier or an attempt to select a path outside the repository's private boundary, **when** a command is run, **then** it fails before reading or writing a store.
- **Given** a developer moves between machines, **when** replication is still active or another machine may be using the store, **then** documentation directs them to wait for replication to settle and use one machine at a time.

## Requirement: observable behavioural verification

The tool SHALL have focused automated tests covering its public command behaviour: initialisation, set/get isolation, replacement metadata, missing values, safe value handling, and portable recovery success and failure. Tests SHALL use isolated temporary stores, Keychain doubles or test-specific facilities, and generated test key material; they SHALL not depend on a developer's real Keychain, GPG identity, or private directory.
