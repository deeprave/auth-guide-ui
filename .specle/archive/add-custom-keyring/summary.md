# Summary: Add custom SQLCipher keyring backend

## Outcome

Local auth-guide processes can select the Python backend and store secrets by service and username in the Git-ignored `backend/private/` database.

## What changed

The first secret write creates a missing SQLCipher database. A fresh setup generates a database key for the configured GPG recipient and verifies that the encrypted envelope recovers the key before publishing the store. Recovery has a five-minute deadline and reports safe errors.

## Scope

The CLI migration and provider wiring are separate changes. The keyring tests run in the GitLab quality pipeline using real temporary SQLCipher stores and a GPG test double.
