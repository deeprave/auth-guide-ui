# Update secrets CLI keychain integration

## Bug description

`tools/secrets-cli` stores its database key by invoking the macOS `security` command and supplying the value on standard input. That command does not consume standard input as its password value in this invocation, so it can create a blank Keychain entry while reporting success. A subsequently restored or initialised store therefore cannot be opened by the CLI.

## Expected and actual behaviour

Initialising or restoring the portable encrypted store must make its 32-byte database key available through the operating system's credential store. Subsequent `set`, `get`, `metadata`, and `delete` operations must open that store without exposing the key in arguments, files, or output.

Instead, the current macOS-specific subprocess adapter can leave an empty Keychain password. The CLI then reports that its local Keychain entry is unavailable.

## Reproduction

1. Initialise the secrets store with a valid GPG recipient.
2. Run a value operation, or restore the generated recovery envelope and run a value operation.
3. Observe that the stored Keychain password is empty and the value operation fails before opening the store.

## Root cause and fix approach

The `security add-generic-password` invocation incorrectly treats standard input as the password channel. Replace the platform-specific subprocess adapter with Keytar, whose native bindings use the supported credential-store API on macOS, Linux, and Windows. Keep GPG as the process-backed portable-envelope mechanism; only the local credential-store boundary changes.

## Regression evidence

- A regression test will prove that initialisation and restoration store a valid database key through the credential-store adapter and that later CLI operations can retrieve it.
- The test double will exercise the adapter contract rather than platform shell command arguments.
- Existing secrets CLI checks and tests will continue to pass.
