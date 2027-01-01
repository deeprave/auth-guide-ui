# Estimate: Upgrade to Vite+

- **T-shirt size:** L
- **Breakdown:** Approximately 2–5 new configuration or supporting files, 12–25 modified files, and 8–12 implementation and verification tasks. Likely areas include root and nested JavaScript tooling, lockfiles, Svelte/Vite and test configuration, scripts, hooks, CI and project guidance. Exact changes depend on migration results.
- **Confidence:** Medium. Vite+ and the existing Vite/Vitest versions are established, but Svelte component checking, formatter differences, type-aware linting, the independent nested CLI and CI integration need validation together.
- **Recommendation:** Design the migration before implementation. Preserve observable application and CLI behaviour, compare quality coverage, and assess tooling choices without assuming a global installation or workspace conversion. Keep this as one change unless investigation reveals an independently deliverable incompatibility.
- **Similar past work:** The archived `add-gitlab-ci` and `refine-commit-ci` changes describe earlier test and pipeline boundaries; the TypeScript 7 update established the current Svelte content mapper and compiler checks.
