# Design: Initial login and session

## Overview

Add an accessible `/login` route and a minimal authenticated destination, backed by a typed browser API client and a browser-only session coordinator. The backend remains the authority for credentials, session validity and grants. Verification-cookie handling, signup, password recovery and password change remain separate changes.

```text
Browser routes -> session coordinator -> typed same-origin /v1 client -> auth-guide
                    |     |
             sessionStorage  cross-tab coordination
```

The root route directs unauthenticated users to login and authenticated users to the minimal destination. A requested return path is accepted only when it is a local, permitted application path; otherwise use the default destination. No credential or password enters a URL. SvelteKit rendering must not access browser storage during server rendering or share session state between requests; initialise it in the browser and keep protected content out of the rendered page until validation succeeds.

## Browser transport and local provider

Use relative `/v1` URLs so the browser talks to its own origin. In development, Vite proxies these paths to `ui-dev` on its configured HTTPS endpoint. Validate the upstream certificate using that provider's CA from its existing certificate metadata; do not disable TLS verification. Surface a clear setup error if the provider or its certificate metadata is unavailable. The test harness must be able to direct the same proxy boundary to isolated `ui-test` and trust only its CA without affecting `ui-dev`. Deployment uses a same-origin reverse proxy to auth-guide; document the routing and trust requirements without selecting a production adapter or proxy product. Reject redirects in authentication API requests so credential-bearing request bodies cannot be forwarded to another origin. Verify proxy timeouts and partial-response failures through observable network tests; ensure a stalled client response terminates, without assuming a no-response hang that could not be reproduced.

## API and session state

The login form sends `{email, password}` to `POST /v1/sessions/login`. A 200 response supplies `access_token`, `refresh_token`, `account_token`, `access_expires_at`, `refresh_expires_at` and `must_change_password`. Store the three credentials and necessary session metadata in `sessionStorage`, never in durable storage, URLs or logs. Keep passwords only in form memory until submission completes, and clear them on success or exit. Use the access token for `GET` and `DELETE /v1/sessions/me`; use the account token for management endpoints; send the refresh token in the body of `POST /v1/sessions/refresh`. Refresh replaces all three credentials and expiry values. The login-only `must_change_password` value is retained across refresh and shown without implying backend enforcement.

On reload validate the stored shape and expiry before use. Inspect a live access token via `/v1/sessions/me`, or coordinate refresh when appropriate. Invalid, expired, revoked, malformed or unsafe sessions return to login and clear local credentials. Distinguish transient provider or network unavailability from invalid credentials: retain session material only when its state remains safe and recoverable, report an outage without exposing protected content, and fail closed when a rotation outcome is ambiguous. Logout coordinates with in-flight refresh, invalidates the session across participating tabs and calls the backend when an access credential is usable; a failed network logout still clears local credentials and explains that server revocation could not be confirmed. A stale async response must not recreate a session after logout or a newer login.

## Refresh coordination across requests and tabs

Within a tab, share one in-flight refresh among concurrent callers. A random session lineage identifier is stored alongside the credentials and is copied if the browser duplicates the tab. Tabs sharing that lineage serialise rotation with an origin-scoped Web Lock and coordinate credential updates without making bearer credentials available merely to a page that can discover a lineage in localStorage. Revisit the handoff mechanism and its tab-scoped capability or equivalent; document its trust assumptions and verify them through observable behaviour. Never write credentials or handoff capabilities to `localStorage` or another durable store.

Maintain only a non-secret lineage identifier, monotonic revision and refresh-in-progress or invalidated marker in origin-scoped durable coordination storage. Under the lock, compare the marker with the tab's local revision before refreshing. A stale tab obtains the current credentials from a participating tab and verifies their revision before use; if they cannot be obtained within a bounded wait, clear that tab's credentials and require sign-in. Mark rotation in progress before submitting a refresh request, then store and broadcast the replacement credentials and publish the completed revision before releasing the lock. If a tab closes, the network result is ambiguous, storage fails, or another interruption leaves an in-progress marker, fail closed: do not retry the old refresh credential; require a new login. Logout similarly invalidates the lineage under the lock and notifies other tabs. Independently signed-in sessions have separate lineages.

Logout captures its session generation and lineage before waiting for the lock. If another login establishes a newer session during that wait, the older logout may invalidate and revoke only its own lineage; it must not clear, overwrite or broadcast through the newer session. Every asynchronous credential handoff must settle on storage errors: reject the pending operation, release its lock, and clear only the affected session without overwriting a newer login.

If persisting a broadcast session update fails, clear the affected in-memory session and notify its subscribers; do not leave it authenticated with stale persisted credentials. When the browser denies access to session storage itself, the login and protected routes must handle initialization safely and display a clear instruction to enable browser storage and reload, without exposing authenticated content.

If the browser cannot provide the required secure coordination primitives or coordination storage, do not perform an unsafe refresh: clear affected session credentials and provide a clear sign-in/recovery message. On a definitively unusable refresh, invalidate and notify participating tabs where possible; do not treat a recoverable outage as definitive invalidation. Handle lock rejection during logout, clear local credentials, and report an unconfirmed result. Attempt backend revocation and peer notification independently even if one coordination step fails, without affecting a newer session. Clean non-secret coordination markers when safely possible without deleting another live lineage. Do not automatically replay arbitrary management mutations after authentication failure.

## Errors and presentation

For invalid credentials, show a generic login failure. For a 202 `verification_requested` response, create no session and show a neutral message that verification was requested, without asserting delivery. Distinguish service/network failures, storage failures and unavailable browser coordination from invalid credentials without showing response bodies, secrets or account-existence details; show actionable browser recovery guidance when applicable. Validate required response fields before treating a response as authenticated; do not invent backend password rules. Loading and errors are announced accessibly; use the existing mobile-first colours, focus treatment and responsive layout. Show an actionable but non-enforcing indication for `must_change_password`.

## Capability impact

- **Added:** browser login and session management, including session-scoped credentials and coordinated rotation.
- **Modified:** isolated local auth-guide providers, to support the development and test browser proxy while preserving their existing isolation and TLS guarantees.
- Existing mobile-first styling requirements remain in force; no change to that capability is proposed.

## Test strategy

Use public UI/client interfaces for accessible form validation, 200/202/401 and network outcomes, safe navigation, session inspection, reload, logout and password-change indication. Test credential storage and token selection without printing secrets. Exercise concurrent refresh in one tab and duplicated tabs, rotation updates, stale-tab recovery, logout races including a newer login while an earlier logout waits, storage failure during a cross-tab handoff and subsequent lock release, failure persisting a broadcast update, blocked session-storage access on login and protected routes, interrupted/ambiguous refresh and unavailable coordination primitives; confirm no old refresh token is retried. Use the isolated real provider for login, refresh, logout and verification-requested contracts through the same-origin test proxy, with test-owned accounts and TLS material. Run the receiver/provider integration checks and project lint, type, test and build gates; include browser-level evidence where DOM, storage and cross-tab behaviour cannot be established by Node-only tests.

## CI migration follow-up

The GitHub pull-request branch contains the new CI workflows. Remove obsolete GitLab CI configuration from the delivered repository; this alone does not disable the separate GitLab project. Generate the isolated test keyring bootstrap value at runtime rather than embedding a password-like literal. The existing GitGuardian incident points to a historical commit and may require a separate false-positive disposition.
