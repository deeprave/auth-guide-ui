# Browser login and session management

The UI SHALL provide accessible email/password login and a minimal authenticated destination through the same-origin auth-guide browser API. The backend owns provider credentials and session validity; the browser uses its Secure, HttpOnly session cookie and a separate readable CSRF cookie. The UI SHALL not treat a session as locally usable when its readable CSRF cookie is missing; the backend validates session-bound CSRF on mutations. Passwords, CSRF values and credentials SHALL NOT enter URLs or logs.

- Given a missing readable CSRF cookie, the UI shows login rather than redirecting to the authenticated destination. The UI does not claim to validate a signed session token or invent backend preparation of a login binding while an authenticated session remains. The backend validates its issued CSRF token on state-changing requests; no separate validation request is required.
- Given login is submitted while unauthenticated, the UI obtains a fresh pre-login binding immediately before submitting the readable CSRF token in the required header.
- Given verified credentials, the user reaches the authenticated destination; invalid credentials receive a generic error and a 202 response does not claim email delivery or establish a session.
- Given expired pre-login CSRF, the user can prepare a fresh token and retry without losing entered form values.
- Given a reload, protected content is withheld until backend session inspection succeeds; a protected 401 leads to login and a provider outage is reported distinctly.
- Given a state-changing browser request, the UI supplies the current session CSRF header and does not automatically replay arbitrary failed mutations.
- Given a logout response with any 2xx status, the UI reflects sign-out. Given a missing CSRF cookie, logout ends local authentication and shows login without another session-status request; login preparation follows the existing backend session response. For other unconfirmed failures, the UI explains the situation and permits retry.
- Given stalled or redirecting authentication requests, the client bounds waiting and rejects credential-bearing redirects.
- Given the password-change flag on login or restored account data, the UI indicates it without claiming backend enforcement.
