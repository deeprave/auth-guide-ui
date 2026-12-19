# Password recovery

## Problem and outcome

The backend supports a neutral password-recovery request, an email link that redirects with a recovery_code cookie, and a one-time completion endpoint. The UI has no recovery journey.

The outcome is the user-observable behaviour described in [requirements.md](requirements.md).

## Boundaries and assumptions

Provider URL, TLS and mail configuration must satisfy the backend contract in the environment used for end-to-end checks; no particular future receiver or login implementation is required.

## Evidence and verification

The current auth-guide contract is documented in `../auth-guide/README.md` and implemented in `../auth-guide/src/auth_guide/management_api.py`. Verify the requirements through public UI, provider or receiver interfaces as applicable, using isolated test data. Recheck the backend contract during design.
