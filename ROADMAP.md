# auth-guide UI roadmap

This project is the SvelteKit management UI for the complete, token-authenticated
auth-guide backend in `../auth-guide`. The UI consumes the backend API; it does
not recreate authentication or authorisation rules.

## Milestone 1 — Isolated integration backend and API contract

- **Satisfied dependency:** auth-guide 0.6.0 provides the linked `--configdir` and `--namespace` storage identity required for this UI to bootstrap an isolated test provider.
- [ ] Inventory the auth-guide OpenAPI contract and map each supported operation to its UI journey.
- [ ] Create a dedicated local auth-guide configuration and state location for UI integration tests.
- [ ] Start the test server on an isolated loopback address and port, never sharing state with a locally running auth-guide server or Docker container.
- [ ] Provision test administrator and non-administrator accounts for end-to-end scenarios.
- [ ] Persist the test server address and test-only credentials locally under `.todo/`; keep them uncommitted and out of application configuration.
- [ ] Automate test-server startup, readiness checks, and teardown.
- [ ] Establish integration tests against the real test server for the critical API contract.

## Milestone 2 — UI foundation

- [x] Initialise the SvelteKit, TypeScript, npm, Vite, ESLint, Prettier, and Vitest toolchain.
- [x] Configure pre-commit and pre-push checks, including Betterleaks.
- [ ] Build the application shell, responsive navigation, and route layout.
- [ ] Establish a small native-CSS design-token layer with component-scoped styles.
- [ ] Implement the typed API client, shared request/error handling, and loading/empty states.
- [ ] Add route protection and role-aware navigation.

## Milestone 3 — Authentication and account onboarding

- [ ] Implement login using the auth-guide token-authentication contract.
- [ ] Implement signup and email and/or SMS verification using the backend contract.
- [ ] Handle session lifecycle, logout, expiry, and unauthorised responses safely.
- [ ] Cover successful and failed onboarding journeys with integration tests.

## Milestone 4 — Self-service account management

- [ ] Build the `/me` account overview for non-administrator users.
- [ ] Support permitted profile updates, password changes, and account closure.
- [ ] Expose each self-service token operation the authenticated user is allowed to perform.
- [ ] Verify that non-administrator routes and controls never expose administrative operations.

## Milestone 5 — Administration console

- [ ] Provide account listing, search, detail, and creation workflows.
- [ ] Support account updates, grant management, reactivation, password reset, and deletion.
- [ ] Provide token listing, creation, relabelling, and revocation where the administrator has the required grant.
- [ ] Test authorisation boundaries and destructive-operation confirmation flows against the isolated backend.

## Milestone 6 — Quality, accessibility, and delivery readiness

- [ ] Complete responsive and keyboard-accessibility review for every primary journey.
- [ ] Add end-to-end coverage for authentication, self-service, administration, and error states.
- [ ] Review client-side security boundaries, token handling, and sensitive-data redaction.
- [ ] Select the production SvelteKit adapter and document environment configuration and deployment.
- [ ] Add CI checks for formatting, linting, type checking, unit tests, integration tests, and production build.
