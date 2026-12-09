# Integrate local providers with custom keyring

## Problem

The `ui-dev` and `ui-test` auth-guide instances currently read and write provider credentials through Keytar, while the secrets CLI separately stores portable copies. This can prompt on local machines and duplicates secret-handling paths.

## Intended outcome

Configure both repository-owned local auth-guide instances to use the custom SQLCipher keyring backend. The local-provider controller will manage their credentials through the shared secrets CLI database, preserving isolated `ui-dev` and `ui-test` behaviour without changing auth-guide itself.

## Scope

- Configure every local auth-guide invocation, including initialisation and detached server execution, to select the custom Python keyring backend and repository-owned private state.
- Replace provider-controller Keytar operations with the shared secrets CLI record operations.
- Preserve `ui-dev` and `ui-test` namespace, configuration-directory, lifecycle, database, TLS, fixture, reset, export, and import isolation.
- Ensure `ui-test` remains reproducible and localhost-bound, while `ui-dev` retains its documented development-only listening override.
- Verify the real local provider workflow through public auth-guide and controller interfaces, including credential creation, server start, authenticated access, and isolated test reset.

## Boundaries

- Do not modify auth-guide source code or its default keyring configuration.
- Do not use Keytar, macOS Keychain, or platform prompts for these local provider secrets after migration.
- Do not touch the default auth-guide namespace, production configuration, or production secrets.
- Do not change the public UI authentication-storage policy or introduce a hosted secret service.

## Assumptions and open design points

- This integration consumes the independently delivered custom keyring backend and shared-store CLI; it does not define their internal schema or packaging.
- Existing provider private state may need an explicit local migration or reset procedure. The implementation must make that choice visible and must not silently mix the old Keytar state with the shared store.
