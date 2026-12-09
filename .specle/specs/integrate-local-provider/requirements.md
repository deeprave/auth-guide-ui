# Requirements

## Requirement: local-provider backend selection

Every auth-guide command launched for `ui-dev` or `ui-test` SHALL explicitly select the custom keyring backend and repository-owned private state. This includes certificate initialisation, provider initialisation, normal lifecycle operations, and detached server processes.

#### Scenarios

- **Given** the `ui-test` provider is bootstrapped or started, **when** auth-guide requests a provider secret, **then** it reads or writes through the custom backend rather than the platform keyring.
- **Given** a provider command runs outside the local-provider controller, **when** no local backend selection is supplied, **then** auth-guide retains its default keyring behaviour.
- **Given** either local provider is selected, **when** its process starts, **then** it uses only its own namespace and configuration directory.

## Requirement: direct provider secret management

The local-provider controller SHALL manage operator tokens, database keys, TLS private keys, and fixture credentials through the shared secrets CLI record interface. It SHALL not import or call Keytar and SHALL not copy secret values through a platform keyring.

#### Scenarios

- **Given** a provider bootstrap returns an operator token, **when** the controller records it, **then** later controller operations can retrieve it from the shared encrypted store.
- **Given** a test-provider reset, **when** obsolete provider secrets are retired, **then** only the matching `ui-test` records are removed and `ui-dev` records remain available.
- **Given** provider secret recovery material is unavailable, **when** an operation needs it, **then** the controller fails with non-secret recovery guidance.

## Requirement: preserved isolation and reproducibility

The integration SHALL preserve the observable local-provider guarantees: `ui-test` is resettable, fixture-backed, and localhost-bound; `ui-dev` remains independently usable for development and dataset transfer; neither may use the default auth-guide namespace or production files.

#### Scenarios

- **Given** the test workflow runs, **when** it resets `ui-test`, **then** the provider is rebuilt with the expected fixtures without changing `ui-dev` state.
- **Given** a developer configures a development listen override, **when** `ui-dev` starts, **then** it can use that override while `ui-test` ignores it.
- **Given** an authorised machine has the replicated private state, **when** it starts either local provider, **then** it can use the shared store without a platform credential prompt.

## Requirement: public workflow verification

The project SHALL verify the integration through public provider and auth-guide behaviour, including backend selection, encrypted credential availability, server start, authenticated request handling, and test-provider isolation. Tests SHALL avoid implementation-detail coupling and shall not depend on production state.
