# Tasks: Initial login and session

The tasks below replace the prior implementation plan. Previous completed tasks are retained as history, not evidence that the revised contract is implemented or verified. Follow [implementation-assessment.md](implementation-assessment.md); preserve existing changes until each is deliberately replaced or adapted.

- [x] 1. Establish the current committed backend contract and isolated test-provider setup, including cookie security, CSRF binding, route names and same-origin browser HTTPS; confirm compatibility without relying on unfinished backend changes. The current backend contract distinguishes the temporary login binding from the authenticated session.
- [x] 2. Add public-interface tests for the actual session inspection branches, immediate pre-login CSRF preparation, missing CSRF with a retained session cookie, 200/202/401/403/503, expiration, cookies, bounded requests and redirect rejection; rebuild the typed client for `/rest/v1/` without provider bearer credentials or automatic mutation replay.
- [x] 3. Replace the browser token/refresh coordinator and its obsolete tests with minimal cookie-backed session state; cover missing CSRF directing to login, stale UI results and safe protected navigation; use backend validation on state-changing requests without a separate verification call.
- [x] 4. Adapt login and account UI to the new contract, preserving accessibility and generic errors; show the password-change indication after login and restoration using account data, and retain form input for CSRF-expiry recovery.
- [x] 5. Implement logout and protected request behavior with session-bound CSRF, confirmed versus unconfirmed revocation and retry, 401 navigation and distinct recoverable outages; verify through observable tests.
- [x] 6. Update local proxy, browser origin and provider integration setup for `/rest/v1/` and Secure cookies, preserving upstream CA verification and ui-test isolation; update current provider API paths in direct-token test helpers.
- [x] 7. Replace obsolete browser and real-provider scenarios with focused cookie and CSRF behavior tests, including no-store, cross-tab session changes and provider outages; retain unrelated proxy and CI coverage.
- [x] 8. Reconcile roadmap claims and documentation with verified outcomes; retain unrelated GitHub CI, dependency and bootstrap changes, and run required unit, browser, integration, lint, type and build checks before independent review.

**Observed contract boundary:** an authenticated `GET /rest/v1/session` does not create a temporary login binding or validate the session CSRF token. Preserve the missing-CSRF sign-out decision without adding a logout-time status request; test the retained-session case and do not claim a fresh login can be prepared when the backend does not issue a binding. No backend change is assumed or planned here.

---

# Historical tasks: prior browser-token design

- Completed previously: 1. Add behavioural tests and implement typed same-origin login and session API requests, response validation, token-purpose selection and secret-safe error mapping (`src/lib/`, tests).
- Completed previously: 2. Add tests and implement a Vite `/v1` proxy to the selected local HTTPS provider using its own CA, including isolated `ui-test` configuration and safe setup failures (`vite.config.ts`, local-provider tooling and tests).
- Completed previously: 3. Add tests and implement browser-only session persistence, validation on reload and safe handling of malformed, expired or revoked credentials (`src/lib/`, tests).
- Completed previously: 4. Add tests and implement single-flight refresh for concurrent callers in one tab, replacing all credentials and failing closed on ambiguous refresh results (`src/lib/`, tests).
- Completed previously: 5. Add browser-level tests and implement cross-tab refresh coordination for duplicated sessions, revision and in-progress markers, credential handoff, interrupted rotation and unavailable primitives (`src/lib/`, browser test tooling).
- Completed previously: 6. Add tests and implement coordinated logout, cross-tab invalidation and protection from stale login or refresh responses (`src/lib/`, tests).
- Completed previously: 7. Add accessible UI tests and implement login, neutral verification-requested feedback, safe return paths, minimal authenticated destination and password-change indication (`src/routes/`, styling and tests).
- Completed previously: 8. Add real-provider tests for login, refresh, logout and verification-requested behaviour through the isolated same-origin test proxy; preserve development state (`src/lib/local-provider/`, integration tooling).
- Completed previously: 9. Document local proxy and provider trust, deployment routing and browser coordination limits; run browser, receiver/provider, lint, type, test and build checks (`README.md`, test tooling and CI).

- Completed previously: 10. Add a browser regression test and isolate logout cleanup, revocation and broadcasts by captured generation and lineage when a newer login completes during lock contention (`src/lib/auth/`, browser tests).
- Completed previously: 11. Add a browser regression test and settle failed cross-tab credential persistence, release its coordination lock and fail closed without clearing newer sessions (`src/lib/auth/`, browser tests).
- Completed previously: 12. Add a cross-tab browser regression and fail closed with subscriber notification when persisting a broadcast session update fails (`src/lib/auth/`, browser tests).
- Completed previously: 13. Add browser regressions and handle denied session-storage access during login and protected-route initialization with a clear recovery message (`src/routes/`, `src/lib/auth/`, browser tests).

## Accepted review follow-up

- Completed previously: 14. Reject authentication API redirects and test credential-bearing 307/308 responses through public client behaviour (GH2).
- Completed previously: 15. Redesign duplicated-tab credential handoff to prevent access through discoverable same-origin coordination; test allowed and unrelated tab behaviour, preserving rotation safety (GH1).
- Completed previously: 16. Make logout independently attempt backend revocation and peer notification despite coordination failures, handle lock rejection, and report unconfirmed logout; test race and failure cases (GH5, GH9).
- Completed previously: 17. Distinguish unusable sessions from recoverable provider outages, coordinate peer invalidation when appropriate, and provide actionable storage and coordination guidance (GH6, GH7, GH11).
- Completed previously: 18. Exercise the local proxy timeout and partial-response boundaries; fix and regress any client response that fails to terminate (GH10).
- Completed previously: 19. Remove obsolete GitLab CI configuration from the delivered repository and replace the CI test bootstrap literal with a runtime-generated value; verify the GitHub workflow and document any remaining historical GitGuardian incident (GH12, GG1).

## PR #5 accepted review follow-up

- Completed previously: 20. Add request and response-body deadlines with abort and test stalled responses and lock release, preserving safe ambiguous-refresh handling (PR5-2).
- Completed previously: 21. Handle unavailable and rejected logout locks with best-effort peer notification and revocation, and handle a successful refresh racing logout without disturbing newer sessions (PR5-1, PR5-6).
- Completed previously: 22. Avoid redundant peer rotations after adopting a suitable newer revision; distinguish local pre-rotation failures from unsafe shared outcomes (PR5-3, PR5-7).
- Completed previously: 23. Recover from access-token inspection rejection through coordinated refresh, protect newer peer revisions during inspection, and notify peers only for definitively unusable sessions (PR5-4, PR5-8, PR5-10).
- Completed previously: 24. Reclaim invalidated and expired abandoned coordination markers safely, including conservative treatment of existing markers without expiry (PR5-5).
- Completed previously: 25. Update only verified completed roadmap outcomes at the appropriate finalisation point (PR5-11).

## Independent review follow-up

- Completed previously: 26. Fence an unlocked logout against an in-flight peer rotation, including delayed invalidation delivery and server revocation, without affecting newer logins (IR5-1).
- Completed previously: 27. Synchronise a newer durable revision when its marker arrives before the peer broadcast, then validate it without clearing newer credentials (IR5-2).

- Completed previously: 28. Cover a logout fence written between a peer refresh check and publication; detect later invalidation and best-effort revoke rotated credentials, including delayed storage notification (IR5-3).
