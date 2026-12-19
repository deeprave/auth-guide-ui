# Proposed capability changes

## Added: Browser login and session management

The UI SHALL provide accessible email/password login and a minimal authenticated destination using the auth-guide session contract. It SHALL keep credentials in browser session storage, use each credential only for its intended API, coordinate refresh across concurrent requests and tabs sharing a session, and clear or reject unsafe sessions without exposing credentials in URLs or logs.

- Given valid verified credentials, when a user logs in, then an authenticated session and destination are available.
- Given invalid credentials, when login fails, then the UI presents a generic failure without revealing account existence.
- Given a verification-requested response, when login is submitted, then no session is created and the UI does not claim email delivery.
- Given an existing safe session, when a tab reloads, then the UI validates or refreshes it before exposing authenticated content.
- Given concurrent requests or tabs sharing a session, when refresh is needed, then rotation is coordinated and stale refresh credentials are not replayed.
- Given an ambiguous refresh, unavailable coordination or a stale tab that cannot obtain current credentials, when the session cannot be safely continued, then affected credentials are cleared and sign-in is required.
- Given logout or a newer login, when an earlier asynchronous response arrives, then it cannot restore the old session.
- Given a newer login while an earlier logout waits, when that logout resumes, then it cannot clear or invalidate the newer session.
- Given storage fails while credentials are handed between tabs, when coordination cannot finish safely, then the affected session fails closed and the lock is released.
- Given persisting a broadcast update fails, when the update is received, then the affected tab signs out and notifies subscribers.
- Given browser session storage cannot be accessed, when login or a protected route initializes, then the UI shows an actionable browser-storage recovery message without exposing protected content.
- Given the password-change flag, when a session starts, then the UI indicates it without claiming backend enforcement.

## Updated: isolated-local-auth-guide-providers

Add a same-origin development and test browser proxy to the selected provider using that provider's CA. Preserve all current provider, SMTP, namespace, secrets-store and fixture requirements and scenarios.

- Given `ui-test` is used for browser integration, when requests traverse the proxy, then its certificate is verified and `ui-dev` state remains unchanged.
- Given missing or invalid local provider trust material, when the proxy is used, then it reports failure without disabling verification.

Source: requirements and design for `add-initial-login`.
