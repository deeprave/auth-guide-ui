# Tasks

- [x] 1. Establish the controlled provider layout and npm entry points.
  - [x] 1.1 Add behavioural tests showing only `ui-dev` and `ui-test` select their fixed backend roots, namespaces, and loopback addresses. Touch `src/lib/local-provider/controller.spec.ts`.
  - [x] 1.2 Add tracked safe provider configuration templates, ignored generated-state rules, npm commands, and identity definitions. Touch `.gitignore`, `backend/`, `package.json`, and `scripts/local-provider.mjs`.

- [x] 2. Implement identity validation and isolated auth-guide invocation.
  - [x] 2.1 Add public-controller tests showing invalid namespace, root, or address state fails before auth-guide is invoked. Touch `src/lib/local-provider/controller.spec.ts`.
  - [x] 2.2 Replace the obsolete integration-provider controller with fixed identity parsing, persisted-state validation, and auth-guide command construction. Touch `scripts/local-provider.mjs` and remove superseded `scripts/integration-provider.mjs`.

- [x] 3. Implement deterministic selected-provider Keychain references.
  - [x] 3.1 Add adapter tests for database-reference derivation and certificate-metadata reference discovery without Keychain enumeration. Touch `src/lib/local-provider/keychain.spec.ts`.
  - [x] 3.2 Add the macOS Keychain adapter and selected-provider reference resolver. Touch `scripts/local-provider.mjs` and supporting controller modules.

- [x] 4. Implement secrets-cli-backed provider backup and restore.
  - [x] 4.1 Add behaviour tests proving selected values flow through stdin/stdout without appearing in arguments or diagnostics, and missing recovery data fails safely. Touch `src/lib/local-provider/backup.spec.ts`.
  - [x] 4.2 Add backup and restore commands that transfer only derived `ui-dev` or `ui-test` Keychain entries through `tools/secrets-cli`. Touch `scripts/local-provider.mjs` and `package.json`.

- [x] 5. Implement lifecycle commands for the two local providers.
  - [x] 5.1 Add controller tests for bootstrap, start, status, and stop routing to the selected identity only. Touch `src/lib/local-provider/controller.spec.ts`.
  - [x] 5.2 Implement lifecycle command execution and redacted non-secret status rendering. Touch `scripts/local-provider.mjs` and supporting modules.

- [x] 6. Implement reproducible `ui-test` reset and fixtures.
  - [x] 6.1 Add behaviour tests proving reset removes only known `ui-test` material and reapplies administrator and non-administrator fixtures. Touch `src/lib/local-provider/fixtures.spec.ts`.
  - [x] 6.2 Implement `ui-test` reset/bootstrap/fixture operations and reject the operation for every other identity. Retire prior selected TLS private-key material from Keychain and portable storage. Touch `scripts/local-provider.mjs` and fixture modules.

- [x] 7. Implement explicit `ui-dev` dataset export and import.
  - [x] 7.1 Add behaviour tests for `ui-dev`-only dataset operations, paired secret handling, and rejection of test/default targets. Touch `src/lib/local-provider/datasets.spec.ts`.
  - [x] 7.2 Implement local dataset archive, import validation, and secrets-cli transfer. Touch `scripts/local-provider.mjs` and dataset modules.

- [x] 8. Add opt-in real-provider contract verification.
  - [x] 8.1 Add integration checks against a prepared `ui-test` provider covering OpenAPI retrieval, authentication, one permitted operation, and one denied operation with TLS verification. Touch `src/lib/local-provider/contract.integration.spec.ts`.
  - [x] 8.2 Add the explicit contract command, request-local trust handling, and integration-test npm entry point. Touch `scripts/local-provider.mjs`, `package.json`, and integration support modules.

- [x] 9. Document safe local-provider operation.
  - [x] 9.1 Add public command-help checks for lifecycle, restore, reset, dataset, and contract guidance. Touch `src/lib/local-provider/controller.spec.ts`.
  - [x] 9.2 Document provider layout, secrets-cli prerequisite, replication practice, reset, datasets, fixtures, and opt-in integration checks. Touch `README.md` and `backend/README.md`.

- [x] 10. Run the applicable project and secrets-cli quality gates.
  - [x] 10.1 Run behavioural unit checks through their documented npm script. The opt-in real-provider contract remains a local macOS check and is excluded from this Linux CI delivery pending the separate cross-platform refactor. Touch no source files.
  - [x] 10.2 Run root linting, type checks, tests, build, nested secrets-cli checks, and available GitLab CI configuration checks. Touch no source files.

- [x] 11. Preserve development flexibility while keeping test lifecycle reproducible.
  - [x] 11.1 Add behavioural tests for persisted identity seals, `ui-test` `AG_LISTEN` removal, `ui-dev` override preservation, and repeated TLS reference cleanup. Touch `src/lib/local-provider/` tests.
  - [x] 11.2 Persist and validate selected identity seals, sanitise the `ui-test` child environment, and retire prior TLS private-key material during reset. Touch `scripts/local-provider.mjs`.

- [x] 12. Close the provider-boundary review findings.
  - [x] 12.1 Add behavioural coverage for complete `ui-test` `AG_*` sanitisation, sequential dataset export/import secret isolation, and ignored SQLite sidecars. Touch `src/lib/local-provider/` tests.
  - [x] 12.2 Strip all `AG_*` variables for `ui-test`, retain dataset-specific portable secret material, ignore SQLite sidecars, and document dataset isolation. Touch `scripts/local-provider.mjs`, `.gitignore`, and `README.md`.

- [x] 13. Correct development dataset handling, test reset cleanup, and Linux Keytar CI provisioning.
  - [x] 13.1 Add behavioural coverage for readable SQL dataset export/import, complete selected `ui-test` SQLite-state removal, and the declared GitLab Keytar environment. Touch `src/lib/local-provider/` tests and CI configuration checks.
  - [x] 13.2 Replace raw database dataset transfer with logical SQL dump import/export, remove selected SQLite WAL and shared-memory sidecars during reset, and configure the patch-pinned Node 26 Trixie Keytar environment. Touch `scripts/local-provider.mjs` and `.gitlab-ci.yml`.

- [x] 14. Encrypt retained development datasets at rest.
  - [x] 14.1 Add behavioural coverage for GPG-encrypted dataset exports and removal of transient plaintext SQL after success or failure. Touch `src/lib/local-provider/` tests.
  - [x] 14.2 Encrypt dataset SQL using the secrets CLI manifest recipient, decrypt only into a transient protected file for import, and remove plaintext on every path. Touch `scripts/local-provider.mjs`, `scripts/local-provider-dataset.py`, and documentation.
