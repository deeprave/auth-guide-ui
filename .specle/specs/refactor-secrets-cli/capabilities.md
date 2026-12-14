# Proposed capability changes

## Updated: Encrypted local secret storage CLI

Replace the root-private storage location, CLI initialisation and Keytar recovery requirements and scenarios with the following behaviour. Preserve the standard-input and output redaction guarantees. Standalone secrets backups retain only encrypted SQL. Remove the provider dataset export guarantee because those commands are retired.

The CLI SHALL offer set, get, metadata and delete against the existing encrypted SQLCipher database under `backend/private/`. It SHALL recover the key from the existing GPG envelope in memory, open with creation disabled and validate the same supported schema for record access, backup and restore before accessing records or publishing a restored database. The Python keyring SHALL retain ownership of ordinary first-write creation.

The CLI SHALL provide standalone backup and restore. Backup SHALL retain separate GPG-encrypted schema and data SQL files, sync their staging directory before publication, and report a distinct warning if the final directory sync fails after publication. Restore SHALL recreate a missing encrypted database from those files using an existing recoverable key or a new GPG-encrypted key envelope. Restore SHALL preserve existing state and remove files published by the attempt if it fails before publication is committed. Cleanup after committed publication SHALL preserve the successful result. Recovery SHALL keep keys out of credential stores.

#### Scenarios

- Given a store created by the Python keyring, when the CLI reads or writes a service and account record, then both runtimes can access the same record.
- Given a missing database, when the CLI performs a record operation, then it reports how to initialise the store through the Python keyring and leaves the database absent.
- Given a missing or unusable envelope, wrong key or invalid database, when the CLI performs a record operation, then it fails with safe recovery guidance and preserves existing files.
- Given a valid encrypted backup and a missing database, when restore succeeds, then the Python keyring can recover the key and read the restored records.

## Added: Isolated local auth-guide providers

Local `ui-dev` and `ui-test` auth-guide processes SHALL select the repository-owned SQLCipher keyring. Each SHALL use a distinct namespace, configuration, account database, account database key and default HTTPS endpoint. The test profile SHALL stay on loopback. The development profile SHALL retain its supported listening override and provide a profile-bound native CLI.

Setup SHALL clearly report a failure to retain the initial credentials or account database key and stop without automatic recovery or rollback. Recognised keyring failures SHALL use a fixed safe diagnostic.

Both profiles SHALL use shared setup and teardown commands. Setup SHALL initialise an absent account database and key using auth-guide, safely retain initial credentials and skip initialisation when both are present. It SHALL give recovery or reset guidance for mismatched state. Teardown SHALL confirm shutdown, remove only the selected account database and sidecars, including any rollback journal, then delete its matching key. The test harness SHALL own its fixtures and use those operations for `ui-test`.

#### Scenarios

- Given a fresh local profile, when it starts, then auth-guide initialises its account database and first admin using the custom keyring.
- Given both the profile database and key exist, when it starts, then no setup or recovery is repeated.
- Given one of the database and key is missing, when setup is checked, then it reports the mismatch and preserves existing state.
- Given the test harness resets `ui-test`, when a developer uses `ui-dev`, then it remains available with its original database and key.
