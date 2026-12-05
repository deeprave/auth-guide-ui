# Design

## Overview

Replace the obsolete single-provider `.todo/` controller with a Node lifecycle controller for exactly two auth-guide identities: `ui-dev` and `ui-test`. Each identity has its own project-controlled configuration root under `backend/providers/`; generated provider state is ignored, while deliberately safe configuration templates remain tracked.

`tools/secrets-cli` is the dedicated portable encrypted store for both providers. The controller directly manages the selected auth-guide Keychain entries using the deterministic service/account contract established by auth-guide. This is intentional coupling: it permits a replicated local store to seed a fully functional provider on another authorised machine without altering auth-guide or relying on its default namespace.

## Architecture

```text
npm provider command
  -> fixed identity selector (ui-dev | ui-test)
     -> identity and filesystem guard
        -> auth-guide command with fixed --namespace and --configdir
        -> macOS Keychain adapter for that namespace only
        -> tools/secrets-cli for encrypted capture and restoration
        -> provider-state adapter for public certificate metadata and datasets
```

`backend/providers/ui-dev/` and `backend/providers/ui-test/` are independent auth-guide configuration roots. A controller-owned, Git-ignored `.local-provider.json` identity seal records the namespace, project-relative root, and canonical HTTPS loopback address. Every lifecycle operation writes a missing seal only for its selected fixed identity, then loads and validates it before it starts a child process.

The canonical identity remains loopback for both providers. The controller removes every inherited `AG_*` variable from `ui-test` child environments so integration runs cannot receive external configuration, namespace, or listener overrides. It deliberately preserves `AG_*` values for `ui-dev`, where a developer may use them for authorised cross-system development; those transient overrides are not part of the persisted identity seal.

The controller derives the database-key account from the lower-cased namespace and resolved configuration root using auth-guide's documented SHA-256 construction. It obtains TLS private-key account names from the selected provider's non-secret certificate metadata. In both cases, the Keychain service is the selected namespace. It does not enumerate Keychain entries.

## API / data

Provider commands are `bootstrap`, `start`, `status`, `stop`, `reset`, `backup`, `restore`, and `contract`; `export` and `import` accept only the fixed `ui-dev` identity.

The persisted non-secret identity document has this shape:

```json
{
	"namespace": "ui-dev",
	"configDirectory": "backend/providers/ui-dev",
	"address": "https://localhost:9443"
}
```

During backup, the controller reads only the derived database key and certificate-metadata references from the selected namespace and sends each value to the secrets CLI through standard input. Restore performs the inverse operation before auth-guide is started. General provider backup uses the provider identity as its portable-store environment; a named development dataset uses a deterministic dataset-specific environment derived from `ui-dev` and the validated dataset name. Secret values never become command arguments, structured status, diagnostics, or files beneath `backend/`.

`ui-test` reset stops only its own process, reads the old certificate metadata while it is still available, removes its known generated files including the SQLite primary database, WAL, and shared-memory sidecars, and removes exactly the database, fixture, and discovered old TLS private-key entries from both selected Keychain and portable storage. It then bootstraps a fresh provider and applies deterministic administrator and non-administrator fixtures.

`ui-dev` dataset export first stops the selected development provider, then writes a logical SQL schema-and-data dump into a transient, access-restricted temporary file. It encrypts that file with GPG using the recipient recorded in the secrets CLI's ignored manifest and retains only the resulting `.sql.gpg` file plus certificate metadata beneath the ignored named dataset directory. It never copies a SQLite database file or its sidecars. Import restores the named dataset's portable secrets, decrypts the SQL dump into an access-restricted temporary file, recreates only the selected development database from it, then removes the plaintext file and restores certificate metadata. Cleanup runs on both success and failure. Dataset content remains local private state and is never Git content.

The local GitLab quality and build jobs use `node:26.14.0-trixie`. A local job-specific setup installs `libsecret-1-dev`, `pkg-config`, `python3`, `make`, and `g++` before dependency installation so Keytar can build and load on a fresh runner. Included security jobs continue to use their own configured images.

Contract verification starts from a validated `ui-test` identity, loads its public trust material into a request-local TLS context, retrieves OpenAPI, authenticates, and performs one permitted and one denied management request.

## Error handling

| Condition                                                                 | Behaviour                                                                  |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Unknown identity, non-loopback address, or path mismatch                  | Fail before Keychain or auth-guide access.                                 |
| `ui-test` child inherits `AG_*`                                           | Remove every auth-guide override before invoking auth-guide.               |
| Missing secrets-cli store or Keychain material                            | Give restore guidance; do not generate replacement state implicitly.       |
| Missing or invalid certificate metadata                                   | Fail without guessing TLS key references.                                  |
| Attempted test reset or development dataset operation on another identity | Fail before mutation.                                                      |
| Dataset export or import cannot safely create or apply a SQL dump         | Fail without copying database files or sidecars.                           |
| Dataset GPG encryption, decryption, or plaintext cleanup fails            | Fail without retaining a plaintext dump or changing the selected database. |
| Fresh Linux quality job requires Keytar                                   | Install the declared Trixie native prerequisites before `npm ci`.          |
| auth-guide operation failure                                              | Report a redacted operation failure and preserve unrelated provider state. |
| Contract TLS failure or denied request mismatch                           | Fail the explicit integration check without disabling verification.        |

## Report/output rendering

`status` renders non-secret identity, lifecycle state, and loopback address. Other successful lifecycle commands render concise confirmation. Contract verification may report endpoint and operation names, but never credentials, bearer tokens, Keychain values, or private key material.

## Test strategy

Behavioural unit tests cover fixed identity selection, persisted identity-seal guards, complete `ui-test` `AG_*` sanitisation and `ui-dev` override preservation, command construction, deterministic Keychain reference selection, secrets-cli stdin/stdout piping, repeatable TLS-key cleanup, and `ui-test`/`ui-dev` isolation. Integration tests are opt-in and cover real `ui-test` HTTPS OpenAPI retrieval, authentication, permitted and denied management operations, and repeatable reset/fixture setup. In this delivery the contract remains an explicit local macOS check and is not invoked by the Linux CI pipeline; a later cross-platform SQLCipher/GPG refactor will establish CI execution. Dataset tests cover explicit `ui-dev` encrypted SQL dump export/import, independent secret material for sequential dataset exports, refusal to produce raw database copies, and cleanup of transient plaintext. Generated-state coverage protects SQLite sidecar ignore rules and complete reset cleanup. CI configuration validation covers the pinned Trixie Keytar environment. Run `npm run check`, `npm run lint`, `npm test`, `npm run build`, the nested secrets CLI checks and tests, and the available GitLab CI linter and local runner checks.

## Capability impact

**MODIFIED: Encrypted local secret storage CLI.** The existing capability remains the same utility and storage boundary, but this change makes its documented `ui-dev` and `ui-test` role concrete as the sole portable secret store for local auth-guide providers. No capability record is changed until distillation.
