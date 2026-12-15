# Tasks

- [x] 1. Adapt the real-provider integration harness to use the existing shared store.
  - [x] 1.1 Update behavioural coverage in `src/lib/local-provider/contract.integration.spec.ts` for the shared store and test profile lifecycle through public interfaces.
  - [x] 1.2 Update `scripts/run-provider-integration.mjs` to operate from the project checkout without creating a test-only local store or GPG identity, checking store availability safely before mutation.
- [x] 2. Preserve the development profile during test setup and teardown.
  - [x] 2.1 Establish focused public-interface evidence that `ui-dev` state survives a `ui-test` reset, using synthetic fixtures where appropriate.
  - [x] 2.2 Adjust test setup or provider handling only if needed to preserve profile isolation and safe cleanup (`scripts/local-provider.mjs`, integration test).
- [x] 3. Provision and run the functionality suite in GitLab CI.
  - [x] 3.1 Install a pinned compatible auth-guide release from PyPI using `uv tool install`, make the custom keyring available, and configure required tooling and a runner-local GPG identity and secrets store; run `npm run test:integration` and propagate failures (`.gitlab/ci/node-quality.yml`, supporting scripts as needed).
  - [x] 3.2 Lint and trial-run the CI configuration locally where practical; do not add formal CI configuration tests.
- [x] 4. Update usage documentation and perform relevant checks.
  - [x] 4.1 Document local prerequisites, test-owned `ui-test` state, and CI provisioning (`README.md` and relevant module documentation).
  - [x] 4.2 Run the integration suite and relevant existing module and project checks; record verification evidence.

- [x] 5. Ensure the synthetic `ui-dev` marker is removed independently of provider teardown failure (`src/lib/local-provider/contract.integration.spec.ts`).

- [x] 6. Compare the operator tokens as a boolean before asserting, so a failure does not print their values (`src/lib/local-provider/contract.integration.spec.ts`).
