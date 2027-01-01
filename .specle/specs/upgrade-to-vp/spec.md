# Upgrade to Vite+

## Problem and outcome

The project maintains separate tooling and commands for Vite, Vitest, formatting, Svelte and TypeScript checks, browser tests, and a nested TypeScript secrets CLI. Migrate to Vite+ and its applicable ancillary tooling to provide a coherent development and verification workflow across the repository.

This is a normal change, not a spike: investigate and validate the migration as part of the work, and adopt the results when they meet the requirements. Do not treat a report or a proof of concept alone as completion.

## Scope and boundaries

Replace the separate Vite and Vitest workflows with Vite+ equivalents, and adopt Oxlint and Oxfmt for linting and formatting in place of the current Prettier workflow. Assess the Vite+ toolchain across the root SvelteKit application and the nested secrets CLI, including type checking, task execution, dependency management, and relevant integration with hooks and CI. Adopt applicable ancillary features rather than adding unused tooling for its own sake.

Preserve application and CLI behaviour, existing auth-guide and browser-provider workflows, and the ability to run and verify the project locally and in CI. The Python providers and their existing security and test checks remain functional; replacing their language-specific tools is not an objective.

Determine the appropriate project-local and global CLI, runtime, package-manager and nested-project arrangements during design. Do not assume that Vite+ automatically replaces Svelte-specific checking or that a Svelte plugin or formatting rule has an equivalent. Record any material coverage gaps and resolve their disposition before removing the corresponding existing check.

## Current evidence

The root uses Vite 8, Vitest 4, TypeScript 7, `svelte-check`, Prettier and a Svelte formatting plugin. ESLint has already been removed. The nested `tools/secrets-cli` is a separate npm project with its own lockfile, TypeScript checks and Node tests. GitHub Actions and local hooks invoke the existing workflows. The project technology guidance still refers to TypeScript 6 and needs reconciliation with the actual configuration during this change.

Earlier read-only trials found that Oxlint can examine Svelte script blocks but not the full set of former Svelte-specific ESLint rules, and that Oxfmt reports differences on several files under the existing formatting preferences. Revalidate against the versions selected for the migration.

## Verification direction

Establish the pre-migration behaviour and quality gates, compare them with the migrated workflows, and verify clean installation, development and production builds, Svelte and TypeScript checks, unit and browser tests, relevant provider integration and secrets CLI workflows, formatting and linting, hooks, and CI. Exercise user-observable behaviour through public interfaces. Document any intentional tooling or formatting changes and their effect on developers.

Vite+ documentation: [toolchain overview](https://viteplus.dev/guide), [migration rules](https://viteplus.dev/guide/migrate-rules), and [checks](https://viteplus.dev/guide/check).
