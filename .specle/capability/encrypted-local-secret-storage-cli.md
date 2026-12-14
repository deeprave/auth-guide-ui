# Encrypted local secret storage CLI

The utility accepts values only from standard input and emits a successfully retrieved value only on standard output. It does not expose values or keys in diagnostics, logs, metadata output, command arguments, or Git content.

The CLI SHALL offer set, get, metadata and delete against the existing encrypted SQLCipher database under `backend/private/`. It SHALL recover the key from the existing GPG envelope in memory, open with creation disabled and validate the same supported schema for record access, backup and restore before accessing records or publishing a restored database. The Python keyring SHALL retain ownership of ordinary first-write creation.

The CLI SHALL provide standalone backup and restore. Backup SHALL retain separate GPG-encrypted schema and data SQL files, sync their staging directory before publication, and report a distinct warning if the final directory sync fails after publication. Restore SHALL recreate a missing encrypted database from those files using an existing recoverable key or a new GPG-encrypted key envelope. Restore SHALL preserve existing state and remove files published by the attempt if it fails before publication is committed. Cleanup after committed publication SHALL preserve the successful result. Recovery SHALL keep keys out of credential stores.

#### Scenarios

- Given an initialised secret store, when a caller sets and retrieves a value for an environment/key pair, then the retrieved value matches and the value is not emitted in diagnostic output.
- Given a store created by the Python keyring, when the CLI reads or writes a service and account record, then both runtimes can access the same record.
- Given a missing database, when the CLI performs a record operation, then it reports how to initialise the store through the Python keyring and leaves the database absent.
- Given a missing or unusable envelope, wrong key or invalid database, when the CLI performs a record operation, then it fails with safe recovery guidance and preserves existing files.
- Given a valid encrypted backup and a missing database, when restore succeeds, then the Python keyring can recover the key and read the restored records.
