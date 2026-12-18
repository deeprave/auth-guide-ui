# Tasks: Fix SMTP startup cleanup

- [x] 1. Reproduce a managed startup state-write failure through the receiver command and assert cleanup and safe retry.
- [x] 2. Correct descriptor ownership so startup failure cleanup runs, then pass the regression test.
- [x] 3. Run the receiver suite and applicable quality checks.
