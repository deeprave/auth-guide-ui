# Use the shared test secrets store

Local provider functionality tests use the existing shared secrets store and the `ui-test` namespace. CI provisions its own store, GPG identity and pinned auth-guide installation. The test profile remains separate from `ui-dev`, and token comparison failures do not expose credentials.
