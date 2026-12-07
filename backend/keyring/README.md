# Local SQLCipher keyring backend

`auth-guide-ui-keyring` is the repository-owned Python `keyring` backend for the encrypted local provider-secret store. It maps a keyring service and username to the existing SQLCipher store's environment and key columns.

The backend uses the ignored `backend/private/secrets.sqlite3` database and decrypts `backend/private/secrets-key.gpg` in memory. Both files must resolve inside `backend/private/`. If recovery fails, check that both files are present and the envelope can be decrypted. Opening the store requires an existing database.

The existing secrets CLI and provider tools use root `private/` until the separate CLI migration.

## Explicit process selection

Select the backend only for the process that needs it. From the repository root, an auth-guide command can make the editable package available and select the backend with:

```sh
PYTHON_KEYRING_BACKEND=auth_guide_ui_keyring.backend.SqlCipherKeyring \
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
