# auth-guide UI roadmap

This project is the SvelteKit management UI for the token-authenticated auth-guide backend in `../auth-guide`. The UI consumes the backend API; it does not recreate authentication or authorisation rules.

The UI is client-first. During development, Vite serves it locally. Production deployment details are deferred, but the intended shape is a static UI served by a conventional web server or CDN, with auth-guide remaining the separate API service. No runtime server-side rendering is currently planned.

## Milestone 1 — Local auth-guide providers and API contract

- **Satisfied dependency:** auth-guide 0.6.0 provides the linked `--configdir` and `--namespace` storage identity required for isolated local providers.
- [ ] Create project-controlled configuration beneath `backend/` for the `ui-dev` development provider and `ui-test` integration-test provider.
- [ ] Keep each provider's mutable database and state separate beneath `backend/` and ignored by Git; support controlled file replication between development machines, never use auth-guide's default namespace or production files.
- [ ] Use the macOS Keychain for live provider secrets and provide an ignored encrypted portable seed store that can restore the required credentials and TLS material on another machine; do not write secrets to application configuration, logs, URLs, or Git.
- [ ] Start each provider on an isolated loopback address and port, never sharing a locally running auth-guide server or Docker container.
- [ ] Add explicit bootstrap, start, status, stop, reset, and contract-verification workflows that validate provider identity before invoking auth-guide.
- [ ] Provision reproducible `ui-test` administrator and non-administrator fixtures.
- [ ] Inventory the auth-guide OpenAPI contract and map every supported operation to its intended UI journey.
- [ ] Establish opt-in real-server integration tests against `ui-test`; unit tests remain independent of a running provider.

## Milestone 2 — Client and UI foundation

- [x] Initialise the SvelteKit, TypeScript, npm, Vite, ESLint, Prettier, and Vitest toolchain.
- [ ] Align local hooks with project policy: fast tests before commit, build and Betterleaks before push, and no Betterleaks CI gate.
- [ ] Implement a typed auth-guide client with centralised authentication, request cancellation, validation, redaction, and consistent error/loading/empty states.
- [ ] Build the application shell, responsive navigation, and route layout.
- [ ] Establish a small native-CSS design-token layer with component-scoped styles.
- [ ] Define public, authenticated, and administrator route categories. Client-side guards are a user-experience aid; auth-guide remains the authorisation boundary.

## Milestone 3 — Session and account onboarding

- [ ] Confirm the backend contract for exchanging user credentials for a bearer token before implementing UI login.
- [ ] Confirm whether public sign-up and email/SMS verification are backend capabilities. Define or implement backend work first if they are required.
- [ ] Implement login once supported, retaining the bearer only in `sessionStorage`.
- [ ] Handle session lifecycle, logout, expiry, and unauthorised responses safely.
- [ ] Cover successful and failed session journeys with `ui-test` integration tests.

## Milestone 4 — Self-service account management

- [ ] Build the `/me` account overview for non-administrator users.
- [ ] Support permitted profile updates, password changes, and account closure.
- [ ] Expose each self-service token operation the authenticated user is allowed to perform.
- [ ] Verify that non-administrator routes and controls never expose administrative operations.

## Milestone 5 — Administration console

- [ ] Provide account listing, search, detail, and creation workflows.
- [ ] Support account updates, grant management, reactivation, password reset, and deletion.
- [ ] Provide token listing, creation, relabelling, and revocation where the administrator has the required grant.
- [ ] Test authorisation boundaries and destructive-operation confirmation flows against `ui-test`.

## Milestone 6 — Quality, accessibility, and delivery readiness

- [ ] Complete responsive and keyboard-accessibility review for every primary journey.
- [ ] Add end-to-end coverage for session, self-service, administration, and error states.
- [ ] Review client-side security boundaries, token handling, sensitive-data redaction, and the public API's reverse-proxy/rate-limit boundary.
- [ ] Select a static SvelteKit deployment adapter and document environment configuration, static hosting, and Nginx or Caddy reverse-proxy deployment.
- [ ] Add CI checks for code tests and the production build.
