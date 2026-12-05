# Summary: Local auth-guide providers

## Summary

The project now provides isolated local auth-guide providers for development and real-server UI contract checks.

## Outcome

Developers can run `ui-dev` and `ui-test` without touching default or production auth-guide state, then recover selected provider credentials on an authorised machine.

## What changed

The provider controller manages lifecycle, fixtures, portable secret recovery, local HTTPS contract verification, and disposable test state. Retained development datasets are logical SQL exports protected with GPG encryption at rest.

## Key decisions and limits

The real provider contract remains an explicit local macOS check rather than a Linux CI job. Development datasets are local private state and do not replace a production backup process.
