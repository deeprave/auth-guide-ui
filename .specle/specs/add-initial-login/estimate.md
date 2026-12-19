# Estimate: Initial login and session

## Size: L

Approximately 6–10 new files for the login route, authenticated destination, session and API client, and behavioural tests; approximately 4–7 existing files for application layout, local integration, configuration and documentation. Expect 7–10 tasks.

## Confidence and risks

Medium. This is the first browser authentication flow and introduces a typed API boundary, three credentials with different purposes, browser-only persistence, access expiry, refresh-token rotation and logout. The backend returns a neutral verification-requested response for unverified accounts and does not enforce the password-change flag. Browser-to-provider transport and TLS need an explicit design because the local services use different ports and the backend does not currently configure CORS. Session races and secret-safe error reporting need observable tests.

## Recommendation

Design the browser/API transport, session state and rotation coordination together before task planning. Keep verification-cookie handling, signup, password reset and password change separate, as defined. No future spec is a prerequisite.

## Similar past work

Archived `add-local-provider`, `use-shared-test-store` and `add-local-smtp-receiver` establish isolated development and test providers and real-provider tests. The existing mobile-first styling foundation supplies responsive layout and focus conventions.
