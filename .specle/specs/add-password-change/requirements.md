# Requirements: Authenticated password change

## Acceptance criteria

- Provide an accessible authenticated form for current and new passwords, with useful validation, pending, success and failure states consistent with the backend contract.
- Submit to the self-service endpoint using an authorised account credential; handle incorrect current password, unauthorised sessions and service failures without exposing secrets.
- Respect the backend's current-session preservation and other-session revocation semantics; do not report a notification as delivered.
- Clear sensitive form values when no longer needed and keep them out of URLs, durable storage and logs.
- Verify success, incorrect password, validation and session failure through observable public behaviour.
