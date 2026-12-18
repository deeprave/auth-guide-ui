# Local SMTP receiver

## Problem and outcome

The isolated local auth-guide providers have no project-controlled mail receiver. Developers and automated tests need to inspect email attempts without sending to real recipients. Provide a Python receiver using `aiosmtpd`, with a nominated filesystem outbox and deterministic per-recipient outcomes for accepted and intentionally rejected messages.

The backend SMTP client requires STARTTLS or implicit TLS and system-trusted certificates. The receiver must interoperate with that contract without weakening verification. See [requirements.md](requirements.md) for acceptance criteria.

## Boundaries and decisions

The receiver serves development and automated integration tests. Use SMTP envelope recipients to partition the outbox via a deterministic filesystem-safe encoding or hash, preserving multiple attempts per recipient. A configured test recipient can cause an SMTP rejection; the receiver saves the message and the actual rejection outcome for inspection. Publication must not expose partial records. No sender-generated message ID or auth-guide sender modification is required.

This change does not implement user-facing email journeys. The developer approved explicit system trust for a development CA and a separate CI test CA. The design specifies lifecycle, outbox representation and multiple-recipient behaviour. A reliable completion signal for assertions that no attempt occurred remains an investigation point. SMTP acceptance or rejection is distinct from the asynchronous endpoint response.

## Evidence and verification

The auth-guide SMTP configuration and trust behaviour are in `../auth-guide/src/auth_guide/cli/config.py` and `../auth-guide/src/auth_guide/email_delivery.py`. Verify delivery, configured rejection, outbox isolation, TLS and failure behaviour through public receiver and provider interfaces with isolated test data. Recheck the backend contract during design.
