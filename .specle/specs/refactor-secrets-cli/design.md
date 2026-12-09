# Design: Refactor secrets CLI

## Overview

The Node CLI is a client of the SQLCipher store created by the Python keyring. Record operations work directly against the shared database and preserve the existing command syntax, identifier rules, standard-input handling and output contract.

## Architecture and data

Resolve the repository's ignored `backend/private/` directory and keep both resolved file targets within it. Read `secrets-key.gpg`, decrypt it through GPG and validate the resulting 32-byte hexadecimal key. Send the encrypted envelope through standard input and keep the recovered key in memory. Bound GPG recovery to five minutes, consistent with the Python backend.

Open `secrets.sqlite3` in SQLCipher read/write mode without the create flag. Set the existing SQLCipher 4 settings and verify the key and expected `records(environment, key, value, updated_at)` schema before operating. Mapping service to `environment` and account to `key` preserves interoperability. Keep parameterised CRUD statements and close connections on success and failure.

Remove the CLI's `init` command, the old credential-store restore behaviour and CLI package Keytar dependencies. The provider controller's legacy operations are a separate cutover.

## Standalone recovery

Back up the shared store from one consistent read snapshot. Write separate schema and data SQL streams through GPG, retain `schema.sql.gpg` and `data.sql.gpg` together under the ignored private directory, and publish the pair only after both succeed. Keep plaintext SQL out of retained files and diagnostics.

Restore requires an explicit backup selection and a missing target database. Reuse an existing recoverable key envelope or generate a compatible 32-byte key, encrypt it for the configured GPG recipient and verify it can be decrypted. Replay schema before data into a staged encrypted database and validate the result. Coordinate publication with the Python keyring's first-write lock and publish without replacing existing files. A failed restore leaves no partial final database and preserves existing material. These commands operate directly on the secrets store and perform no provider lifecycle actions.

## Errors and output

A missing database reports that the Python keyring needs to create it. Missing or invalid key material, rejected paths, or failure to open and validate the database produces concise recovery guidance. Every access failure preserves existing files and keeps secrets, SQL containing key material, and GPG diagnostics out of CLI output.

`get` outputs only the selected value. `set` takes the value on standard input. `metadata` retains the current non-secret fields. `delete` keeps the established CLI semantics.

## Test strategy

Test observable CLI behaviour against temporary encrypted stores and a GPG test double. Cover absent database without creation, missing and incorrect key material, safe diagnostics, selection and deletion, and preservation of unrelated records. Verify separate schema and data backups, restore with an existing and a new envelope, failed restore and refusal to replace an existing store. Verify the Python keyring can read CLI-written and restored records. Run the existing CLI checks and relevant root and Python checks.

## Capability impact

Update the encrypted local secret storage CLI capability to describe existing-store access and standalone logical backup and recovery without Keytar. Preserve the existing provider dataset export guarantee.
