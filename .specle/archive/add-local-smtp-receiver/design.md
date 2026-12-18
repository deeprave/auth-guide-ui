# Design: Local SMTP receiver

## Overview and architecture

Implement a small Python service under `backend/` using `aiosmtpd` and a project-managed, pinned dependency environment. It listens on loopback with STARTTLS required and stores messages locally. Project scripts provision and run separate development and test instances; each owns its own port, outbox and process lifecycle. The existing `ui-dev` and `ui-test` provider profiles point to their respective SMTP instances. No sender modifications or message IDs are needed.

```text
auth-guide -> STARTTLS -> aiosmtpd DATA handler -> atomic recipient outcome directories
                                                -> SMTP accept or configured rejection
Developer / integration test -> nominated outbox -> recipient outcomes
```

## TLS and lifecycle

Use a dedicated development CA, explicitly trusted in the developer's system trust store, and a localhost server certificate signed by that CA. Provision a separate disposable CI CA and install only its public certificate in the isolated runner's system trust store; issue its localhost receiver certificate there. Use existing provider CA facilities only if inspection establishes that they safely support this use; otherwise generate dedicated material. Private keys and generated certificate state remain ignored and access-restricted. Document explicit trust installation, verification and removal, and do not silently change system trust. Do not disable certificate verification or depend on CA environment overrides. Configuration must align the SMTP host with the certificate's subject alternative name.

Expose documented start, status and stop operations through project tooling, with readiness and ownership checks, safe failure on port conflicts, and cleanup scoped to the instance. Test tooling starts its instance, configures the isolated provider, and cleans only test-owned state; it must not stop or reset development services or outbox. Do not require Docker. Provision the receiver and test CA reproducibly in the existing CI integration job.

## Outbox and SMTP behaviour

The receiver takes an outbox directory and a list of envelope recipients to reject. For each completed SMTP DATA transaction, use a deterministic SHA-256 of the exact envelope recipient encoded as UTF-8 to select a safe directory. The test uses the same documented mapping. Under that directory publish a unique per-attempt directory containing `message.eml` (the original DATA bytes) and `outcome.json` with the envelope recipient, outcome (`accepted` or `rejected`), SMTP status code and response text. Paths do not use untrusted addresses directly. Preserve repeated and concurrent attempts with collision-resistant names. Restrict directory and file permissions and avoid writing contents to logs.

Write both files to private temporary sibling directories and atomically rename them into place. A transaction-wide commit marker, published atomically only after all recipient records are ready, makes the outcomes visible; supported readers ignore records without that marker. Return the recorded SMTP response only after commit. If preparation fails, remove uncommitted staging and return a transient SMTP failure; never expose an acceptance outcome. Retain the original SMTP DATA bytes, without altering headers. The record identifies the response selected by the handler; a later connection failure may prevent the client receiving it. Users may remove a recipient's results only when their own attempts are complete; no shared global clearing runs during concurrent tests.

Rejections are decided at DATA, not RCPT, so the handler has the message to record. Use a documented fixed permanent rejection response for configured recipients. SMTP DATA responds once per transaction: if any envelope recipient is configured for rejection, reject the whole transaction and record the same rejection for every recipient; otherwise record acceptance for each. The sender's fire-and-forget API response is independent of the later SMTP result. Test a failure while preparing one of several recipient records and ensure no uncommitted outcome is visible. Commit markers and transaction metadata must remain until every associated recipient record is removed; scoped cleanup must preserve other recipients. Record completion of a receiver attempt, not a guarantee that an asynchronous auth-guide job will or will not be scheduled.

## Capability impact

- **Added:** local SMTP receiver with recipient-isolated captured acceptance and rejection outcomes.
- **Modified:** `isolated-local-auth-guide-providers` gains profile-specific local SMTP integration and test isolation while retaining all existing provider and secrets guarantees.

## Test strategy

Use public SMTP connections and filesystem outputs to test accepted, rejected, multiple-recipient, repeated and concurrent attempts, atomic publication, write errors, TLS enforcement and safe isolation/cleanup. Exercise real auth-guide delivery and a configured SMTP rejection using unique fixture recipients; poll for recorded outcomes with bounded timeouts, then check the API's documented neutral response separately. Test unavailability without logging secrets. Do not claim a bounded wait proves an attempt will never happen. Run the project's npm checks, tests and build, receiver tests, and real-provider integration checks locally and in CI.

For receiver unavailability, observe a new backend delivery-failure signal after the test stops its receiver and issues the recovery request. Isolate it from earlier rejection output so the test cannot mistake an earlier failure for the unavailable-receiver attempt. Assert the neutral HTTP response separately, and check the relevant captured failure output for sensitive fixture values without printing those values on failure. Bound the wait for the positive failure signal; absence of a signal is a test failure, not proof that no attempt will ever occur.
