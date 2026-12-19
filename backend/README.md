# Local provider state

`providers/ui-dev/` and `providers/ui-test/` hold project-controlled auth-guide configuration. The committed TOML files contain only safe loopback settings. Generated databases, lifecycle state, certificate metadata, credentials, and private keys are ignored.

The [SQLCipher keyring backend](keyring/README.md) stores credentials and TLS private material in the ignored `backend/private/` directory. The [secrets CLI](../tools/secrets-cli/README.md) manages records and provides standalone recovery for that store.

The provider wrapper selects the SQLCipher keyring for both profiles. Their account databases and database keys are separate. The default local endpoints are `https://localhost:9443` for `ui-dev` and `https://localhost:9444` for `ui-test`.

Both profiles use the generated `email-templates/email.css` override. Edit the root `palette.json` and run `npm run palette` to update it and the UI together. Restart the provider to reload its cached email assets.
