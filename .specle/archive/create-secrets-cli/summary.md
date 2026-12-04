# Summary: Encrypted local secrets CLI

## Summary

The project now has a local encrypted secrets CLI for portable development and test credentials without placing secret material in Git.

## Outcome

Developers can keep environment-scoped values in an encrypted local store, use macOS Keychain for normal access, and recover access on another authorised machine through the ignored GPG envelope.

## What changed

The tool supports initialisation, value storage and retrieval, non-secret metadata inspection, deletion, and Keychain recovery. It keeps its state beneath the ignored `private/` boundary and documents safe one-machine-at-a-time replication.

## Key decisions and limits

The tool is an independent Node/TypeScript project and uses SQLCipher. It is local development infrastructure, not a network secret service or replacement for Keychain.
