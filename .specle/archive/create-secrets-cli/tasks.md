# Tasks

- [x] 1. Establish the isolated CLI project and private-state boundary.
  - [x] 1.1 Add behavioural checks that establish the CLI can initialise only beneath the repository-root ignored private boundary and reports native-binding setup failures without sensitive detail. Touch `tools/secrets-cli/tests/cli-init.spec.ts`.
  - [x] 1.2 Add `/private/` to `.gitignore` and create the nested Node/TypeScript npm project, its executable entry point, documented commands, and `@journeyapps/sqlcipher` dependency. Touch `.gitignore`, `tools/secrets-cli/package.json`, `tools/secrets-cli/package-lock.json`, `tools/secrets-cli/tsconfig.json`, and `tools/secrets-cli/src/main.ts`.

- [x] 2. Implement safe command parsing and private path resolution.
  - [x] 2.1 Add public CLI tests for valid identifiers and rejection of malformed identifiers or store paths before any external operation. Touch `tools/secrets-cli/tests/cli-validation.spec.ts`.
  - [x] 2.2 Implement argument parsing, standard-input value capture, standard-output/error discipline, repository-root discovery, and private-path resolution. Touch `tools/secrets-cli/src/cli.ts`, `tools/secrets-cli/src/identifiers.ts`, and `tools/secrets-cli/src/paths.ts`.

- [x] 3. Implement macOS Keychain and GPG boundaries.
  - [x] 3.1 Add adapter-contract tests for Keychain prompt input, GPG envelope creation/decryption, redacted failures, and no mutation after decryption failure. Touch `tools/secrets-cli/tests/keychain-gpg.spec.ts`.
  - [x] 3.2 Implement injected process adapters for `security` and `gpg`, including prompted Keychain writes, in-memory key transfer, envelope publication, and recipient-manifest handling. Touch `tools/secrets-cli/src/keychain.ts`, `tools/secrets-cli/src/gpg.ts`, `tools/secrets-cli/src/process.ts`, and `tools/secrets-cli/src/manifest.ts`.

- [x] 4. Implement encrypted-store initialisation.
  - [x] 4.1 Add CLI behaviour tests proving init creates an SQLCipher store, a portable envelope, and non-secret manifest; duplicate init and partial failures preserve existing state. Touch `tools/secrets-cli/tests/cli-init.spec.ts`.
  - [x] 4.2 Implement random 32-byte key generation, validated SQLCipher opening, record-schema creation, atomic envelope/manifest publishing, and cleanup of invocation-owned partial state. Touch `tools/secrets-cli/src/store.ts`, `tools/secrets-cli/src/init.ts`, and `tools/secrets-cli/src/commands/init.ts`.

- [x] 5. Implement environment-scoped record commands.
  - [x] 5.1 Add public CLI tests for set/get isolation, metadata rendering without a value, delete, and missing-record behaviour. Touch `tools/secrets-cli/tests/cli-records.spec.ts`.
  - [x] 5.2 Implement Keychain-key resolution and SQLCipher record operations, then wire set, get, metadata, and delete commands. Touch `tools/secrets-cli/src/cli.ts` and `tools/secrets-cli/src/store.ts`.

- [x] 6. Implement portable recovery.
  - [x] 6.1 Add public CLI tests for restoring a copied private store and a mismatched recovered key without Keychain mutation. Touch `tools/secrets-cli/tests/cli-restore.spec.ts`.
  - [x] 6.2 Implement restore by decrypting to memory, validating access to the existing SQLCipher store before writing the stable Keychain entry, and emitting actionable non-secret guidance. Touch `tools/secrets-cli/src/cli.ts` and `tools/secrets-cli/src/store.ts`.

- [x] 7. Document operation and validate the delivered CLI.
  - [x] 7.1 Add behavioural checks for public command help and recovery behaviour. Touch `tools/secrets-cli/tests/cli-validation.spec.ts` and `tools/secrets-cli/tests/cli-restore.spec.ts`.
  - [x] 7.2 Document installation, native build prerequisites, command usage, GPG recipient setup, Keychain restore, one-machine replication practice, and safe failure recovery. Touch `tools/secrets-cli/README.md`.

- [x] 8. Correct review-identified initialisation cleanup.
  - [x] 8.1 Add behavioural tests showing failed initialisation preserves a pre-existing Keychain entry and removes already-published invocation-owned recovery material. Touch `tools/secrets-cli/tests/cli-init.spec.ts`.
  - [x] 8.2 Preserve an existing Keychain entry during failed initialisation and remove all invocation-owned recovery files on failure. Touch `tools/secrets-cli/src/keychain.ts` and `tools/secrets-cli/src/main.ts`.
