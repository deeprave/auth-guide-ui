# Local SMTP receiver

The project SHALL provide a Python SMTP receiver for development and automated tests, bound locally and using provider-compatible TLS. It SHALL capture each complete message attempt in a nominated, recipient-partitioned outbox and expose the handler's accepted or configured rejected SMTP outcome. Records SHALL be safely published, preserve repeated attempts, isolate recipients and avoid exposing message content or secrets in routine logs or Git.

#### Scenarios

- Given a unique recipient and a message accepted over SMTP, when its outcome is inspected, then the original message and acceptance response are available.
- Given a recipient configured for rejection, when a message is submitted, then its rejection response and message are available for inspection and SMTP returns the rejection.
- Given concurrent or repeated attempts, when recipients inspect or clean their records, then other recipients' records remain intact and incomplete transactions are not visible.
- Given a multi-recipient transaction where any recipient is configured for rejection, when DATA completes, then the whole transaction receives a rejection and each recipient has the same recorded outcome.
- Given an outbox write failure, when DATA is submitted, then no uncommitted acceptance is exposed and SMTP does not report acceptance.
