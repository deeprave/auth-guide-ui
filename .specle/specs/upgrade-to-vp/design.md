# Design: Upgrade to Vite+

## Overview

Adopt Vite+ as the root JavaScript toolchain, replacing the separate Vite and Vitest workflows and introducing its Oxlint and Oxfmt integrations. Preserve the existing SvelteKit application, TypeScript 7 and Svelte diagnostics, observable CLI behaviour, and the repository's local and CI quality gates. Investigate compatibility as part of implementation; a working migration is the deliverable.

## Architecture and workflow

```text
Developers and CI
  -> project-local Vite+ entry point
     -> Vite / SvelteKit development server and production build
     -> Vitest unit tests
     -> Oxlint and Oxfmt checks
  -> Svelte/TypeScript component checks, where needed
  -> Playwright, isolated provider and secrets CLI checks
  -> Python and security checks
```

Use the project-local Vite+ CLI as the portable starting point, retaining npm and the existing independent nested CLI unless investigation establishes a better compatible arrangement. Evaluate Vite+ global/runtime and package-manager integration and document the chosen setup; do not silently alter a developer's global runtime configuration. Assess Vite+ commands for the nested CLI without assuming that an application bundler is needed for its executable or that independent lockfiles must become a workspace.

Inspect the official migration guidance and use its migration facilities where useful. Review all generated edits, versions, import rewrites and configuration; never assume that migration success or dependency installation proves compatibility. Preserve SvelteKit's adapter and runes configuration, the browser-provider proxy, HTTPS certificate configuration, palette generation and test project settings. Retain the secrets CLI's SQLCipher dependency, executable behaviour, build and test entry points, and Python integration.

Adopt Oxlint rules suitable for the project and Oxfmt with deliberate formatting and ignore configuration. Compare their file coverage, Svelte support and diagnostics with the current checks. Oxlint's script-only Svelte coverage is not equivalent to full template linting. The former ESLint Svelte rules were already removed and are not the current baseline. Record any material loss from the current baseline and obtain its disposition before removing a check; resolve formatter differences intentionally.

Validate Vite+ type-aware checking against TypeScript 7, Svelte content mappers and the project's effective compiler options. Retain `svelte-check` and the existing TypeScript checks unless demonstrated equivalent coverage is accepted. Keep unit, browser, provider, keyring, SMTP, nested CLI, security and build gates effective. Update scripts, local hooks, CI, dependency and lockfile management, documentation and project guidance as needed.

The Vite+ 1.12.0 migration trial bundles Vitest 5.1.2. Its generated combined type-aware check cannot use the current Svelte content-mapper setup without external-code permission and also attempts to check the separately installed CLI. Use Oxlint without its type-aware mode initially, while retaining the existing Svelte/TypeScript and nested CLI type checks as independent failing gates. Validate this arrangement in the actual migrated project rather than treating the trial as final evidence.

## API and data

No auth-guide endpoints, session/CSRF contract, application data, CLI interface or secrets storage format is intended to change. Development and CI configuration may change, but must not require access to developer secrets or disable certificate verification.

## Failure handling

A migration, dependency, lint, formatting, build or test failure remains visible and fails the relevant command or CI gate. Do not suppress errors, loosen credential or TLS checks, or claim equivalence based solely on a successful install. Surface incompatible tooling or a material coverage gap for a decision before removing its existing protection.

## Capabilities

No capability is intended to be added, modified or deleted. Preserve the existing browser login/session, isolated provider and encrypted local secret-storage CLI capabilities. If the migration reveals a conflict with one of them, resolve it before build rather than changing the capability record during design.

## Verification

Record a baseline and compare actual commands, file inclusion and check coverage. Verify clean installation and lockfile consistency, root checks and formatting/linting, TypeScript 7 and Svelte component diagnostics, unit tests, browser tests, production build, the isolated provider integration, nested CLI checks and required Python/security checks. Verify hooks and CI invoke the intended commands and preserve failure signalling. Test observable behaviour through public interfaces; document any unavailable environment or unsupported feature without claiming it passed.
