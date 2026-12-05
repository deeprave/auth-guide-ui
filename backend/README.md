# Local provider state

`providers/ui-dev/` and `providers/ui-test/` hold project-controlled auth-guide configuration. The committed TOML files contain only safe loopback settings. Generated databases, lifecycle state, certificate metadata, credentials, and private keys are ignored.

Do not place provider credentials or TLS private material here. Those values belong to the encrypted `tools/secrets-cli` store beneath the ignored project-root `private/` directory.

Each provider has a fixed loopback endpoint: `ui-dev` uses `https://localhost:9443` and `ui-test` uses `https://localhost:9444`. The ignored `private/` store may be replicated between authorised development machines. Restore the corresponding Keychain entries with `npm run provider -- restore <provider>` before starting a provider. Use the explicit `ui-dev` dataset export/import commands to move intentionally retained database content as GPG-encrypted logical SQL; do not copy generated database files.
