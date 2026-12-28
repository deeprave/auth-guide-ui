# Summary: Initial login and session

## Summary

Users can sign in to a minimal authenticated destination using auth-guide’s server-managed browser session and sign out through the browser API.

## Outcome

The UI provides accessible sign-in, session restoration, generic authentication errors, neutral verification-requested feedback and a password-change indication. A missing CSRF cookie returns the user to sign-in; unconfirmed server logout is reported with a retry option.

## What changed

Browser requests use the same-origin auth-guide API and secure session cookies, with a temporary CSRF binding for login and a session-bound CSRF token for protected changes. Local development and isolated integration use a TLS-verified provider proxy. The delivery also moves CI to GitHub and updates dependencies.

## Key decisions and limits

Provider credentials remain on the server. When an authenticated session cookie remains but the readable CSRF cookie is missing, the existing backend session endpoint reports the session rather than issuing a new pre-login binding; the UI does not treat that as a new login. Signup, password recovery, password change and verification-cookie handling remain separate journeys.
