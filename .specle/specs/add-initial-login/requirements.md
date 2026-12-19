# Requirements: Initial login and session

## Acceptance criteria

- Provide an accessible login form and minimal authenticated destination, with validation, loading and generic authentication failure states.
- Submit credentials to the backend and handle a successful login and its verification-requested response without claiming delivery or creating a session for a 202 response.
- Store session credentials only in sessionStorage, use the session access token for session operations and the account token for management requests, and keep credentials and passwords out of URLs and logs.
- On reload restore and validate or refresh the session as appropriate; coordinate refresh so concurrent requests cannot reuse a rotated refresh token, and handle expired, revoked or failed sessions by returning to login.
- Support logout through the backend and clear local credentials; attempt server revocation and peer notification independently when coordination fails, and report an unconfirmed logout when appropriate. Retain a requested permitted destination when safe.
- Reject redirects on authentication API requests; prevent unrelated same-origin pages from obtaining session credentials through discoverable cross-tab coordination.
- Distinguish temporary provider outages and browser storage or coordination failures from invalid sessions, preserving credentials when continuation is safe and providing actionable recovery guidance.
- Use GitHub CI for the migrated repository, remove obsolete GitLab CI configuration, and generate disposable CI bootstrap values at runtime.
- Recognise must_change_password and provide a clear indication to the user without claiming that the backend enforces it.
- Verify successful and rejected login, verification-requested, reload, refresh including concurrency, logout and unauthorised recovery through observable behaviour.
