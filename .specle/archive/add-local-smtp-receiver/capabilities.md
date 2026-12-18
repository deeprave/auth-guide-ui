# Proposed capability changes

## Added: Local SMTP receiver

The project SHALL provide a Python SMTP receiver for development and automated tests, bound locally and using provider-compatible TLS. It SHALL capture each complete message attempt in a nominated, recipient-partitioned outbox and expose the handler's accepted or configured rejected SMTP outcome. Records SHALL be safely published, preserve repeated attempts, isolate recipients and avoid exposing message content or secrets in routine logs or Git.

- Given a unique recipient and a message accepted over SMTP, when its outcome is inspected, then the original message and acceptance response are available.
- Given a recipient configured for rejection, when a message is submitted, then its rejection response and message are available for inspection and SMTP returns the rejection.
- Given concurrent or repeated attempts, when recipients inspect or clean their records, then other recipients' records remain intact and incomplete transactions are not visible.
- Given a multi-recipient transaction where any recipient is configured for rejection, when DATA completes, then the whole transaction receives a rejection and each recipient has the same recorded outcome.
- Given an outbox write failure, when DATA is submitted, then no uncommitted acceptance is exposed and SMTP does not report acceptance.

## Updated: isolated-local-auth-guide-providers

Add profile-specific SMTP configuration and lifecycle support for `ui-dev` and `ui-test`, using an explicitly trusted development CA and a separate disposable CI CA. Test receiver and outbox state SHALL remain isolated from development state. Preserve all existing provider, namespace, secrets-store and fixture requirements and scenarios.

- Given development mail state and a running development receiver, when tests start and clean their receiver, then development mail state and the receiver remain unaffected.
- Given the isolated CI runner, when auth-guide submits email, then it uses a system-trusted test certificate and no developer CA private material.

Source: requirements and design for `add-local-smtp-receiver`.
