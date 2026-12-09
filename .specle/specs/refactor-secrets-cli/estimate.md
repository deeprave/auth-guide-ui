# Estimate: Refactor secrets CLI

## T-shirt size

L

## Breakdown

- New files: approximately 1–3 for public CLI and interoperability evidence.
- Modified or retired files: approximately 8–12 across command handling, database access, package metadata, tests and documentation.
- Estimated tasks: 5, covering existing-store access, CLI cleanup, standalone recovery, runtime interoperability and quality checks.
- Key risks: consistent schema and data snapshots, safe publication of restored state, secret disclosure, SQLCipher compatibility and the provider cutover boundary.

## Confidence

High. The archived `add-custom-keyring` change establishes the shared schema, directory and GPG envelope. The current CLI already reads and writes this record format.

## Recommendation

Design the existing-store open path and verify the two runtimes against the same isolated encrypted store. Keep the provider cutover separately scoped.
