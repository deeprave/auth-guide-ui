# Proposed capability changes

## Updated: Encrypted local secret storage CLI

Replace the root-private storage location, CLI initialisation and Keytar recovery requirements and scenarios with the following behaviour. Preserve the standard-input, output redaction and encrypted provider dataset export guarantees from the current capability.

The CLI SHALL offer set, get, metadata and delete against the existing encrypted SQLCipher database under `backend/private/`. It SHALL recover the key from the existing GPG envelope in memory, open with creation disabled and validate the database before accessing records. The Python keyring SHALL retain ownership of ordinary first-write creation.

The CLI SHALL provide standalone backup and restore. Backup SHALL retain separate GPG-encrypted schema and data SQL files. Restore SHALL recreate a missing encrypted database from those files using an existing recoverable key or a new GPG-encrypted key envelope. Recovery SHALL preserve existing state on failure and keep keys out of credential stores.

#### Scenarios

- Given a store created by the Python keyring, when the CLI reads or writes a service and account record, then both runtimes can access the same record.
- Given a missing database, when the CLI performs a record operation, then it reports how to initialise the store through the Python keyring and leaves the database absent.
- Given a missing or unusable envelope, wrong key or invalid database, when the CLI performs a record operation, then it fails with safe recovery guidance and preserves existing files.
- Given a valid encrypted backup and a missing database, when restore succeeds, then the Python keyring can recover the key and read the restored records.
