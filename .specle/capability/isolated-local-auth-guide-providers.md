# Isolated local auth-guide providers

Local `ui-dev` and `ui-test` auth-guide processes SHALL select the repository-owned SQLCipher keyring. Each SHALL use a distinct namespace, configuration, account database, account database key and default HTTPS endpoint. The test profile SHALL stay on loopback. The development profile SHALL retain its supported listening override and provide a profile-bound native CLI.

Setup SHALL clearly report a failure to retain the initial credentials or account database key and stop without automatic recovery or rollback. Recognised keyring failures SHALL use a fixed safe diagnostic.

Both profiles SHALL use shared setup and teardown commands. Setup SHALL initialise an absent account database and key using auth-guide, safely retain initial credentials and skip initialisation when both are present. It SHALL report mismatched state and stop. Teardown SHALL confirm shutdown, remove only the selected account database and sidecars, including any rollback journal, then delete its matching key. The test harness SHALL own its fixtures and use those operations for `ui-test`.

#### Scenarios

- Given a fresh local profile, when it starts, then auth-guide initialises its account database and first admin using the custom keyring.
- Given both the profile database and key exist, when it starts, then no setup or recovery is repeated.
- Given one of the database and key is missing, when setup is checked, then it reports the mismatch and preserves existing state.
- Given the test harness resets `ui-test`, when a developer uses `ui-dev`, then it remains available with its original database and key.
