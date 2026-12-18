# Summary: Local SMTP receiver

## Summary

A local SMTP receiver captures auth-guide email attempts for development and automated tests without forwarding messages externally.

## Outcome

Separate development and test profiles use STARTTLS and isolated outboxes. Each recipient can inspect accepted or deliberately rejected attempts, including the original message and SMTP outcome.

## Key decisions and limits

The local CA must be explicitly trusted. Auth-guide sends email asynchronously, so a neutral API response does not establish delivery. Clear a recipient only after its attempts finish.
