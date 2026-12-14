# Summary: Local provider secrets

## Summary

Local development and test providers use isolated auth-guide profiles backed by a shared encrypted secrets store.

## Outcome

Developers can initialise and run the development provider, use its management CLI, and run an isolated test provider.

## What changed

The secrets CLI manages records in the shared store and supports encrypted backup and restore. Provider setup creates the account database and retains initial credentials. Teardown removes the selected account database and its key.

## Key decisions and limits

The development and test profiles use separate account databases and keys. Their shared secrets store is protected by a GPG-encrypted key envelope.
