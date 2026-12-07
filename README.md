# auth-guide UI

SvelteKit management UI for the local auth-guide API.

## Local auth-guide providers

The project owns two isolated local providers: `ui-dev` for development and `ui-test` for opt-in real-server integration checks. Their safe configuration lives in `backend/providers/`; generated databases, lifecycle state, and certificate metadata are ignored.

`tools/secrets-cli` exists specifically to hold the encrypted portable credentials, database keys, and TLS private material for these providers. Initialise and restore its ignored `private/` store before moving between authorised machines. Use one machine per provider at a time and allow replication to settle before changing machines.

`backend/keyring` provides the Python SQLCipher keyring backend for the ignored `backend/private/` store. Select it explicitly in the child-process environment. See the [keyring setup](backend/keyring/README.md) for recovery and selection details.

Provider commands are exposed through `npm run provider -- <operation> <provider>`. Supported operations are bootstrap, start, status, stop, reset, backup, restore, export, import, and contract. Bootstrap the required identity once, then use `start` and `stop` during development. Reset and contract work target only `ui-test`; dataset export/import require a dataset name and target only `ui-dev`. No operation may use the default auth-guide namespace or production files.

For example, initialise and run the development provider:

```sh
npm run provider -- bootstrap ui-dev
npm run provider -- start ui-dev
```

Before moving to another authorised machine, back up the selected provider after `tools/secrets-cli` has been initialised. Replicate the ignored `private/` store and the ignored `backend/providers/` state, allow replication to settle, then restore the provider's Keychain material on the other machine:

```sh
npm run provider -- backup ui-dev
npm run provider -- restore ui-dev
```

`ui-test` is disposable. The contract suite resets it, starts an isolated HTTPS provider, applies an administrator and non-administrator fixture, and checks its real OpenAPI, authentication, permitted-management, and denied-management behaviour. It validates the provider's own public CA per request; it does not alter machine trust.

```sh
npm run test:integration
```

Use `npm run provider -- export ui-dev <dataset>` only for an intentionally retained development dataset. Export stops `ui-dev`, creates a logical SQL schema-and-data dump only transiently, and retains a GPG-encrypted `.sql.gpg` dataset using the recipient configured for `tools/secrets-cli`; it never copies the encrypted SQLite database or its sidecars. Each dataset retains its own paired portable secret material, so an earlier export remains importable after exporting another dataset. `import` stops only `ui-dev`, restores the named dataset's paired Keychain material, decrypts the SQL only transiently, and recreates its database. Neither command is a backup mechanism for `ui-test` or for any default or production auth-guide provider.

The suite must validate the local certificate; do not disable TLS verification.

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
npx sv@1.3.0 create --template minimal --types ts --add prettier eslint vitest="usages:unit" --install npm .
```

## Adding features

Add features to your project with `sv add`:

```sh
npx sv add
```

For example, to add Tailwind CSS:

```sh
npx sv add tailwindcss
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.
