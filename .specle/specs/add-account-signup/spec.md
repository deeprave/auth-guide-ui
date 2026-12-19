# Account signup

## Problem and outcome

auth-guide supports public signup when explicitly enabled, with backend-owned validation and a verification-requested response; the UI has no signup journey. It is disabled by default in the provider.

The outcome is the user-observable behaviour described in [requirements.md](requirements.md).

## Boundaries and assumptions

Signup enablement in production is a deployment decision. Email-link handling is outside this change; do not require an unimplemented UI change to test signup.

## Evidence and verification

The current auth-guide contract is documented in `../auth-guide/README.md` and implemented in `../auth-guide/src/auth_guide/management_api.py`. Verify the requirements through public UI, provider or receiver interfaces as applicable, using isolated test data. Recheck the backend contract during design.
