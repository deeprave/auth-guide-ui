# Tasks: Local SMTP receiver

- [x] 1. Add behavioural tests and implement safe recipient partitioning and per-attempt outbox publication, repeated attempts and recipient-scoped cleanup (`backend/` receiver package and tests).
- [x] 2. Add tests and implement transaction-wide visibility and write-failure handling, including multi-recipient partial preparation (`backend/` receiver package and tests).
- [x] 3. Add public SMTP tests and implement `aiosmtpd` DATA acceptance and configured recipient rejection, recording the corresponding outcomes (`backend/` receiver package and tests).
- [x] 4. Add behavioural tests and implement STARTTLS configuration, loopback binding, readiness and owned process lifecycle with safe port-conflict handling (`backend/`, project scripts and tests).
- [x] 5. Add tests and implement profile-specific receiver/provider configuration and test lifecycle isolation, preserving `ui-dev` while testing `ui-test` (`backend/providers/`, `scripts/`, provider tests).
- [x] 6. Add integration tests and provision explicit development CA trust guidance and disposable CI CA trust and certificate setup; verify TLS rejects untrusted certificates (`scripts/`, CI generator and tests).
- [x] 7. Add real-provider checks for accepted and configured rejected asynchronous email attempts and receiver unavailability with unique recipients. Observe a new, attributable backend delivery-failure signal for unavailability and verify sensitive fixture values are absent from the relevant failure logs without exposing them in test output (`src/lib/local-provider/contract.integration.spec.ts`, test tooling).
- [x] 8. Document setup, trust installation and removal, start/stop, outbox format, rejection configuration, test cleanup, limits of negative assertions and troubleshooting (`README.md`, receiver documentation).
- [x] 9. Run receiver tests, npm checks, tests and build, and isolated real-provider integration checks; reconcile any failures with the requirements (`backend/`, project scripts and CI).
