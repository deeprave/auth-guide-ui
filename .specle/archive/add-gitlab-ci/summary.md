# Summary: GitLab CI pipeline

## Summary

The project now validates merge requests and changes to `main` through GitLab CI.

## Outcome

Changes receive consistent application quality checks, a production build, and required security scanning before merge.

## What changed

The pipeline runs the SvelteKit application's linting, type checks, tests, and production build, as well as the nested secrets CLI's type checks and tests. GitLab SAST, advanced SAST, secret detection, and dependency scanning are required when available.

## Key decisions and limits

CI does not deploy the application or use private development state. Local Betterleaks checking remains a pre-push safeguard rather than a CI job.
