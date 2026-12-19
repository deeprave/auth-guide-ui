# Requirements: Password recovery

## Acceptance criteria

- Provide an accessible forgot-password request form and a neutral accepted message that does not disclose account existence or assert delivery.
- Provide a reset form that reads and clears the recovery cookie, submits its code and new password to the backend, and handles missing, invalid, expired or already-used codes and service failures safely.
- On success explain that the password changed and the user must sign in; do not create a session or claim delivery of a notification.
- Keep passwords and recovery codes out of URLs, durable browser storage and logs. Respect backend validation and avoid introducing conflicting password rules.
- Verify request, cookie handoff, completion, failure and return-to-login behaviour through public interfaces.
