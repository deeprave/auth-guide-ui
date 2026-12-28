# Proposed capability changes

## Added: Browser login and session management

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

## Updated: isolated-local-auth-guide-providers

Add a same-origin `/rest/v1` development and test browser proxy using the selected provider's CA and a browser origin that supports Secure cookies. Preserve existing profile, SMTP, namespace, secret-store, fixture and isolation requirements and scenarios. For an existing account database and key, create a missing CSRF signing secret without replacing existing credentials. When tearing down a selected provider, remove its CSRF signing secret along with its account database key after the provider has stopped, retaining its TLS material.

- Given `ui-test` is used for browser integration, when requests traverse the proxy, its certificate is verified and `ui-dev` state remains unchanged.
- Given missing or invalid provider trust material, when the proxy is used, it reports failure without disabling verification.
- Given a stalled or interrupted provider response, when the proxy cannot complete it, the browser response terminates with an appropriate failure.
- Given a browser login through the isolated provider, when the session and CSRF cookies are issued, the actual browser can use them on the configured same-origin endpoint.

- Given an existing provider without a CSRF signing key, when setup runs, the key is created and its database and existing credentials are preserved.
- Given a stopped provider after teardown, when the same profile is initialized again, then its CSRF signing secret can be created without affecting another profile.

Source: `requirements.md` and `design.md` for `add-initial-login`. The backend session-status endpoint does not validate session CSRF or provide pre-login state for an already authenticated session.
