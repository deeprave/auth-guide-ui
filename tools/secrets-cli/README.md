# secrets-cli

`secrets-cli` is the project-local encrypted secret store for auth-guide UI development. It stores environment-scoped values in a SQLCipher database beneath the ignored repository-root `private/` directory.

The live 32-byte SQLCipher key is stored in the operating system credential store through Keytar: macOS Keychain, the Linux secret service, or Windows Credential Manager. `private/secrets-key.gpg` is an ASCII-armoured GPG recovery envelope for the same key, allowing an authorised machine to restore its local credential-store entry after the ignored private directory is synchronised.

## Install

Run commands from this directory:

```sh
npm install
npm run check
npm test
```

The SQLCipher and Keytar bindings are native dependencies. macOS needs current Xcode Command Line Tools. The project’s `allowScripts` policy deliberately approves only reviewed native dependency and TypeScript-runner install scripts.

## Commands

Run the CLI with:

```sh
npm run start -- <command>
```

Initialise once with a GPG recipient fingerprint:

```sh
npm run start -- init --recipient YOUR_FINGERPRINT
```

Store a value through standard input, not a command argument:

```sh
printf '%s' 'value' | npm run start -- set ui-dev issuer-key
```

Retrieve, inspect metadata, delete, or restore after moving machines:

```sh
npm run start -- get ui-dev issuer-key
npm run start -- metadata ui-dev issuer-key
npm run start -- delete ui-dev issuer-key
npm run start -- restore
```

`get` writes only the value to standard output. Do not redirect it to logs. Other diagnostics do not contain values or keys.

## Moving machines

Synchronise the ignored `private/` directory through the authorised file-replication arrangement. Use one machine at a time and wait for replication to settle. On the destination machine, ensure the GPG identity can decrypt the envelope, then run `restore`. The command validates the recovered key against the encrypted store before saving it to the local credential store.

Never commit `private/`, its envelope, the database, or the decryption key. If restore fails, do not initialise a replacement store: resolve the GPG or synchronisation issue first.
