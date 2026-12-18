# Estimate: Local SMTP receiver

## Size: L

Approximately 4–8 new files for the Python receiver, packaging, and behavioural tests, plus 4–8 modified files for local provider integration, CI, documentation and configuration. Expect approximately 6–9 tasks. The scope includes real SMTP and TLS interoperability, a concurrent recipient-partitioned filesystem outbox, configurable rejection records, and development and test lifecycle integration.

## Confidence and risks

Medium. The backend enforces system-trusted TLS and ignores environment CA overrides, so macOS and CI trust provisioning needs careful investigation. The receiver must isolate concurrent attempts, preserve rejected messages and responses, and avoid destructive cleanup. Asynchronous delivery makes proving absence different from observing a recorded attempt. The exact integration with existing provider lifecycles is not yet settled.

## Recommendation

Design the receiver, outbox record and atomic publication, rejection behaviour, TLS trust and lifecycle together before tasks. These capabilities form one testable receiver; do not split purely by language or infrastructure.

## Similar past work

Archived `add-local-provider` and `use-shared-test-store` establish isolated provider profiles and test/CI fixture ownership. The existing `isolated-local-auth-guide-providers` capability constrains preservation of development state.
