# Tasks: Fix SMTP certificate cleanup

- [x] 1. Reproduce partial certificate creation failures through the profile command and assert safe retry and preservation of existing material.
- [x] 2. Ensure failed setup removes only its own material without overwriting existing files; pass the regression tests.
- [x] 3. Run the receiver suite and applicable quality checks.
