# Estimate: Use the shared test secrets store

## Size: M

Approximately 0–2 new files and 4–7 modified files, with four implementation tasks. The main work is changing the real-provider test harness and adding CI provisioning for auth-guide, its dependencies, GPG and an isolated store. Existing module tests and the provider controller provide the baseline.

## Risks and confidence

Medium confidence: the local runner currently depends on a sibling auth-guide checkout and CI does not run the provider integration suite. Provisioning a reproducible CI-compatible auth-guide version and protecting `ui-dev` state require care. Tests must not assume a pre-existing local store can be replaced.

## Recommendation

Design the shared-store test lifecycle and CI bootstrap together; they are one coherent change. There is no need to restructure the existing secrets modules or test third-party databases. Similar work: archived `refactor-secrets-cli` and `add-gitlab-ci`.
