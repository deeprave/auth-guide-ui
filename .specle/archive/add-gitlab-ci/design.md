# Design

## Overview

Add `.gitlab-ci.yml` using GitLab-maintained templates for Secret Detection, Dependency Scanning, and SAST, together with explicit Node quality jobs. The pipeline remains concerned with verification only: it neither deploys nor accesses ignored local private state.

## Architecture

```text
Merge request or main update
  ├── GitLab Secret Detection template
  ├── GitLab Dependency Scanning template
  ├── GitLab SAST template
  └── Node quality jobs
        ├── root npm install → lint → Svelte/TypeScript check → Vitest → production build
        └── tools/secrets-cli npm install → TypeScript check → behavioural tests
```

The root and nested tool remain independent npm projects. Jobs use the Node version compatible with the nested CLI and run their own dependency installation rather than treating the repository as an npm workspace.

## Pipeline design

The configuration will include GitLab’s supported security templates and create explicit jobs for root quality checks and nested CLI checks. It will set `AST_ENABLE_MR_PIPELINES` so GitLab’s scanner-template rules run in merge-request pipelines as well as updates to `main`. The enabled scanner jobs will override the templates’ permissive default so scanner execution failures fail the pipeline. Rules avoid deployment jobs and locally-only Betterleaks.

Native SQLCipher installation is performed in the nested CLI job. If the runner image lacks required compilation support, the job fails clearly; this change will select an image or packages that provide the required toolchain.

## Error handling

Each quality and security job is required. A command or scanner failure fails its job and the pipeline. No job handles, prints, or reconstructs secret values, Keychain state, GPG material, or ignored `private/` content.

## Capability impact

The existing encrypted-local-secret-storage capability is unaffected. This change adds delivery verification infrastructure, not an application capability record.

## Test strategy

Validate the YAML structure through GitLab pipeline creation on the delivery merge request. Locally run the documented root lint, check, test, and build commands plus nested CLI check and test commands. Review the pipeline configuration for absence of deployment and private-state access.
