# Implementation assessment

## Recommendation

Do not restore the whole production tree or reset it to `main`. The login and authentication files are additions relative to `main`, so restoration would remove the interface and tests as well as obsolete machinery. The working tree also contains uncommitted changes; preserve those and make targeted, reviewable replacements during build. No production files are changed by this assessment.

## File groups

- **Replace:** `src/lib/auth/session.ts`, `browser.ts` and their token/coordination-specific tests. Their sessionStorage, refresh, Web Locks, BroadcastChannel and fence model is incompatible with backend cookies. Preserve useful behavior as new public-interface tests rather than preserving their mechanism.
- **Adapt:** `src/lib/auth/api.ts` and `api.spec.ts`. Replace old token types, bearer calls and `/v1/sessions/*` methods; assess request deadline, response-body handling, redirect rejection and secret-safe errors for reuse and test them with the new contract.
- **Adapt:** `src/routes/login/+page.svelte`, `src/routes/account/+page.svelte`, root navigation and `tests/browser/login.spec.ts`. Retain accessible presentation, validation, safe navigation and neutral 202 handling; replace storage/coordination guidance and adjust session, CSRF, logout and password-change behavior. Rework `tests/browser/session.spec.ts` around the new observable behavior rather than carrying old race tests forward mechanically.
- **Adapt:** `scripts/browser-provider-proxy.mjs`, `vite.config.ts`, browser proxy tests, Playwright configuration and `src/lib/local-provider/contract.integration.spec.ts`. The proxy currently matches only `/v1`, the browser tests use an HTTP origin, and direct integration helpers use old `/v1` provider paths. Preserve upstream CA verification, timeouts and profile isolation; establish and test a working Secure-cookie origin rather than assuming HTTP behavior generalizes.
- **Preserve and validate:** GitHub workflows, dependency updates, styling/palette, local-provider and SMTP isolation, and unrelated CI/bootstrap changes. The consolidated PR contains more than the old login design; do not reset these to remove auth code.
- **Reconcile:** `README.md`, `ROADMAP.md`, capability proposal and test documentation after the revised flow is verified. Current dirty roadmap completion claims are not evidence that the new contract is complete.

The revised task sequence deliberately separates backend contract, client, UI, proxy, integration and validation. During build, inspect individual diffs before changing files, and retain any useful uncommitted work. Earlier review dispositions are historical and skipped; independently required behaviors in the revised requirements remain in scope.
