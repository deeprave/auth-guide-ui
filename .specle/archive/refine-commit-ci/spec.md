# Refine commit CI

## Current state

Every merge-request and `main` pipeline currently runs the root lint, Svelte/TypeScript check, unit tests, production build, and nested secrets CLI checks regardless of the files changed. The final Specle archive and capability commit therefore repeats the full Node verification suite even when it changes only tracked `.specle/**` records.

## Target state

The GitLab pipeline remains present for merge requests and `main` updates, but its Node quality and production-build jobs run only when a change can affect their outcome. A commit that changes only `.specle/**` produces a valid lightweight pipeline without installing dependencies or running the application and secrets CLI quality commands.

## Behavioural invariants

- Any change to application source, static assets, root package metadata or lockfile, build/check/lint configuration, local scripts, or the GitLab CI configuration continues to run the root quality and production-build checks.
- Any change to `tools/secrets-cli/` continues to run its own quality job.
- A commit that changes only tracked `.specle/**` files skips those Node quality and build jobs.
- The pipeline remains available to merge requests and default-branch updates so required-pipeline and auto-merge behaviour is not blocked by an absent pipeline.
- GitLab Secret Detection, Dependency Scanning, and SAST remain enabled; this refactor changes only the standard Node test and build scheduling.
- No application runtime behaviour, deployment behaviour, private material access, or local hook policy changes.

## Approach

Keep the parent pipeline broad enough to create merge-request and default-branch pipelines. A small routing job will inspect the complete changed-file set against the applicable base revision and generate a child-pipeline configuration:

- If every changed path is under `.specle/`, trigger a lightweight successful child pipeline without Node quality or build jobs.
- Otherwise, trigger a child pipeline containing the existing root quality, secrets CLI quality, and production-build jobs.

The parent retains GitLab's security scanner jobs. Its child-pipeline trigger mirrors the child result so merge eligibility remains governed by the relevant Node jobs. Do not use a global skip directive such as `[skip ci]` or a `workflow` rule that suppresses the parent pipeline.

Each generated child configuration declares permissive child-level workflow rules so GitLab can create it from a merge-request parent pipeline.

## Acceptance evidence

- GitLab CI configuration validation accepts the parent and generated child-pipeline configuration.
- A local trial run confirms that an all-Specle changed-file set produces the lightweight child configuration, while mixed and non-Specle sets produce the Node-quality child configuration.
- Existing local quality commands remain unchanged and pass for the delivered configuration.

## Boundaries and assumptions

- This is CI scheduling refinement, not a reduction in checks for source, dependency, build-configuration, or CI-configuration changes.
- Security scanner scheduling is intentionally outside this change; the GitLab-managed scanner jobs continue to run under their existing template rules.
- Do not add formal automated tests for CI routing; local linting and trial runs are the intended evidence.
