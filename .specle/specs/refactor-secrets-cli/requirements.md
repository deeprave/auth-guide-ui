# Requirements

## Requirement: one interoperable encrypted store

The secrets CLI SHALL operate directly on the SQLCipher database consumed by the custom keyring backend. Records SHALL preserve service and account isolation so values written by the CLI are available through the backend's public keyring interface, and vice versa.

#### Scenarios

- **Given** an initialised shared store, **when** the CLI stores a value for a service and account, **then** the keyring backend can resolve that same value.
- **Given** a value written through the keyring backend, **when** the CLI retrieves the corresponding service and account, **then** it returns that value only.
- **Given** similarly named records in different services or accounts, **when** one record is changed or deleted, **then** the other records remain unchanged.

## Requirement: GPG-protected database access

For record access and backup, the CLI SHALL recover the database key in memory from the existing `backend/private/secrets-key.gpg` envelope. It SHALL open `backend/private/secrets.sqlite3` with creation disabled and verify that the key opens the database with the expected schema. The Python keyring owns ordinary first-write creation. Explicit CLI restore may recreate a missing database.

#### Scenarios

- **Given** the Python keyring has created the database and envelope, **when** a CLI record command runs, **then** it opens the database with the recovered key and performs the requested operation without Keytar or another platform credential store.
- **Given** the database is missing, **when** a CLI record command runs, **then** the command fails with guidance to initialise it through the Python keyring and leaves the database absent.
- **Given** a missing or unusable envelope, wrong key, or invalid store, **when** a record command runs, **then** the CLI fails with safe recovery guidance and preserves the existing files. It neither generates a replacement key nor falls back to the legacy store.

## Requirement: safe public CLI behaviour

The CLI SHALL offer set, get, metadata inspection, and deletion against the shared keyring record model. It SHALL validate identifiers, keep values out of arguments and diagnostics, and expose only the requested value on successful retrieval.

#### Scenarios

- **Given** a value supplied on standard input, **when** a set command succeeds, **then** the value is stored without appearing in command arguments or diagnostics.
- **Given** a successful get command, **when** a caller captures standard output, **then** it receives only the requested value.
- **Given** an invalid identifier or unavailable record, **when** a command is run, **then** it fails without exposing unrelated values.

## Requirement: standalone backup and restore

The CLI SHALL provide a standalone `backup` command that exports schema and data as separate logical SQL streams from one consistent database snapshot. It SHALL retain the outputs as separate GPG-encrypted SQL files under the ignored private boundary. No plaintext dump or binary database copy is retained.

The CLI SHALL provide a standalone `restore` command that recreates a missing encrypted database from the backup schema and data. It SHALL reuse a valid existing envelope when available, or generate a compatible key and save its GPG-encrypted envelope on disk. The restored database SHALL validate and open with that key. No key or record enters an operating-system credential store.

#### Scenarios

- **Given** an existing valid store, **when** backup succeeds, **then** the schema and data are separately recoverable as SQL from the encrypted backup.
- **Given** a valid backup and missing database, **when** restore succeeds, **then** the database contains the backed-up schema and records and the Python keyring can read it.
- **Given** an existing database, unusable envelope or invalid backup, **when** restore is requested, **then** it fails safely and preserves existing state. A failed restore publishes no partial database.

## Requirement: behavioural compatibility evidence

The CLI SHALL have focused behavioural tests through its public commands for record operations, unsafe or missing store state, backup and restore round trips, recovery failure and interoperability with the Python keyring. Tests SHALL use isolated encrypted stores and a GPG test double.
