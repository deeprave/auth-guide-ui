# Design: Add custom SQLCipher keyring backend

## Overview

Add a repository-owned Python/uv package beneath `backend/` that supplies a `keyring.backend.KeyringBackend` implementation. It reads and writes `backend/private/secrets.sqlite3`, using the existing Node store format and its GPG-encrypted database-key envelope format. The Node CLI continues using root `private/` until its separate migration.

For this change, the existing `records(environment, key, value, updated_at)` layout remains the storage contract: keyring `service` maps to `environment`, and `username` maps to `key`. This directly matches auth-guide's namespace and secret-reference calls without schema migration. The later `refactor-secrets-cli` change can improve the CLI's public terminology while preserving this compatible record model.

## Architecture

```text
explicit local process environment
  └─ sets PYTHON_KEYRING_BACKEND and runs
     uv run --with-editable backend/keyring …
                                      │
                                      ▼
                               keyring package
                                      │
                                      ▼
                      SqlCipherKeyring(service, username)
                           ├─ GPG decrypts backend/private/secrets-key.gpg
                           └─ opens backend/private/secrets.sqlite3
                                      │
                                      ▼
                        auth-guide PlatformSecretProvider
```

`PYTHON_KEYRING_BACKEND` selects the backend only for a process that explicitly sets it. No dotenv file, shell profile, task-runner plugin, or global keyring configuration is used. An explicit `--with-editable backend/keyring` layer makes the local package and its dependencies importable for an individual `uv run` invocation without modifying `../auth-guide`.

This change deliberately does not alter `scripts/local-provider.mjs`. The separately scoped `integrate-local-provider` change owns the provider-controller environment, PTY, detached-server, and auth-guide integration.

## Components and data

### Backend package

`backend/keyring/` is an independently managed uv project. It contains:

- a backend class with a positive local priority, implementing `get_password`, `set_password`, and `delete_password`;
- checkout-anchored discovery of `backend/private/`, with containment checks for the directory and both resolved file targets at access time;
- GPG envelope decryption that keeps the recovered 32-byte SQLCipher key in process memory only; and
- a small SQLCipher store adapter which opens, validates, queries, updates, and closes the existing database per keyring operation.

The Python SQLCipher driver must be compatible with SQLCipher 4 and open the existing Node-created store. The first implementation task verifies the chosen driver against a fixture database before the backend contract is built around it.

### Record mapping

| Keyring interface | Existing encrypted-store column |
| ----------------- | ------------------------------- |
| `service`         | `environment`                   |
| `username`        | `key`                           |
| `password`        | `value`                         |
| write time        | `updated_at`                    |

`set_password` performs one atomic upsert and initialises the database when it is missing. Initialisation is Python-owned and serialises first writers in the private directory. After acquiring the lock, recheck the store and envelope. Reuse a recoverable envelope if present. Otherwise generate a fresh key using `secrets`, encrypt it for the fingerprint supplied in `AUTH_GUIDE_UI_GPG_RECIPIENT`, and publish the envelope before creating the database. Publish the database only after its schema and first value are durable, so an interrupted attempt can retry using the existing envelope. Existing-store connections use read/write mode with creation disabled, SQLCipher 4 compatibility and a bounded SQLite busy timeout.

`delete_password` removes only the exact service/username pair and reports the standard missing-password error when the database or record is absent. `get_password` returns `None` when the database or record is absent. Auth-guide can initialise the store through ordinary keyring operations.

For a newly generated key, decrypt the staged envelope and compare the recovered key before publishing either final file. If GPG cannot decrypt it or returns a different key, use the safe recovery error and discard the staged files. Test encryption followed by unavailable decryption and a successful retry through public keyring calls with a GPG test double.

### Process selection

The backend is selected through the standard `PYTHON_KEYRING_BACKEND` process environment variable and made importable with an explicit editable `uv run` layer. This package demonstrates that standard mechanism in isolation; it does not change provider-controller command construction. Commands that do not set the variable retain their normal keyring selection.

## Error handling

| Condition                                       | Behaviour                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Missing database                                | Return the standard missing result on lookup or delete. Create the store on write.                                        |
| Missing envelope for an existing database       | Raise a safe recovery error and preserve the database.                                                                    |
| GPG cannot decrypt the envelope                 | Raise a non-secret backend failure; do not write a database or fallback to a platform keyring.                            |
| Invalid recovered key or incompatible database  | Fail before a record operation; do not expose the key or database contents.                                               |
| Missing service/username record                 | Return `None`, as required by the public keyring contract.                                                                |
| Write contention or SQLite failure              | Raise a generic keyring backend error after the bounded retry window; do not disclose values or SQL statements.           |
| Backend package unavailable to provider command | Fail the selected provider command with actionable package-setup guidance, without changing auth-guide's default backend. |

GPG encrypts and decrypts the file-based recovery envelope with a 300-second subprocess timeout. A timeout follows the existing recovery failure path. Key material passes through process input or output in memory and stays out of command arguments, logs and diagnostics.

For local storage failures, the public error prompts callers to check or restore the database and envelope and confirm that the envelope can be decrypted.

## Capability impact

- **ADDED:** local SQLCipher keyring backend — local auth-guide provider processes can select a repository-owned encrypted keyring backend.
- **MODIFIED later, not in this change:** encrypted local secret storage CLI — its Keytar-based recovery model is retained until `refactor-secrets-cli` deliberately changes it.

## Test strategy

- Start with public `keyring` interface tests for set/get/delete, missing records, and service/account isolation against isolated encrypted stores.
- Verify empty-store lookup, first-write creation, reuse of an existing envelope, and recovery after failed or concurrent initialisation through public keyring calls using a GPG test double.
- Read and update a known record through public keyring operations using an isolated database produced by the existing Node store.
- Exercise successful recovery, missing or invalid envelopes, decryption failure, and timeout through public keyring operations. Check the supplied envelope at the GPG test double and verify failures preserve existing records and report the safe error. Simulate the timeout at the subprocess boundary.
- Exercise an isolated consumer process using the standard selector and a real `uv run --with-editable` layer. Derive constraints from the checked-in `uv.lock`, resolve a known value, and clear the selector in the control invocation.
- Add package-level Python quality/test commands and make the established GitLab pipeline run them alongside existing checks.
- Run the applicable root lint, type check, unit tests, production build, package-level Python checks, and focused local-provider behaviour without testing implementation internals.

## Explicit decision

The standard process environment supplies the backend-selection variable directly. `.env` files and task-runner plugins are excluded: they would create an additional implicit configuration path without solving package availability. `integrate-local-provider` will later apply this mechanism to provider-controller child processes.
