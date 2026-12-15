# Proposed capability changes

## Updated: Isolated local auth-guide providers

Preserve the existing profile isolation, setup and teardown requirements and scenarios. Add the following test harness requirement:

Local application and provider functionality tests SHALL use the existing project secrets database and its GPG envelope with the `ui-test` namespace. The harness SHALL own test profile fixtures and MAY reset the `ui-test` account database and credentials, while preserving `ui-dev` state. In CI, the same tests SHALL use a separately provisioned runner-local secrets store and GPG identity; they SHALL NOT require developer private material.

#### Scenarios

- Given a usable project secrets store, when local provider functionality tests run, then they use the shared store and test-owned `ui-test` provider.
- Given development provider state, when the test harness resets `ui-test`, then `ui-dev` credentials and account database remain unchanged.
- Given an isolated CI runner with its own provisioned store and GPG identity, when the provider functionality tests run, then they do not access a developer's private data.

Source: requirements, design and tasks for `use-shared-test-store`.
