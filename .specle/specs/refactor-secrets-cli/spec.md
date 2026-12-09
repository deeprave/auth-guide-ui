# Refactor secrets CLI for shared keyring storage

## Problem

`tools/secrets-cli` currently owns a SQLCipher record model keyed by environment and name, but it also uses Keytar to retain the database key. Local-provider operations therefore copy provider secrets between Keytar and the CLI database rather than managing one interoperable secret store.

## Intended outcome

Refactor the Node secrets CLI to manage records directly in the SQLCipher database under `backend/private/`. The Python keyring owns ordinary first-write creation. The CLI opens and validates an existing database for record access and provides standalone logical backup and recovery commands.

## Scope

- Remove Keytar and platform credential-store use from the CLI and its package dependencies.
- Use the Python keyring's existing SQLCipher schema and service/account mapping.
- Recover the database key from the existing GPG envelope and open the existing database with creation disabled.
- Remove the CLI initialisation command and replace the Keytar restore command with database recovery.
- Add standalone `backup` and `restore` commands for separate logical SQL schema and data backups. Encrypt both backup files at rest. Explicit restore may create a missing database and generate and save a GPG-encrypted database key when needed.
- Retain safe command-line handling: values arrive on standard input, successful retrieval emits only the requested value, and diagnostics contain no secret material.
- Point all CLI record operations at the shared store.
- Update documentation and behavioural tests for the public CLI.

## Boundaries

- Provider-controller integration and cutover belong to `integrate-local-provider`. The CLI backup and restore commands are independent operations and require no provider lifecycle command.
- Do not retain a Keytar fallback, use a plaintext SQLite database, create a network secret service, or commit private state.
- Do not broaden the CLI into a general credential manager beyond the repository's local provider workflow.

## Assumptions and open design points

- The custom keyring backend defines the compatible keyring record contract; this CLI will directly operate on that contract rather than invoke Python or a platform keyring.
- Root `private/` contains legacy development state. The CLI accesses only `backend/private/`. Any transfer of legacy material requires an explicit migration and preserves the original data.
