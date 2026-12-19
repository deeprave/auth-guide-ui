# Initial login and session

## Problem and outcome

The UI currently provides a landing page, while auth-guide now supports email/password login and issues three session credentials. The roadmap calls for an early authenticated slice and browser-session storage.

The outcome is the user-observable behaviour described in [requirements.md](requirements.md).

## Boundaries and assumptions

Verification-cookie handling, password change, recovery and signup are separately scoped; no future change is a prerequisite. Accepted review follow-up also covers the GitHub CI migration included in the same delivery. Historical GitLab work remains independently hosted.

## Evidence and verification

The current auth-guide contract is documented in `../auth-guide/README.md` and implemented in `../auth-guide/src/auth_guide/management_api.py`. Verify the requirements through public UI, provider or receiver interfaces as applicable, using isolated test data. Recheck the backend contract during design.
