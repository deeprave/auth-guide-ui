# Encrypted local secret storage CLI

The project provides a local Node/TypeScript command-line utility for storing and retrieving encrypted values identified by an environment and key. Its SQLCipher database and GPG-encrypted recovery envelope are beneath the ignored root `private/` directory.

The live SQLCipher key is retained through Keytar's native operating-system credential-store API: macOS Keychain, Linux Secret Service, or Windows Credential Manager. An authorised development machine with the replicated private directory and configured GPG identity can restore the credential-store entry without requiring the originating machine's Keychain.

The utility accepts values only from standard input and emits a successfully retrieved value only on standard output. It does not expose values or keys in diagnostics, logs, metadata output, command arguments, or Git content.

## Scenarios

- Given an initialised secret store, when a caller sets and retrieves a value for an environment/key pair, then the retrieved value matches and the value is not emitted in diagnostic output.
- Given another authorised development machine with the replicated private directory and GPG identity, when it restores the store key, then it can access the existing environment/key records through its local Keychain.
- Given a Keychain key is missing or a GPG envelope cannot be decrypted, when a command is run, then it fails with recovery guidance and does not replace the encrypted store or expose a secret.
- Given the CLI runs on a supported macOS, Linux, or Windows host, when it saves, retrieves, or removes its local store key, then it uses Keytar's platform credential-store implementation rather than a macOS-specific shell command.
- Given a local `ui-dev` dataset is retained, when its SQL schema and data are exported, then only a GPG-encrypted dump remains at rest and plaintext is removed after the controlled transfer.
