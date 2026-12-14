# secrets-cli

`secrets-cli` reads and manages records in the SQLCipher store shared with the auth-guide UI Python keyring backend. The backend creates the store on its first write. Both tools use the ignored `backend/private/secrets.sqlite3` and decrypt `backend/private/secrets-key.gpg` in memory with GPG.

Install the Node dependencies with `npm ci` in this directory. The SQLCipher binding may require a native build toolchain. GPG and access to the envelope's decryption identity are required to use the store. Restore also requires `python3` to acquire the same file lock the backend uses when creating the store.

## Records

Run these commands from this directory. Pass values to `set` on standard input. A successful `get` writes the value alone to standard output.

```sh
npm run -s start -- set ui-dev issuer-key < /path/to/value
npm run -s start -- get ui-dev issuer-key
npm run -s start -- metadata ui-dev issuer-key
npm run -s start -- delete ui-dev issuer-key
```

Record operations and backup require an existing database and its matching envelope. For a new store, initialise it through the Python keyring. To recover a missing store, use an existing backup.

## Backup and restore

```sh
npm run -s start -- backup local-dev --recipient YOUR_FINGERPRINT
npm run -s start -- restore local-dev --recipient YOUR_FINGERPRINT
```

Backup takes one consistent snapshot and saves `schema.sql.gpg` and `data.sql.gpg` under `backend/private/backups/local-dev/`. Each is a separate encrypted SQL file. The recipient can also be supplied through `AUTH_GUIDE_UI_GPG_RECIPIENT`. Backup names are unique and restore requires the target database to be absent.

Restore reuses the existing key envelope if it can decrypt it. If the envelope is absent, restore generates a fresh database key and saves it as a GPG envelope for the selected recipient. If restore fails before publishing the database, it removes any key envelope it published during that attempt. If restore reports a directory sync warning, verify the store after a restart. These commands cover the keyring store only. Provider application databases have their own lifecycle and recovery.

When moving between authorised machines, replicate named encrypted backups and allow synchronisation to settle before restoring. Keep `backend/private/` out of Git.

## Checks

`npm run check` and `npm test` run the CLI checks. `npm run test:interop` additionally uses the Python keyring through `uv` to check both directions against an isolated store. The tests use synthetic keys and a GPG test double.
