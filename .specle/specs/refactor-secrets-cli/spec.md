# Refactor secrets CLI for shared keyring storage

## Problem

`tools/secrets-cli` currently owns a SQLCipher record model keyed by environment and name, but it also uses Keytar to retain the database key. Local-provider operations therefore copy provider secrets between Keytar and the CLI database rather than managing one interoperable secret store.

## Intended outcome

Refactor the Node secrets CLI so it directly manages the SQLCipher database used by the custom Python keyring backend. The CLI remains the explicit local tool for initialising portable private state and managing selected provider values, while GPG-protected private material supplies database access without Keytar.

## Scope

- Remove Keytar and platform credential-store use from the CLI and its package dependencies.
- Establish a SQLCipher schema and record mapping shared with the custom keyring backend, preserving service and account isolation.
- Initialise, validate, and open the shared database using the ignored GPG-encrypted database-key material.
- Retain safe command-line handling: values arrive on standard input, successful retrieval emits only the requested value, and diagnostics contain no secret material.
- Migrate the provider-facing operations needed for tokens, database keys, and TLS private keys to the shared store without silently losing existing data.
- Update documentation and behavioural tests for the public CLI.

## Boundaries

- Do not implement the Python keyring backend or change auth-guide process configuration in this change.
- Do not retain a Keytar fallback, use a plaintext SQLite database, create a network secret service, or commit private state.
- Do not broaden the CLI into a general credential manager beyond the repository's local provider workflow.

## Assumptions and open design points

- The custom keyring backend defines the compatible keyring record contract; this CLI will directly operate on that contract rather than invoke Python or a platform keyring.
- Existing ignored private stores are development state. Any migration or reinitialisation path must be explicit and preserve the ability to recover authorised material; it must not silently overwrite an existing encrypted store.
