# Proposed capability changes

## Added: Local SQLCipher keyring backend

The project SHALL provide a repository-owned Python keyring backend for local auth-guide provider processes. The backend SHALL resolve, store, and delete values identified by service and username through the encrypted SQLCipher store beneath the Git-ignored `backend/private/` directory.

The backend SHALL recover its database key from the GPG-encrypted envelope in memory. The database and envelope SHALL resolve within `backend/private/`. A keyring write SHALL initialise a missing database, using the existing envelope or generating a new key and encrypting it for the configured recipient when no envelope exists. Failures SHALL offer recovery guidance without exposing secret values, database keys or GPG output.

The GPG recovery subprocess SHALL have a five-minute deadline. A timeout SHALL produce the safe recovery error and preserve the existing database.

Before publishing a newly created store, the backend SHALL verify that its staged envelope decrypts to the generated key. If verification fails, neither final file is published and a later write can retry.

An explicitly configured local process SHALL select this backend through its child-process environment and make the backend package available only to that invocation. Processes without that configuration SHALL retain their normal keyring selection. The later `integrate-local-provider` change owns applying this mechanism to the provider controller.

#### Scenarios

- Given an explicitly configured local process, when it stores and resolves a namespace-scoped secret reference, then the same value is read from the encrypted local store.
- Given two different service/username pairs, when one is changed or deleted, then the other remains available and unchanged.
- Given an existing database with missing, invalid, or non-decryptable recovery material, when the backend accesses it, then it fails without replacing data or revealing secret material.
- Given GPG recovery exceeds five minutes, when a caller accesses the store, then it receives the safe recovery error and existing records remain intact.
- Given a missing database, when a caller writes its first password, then the Python backend creates the encrypted database and saves the password.
- Given a file target outside the private directory, when the backend accesses the store, then it fails with recovery guidance without using the external target.
- Given an invocation without the explicit backend selection, when it runs, then it continues to use its normal keyring backend.

## Existing capability preserved

`encrypted-local-secret-storage-cli` remains unchanged by this proposal. Its Keytar-based live-key behaviour is intentionally addressed only by the separately defined `refactor-secrets-cli` change.
