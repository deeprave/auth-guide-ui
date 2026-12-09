# Add custom SQLCipher keyring backend

## Problem

The local auth-guide providers currently depend on the operating system credential store through Keytar. That creates interactive access prompts and prevents the complete provider secret set from being reproduced through the project's ignored, encrypted private state.

auth-guide already uses Python's standard `keyring` boundary and can select a backend through `PYTHON_KEYRING_BACKEND`. Its detached-process tests demonstrate that a custom `KeyringBackend` can be supplied without changing auth-guide itself.

## Intended outcome

Provide a small Python keyring extension in this repository that implements the standard keyring service and username contract over the project's encrypted SQLCipher secrets database. The backend will obtain its database key from the ignored GPG-encrypted private material and will be selectable for local provider processes without changing the adjacent auth-guide repository.

## Scope

- Add an independently managed Python/uv package beneath `backend/` for the custom keyring backend.
- Implement `get_password`, `set_password`, and `delete_password` with service and username isolation over SQLCipher.
- Use the ignored `backend/private/` directory for the keyring database and its GPG-protected database-key envelope. Keep both file targets inside that directory. The Python keyring creates the database on the first secret write that finds it missing.
- Provide explicit, non-secret configuration for selecting the backend and locating its repository-owned private state.
- Make backend failures actionable without exposing secret values, database keys, GPG output, or private paths beyond what is necessary for local recovery.
- Give the GPG recovery subprocess a five-minute deadline. Report a timeout through the same safe recovery error.
- Verify that a new GPG envelope can be decrypted before publishing the database and envelope.
- Provide behavioural tests through the public keyring interface using isolated encrypted stores and test key material.

## Boundaries

- Do not change auth-guide source code, its default keyring behaviour, or its normal production namespace.
- Do not create a network service, expose a plaintext key file, or commit the database, encrypted key material, or test credentials.
- Do not take ownership of provider lifecycle commands or the Node secrets CLI in this change.

## Assumptions and open design points

- The backend package will be made available to the auth-guide process through its existing Python/uv invocation and standard keyring backend selection, rather than by modifying the auth-guide checkout.
- The database record layout must be stable enough for the separately defined Node CLI refactor to operate on the same store; its command surface remains that change's responsibility.
- The keyring expects the database and its envelope under `backend/private/`. The separately scoped CLI refactor owns migration from root `private/`.
