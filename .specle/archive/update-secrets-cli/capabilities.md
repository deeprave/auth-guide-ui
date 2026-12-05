# Proposed capability updates

## Updated

### Encrypted local secret storage CLI

Update the local credential-store requirement in [`encrypted-local-secret-storage-cli.md`](../../capability/encrypted-local-secret-storage-cli.md): the live SQLCipher key must be kept through Keytar's native operating-system credential-store API. This replaces the macOS `security` command adapter while retaining the ignored encrypted store and GPG recovery envelope.

#### Scenario: supported credential store retains the restored key

- Given an authorised development machine restores the portable secret store,
- When the CLI saves the decrypted store key,
- Then the native credential store makes that key available to subsequent CLI operations without the key appearing in command arguments, diagnostics, or project files.

#### Scenario: platform-neutral credential-store access

- Given the CLI runs on a supported macOS, Linux, or Windows host,
- When it saves, retrieves, or removes its local store key,
- Then it uses Keytar's platform credential-store implementation rather than a macOS-specific shell command.
