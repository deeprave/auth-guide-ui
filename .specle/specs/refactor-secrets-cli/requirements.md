# Requirements

## Requirement: one interoperable encrypted store

The secrets CLI SHALL operate directly on the SQLCipher database consumed by the custom keyring backend. Records SHALL preserve service and account isolation so values written by the CLI are available through the backend's public keyring interface, and vice versa.

#### Scenarios

- **Given** an initialised shared store, **when** the CLI stores a value for a service and account, **then** the keyring backend can resolve that same value.
- **Given** a value written through the keyring backend, **when** the CLI retrieves the corresponding service and account, **then** it returns that value only.
- **Given** similarly named records in different services or accounts, **when** one record is changed or deleted, **then** the other records remain unchanged.

## Requirement: GPG-protected database access

The CLI SHALL initialise and access the shared database using a GPG-encrypted database-key envelope under the ignored `private/` boundary. It SHALL not use Keytar or another operating-system credential-store API for the database key.

#### Scenarios

- **Given** an authorised machine with the encrypted key envelope, **when** it runs an initialisation or record command, **then** the CLI opens the encrypted store without creating a Keytar entry.
- **Given** a missing or non-decryptable envelope, **when** a record operation is attempted, **then** the CLI fails with recovery guidance and does not alter the database.
- **Given** an existing store, **when** initialisation is requested, **then** the CLI does not replace it or its key material without an explicit, safe migration path.

## Requirement: safe public CLI behaviour

The CLI SHALL offer explicit commands for initialisation and record set, get, metadata inspection, and deletion against the shared keyring record model. It SHALL validate identifiers, keep values out of arguments and diagnostics, and expose only the requested value on successful retrieval.

#### Scenarios

- **Given** a value supplied on standard input, **when** a set command succeeds, **then** the value is stored without appearing in command arguments or diagnostics.
- **Given** a successful get command, **when** a caller captures standard output, **then** it receives only the requested value.
- **Given** an invalid identifier or unavailable record, **when** a command is run, **then** it fails without exposing unrelated values.

## Requirement: behavioural compatibility evidence

The CLI SHALL have focused behavioural tests for encrypted initialisation, record isolation, retrieval, deletion, unavailable recovery material, and interoperability with the defined backend record contract. Tests SHALL use isolated private paths and test GPG material.
