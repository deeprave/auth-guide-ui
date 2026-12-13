# Integrate local providers with custom keyring

This draft has been incorporated into `refactor-secrets-cli`, which owns provider implementation and delivery. This directory retains the original planning material.

## Problem

The `ui-dev` and `ui-test` auth-guide instances currently read and write provider credentials through Keytar, while the secrets CLI separately stores portable copies. This can prompt on local machines and duplicates secret-handling paths.

## Intended outcome

Run both local auth-guide profiles with the Python SQLCipher keyring. The provider wrapper selects the profile and delegates setup and lifecycle to auth-guide. It also offers explicit teardown of the selected provider's account database and matching key.

## Scope

- Configure every local auth-guide invocation, including initialisation and detached server execution, to select the custom Python keyring backend and repository-owned private state.
- On ordinary launch, silently skip setup when the selected account database and its key already exist. When both are absent, use the native auth-guide CLI to prepare any required migrations, initialise CA material when needed, and create the account database and first administrator. Capture the one-time password and token securely and retain them through the shared encrypted store.
- Provide explicit teardown. Stop the selected provider and confirm it is stopped before removing its account database and sidecars, then remove the matching account database key. Preserve the shared secrets database, its GPG envelope, TLS material and other profile state.
- Remove provider Keytar mirroring. The launcher has no named dataset export or import commands. Secrets CLI backup and restore remain standalone. Ordinary provider setup performs no restore; any recovery path must be explicitly selected.
- Let the integration test harness own routine `ui-test` setup, teardown and fixtures. Keep `ui-dev` available for frontend development and manual checks between runs. Use setup or teardown on demand for dev.
- Provide a profile-bound auth-guide CLI entry point for developers to run commands against `ui-dev` with its own config, management endpoint and Python keyring.
- Ensure `ui-test` remains reproducible and localhost-bound, while `ui-dev` retains its documented development-only listening override.
- Verify the real local provider workflow through public auth-guide and controller interfaces, including credential creation, server start, authenticated access, and isolated test reset.

## Boundaries

- Do not modify auth-guide source code or its default keyring configuration.
- Do not use Keytar, macOS Keychain, or platform prompts for these local provider secrets after migration.
- Do not touch the default auth-guide namespace, production configuration, or production secrets.
- Do not change the public UI authentication-storage policy or introduce a hosted secret service.

## Assumptions and open design points

- Auth-guide owns CA setup, account database creation and first administrator creation. The Python keyring persists secrets and can initialise its own backing store.
- Existing provider private state may need an explicit local migration or reset procedure. The implementation must make that choice visible and must not silently mix the old Keytar state with the shared store.
