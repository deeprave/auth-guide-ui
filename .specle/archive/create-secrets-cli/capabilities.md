# Proposed capability changes

## Added

### Encrypted local secret storage CLI

The project SHALL provide a local Node/TypeScript command-line utility for storing and retrieving encrypted values identified by an environment and key. It SHALL keep its SQLCipher database and GPG-encrypted recovery envelope beneath the ignored root `private/` directory.

The live SQLCipher key SHALL be retained in macOS Keychain. An authorised development machine with the replicated private directory and configured GPG identity SHALL be able to restore the Keychain entry without requiring the originating machine's Keychain.

The utility SHALL accept values only from standard input and SHALL emit a successfully retrieved value only on standard output. It SHALL not expose values or keys in diagnostics, logs, metadata output, command arguments, or Git content.

#### Scenarios

- **Given** an initialised secret store, **when** a caller sets and retrieves a value for an environment/key pair, **then** the retrieved value matches and the value is not emitted in diagnostic output.
- **Given** another authorised development machine with the replicated private directory and GPG identity, **when** it restores the store key, **then** it can access the existing environment/key records through its local Keychain.
- **Given** a Keychain key is missing or a GPG envelope cannot be decrypted, **when** a command is run, **then** it fails with recovery guidance and does not replace the encrypted store or expose a secret.

**Source:** `spec.md`, `requirements.md`, `design.md`, and `tasks.md` for `create-secrets-cli`.
