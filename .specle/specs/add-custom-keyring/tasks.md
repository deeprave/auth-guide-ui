# Tasks: Add custom SQLCipher keyring backend

- [x] 1. Establish the isolated Python backend package.
  - [x] 1.1 Add `backend/keyring/` project metadata, locked dependencies, and package-level check/test commands without changing the adjacent auth-guide project.
  - [x] 1.2 Verify public keyring reads and updates against an isolated SQLCipher fixture produced by the existing Node store.
  - [x] 1.3 Implement the minimum store adapter needed for the compatibility test, including key validation and safe connection closure.

- [x] 2. Implement the public keyring contract through tests first.
  - [x] 2.1 Add public-interface tests for set, get, missing values, delete, and service/account isolation against an isolated encrypted store.
  - [x] 2.2 Implement `SqlCipherKeyring` and atomic record operations using the established environment/key mapping and bounded SQLite contention handling.

- [x] 3. Add protected recovery behaviour through tests first.
  - [x] 3.1 Exercise recovery through public keyring calls. Verify the envelope at the GPG stub and check that missing, invalid, undecryptable, and timed-out recovery preserve existing records and produce safe errors.
  - [x] 3.2 Point the default keyring at `backend/private/`, add an anchored ignore rule, and verify both secret file targets stay inside that directory.
  - [x] 3.3 Disable creation for operational database opens and add a safe recovery hint to public errors.
  - [x] 3.4 Set a 300-second GPG subprocess timeout and translate expiry to the existing safe recovery error.

- [x] 4. Demonstrate standard local backend selection through tests first.
  - [x] 4.1 Verify selection through `PYTHON_KEYRING_BACKEND` in an isolated consumer process and clear the selector in the control invocation.
  - [x] 4.2 Configure package discovery for an explicit editable `uv run` layer without global keyring configuration, dotenv files, or provider-controller changes.
  - [x] 4.3 Resolve a known value from an isolated consumer using `uv run --with-editable`, with dependency constraints derived from the checked-in lock.

- [x] 5. Complete quality integration and documentation.
  - [x] 5.1 Add the backend package's public quality and test commands to the established local and GitLab quality paths.
  - [x] 5.2 Document the new backend storage path and the transition from the existing CLI location.
  - [x] 5.3 Rerun root and package quality gates with the revised behavioural coverage.
