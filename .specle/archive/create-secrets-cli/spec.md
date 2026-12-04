# Create encrypted secrets CLI

## Problem

Local development needs a small, portable store for credentials, provider keys, and certificate material that cannot be committed to Git. macOS Keychain is suitable for live use on an individual machine but does not itself follow the project's file-replication workflow when development moves to another machine.

The project needs a safe, scriptable way to store and retrieve values by environment and key, while preserving encrypted, ignored recovery material that can reseed the Keychain on another authorised development machine.

## Intended outcome

Create an independent Node/TypeScript command-line utility in `tools/secrets-cli/`, managed as its own npm project, which stores environment-scoped key/value records in a SQLCipher database beneath the repository-root `private/` directory.

The utility uses a randomly generated SQLCipher key held for normal use in macOS Keychain. An ignored GPG-encrypted envelope of that key travels with the ignored private store so that an authorised machine with the configured GPG identity can restore the Keychain entry and use the same store.

Each value record has:

- an environment;
- a key;
- a value; and
- an automatically maintained UTC update time.

## Scope

- Add `/private/` to the repository's Git ignore rules as the single private-state boundary.
- Create an independent Node/TypeScript npm project under `tools/secrets-cli/`, without adding a separate runtime requirement or changing the SvelteKit root into a workspace.
- Provide SQLCipher-backed encrypted storage for environment/key/value records and update metadata using `@journeyapps/sqlcipher`.
- Generate and retain a random 32-byte store key in macOS Keychain.
- Create and restore an ignored GPG-encrypted envelope of the store key for the configured recipient.
- Provide explicit CLI operations to initialise a store, set a value, retrieve a value, inspect non-secret record metadata, delete a value, and restore local Keychain access from the portable envelope.
- Document safe operation with the project's controlled file replication: use one machine at a time and let replication settle before switching.
- Provide behavioural tests for the command-line interface using isolated test stores and key material.

## Boundaries

- Do not put values, SQLCipher keys, GPG private keys, generated databases, envelopes, or certificate private material in Git.
- Do not make the tool a generic secrets service, network service, filesystem encryption layer, or replacement for macOS Keychain.
- Do not put secret values on command lines, in diagnostics, logs, tracebacks, or metadata output. Value input is read from standard input; successful retrieval writes only the requested value to standard output.
- Do not alter auth-guide behaviour or implement its provider lifecycle in this change.
- Do not require another project to adopt the utility. The local-provider change may later use it as a consumer.

## Assumptions

- The developer's authorised machines already have access to the selected GPG identity needed to decrypt the portable store-key envelope.
- Ignored `private/` content is replicated only through the developer's controlled synchronisation arrangement.
- SQLCipher is an appropriate encrypted random-access store for the small number of local records involved.
- The authorised development machines have the current Xcode and command-line tools needed to build the native `@journeyapps/sqlcipher` addon.
- If the native Node binding proves disproportionate during implementation, a separately defined revision may select the existing Python/SQLCipher alternative; this change does not introduce it.
