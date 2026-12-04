# Design

## Overview

Add a self-contained Node/TypeScript CLI project at `tools/secrets-cli/`. It owns a small SQLCipher-backed environment/key/value store under the ignored repository-root `private/` directory.

The live 32-byte SQLCipher key is encoded as hexadecimal and stored in the macOS Keychain. An ignored GPG envelope of that same key accompanies the encrypted database. This makes normal access local and simple while permitting an authorised developer to restore the Keychain entry after moving the ignored private directory to another machine.

No capability record exists for this new local development tool, so this change has no current capability record impact.

## Architecture

```text
CLI command
  │
  ├── command parser and identifier validation
  │     └── repository-root/private path resolver
  │
  ├── Keychain adapter
  │     └── macOS security command
  │
  ├── GPG adapter
  │     └── encrypted key envelope
  │
  └── SQLCipher store adapter
        └── @journeyapps/sqlcipher database
```

The CLI's default private layout is:

```text
private/
  secrets.sqlite3          encrypted record store
  secrets-key.gpg          GPG-encrypted hexadecimal SQLCipher key
  secrets-manifest.json    non-secret schema version and GPG recipient fingerprint
```

The root `.gitignore` will ignore `/private/` as a whole. The CLI resolves the repository root before constructing these paths and does not accept a caller-selected store path in ordinary use.

The nested project has its own `package.json`, lockfile, TypeScript configuration, source, tests, and documented npm commands. The SvelteKit root remains an independent npm project.

## API and data

### Commands

| Command                          | Input                          | Successful output                               |
| -------------------------------- | ------------------------------ | ----------------------------------------------- |
| `init --recipient <fingerprint>` | GPG recipient fingerprint      | Non-secret confirmation                         |
| `set <environment> <key>`        | Value from standard input      | Non-secret confirmation                         |
| `get <environment> <key>`        | Identifiers only               | The raw value only, on standard output          |
| `metadata <environment> <key>`   | Identifiers only               | JSON with environment, key, and UTC `updatedAt` |
| `delete <environment> <key>`     | Identifiers only               | Non-secret confirmation                         |
| `restore`                        | Existing envelope and manifest | Non-secret confirmation                         |

Environment and key identifiers use a deliberately restrictive portable character set and cannot contain path separators. The parser rejects an absent, malformed, or unsafe identifier before accessing Keychain, GPG, or the database.

### Persistent records

The encrypted database contains one record per `(environment, key)` pair:

```text
environment: text
key: text
value: blob or text
updated_at: UTC timestamp
```

The composite pair is unique. Set performs an insert-or-replace update and maintains `updated_at`. Metadata queries select no value column.

The encryption key is created with Node's cryptographically secure random source as 32 bytes, represented in the Keychain and GPG envelope as a fixed-length hexadecimal string. SQLCipher receives only a validated, internally generated hexadecimal key expression; no caller-controlled text is interpolated into a SQLCipher key pragma.

### Key recovery

`init` is permitted only when no store exists. It:

1. creates a random key;
2. stores it under the documented stable Keychain service/account;
3. creates the encrypted database;
4. encrypts the key for the supplied GPG fingerprint into a temporary envelope; and
5. atomically publishes the envelope and manifest after their contents have been validated.

If any later step fails, init removes only the resources it created during that invocation and reports a non-secret failure. It preserves an existing Keychain entry by restoring its prior value rather than deleting it, and it removes any envelope or manifest published by the failed invocation.

`restore` decrypts the envelope into process memory, validates the recovered key against the existing SQLCipher database, then creates or verifies the stable Keychain entry. It never replaces an existing, different Keychain key automatically.

The macOS `security` command is invoked with the password option placed last so it prompts over standard input instead of receiving the value in its argument vector. GPG receives key data through standard input and emits decrypted key data only into process memory. Diagnostics redact command output and never include values or keys.

## Error handling

| Condition                                  | Behaviour                                                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Missing store                              | Exit unsuccessfully with initialise guidance.                                                                  |
| Existing store but missing Keychain key    | Exit unsuccessfully with restore guidance; do not create a key.                                                |
| Existing Keychain key cannot open database | Exit unsuccessfully with recovery guidance; do not overwrite either artifact.                                  |
| GPG decrypt failure                        | Exit unsuccessfully; do not modify Keychain, manifest, envelope, or database.                                  |
| Duplicate init                             | Exit unsuccessfully; do not replace the existing store.                                                        |
| Missing record                             | Exit unsuccessfully with no value on standard output.                                                          |
| Unsafe identifiers or paths                | Fail before external command or database access.                                                               |
| SQLCipher/native-addon failure             | Preserve all existing state and give installation/configuration guidance without leaking database or key data. |

All non-value diagnostics use standard error. Successful `get` reserves standard output for the value alone.

## Output rendering

`metadata` produces non-secret JSON:

```json
{
	"environment": "ui-dev",
	"key": "issuer-key",
	"updatedAt": "2026-12-04T10:20:30.000Z"
}
```

Other successful non-value commands render a concise status line. Error output identifies the failed operation and recovery action but not the key material, stored value, SQL statement, or external-command output.

## Test strategy

Tests exercise the installed CLI as a public process interface using temporary repository fixtures. They use a test Keychain adapter and a controlled GPG command fixture, never the developer's real Keychain, private directory, or GPG identity.

Behavioural coverage includes:

- initialisation creates an encrypted store, manifest, and envelope beneath an ignored private boundary;
- set/get and environment isolation;
- replacement changes the observed value and metadata update time;
- missing records and unsafe identifiers fail without standard-output values;
- standard-input value handling and redacted diagnostics;
- successful restore from a copied private directory;
- absent Keychain key, wrong recovered key, and GPG decryption failure preserve existing state; and
- the SQLCipher store cannot be opened through a plaintext SQLite path.

Quality checks use the nested project's documented npm commands plus the root project's applicable formatting, linting, type, and test commands. Native binding installation is established before claiming verification.
