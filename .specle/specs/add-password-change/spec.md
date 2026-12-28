# Authenticated password change

## Problem and outcome

The backend exposes self-service password change using the current password, preserves the current session when applicable, revokes other sessions and asynchronously hands off a notification. The UI has no form for it.

The outcome is the user-observable behaviour described in [requirements.md](requirements.md).

## Boundaries and assumptions

This change covers self-service, not administrator reset or forgotten-password recovery. Integration with any existing session UI is determined at implementation time; no unimplemented spec is a prerequisite.

## Evidence and verification

The current auth-guide contract is documented in `../auth-guide/README.md` and implemented in `../auth-guide/src/auth_guide/management_api.py`. Verify the requirements through public UI, provider or receiver interfaces as applicable, using isolated test data. Recheck the backend contract during design.
