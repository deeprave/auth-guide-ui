# Requirements: Email verification handoff

## Acceptance criteria

- On the login journey read and clear the verification cookie, retain the code only as needed and submit it with the user's credentials to the backend; do not verify or consume it merely on arrival.
- Show the verification/login outcome beneath the login entry. Use white text on green for success and white text on red for errors in light and dark modes, consistent with the backend's documented UI contract, while retaining accessible non-colour cues.
- Handle absent, malformed, expired, invalid or wrong-account codes and service failures without logging or exposing codes; do not infer successful verification from following a link.
- Handle the backend's verification-requested response without claiming delivery and allow the user to retry according to the backend contract.
- Verify cookie handling, credential-gated success, invalid and expired codes, error presentation and normal login without a code through observable interfaces.
