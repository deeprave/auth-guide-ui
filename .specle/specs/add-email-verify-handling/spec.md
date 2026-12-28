# Email verification handoff

## Problem and outcome

The backend verification link redirects to the login UI with a short-lived browser-readable verification_code cookie. Following the link does not verify the account; the code is consumed only after valid credentials are submitted. The UI does not yet handle this handoff.

The outcome is the user-observable behaviour described in [requirements.md](requirements.md).

## Boundaries and assumptions

Requires a compatible login interface at implementation time, but does not prescribe a future spec or modify backend verification rules. Same-host HTTPS is required for the actual handoff.

## Evidence and verification

The current auth-guide contract is documented in `../auth-guide/README.md` and implemented in `../auth-guide/src/auth_guide/management_api.py`. Verify the requirements through public UI, provider or receiver interfaces as applicable, using isolated test data. Recheck the backend contract during design.
