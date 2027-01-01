# auth-guide UI

SvelteKit management UI for the local auth-guide API.

## Login and local routing

Start `ui-dev` as described below, then run `npm run dev` and open the displayed URL. The initial administrator is `ui-dev-admin@example.com`; retrieve its password from the secrets store. Browser requests use the same-origin `/rest/v1` path. Vite forwards those requests to the local HTTPS provider and verifies its profile-specific CA from the generated certificate metadata. A missing or untrusted CA makes requests fail; there is no TLS verification bypass. The browser never needs the operator token.

For development against the isolated test profile, start `ui-test` and set `AUTH_GUIDE_UI_BROWSER_PROVIDER=ui-test` when starting Vite. This profile is owned and reset by integration tests; do not use it for persistent data. Production deployments must route `/rest/v1` on the UI origin to the provider with authenticated, certificate-verified TLS. Vite's development proxy is not a production reverse proxy.

The backend keeps provider credentials server-side and issues a Secure, HttpOnly browser session cookie and a separate readable CSRF cookie. The UI inspects the session and sends the CSRF value with login and other state-changing requests. When logout cannot be confirmed, the UI offers a retry. Production must use a same-origin HTTPS endpoint. For a local HTTPS Vite origin, set both `AUTH_GUIDE_UI_HTTPS_KEY` and `AUTH_GUIDE_UI_HTTPS_CERT` to PEM files trusted by your browser before starting Vite; provider TLS verification remains independent.

Install Playwright's Chromium once with `npx playwright install chromium`, then run `npm run test:browser`. On Linux, `npx playwright install --with-deps chromium` also installs browser system dependencies. The browser tests use a temporary self-signed HTTPS loopback server and mocked API responses; `npm run test:integration` separately exercises the isolated provider.

## Local auth-guide providers

The project owns two isolated local providers: `ui-dev` for development and `ui-test` for opt-in real-server integration checks. Their safe configuration lives in `backend/providers/`; generated databases, lifecycle state, and certificate metadata are ignored.

`backend/keyring` owns the encrypted keyring store in the ignored `backend/private/` directory. The [secrets CLI](tools/secrets-cli/README.md) manages records directly in that store and provides standalone encrypted SQL backup and restore. See the [keyring setup](backend/keyring/README.md) for backend selection.

Both providers use the repository-owned SQLCipher keyring. Their account databases and database keys are distinct. The default endpoints are `https://localhost:9443` for `ui-dev` and `https://localhost:9444` for `ui-test`.

Install the root and secrets CLI dependencies, and set `AUTH_GUIDE_UI_GPG_RECIPIENT` to an accessible GPG fingerprint before creating the shared store. `uv` makes the Python backend available to each auth-guide invocation.

```sh
npm install
npm --prefix tools/secrets-cli install
export AUTH_GUIDE_UI_GPG_RECIPIENT=YOUR_GPG_FINGERPRINT
npm run provider -- start ui-dev
```

Starting a fresh profile initialises its certificate authority, database and first administrator. The initial password and operator token are stored in the encrypted secrets store. To retrieve them on an authorised machine:

```sh
npm --prefix tools/secrets-cli run start -- get ui-dev initial-password
npm --prefix tools/secrets-cli run start -- get ui-dev operator-token
```

The provider commands are `setup`, `start`, `status`, `stop` and `teardown`, followed by `ui-dev` or `ui-test`. Setup is also performed on first start. For an existing account database, setup creates a missing CSRF signing key without replacing existing credentials. Teardown stops the selected provider and removes its account database, database key and CSRF signing key, retaining TLS and the shared secrets store. Use `AG_LISTEN` to change the development server's listening address. The test provider remains on its fixed loopback endpoint.

The development CLI is pinned to `ui-dev` and uses its stored operator token:

```sh
npm run provider -- cli ui-dev account list
```

If an account database, database key or TLS credential is missing, the command reports the mismatch and stops. Shared secrets-store backup and restore are separate operations described in the [secrets CLI guide](tools/secrets-cli/README.md).

The integration suite owns `ui-test` setup, fixtures and teardown: it can reset that provider's account database and credentials. It uses the existing shared secrets store and GPG identity, and preserves `ui-dev` state. It checks authenticated and denied requests over HTTPS using the provider's CA. Install both sets of Node dependencies and ensure the store and its GPG key are available before running it. Local runs require `gpg`, `uv` and the sibling `../auth-guide` checkout.

```sh
npm run test:integration
```

The SMTP receiver and its system-trusted local CA must be set up before running the integration suite. See the [local SMTP receiver guide](backend/smtp-receiver/README.md) for setup and removal. CI installs a pinned auth-guide source revision with the local keyring backend and provisions a runner-local GPG identity, secrets store and disposable SMTP CA. CI does not use development credentials.

## Development toolchain

The project-local Vite+ toolchain provides the development server, build, Vitest, Oxlint and Oxfmt. Install it with `npm ci`; no global `vp` installation is needed. The npm scripts run the local CLI, and `npm exec -- vp` exposes other Vite+ commands. The root uses npm and its lockfile; Vite+ does not change the machine's global Node or package-manager settings.

Run `npm run lint` for palette, formatting and lint checks, `npm run check` for TypeScript and Svelte diagnostics, `npm test` for unit tests, and `npm run build` for the production build. Oxlint runs without type-aware mode because the current Svelte content mapper requires external-code execution; the separate Svelte check and secrets CLI TypeScript check remain required. Oxfmt uses the settings in `vite.config.ts` and excludes generated files, managed agent files and TOML files.

The secrets CLI remains a separate npm project with its own lockfile and commands. With the root dependencies installed, its existing tasks can also run through Vite+ from `tools/secrets-cli`, for example `../../node_modules/.bin/vp run --no-cache check`. Its standalone npm workflow remains supported.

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

## Styling foundation

Edit `palette.json` to change the shared light and dark colours. `npm run palette` generates the UI colour variables and the provider's email stylesheet from it. The `dev`, `build`, and `provider` commands regenerate these files automatically; `npm run palette:check` checks that committed output is current. Restart a running provider after changing the palette because it caches email assets. For deployment, copy `backend/email-templates/email.css` to the provider's `email_template_dir` override directory.

The root layout loads the generated palette and `src/lib/styles/foundation.css`. Semantic custom properties define colours, spacing, border radius and content width. Use those values in Svelte component styles so future pages share the same foundation. The email stylesheet uses the shared colours with its own email-compatible layout.

Styles start with narrow screens and add wider-screen rules with `min-width` media queries. The initial colour scheme follows the system preference; there is no manual theme switch. Use the shared focus treatment for keyboard-accessible controls and check text contrast against the surface where it appears.
