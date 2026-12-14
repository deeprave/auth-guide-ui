# Estimate: Refactor secrets CLI and integrate local providers

## T-shirt size

L

## Breakdown

- CLI work is implemented and independently reviewed. Preserve the existing store access, recovery and interoperability evidence.
- Remaining work covers provider process selection, setup and teardown, a development CLI entry point, legacy launcher cleanup, integration fixtures and documentation.
- Key risks are auth-guide startup prerequisites, isolation across profiles and safely handling developer state created by the previous launcher.

## Confidence

Medium. The shared backend and CLI already interoperate. The real-provider acceptance checks still need to demonstrate that both profiles can use the new launcher through their public interfaces.

## Recommendation

Use the reviewed CLI as the baseline. Implement the provider integration next, then verify and review the expanded change as one unit.
