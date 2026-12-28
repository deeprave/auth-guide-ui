# Requirements: Account signup

## Acceptance criteria

- Provide an accessible signup form for email, password and optional full name, with backend-aligned guidance, validation, pending and safe error states.
- Submit to the public signup endpoint and handle its generic invalid or duplicate rejection without disclosing account existence.
- For an accepted request, explain that verification was requested without asserting email delivery or establishing an authenticated session.
- Handle disabled or unavailable signup clearly; configure isolated test fixtures as needed without enabling signup globally or assuming production policy.
- Keep passwords and credentials out of URLs, durable browser storage and logs.
- Verify accepted, invalid, duplicate, disabled and unavailable outcomes through observable behaviour.
