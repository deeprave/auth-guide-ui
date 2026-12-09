# Local SQLCipher keyring backend

`auth-guide-ui-keyring` is the repository-owned Python `keyring` backend for the encrypted local provider-secret store. It maps a keyring service and username to the existing SQLCipher store's environment and key columns.

The backend uses the ignored `backend/private/secrets.sqlite3` database and decrypts `backend/private/secrets-key.gpg` in memory. Both files must resolve inside `backend/private/`.

The first keyring write creates the encrypted database if it is missing. For a fresh store, set `AUTH_GUIDE_UI_GPG_RECIPIENT` to the fingerprint of a GPG key you can encrypt and decrypt with. The backend verifies that the new envelope recovers the database key before publishing either file. If an envelope already exists, the backend uses its key. Before the first write, password lookups return no value. An existing database with an unavailable or unusable envelope requires recovery of that envelope.

The existing secrets CLI and provider tools use root `private/` until the separate CLI migration.

## Explicit process selection

Select the backend only for the process that needs it. From the repository root, an auth-guide command can make the editable package available and select the backend with:

```sh
PYTHON_KEYRING_BACKEND=auth_guide_ui_keyring.backend.SqlCipherKeyring \
	AUTH_GUIDE_UI_GPG_RECIPIENT=YOUR_GPG_FINGERPRINT \
	uv run --project ../auth-guide --with-editable backend/keyring auth-guide …
```

Do not use a dotenv file, shell-profile setting, global keyring configuration, or production auth-guide configuration. Processes without `PYTHON_KEYRING_BACKEND` retain their normal keyring selection.

`integrate-local-provider` will apply this explicit environment to the local-provider controller. This package does not alter provider startup commands itself.

## Development checks

```sh
cd backend/keyring
uv sync --locked
uv run ruff check .
uv run pytest -q
```
