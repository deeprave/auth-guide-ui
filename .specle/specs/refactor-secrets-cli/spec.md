# Refactor secrets CLI and integrate local providers

## Problem

`tools/secrets-cli` currently owns a SQLCipher record model keyed by environment and name, but it also uses Keytar to retain the database key. Local-provider operations therefore copy secrets between Keytar and the CLI database. The provider launcher must switch to the shared keyring to remove the old bootstrap and recovery paths and their platform prompts.

## Intended outcome

Refactor the Node secrets CLI to manage records directly in the SQLCipher database under `backend/private/`. The Python keyring owns ordinary first-write creation. The CLI opens and validates an existing database for record access and provides standalone logical backup and recovery commands. Once the CLI is ready, switch both local auth-guide profiles to the same keyring backend and provide profile-scoped setup, teardown and development access within this change.

## Scope

- Remove Keytar and platform credential-store use from the CLI and its package dependencies.
- Use the Python keyring's existing SQLCipher schema and service/account mapping.
- Recover the database key from the existing GPG envelope and open the existing database with creation disabled.
- Remove the CLI initialisation command and replace the Keytar restore command with database recovery.
- Add standalone `backup` and `restore` commands for separate logical SQL schema and data backups. Encrypt both backup files at rest, sync their staging directory before publication and report a distinct warning if the final directory sync fails after publication. Explicit restore may create a missing database and generate and save a GPG-encrypted database key when needed.
- Retain safe command-line handling: values arrive on standard input, successful retrieval emits only the requested value, and diagnostics contain no secret material.
- Point all CLI record operations at the shared store.
- Apply the same schema validation to record access and backup. A failed restore before publication is committed rolls back files created by that attempt.
- Update documentation and behavioural tests for the public CLI, including one executable round trip through stdin and stdout.

## Local provider integration

- Configure every local auth-guide invocation, including initialisation and detached server execution, to select the custom Python keyring backend and repository-owned private state.
- On ordinary launch, silently skip setup when the selected account database and its key already exist. When both are absent, use the native auth-guide CLI to prepare the database schema, initialise CA material when needed, and create the account database and first administrator. Capture the one-time password and token securely and retain them through the shared encrypted store.
- If the initial credentials or account database key cannot be retained, clearly report the loss and stop without automatic recovery or rollback. Use a fixed safe diagnostic for recognised keyring failures.
- Provide explicit teardown. Stop the selected provider and confirm it is stopped before removing its account database and sidecars, including a rollback journal, then remove the matching account database key. Preserve the shared secrets database, its GPG envelope, TLS material and other profile state.
- Remove provider Keytar mirroring. Keep the retired dataset export and import commands out of the launcher. Secrets CLI backup and restore remain standalone. Ordinary provider setup performs no restore; any recovery path must be explicitly selected.
- Let the integration test harness own routine `ui-test` setup, teardown and fixtures. Keep `ui-dev` available for frontend development and manual checks between runs. Use setup or teardown on demand for dev.
- Provide a profile-bound auth-guide CLI entry point for developers to run commands against `ui-dev` with its own config, management endpoint and Python keyring.
- Ensure `ui-test` remains reproducible and localhost-bound, while `ui-dev` retains its documented development-only listening override.
- Verify the real local provider workflow through public auth-guide and controller interfaces, including credential creation, server start, authenticated access, and isolated test reset.

## Boundaries

- The CLI backup and restore commands are independent operations and require no provider lifecycle command.
- Keep the default auth-guide namespace, source, keyring configuration and production state out of scope.
- Preserve the UI authentication-storage policy.
- Do not retain a Keytar fallback, use a plaintext SQLite database, create a network secret service, or commit private state.
- Do not broaden the CLI into a general credential manager beyond the repository's local provider workflow.

## Assumptions and open design points

- The custom keyring backend defines the compatible keyring record contract; this CLI will directly operate on that contract rather than invoke Python or a platform keyring.
- The CLI accesses the encrypted store under `backend/private/`. Provider setup reports mismatched database and key state and stops.
- Auth-guide owns CA setup, account database creation and first administrator creation. The Python keyring persists secrets and initialises its own backing store on first write.
