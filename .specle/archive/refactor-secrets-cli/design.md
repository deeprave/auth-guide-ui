# Design: Refactor secrets CLI

## Overview

The Node CLI is a client of the SQLCipher store created by the Python keyring. Record operations work directly against the shared database and preserve the existing command syntax, identifier rules, standard-input handling and output contract.

## Architecture and data

Resolve the repository's ignored `backend/private/` directory and keep both resolved file targets within it. Read `secrets-key.gpg`, decrypt it through GPG and validate the resulting 32-byte hexadecimal key. Send the encrypted envelope through standard input and keep the recovered key in memory. Bound GPG recovery to five minutes, consistent with the Python backend.

Open `secrets.sqlite3` in SQLCipher read/write mode without the create flag. Set the existing SQLCipher 4 settings and verify the key and expected `records(environment, key, value, updated_at)` schema before operating. Record commands, backup and restore use the same supported-schema comparison. Ignore formatting differences while preserving SQL token boundaries. Reject an incompatible schema before accessing records or publishing a restored database. Mapping service to `environment` and account to `key` preserves interoperability. Keep parameterised CRUD statements and close connections on success and failure.

Remove the CLI's `init` command, the old credential-store restore behaviour and CLI package Keytar dependencies. Use the reviewed CLI as the baseline for the provider cutover in this spec. The current launcher still calls the CLI for bootstrap and recovery, so complete the launcher changes and real-provider verification before delivery.

## Standalone recovery

Back up the shared store from one consistent read snapshot. Write separate schema and data SQL streams through GPG, retain `schema.sql.gpg` and `data.sql.gpg` together under the ignored private directory, and publish the pair only after both succeed. Sync the staging directory after both files are written and before renaming it. Treat the directory rename as publication; if the subsequent parent-directory sync fails, return a distinct durability warning. Keep plaintext SQL out of retained files and diagnostics.

Restore requires an explicit backup selection and a missing target database. Reuse an existing recoverable key envelope or generate a compatible 32-byte key, encrypt it for the configured GPG recipient and verify it can be decrypted. Replay schema before data into a staged encrypted database and validate the result. Coordinate publication with the Python keyring's first-write lock and publish without replacing existing files. Keep the lock until publication is committed or rolled back. Link the validated database into place only after the matching envelope is present and any newly published envelope has been synced. The database link is the commit point because the Python backend can open the database as soon as it is visible. Attempt to sync the directory after the link and report a durability warning if it fails. On an error before then, remove only the final paths created by this attempt and preserve pre-existing files. Handle staging cleanup after the commit point without reporting the committed restore as failed. These commands operate directly on the secrets store and perform no provider lifecycle actions.

## Local provider integration

Resolve each profile's config directory and namespace centrally. Use the repository-owned Python keyring package and an explicit child-process backend selection for every auth-guide invocation, including certificate setup, account setup, native CLI commands and detached server execution. Preserve the established development listen override and force the test profile to localhost with its dedicated port. Keep the two account databases and key records separate within the shared encrypted store.

Use one profile-scoped setup path for both development and tests. Check the selected account database and exact corresponding key before startup. When both exist, skip initialisation silently. When both are missing, use the auth-guide CLI for preparation, CA setup where needed and first administrator creation. Pass one-time credentials to the shared secrets store without logging them. For mismatched state, report the condition and stop. Starting a provider never restores a backup implicitly. If the account database key or initial credentials cannot be retained, report the loss and stop; do not attempt recovery or automatic rollback. Recognised keyring errors produce a fixed safe diagnostic without raw subprocess output.

Use one profile-scoped teardown path. Confirm the selected provider has stopped before removing its account database and sidecars, including the rollback journal. Only then delete its matching account database key. Preserve TLS material, the shared database and envelope, and the other profile. Expose setup and teardown on demand for development and let the integration harness call the same operations around its own test fixtures.

Provide a development CLI entry point pinned to `ui-dev` and reject options or environment overrides that would make it act on another provider. Remove Keytar mirroring and provider recovery commands. Keep encrypted backup and restore in the secrets CLI.

## Errors and output

A missing database reports that the Python keyring needs to create it. Missing or invalid key material, rejected paths, or failure to open and validate the database produces concise recovery guidance. Every access failure preserves existing files and keeps secrets, SQL containing key material, and GPG diagnostics out of CLI output.

`get` outputs only the selected value. `set` takes the value on standard input. `metadata` retains the current non-secret fields. `delete` keeps the established CLI semantics.

## Test strategy

Test observable CLI behaviour against temporary encrypted stores and a GPG test double. Cover absent database without creation, missing and incorrect key material, safe diagnostics, selection and deletion, and preservation of unrelated records. Verify separate schema and data backups, restore with an existing and a new envelope, failed restore and refusal to replace an existing store. Exercise incompatible encrypted schemas and an error late in restore publication through the CLI. Run one executable set/get round trip that compares exact stdout to synthetic UTF-8 stdin, with a GPG test double and no assertions about SQLite internals. Verify the Python keyring can read CLI-written and restored records. Run the existing CLI checks and relevant root and Python checks. Use isolated provider state to verify fresh initialisation, repeated startup, authenticated access, mismatched-state guidance, profile isolation and teardown through public commands. The test harness owns `ui-test` fixtures and must leave `ui-dev` and default auth-guide state alone.

## Capability impact

Update the encrypted local secret storage CLI capability to describe existing-store access and standalone logical backup and recovery without Keytar. The provider dataset export and import commands are retired. Standalone backup and restore cover the shared secrets store.
