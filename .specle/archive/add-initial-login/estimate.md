# Estimate: Initial login and session

## Size: L

The revision replaces the browser token coordinator, adapts the login and account routes, updates the local HTTPS proxy and provider setup, and replaces browser and provider integration tests. The work spans the existing eight planned tasks and retains unrelated CI, styling and delivery changes.

## Confidence and risks

Medium. The backend owns sessions and provider credentials; browser work covers Secure cookies, CSRF, session inspection and error handling. Main risks are same-origin HTTPS and trusted upstream TLS, safe handling of stale UI responses, preserving existing local provider state, and verifying the current backend contract through isolated real-browser tests. The broader provider suite additionally requires the test SMTP CA to be trusted by the system.

## Recommendation

Build in focused behavioral slices, preserving unrelated changes. Verify against the committed backend, then run the full project and isolated provider gates before independent review. Signup, verification-cookie handling, password recovery and password change remain separate work.
