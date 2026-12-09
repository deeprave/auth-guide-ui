# Tasks: Refactor secrets CLI

- [ ] 1. Open and validate the existing shared database.
  - [ ] 1.1 Add public CLI tests for absent database, unavailable or invalid envelopes, wrong keys, invalid stores and safe diagnostics.
  - [ ] 1.2 Update path discovery, GPG recovery and SQLCipher opening in `paths.ts`, `gpg.ts`, `process.ts` and `store.ts`. Ensure rejected opens cannot initialise or replace files.

- [ ] 2. Use the shared store for the public CLI commands.
  - [ ] 2.1 Exercise set, get, metadata and delete through public CLI tests, including service and account isolation, stdin and stdout handling, and rejection of retired commands.
  - [ ] 2.2 Update the CLI entrypoint and remove CLI-owned initialisation and Keytar code, dependencies and obsolete tests.

- [ ] 3. Add standalone backup and restore.
  - [ ] 3.1 Test encrypted schema and data SQL backups and restore round trips through public CLI commands, including existing and fresh keys, invalid backups and an existing target.
  - [ ] 3.2 Implement consistent backup and staged SQLCipher restore, keeping keys and retained SQL GPG-encrypted and coordinating publication with first writers.

- [ ] 4. Verify interoperability with the Python keyring.
  - [ ] 4.1 Demonstrate CLI access to a Python-created store and Python keyring access to a CLI-written or restored value using isolated stores and synthetic keys. Keep routine CI independent of real GPG identities.

- [ ] 5. Document and verify the change.
  - [ ] 5.1 Document the standalone recovery commands, shared store and provider cutover boundary.
  - [ ] 5.2 Run the CLI suite and applicable root and Python quality checks.
