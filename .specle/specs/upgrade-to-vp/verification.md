# Verification: Upgrade to Vite+

## Result

PASS for local implementation and applicable local gates. GitHub Actions has not yet run this uncommitted change; CI-only CodeQL and the aggregate Verify job remain to be confirmed on delivery.

## Quality gates

- Clean root `npm ci`: pass.
- `npm run lint` (palette, Vite+ formatting and Oxlint): pass; 206 formatted files and 42 linted files.
- `npm run check`: pass; TypeScript 7.1.2 Svelte check, zero errors and warnings. A temporary invalid Svelte type failed this command as expected.
- Root `npm test`: pass; 38 passed, five skipped.
- `npm run test:browser`: pass; seven passed.
- `npm run test:integration`: pass; four passed, one skipped, using the isolated ui-test provider.
- `npm run build`: pass.
- Nested CLI TypeScript check and tests: pass; 19 passed, one skipped. Its check and tests also passed under project-local `vp run --no-cache`; the separate Python keyring interoperability test passed.
- Keyring and SMTP Ruff checks and formatting: pass; their locked-interpreter pytest suites passed (18 and 14 respectively). Initial direct `uv run pytest` attempts used system pytest and failed imports; `uv run --locked python -m pytest` passed in each project environment.
- Oxfmt and Svelte pre-commit hooks: pass, including the ignored-lockfile case. A temporary lint violation failed the Vite+ check with `--deny-warnings`.
- GitHub Actions lock verification: pass. CodeQL and the remote GitHub Actions execution were not run locally.

## Acceptance evidence

| Criterion                                                                    | Result                          | Evidence                                                                                                                                                                           |
| ---------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adopt Vite+ for applicable root and assessed nested workflows                | PASS                            | `package.json:15`, `package.json:23`; unit/build checks above; `README.md:63` documents the independent CLI and tested Vite+ task runner.                                          |
| Replace Vite/Vitest workflows and adopt Oxlint/Oxfmt; assess ancillary tools | PASS                            | `vite.config.ts:1`, `vite.config.ts:13`, `vite.config.ts:22`; lint and unit/build checks above; `migration-notes.md` records runtime and CLI decisions.                            |
| Preserve app, session, proxy, HTTPS, provider and CLI behaviour              | PASS                            | `vite.config.ts:48`, `scripts/run-provider-integration.mjs:34`; existing browser, provider and CLI/interoperability suites passed.                                                 |
| Preserve TypeScript 7 and Svelte diagnostics; compare coverage               | PASS                            | `package.json:19`, `tsconfig.json:12`, `vite.config.ts:20`; Svelte type-error probe and lint failure probe above; formatter and lint differences recorded in `migration-notes.md`. |
| Repeatable install, commands and documentation                               | PASS                            | `package.json:15`, `README.md:59`; clean npm install and local commands passed.                                                                                                    |
| Update hooks and CI without losing required gates                            | PASS locally; remote CI pending | `.pre-commit-config.yaml:29`, `.github/workflows/test.yml:20`; hooks, local commands, Python checks and Actions-lock passed; remote Actions/CodeQL not yet executed.               |
| Verify complete migration and document limitations                           | PASS locally; remote CI pending | Results above; `baseline.md` and `migration-notes.md` document comparisons, skips, formatter changes and remaining CI execution.                                                   |

All 9 top-level tasks and their subtasks are complete. No intentional application API or stored-data changes were made. Vite+ reports a bundled Vite base of 8.4.5 compared with the prior standalone 8.4.6; this dependency difference is recorded in the migration notes. Svelte's TypeScript 7 integration remains experimental.

## Follow-up verification

The real-provider browser scenario passed against CI-pinned auth-guide revision `f4c82771751841b4341c64b9f89cc14a95a96a5c`: five tests passed with no skips. The local sibling checkout at `258fff3` produced a different result: after a CSRF cookie is removed its session endpoint issues a fresh login session, whereas the test expects the pinned revision to report the prior session as active. This backend-contract difference is outside the Vite+ change; the sibling checkout was not modified.

## Merged backend contract follow-up

Updated the missing-CSRF browser assertion and CI backend pin together. The full real-browser provider integration passed all five scenarios against backend merge commit `705ada671d2968376f4e160866c47246dfd1ded3`. Vite+ lint/format, Svelte/TypeScript checks, actionlint and Actions-lock verification passed after the update. GitHub Actions has not yet run this uncommitted change.
