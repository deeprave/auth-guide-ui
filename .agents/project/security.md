# Security

Never commit secrets, tokens, or test-only credentials. Do not place them in application configuration, URLs, or logs.

`.specle/` is the local temporary-work area: `.specle/context.json` is hand-off state and `.specle/reviews/` holds review material. Do not use `.todo/` for temporary project state.

auth-guide integration configuration and certificates belong under `backend/`, under direct project control. Commit only intentionally safe files there. Live provider secrets remain in the macOS Keychain. An ignored encrypted portable seed store may carry the required credentials and TLS private material between authorised development systems so it can restore those Keychain entries; neither its contents nor its decryption key enter Git.

The UI may hold an authentication token in `sessionStorage` for the browser session. Do not persist it in durable browser storage such as `localStorage`.

Security-sensitive UI changes require focused review. The existing integration-provider scaffold refers to `.todo/`; reconcile that guidance drift through a later Specle change rather than during onboarding.
