# auth-guide UI roadmap

This project is the SvelteKit management UI for the token-authenticated auth-guide backend in `../auth-guide`. The UI consumes the backend API; it does not recreate authentication or authorisation rules.

The UI is client-first. During development, Vite serves it locally. Production deployment details are deferred, but the intended shape is a static UI served by a conventional web server or CDN, with auth-guide remaining the separate API service. No runtime server-side rendering is currently planned.

## Milestone 1 — Local providers and API contract

- [x] Provide project-controlled `ui-dev` and `ui-test` auth-guide configurations, separate account databases, namespaces and endpoints beneath `backend/`.
- [x] Store provider credentials in the shared, Git-ignored SQLCipher secrets store; protect its key with GPG and keep provider state out of Git.
- [x] Provide profile-scoped setup, start, status, stop, teardown and a development CLI. The test provider listens on loopback; development may override its listen address.
- [x] Run real-provider integration tests against `ui-test` locally and in CI, with a runner-local secrets store in CI.
- [ ] Maintain an inventory of the auth-guide API contract and map supported operations to UI journeys. Keep test fixtures reproducible as those journeys are built.
- [ ] Provide a local SMTP receiver for development and automated integration tests, with provider-compatible TLS and isolated messages.

## Milestone 2 — Client and UI foundation

- [x] Initialise the SvelteKit, TypeScript, npm, Vite, ESLint, Prettier and Vitest toolchain.
- [ ] Implement a typed auth-guide client with centralised authentication, cancellation, redaction, and consistent error and loading states.
- [ ] Build the application shell, responsive navigation and route layout.
- [x] Establish a small native-CSS design-token layer with component-scoped styles.
- [ ] Define public, authenticated and administrator route categories. Client-side guards are a user-experience aid; auth-guide remains the authorisation boundary.

## Milestone 3 — Login and session management

Deliver an authenticated route and login fallback as an early end-to-end slice. auth-guide now supports email/password login and issues separate session access, refresh and account tokens; its contract is authoritative.

- [ ] Build a login screen with validation, generic authentication errors and a minimal authenticated destination. Handle the backend's verification-requested response without claiming email delivery.
- [ ] Store session credentials in `sessionStorage` for the browser session; use the appropriate credential for each API and coordinate rotating refresh tokens. Validate or refresh on reload, support logout and recover safely from expired or revoked sessions.
- [ ] Handle the backend's `must_change_password` flag in the UI. Keep passwords and tokens out of URLs and logs.
- [ ] Cover valid and invalid credentials, reload, refresh, logout and unauthorised responses through observable behaviour.

## Milestone 4 — Signup and account security

The backend provides optional public signup, password recovery, authenticated password change and email verification. Signup is disabled by default; email journeys require SMTP and configured HTTPS provider and UI URLs on the same hostname.

- [ ] Implement signup as a separate journey, respecting backend validation, generic rejection and verification-requested responses.
- [ ] Handle verification links: read and clear the short-lived cookie, submit its code with login credentials and display the outcome. Following a link alone does not verify the address.
- [ ] Implement forgot-password and reset journeys with neutral request responses and the recovery-cookie handoff. Successful recovery revokes sessions and requires a new login.
- [ ] Provide authenticated password change with the current password and handle its outcome. The backend preserves the current session where applicable, revokes other sessions and hands off security notifications without reporting delivery.
- [ ] Cover validation, unavailable services, invalid or expired codes, and successful outcomes at observable boundaries. Never claim email delivery without confirmation.

## Milestone 5 — Self-service account management

- [ ] Build the `/me` account overview for non-administrator users.
- [ ] Support permitted profile updates, password changes, and account closure.
- [ ] Expose each self-service token operation the authenticated user is allowed to perform.
- [ ] Verify that non-administrator routes and controls never expose administrative operations.

## Milestone 6 — Administration console

- [ ] Provide account listing, search, detail, and creation workflows.
- [ ] Support account updates, grant management, reactivation, password reset, and deletion.
- [ ] Provide token listing, creation, relabelling, and revocation where the administrator has the required grant.
- [ ] Test authorisation boundaries and destructive-operation confirmation flows against `ui-test`.

## Milestone 7 — Quality, accessibility, and delivery readiness

- [ ] Complete responsive and keyboard-accessibility review for every primary journey.
- [ ] Add end-to-end coverage for session, self-service, administration, and error states.
- [ ] Review client-side security boundaries, token handling, sensitive-data redaction, and the public API's reverse-proxy/rate-limit boundary.
- [ ] Select a static SvelteKit deployment adapter and document environment configuration, static hosting, and Nginx or Caddy reverse-proxy deployment.
- [x] Run code tests, real-provider integration tests and the production build in CI.
