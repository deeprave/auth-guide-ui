# Local SMTP receiver

The Python receiver captures mail locally without forwarding it. It requires `uv`, Python 3.12 or newer, and OpenSSL. The two fixed profiles are independent: `ui-dev` listens on loopback port 1025 and `ui-test` on 1026. Each uses its own CA, server certificate, process state and outbox under the ignored `backend/private/smtp/<profile>/` directory.

Create the certificate material once for each profile you need:

```sh
npm run smtp -- setup ui-dev
npm run smtp -- setup ui-test
```

Setup creates a CA valid for 30 days and a server certificate for `localhost`. It does not install trust and refuses to overwrite existing material. The backend requires system trust for SMTP TLS; it does not use certificate environment overrides. Explicitly install only the profile CA public certificate, `backend/private/smtp/<profile>/ca.pem`, into the system trust store. On macOS, import it into the System keychain with Keychain Access and explicitly trust it. On Debian-based systems, copy it with a `.crt` suffix to `/usr/local/share/ca-certificates/` and run `sudo update-ca-certificates`. These operations require system administrator authority. Do not install the private key.

To remove trust, remove that CA from the System keychain on macOS, or remove its `.crt` file from `/usr/local/share/ca-certificates/` and run `sudo update-ca-certificates --fresh` on Debian. Stop the profile before removing its directory to replace expired certificates, then run setup and install the new CA. Keep CA keys and captured mail private; neither belongs in Git.

```sh
npm run smtp -- start ui-dev
npm run smtp -- status ui-dev
npm run smtp -- list ui-dev --recipient person@example.test
npm run smtp -- clear ui-dev --recipient person@example.test
npm run smtp -- stop ui-dev
```

Start `ui-test` with `--reject person@example.test` to record that recipient's message and return SMTP `550 Configured recipient rejection` after DATA. The option may be repeated. The integration suite starts and stops its own test receiver with unique fixture recipients; stop any existing test receiver before running it. It never stops the development receiver. If the selected port is occupied, startup fails rather than stopping the existing service. If an interrupted process leaves a state file, verify the process has stopped before removing that profile's `receiver.json` and restarting.

Each exact UTF-8 SMTP envelope recipient maps to a SHA-256 hexadecimal directory under `outbox/recipients/`. Each attempt has a unique directory containing the original `message.eml` and `outcome.json`, with recipient, outcome, SMTP status code and response. The `list` command returns committed records and their message paths; transaction markers under `outbox/commits/` keep multi-recipient outcomes invisible until every record is ready. Markers are retained for the life of the outbox. Clear only a recipient whose attempts have completed; this does not clear other recipients. Multiple recipients in one SMTP transaction share its single DATA response: any configured rejection rejects all of them.

The recorded result is the response selected by the receiver; a broken connection can prevent the sender receiving it. Auth-guide sends mail asynchronously and its neutral HTTP response does not prove delivery. A timed wait with no outcome cannot prove that an attempt will never be scheduled. For TLS failures, check system trust, the `localhost` certificate and expiry; for startup failures, check the port and profile state. Never paste message bodies, recovery links, private keys or credentials into logs or issue reports.
