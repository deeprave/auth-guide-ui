# Requirements: Local SMTP receiver

## Acceptance criteria

- Provide a locally operated Python SMTP receiver using `aiosmtpd` for development and automated integration tests. Capture messages locally without forwarding them to real recipients.
- Accept a nominated outbox directory. Store each attempt under a deterministic filesystem-safe representation of its SMTP envelope recipient, retaining multiple attempts for the same recipient and keeping different recipients isolated. Define and document how multiple envelope recipients are represented.
- Save the original message and an outcome for each attempt, recording acceptance or the actual SMTP rejection status and response. Publish complete outcomes atomically so readers cannot observe partial records.
- Allow tests to configure recipients whose delivery attempts are rejected; save those messages and rejection details so a test can deterministically observe the attempted failure. Do not claim that the asynchronous auth-guide request itself reports SMTP delivery success or failure.
- Let developers and tests inspect and remove their own recipient's outcomes without disrupting other recipients or concurrent tests. Document safe outbox use and cleanup.
- Connect the isolated auth-guide provider using a TLS mode and certificate trust compatible with the actual backend; do not weaken provider verification. Document setup, trust, startup, shutdown and troubleshooting for development and automated tests.
- Keep message contents, codes, keys and credentials out of Git and routine logs; constrain receiver access to the local environment. Do not require a sender-generated message ID or a change to auth-guide's sender.
- Verify real-provider delivery and configured rejection, the recorded outcomes, repeated and concurrent attempts, recipient isolation, TLS and receiver unavailability through observable interfaces. Distinguish observing a rejected attempt from proving that no attempt occurred.
