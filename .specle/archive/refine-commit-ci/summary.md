# Summary: Refine CI routing

## Summary

The GitLab CI pipeline now avoids repeating normal Node checks for Specle-only finalisation commits.

## Outcome

Code and configuration changes retain the full quality and production-build pipeline, while commits containing only `.specle/` content receive a lightweight child pipeline.

## What changed

The parent pipeline generates a child configuration from the complete changed-file set. Security scanning remains in the parent pipeline.

## Key decisions and limits

Generated child pipelines explicitly allow merge-request execution. Routing is locally linted and trial-run rather than covered by formal CI-routing tests.
