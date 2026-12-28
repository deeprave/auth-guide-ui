# Isolated local auth-guide providers

Local `ui-dev` and `ui-test` auth-guide processes SHALL select the repository-owned SQLCipher keyring. Each SHALL use a distinct namespace, configuration, account database, account database key and default HTTPS endpoint. The test profile SHALL stay on loopback. The development profile SHALL retain its supported listening override and provide a profile-bound native CLI.

Setup SHALL clearly report a failure to retain the initial credentials or account database key and stop without automatic recovery or rollback. Recognised keyring failures SHALL use a fixed safe diagnostic.

Both profiles SHALL use shared setup and teardown commands. Setup SHALL initialise an absent account database and key using auth-guide, safely retain initial credentials and skip initialisation when both are present. It SHALL report mismatched state and stop. Teardown SHALL confirm shutdown, remove only the selected account database and sidecars, including any rollback journal, then delete its matching database key and CSRF signing secret, while retaining its TLS material. For an existing database and database key, setup creates a missing CSRF signing secret without replacing existing credentials. The test harness SHALL own its fixtures and use those operations for `ui-test`.

Local application and provider functionality tests SHALL use the existing project secrets database and its GPG envelope with the `ui-test` namespace. The harness SHALL own test profile fixtures and MAY reset the `ui-test` account database and credentials, while preserving `ui-dev` state. In CI, the same tests SHALL use a separately provisioned runner-local secrets store and GPG identity; they SHALL NOT require developer private material.

Each provider SHALL use its own local SMTP receiver configuration, port, certificate and outbox. Development uses an explicitly trusted local CA; CI provisions and trusts a separate disposable CA. Test receiver lifecycle and outbox cleanup SHALL preserve development receiver and mail state.

#### Scenarios

- Given a fresh local profile, when it starts, then auth-guide initialises its account database and first admin using the custom keyring.
- Given both the profile database and key exist, when it starts, then no database initialisation or recovery is repeated.
- Given one of the database and key is missing, when setup is checked, then it reports the mismatch and preserves existing state.
- Given the test harness resets `ui-test`, when a developer uses `ui-dev`, then it remains available with its original database and key.
- Given a usable project secrets store, when local provider functionality tests run, then they use the shared store and test-owned `ui-test` provider.
- Given development provider state, when the test harness resets `ui-test`, then `ui-dev` credentials and account database remain unchanged.
- Given an isolated CI runner with its own provisioned store and GPG identity, when provider functionality tests run, then they do not access developer private data.

- Given development mail state and a running development receiver, when tests start and clean their receiver, then development mail state and the receiver remain unaffected.
- Given an isolated CI runner, when auth-guide submits email, then it uses a system-trusted test certificate and no developer CA private material.

- Given `ui-test` is used for browser integration, when requests traverse the same-origin `/rest/v1` proxy, then its certificate is verified and `ui-dev` state remains unchanged.
- Given missing or invalid local provider trust material, when the proxy is used, then it reports failure without disabling verification.
- Given a stalled or interrupted provider response, when the proxy cannot complete it, then the browser response terminates with an appropriate failure.
- Given a browser login through the isolated provider, when the session and CSRF cookies are issued, then the browser can use them on the configured same-origin endpoint.
- Given an existing provider without a CSRF signing key, when setup runs, then the key is created and its database and existing credentials are preserved.
- Given a stopped provider after teardown, when the same profile is initialised again, then its CSRF signing secret can be created without affecting another profile.
