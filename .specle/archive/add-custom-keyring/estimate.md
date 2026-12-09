# Estimate: Add custom SQLCipher keyring backend

## T-shirt size

L

## Breakdown

- New files: approximately 8–12 for an independently managed Python/uv package, keyring backend, encrypted-store access, configuration support, and behavioural tests.
- Modified files: approximately 3–5 for ignored-state guidance, provider invocation integration points, and documentation as needed for backend selection.
- Estimated tasks: 6–8, covering package setup, GPG key recovery, SQLCipher access, the public keyring contract, local-provider selection, and behavioural verification.
- Key risks: Python SQLCipher binding compatibility; safely making the package available to the adjacent auth-guide `uv` process without editing that checkout; synchronised access to one local database; and preserving non-secret diagnostics while GPG recovery fails.

## Confidence

Medium. auth-guide already supports a selected Python keyring backend, but the exact Python SQLCipher dependency and `uv` injection mechanism need a design decision and a small feasibility check.

## Recommendation

Design before implementation. The work is cross-runtime and security-sensitive, and the Node CLI interoperability is intentionally deferred to a later change. The design should settle the package boundary, backend configuration contract, encryption-key recovery contract, database schema ownership, locking/error behaviour, and behavioural test isolation.

## Similar past work

- `create-secrets-cli` established the ignored `private/` boundary, SQLCipher storage, and GPG-protected recovery material.
- `update-secrets-cli` replaced an unsafe macOS credential-store subprocess path with Keytar; this change intentionally replaces that platform dependency for local-provider secrets.
- `add-local-provider` established isolated `ui-dev` and `ui-test` auth-guide invocations and demonstrated custom backend selection in detached-process tests.
