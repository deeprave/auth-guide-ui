# Tasks: Refactor secrets CLI

- [x] 1. Open and validate the existing shared database.
  - [x] 1.1 Add public CLI tests for absent database, unavailable or invalid envelopes, wrong keys, invalid stores and safe diagnostics.
  - [x] 1.2 Update path discovery, GPG recovery and SQLCipher opening in `paths.ts`, `gpg.ts`, `process.ts` and `store.ts`. Ensure rejected opens cannot initialise or replace files.
  - [x] 1.3 Reject an incompatible encrypted schema through a shared validation check for record commands and backup. Cover the rejection through the CLI.
  - [x] 1.4 Preserve SQL token boundaries when comparing the supported schema for record access, backup and restore. Use the existing tests for verification.

- [x] 2. Use the shared store for the public CLI commands.
  - [x] 2.1 Exercise set, get, metadata and delete through public CLI tests, including service and account isolation and rejection of retired commands.
  - [x] 2.2 Update the CLI entrypoint and remove CLI-owned initialisation and Keytar code, dependencies and obsolete tests.
  - [x] 2.3 Add one public executable set/get round trip with synthetic UTF-8 stdin, exact stdout and a GPG test double.

- [x] 3. Add standalone backup and restore.
  - [x] 3.1 Test encrypted schema and data SQL backups and restore round trips through public CLI commands, including existing and fresh keys, invalid backups and an existing target.
  - [x] 3.2 Implement consistent backup and staged SQLCipher restore, keeping keys and retained SQL GPG-encrypted and coordinating publication with first writers.
  - [x] 3.3 Implement the publication commit point and rollback of paths created by a failed attempt. Cover a late restore failure through public behaviour.

- [x] 4. Verify interoperability with the Python keyring.
  - [x] 4.1 Demonstrate CLI access to a Python-created store and Python keyring access to a CLI-written or restored value using isolated stores and synthetic keys. Keep routine CI independent of real GPG identities.

- [x] 5. Document and verify the change.
  - [x] 5.1 Document the standalone recovery commands, shared store and provider cutover boundary.
  - [x] 5.2 Refresh restore guidance for the revised failure behaviour.
  - [x] 5.3 Re-run the CLI suite and applicable root and Python quality checks.

- [x] 6. Route local auth-guide processes through the shared keyring.
  - [x] 6.1 Select the repository-owned Python keyring for both profiles and every auth-guide child process.
  - [x] 6.2 Preserve profile-specific config, namespace, account database and key selection. Retain the dev listening override and the fixed loopback test endpoint.

- [x] 7. Implement shared setup, startup and teardown.
  - [x] 7.1 Use native auth-guide commands for first-time setup, including database schema and CA prerequisites where needed. Save initial credentials through the encrypted store.
  - [x] 7.2 Skip setup when the database and its key exist. Report mismatched state and stop. Keep restore opt-in.
  - [x] 7.3 Stop the selected provider before removing its account database and sidecars, then remove its exact key. Preserve TLS, the shared keystore and the other profile.

- [x] 8. Provide the profile-bound development CLI and retire provider recovery.
  - [x] 8.1 Expose native auth-guide CLI commands pinned to `ui-dev` with its own configuration and keyring.
  - [x] 8.2 Remove Keytar mirroring and obsolete provider recovery operations and dependencies and update their callers. Keep secrets CLI backup and restore standalone.

- [x] 9. Verify and document the integrated workflow.
  - [x] 9.1 Make the integration harness own isolated `ui-test` setup, teardown and fixtures through public interfaces.
  - [x] 9.2 Verify real startup, credential availability, authenticated provider access and test/development isolation.
  - [x] 9.3 Update usage and recovery documentation, then run the applicable project, CLI and Python checks before review.

- [x] 10. Clearly report failure to retain initial credentials or the account database key and stop without automatic recovery or rollback.

- [x] 11. Remove the selected provider account database rollback journal during teardown.
- [x] 12. Report recognised account-key storage failures with a fixed non-secret diagnostic.
- [x] 13. Report a distinct warning if backup publication succeeds but parent-directory sync fails.

- [x] 14. Run provider integration tests in isolated temporary provider and GPG state, including when the checkout has stale test-provider TLS metadata.

- [x] 15. Remove references to previous credentials and data transfers from provider messages and documentation.

- [x] 16. Sync the staged backup directory after writing both encrypted files and before publication.

- [x] 17. Handle a child process closing standard input before the launcher finishes writing, while preserving other process errors.
