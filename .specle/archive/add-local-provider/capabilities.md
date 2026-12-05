# Proposed capability changes

## Updated

### Encrypted local secret storage CLI

The local secrets CLI SHALL be the sole encrypted portable store for the project's `ui-dev` and `ui-test` auth-guide providers. In addition to ordinary environment-scoped credentials, it SHALL hold the selected providers' database-key and TLS-private-material values so the local-provider controller can reproduce their authorised macOS Keychain entries after the ignored `private/` store is replicated.

The local-provider controller SHALL transfer such values through the CLI's standard-input and standard-output contract without placing them in command arguments, diagnostics, logs, Git content, or `backend/` configuration. It SHALL select only the two project-owned provider identities and SHALL not enumerate or alter default or unrelated auth-guide Keychain entries.

For a `ui-test` reset, the controller SHALL retire the prior selected database, fixture, and TLS-private-material records from both the Keychain and the portable store before generating the replacement provider material. It SHALL keep test provider lifecycle input fully controlled by removing every inherited `AG_*` variable; `ui-dev` may retain development overrides for cross-system work.

Each named `ui-dev` dataset SHALL use an independent portable-secret scope for its paired database and TLS material. Exporting a later dataset SHALL not replace material required to restore an earlier dataset.

Each `ui-dev` dataset SHALL pair that secret scope with an ignored, GPG-encrypted SQL schema-and-data dump using the secrets CLI manifest recipient. Plaintext SQL may exist only transiently during controlled export/import and is removed on success or failure. The controller SHALL not copy SQLite database files or their sidecars when exporting or importing a dataset.

#### Scenarios

- Given a selected `ui-dev` or `ui-test` provider whose material has been backed up, when an authorised machine restores the replicated secrets store and then restores that provider, then its required Keychain entries are recreated without exposing their values.
- Given a provider selection outside `ui-dev` or `ui-test`, when a local-provider secret operation is requested, then it fails before reading or writing Keychain or secrets-cli records.
- Given a local-provider backup or restore operation, when values move between the Keychain adapter and secrets CLI, then they are not present in command arguments, diagnostics, logs, Git content, or `backend/` configuration.
- Given a repeated `ui-test` reset, when its previous certificate metadata identifies selected TLS private-key records, then the controller removes only those prior records before bootstrapping the replacement test provider.
- Given inherited auth-guide environment overrides, when a `ui-test` lifecycle operation starts a child process, then no `AG_*` value reaches that child.
- Given two named `ui-dev` datasets exported in sequence, when the earlier dataset is imported, then its own paired portable secret material is restored.
- Given a development dataset is exported, when its local contents are inspected, then it contains a GPG-encrypted SQL dump rather than a copied SQLite database, sidecar, or retained plaintext dump.

**Source:** `requirements.md` and `design.md` for `add-local-provider`; existing `encrypted-local-secret-storage-cli` capability.
