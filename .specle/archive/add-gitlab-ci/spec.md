# Add GitLab CI

## Problem

The repository currently has local quality and security checks but no GitLab pipeline. Merge requests therefore have no shared evidence that the application builds, behaves correctly, or is scanned for common security risks.

## Intended outcome

Add a GitLab CI pipeline that runs the established application checks and GitLab-managed security scanning for every merge request and default-branch update.

## Scope

- Add a GitLab pipeline configuration.
- Run GitLab secret detection, dependency scanning, and SAST.
- Run the established application lint, Svelte/TypeScript check, unit tests, and production build.
- Run the independent secrets CLI type check and behavioural tests as part of the repository’s code checks.
- Configure jobs so their results are visible on merge requests and `main`.

## Boundaries

- Do not add deployment, release, preview-environment, or authentication-provider integration jobs.
- Do not require Betterleaks in CI; it remains the local pre-push secret gate.
- Do not introduce coverage targets or tests that inspect implementation details.
- Do not alter the application’s production hosting model.

## Assumptions

- The GitLab project can use GitLab’s maintained Secret Detection, Dependency Scanning, and SAST CI templates.
- Runner images can install the existing npm dependencies and native SQLCipher binding required by the nested CLI.
