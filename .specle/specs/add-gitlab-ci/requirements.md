# Requirements

## Requirement: shared GitLab quality pipeline

The repository SHALL define a GitLab CI pipeline that runs for merge requests and updates to `main`. It SHALL run the root lint, Svelte/TypeScript check, unit-test, and production-build commands using the project’s existing npm scripts.

The pipeline SHALL also run the nested `tools/secrets-cli` type-check and behavioural-test commands, using that tool’s own npm project.

#### Scenarios

- **Given** a merge request changes application or tool code, **when** GitLab starts its pipeline, **then** linting, type checking, code tests, and the production build report their result on the merge request.
- **Given** a change breaks a required quality command, **when** its CI job runs, **then** the pipeline fails rather than reporting a successful quality gate.

## Requirement: GitLab security scanning

The pipeline SHALL enable GitLab Secret Detection, Dependency Scanning, and SAST using supported GitLab CI configuration. Findings from each scanner SHALL be available to the GitLab project and merge-request security interfaces where the configured GitLab tier supports them.

#### Scenarios

- **Given** a merge request introduces detectable hard-coded secret material, **when** the security pipeline runs, **then** GitLab Secret Detection reports the finding.
- **Given** an installed dependency has a vulnerability known to GitLab’s dependency scanner, **when** the pipeline runs, **then** Dependency Scanning reports it.
- **Given** supported source code is analysed, **when** the pipeline runs, **then** SAST reports detectable security findings.

## Requirement: CI boundaries

The pipeline SHALL not deploy the application, create runtime credentials, or use the project’s ignored private store. It SHALL not make Betterleaks a CI dependency.

#### Scenarios

- **Given** the pipeline executes in GitLab, **when** jobs complete, **then** no deployment or access to local private development material has occurred.
