# Fix SMTP startup cleanup

## Defect

If writing the managed receiver's state file fails after `os.fdopen` has taken ownership of its descriptor, the file context closes that descriptor while the error propagates. The startup error handler then attempts to close the descriptor again; that second close can fail before it terminates the child and removes the state file. A receiver can therefore continue running without reliable ownership state.

## Expected behaviour and approach

A state-write failure during managed startup must fail the start operation and continue the existing child and state cleanup. Manage descriptor ownership so cleanup does not close an already closed descriptor, while preserving the existing process ownership and port-conflict safeguards. This fix addresses ordinary state-write failures; forced termination during the narrow startup window and concurrent lifecycle commands are outside this finding.

## Regression evidence

Exercise the managed startup failure through an observable interface with a controlled state-write failure. Verify that the start fails, its child does not remain available, the failed state does not block a retry, and unrelated receivers remain untouched. Preserve the existing successful-start and port-conflict tests.

Source: [MR !10 finding R2](https://gitlab.com/Uniquode/auth-guide-ui/-/merge_requests/10#note_4518426345), accepted during `add-local-smtp-receiver` triage.
