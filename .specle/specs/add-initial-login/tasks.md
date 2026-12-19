# Tasks: Initial login and session

- [x] 1. Add behavioural tests and implement typed same-origin login and session API requests, response validation, token-purpose selection and secret-safe error mapping (`src/lib/`, tests).
- [x] 2. Add tests and implement a Vite `/v1` proxy to the selected local HTTPS provider using its own CA, including isolated `ui-test` configuration and safe setup failures (`vite.config.ts`, local-provider tooling and tests).
- [x] 3. Add tests and implement browser-only session persistence, validation on reload and safe handling of malformed, expired or revoked credentials (`src/lib/`, tests).
- [x] 4. Add tests and implement single-flight refresh for concurrent callers in one tab, replacing all credentials and failing closed on ambiguous refresh results (`src/lib/`, tests).
- [x] 5. Add browser-level tests and implement cross-tab refresh coordination for duplicated sessions, revision and in-progress markers, credential handoff, interrupted rotation and unavailable primitives (`src/lib/`, browser test tooling).
- [x] 6. Add tests and implement coordinated logout, cross-tab invalidation and protection from stale login or refresh responses (`src/lib/`, tests).
- [x] 7. Add accessible UI tests and implement login, neutral verification-requested feedback, safe return paths, minimal authenticated destination and password-change indication (`src/routes/`, styling and tests).
- [x] 8. Add real-provider tests for login, refresh, logout and verification-requested behaviour through the isolated same-origin test proxy; preserve development state (`src/lib/local-provider/`, integration tooling).
- [x] 9. Document local proxy and provider trust, deployment routing and browser coordination limits; run browser, receiver/provider, lint, type, test and build checks (`README.md`, test tooling and CI).

- [x] 10. Add a browser regression test and isolate logout cleanup, revocation and broadcasts by captured generation and lineage when a newer login completes during lock contention (`src/lib/auth/`, browser tests).
- [x] 11. Add a browser regression test and settle failed cross-tab credential persistence, release its coordination lock and fail closed without clearing newer sessions (`src/lib/auth/`, browser tests).
- [x] 12. Add a cross-tab browser regression and fail closed with subscriber notification when persisting a broadcast session update fails (`src/lib/auth/`, browser tests).
- [x] 13. Add browser regressions and handle denied session-storage access during login and protected-route initialization with a clear recovery message (`src/routes/`, `src/lib/auth/`, browser tests).

## Accepted review follow-up

- [x] 14. Reject authentication API redirects and test credential-bearing 307/308 responses through public client behaviour (GH2).
- [x] 15. Redesign duplicated-tab credential handoff to prevent access through discoverable same-origin coordination; test allowed and unrelated tab behaviour, preserving rotation safety (GH1).
- [x] 16. Make logout independently attempt backend revocation and peer notification despite coordination failures, handle lock rejection, and report unconfirmed logout; test race and failure cases (GH5, GH9).
- [x] 17. Distinguish unusable sessions from recoverable provider outages, coordinate peer invalidation when appropriate, and provide actionable storage and coordination guidance (GH6, GH7, GH11).
- [x] 18. Exercise the local proxy timeout and partial-response boundaries; fix and regress any client response that fails to terminate (GH10).
- [x] 19. Remove obsolete GitLab CI configuration from the delivered repository and replace the CI test bootstrap literal with a runtime-generated value; verify the GitHub workflow and document any remaining historical GitGuardian incident (GH12, GG1).
