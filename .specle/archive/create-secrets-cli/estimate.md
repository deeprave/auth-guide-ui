# Estimate

- **T-shirt size:** M
- **Breakdown:** New files (~12), modified files (~2), estimated tasks (~8). The work includes a nested Node/TypeScript CLI project, native SQLCipher integration, macOS Keychain and GPG process boundaries, an encrypted environment/key/value store, user-facing command behaviour, documentation, and isolated behavioural tests.
- **Key risks:** Native `@journeyapps/sqlcipher` installation and API compatibility; correct non-interactive and non-leaking interaction with Keychain and GPG; preserving a recoverable but non-destructive restore path; and keeping the synchronised store consistent while moving between machines.
- **Confidence:** Medium
- **Recommendation:** Design the executable boundaries, persistent-store layout, Keychain and GPG interactions, error behaviour, and test seams before task planning. The change is cohesive: the CLI, its key recovery path, and its private-state boundary must be delivered together. It should not be split merely to isolate the native binding.
- **Similar past work:** No archived project change exists. The adjacent `tortoise-sqlcipher` project provides local evidence for using a 32-byte SQLCipher key, encrypted file-backed storage, backup/restore, and cautious key rotation, but it is a Python/Tortoise integration rather than a Node CLI.
