# Tasks

- [x] Write a failing regression test that reproduces a successful-looking initialisation or restore followed by an unavailable local store key.
- [x] Replace the `security` subprocess adapter with Keytar-backed credential-store operations while preserving the encrypted portable-store workflow.
- [x] Confirm secrets CLI checks and tests pass, including the regression behaviour.
- [x] Extend the restore regression to prove a subsequent CLI operation uses the restored service/account entry.
- [x] Use platform-neutral credential-store wording for every local-store error path.
