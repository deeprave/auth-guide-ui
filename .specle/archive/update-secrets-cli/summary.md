# Summary: Cross-platform secrets CLI credential store

## Summary

The portable secrets CLI now uses the operating system credential store through Keytar.

## Outcome

Initialisation and recovery retain the SQLCipher key reliably without relying on macOS shell commands.

## What changed

The CLI uses Keytar for local credential-store access while keeping the existing SQLCipher store and GPG recovery envelope.

## Key decisions and limits

The CLI remains local development infrastructure. GPG continues to protect portable recovery material; Keytar handles only the local credential-store boundary.
