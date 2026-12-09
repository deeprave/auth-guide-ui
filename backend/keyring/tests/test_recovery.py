from pathlib import Path
from subprocess import TimeoutExpired
from types import SimpleNamespace

import keyring
import pytest
from keyring.errors import KeyringError

from auth_guide_ui_keyring import recovery
from auth_guide_ui_keyring.backend import SqlCipherKeyring
from auth_guide_ui_keyring.store import SecretStore


def test_backend_opens_existing_store_using_recovered_gpg_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    database_path = tmp_path / "secrets.sqlite3"
    recovered_key = "c" * 64
    with SecretStore.create(database_path, recovered_key) as store:
        store.set("ui-test", "database-key", "existing-value")
    (tmp_path / "secrets-key.gpg").write_text("encrypted test envelope", encoding="utf-8")

    def decrypt(*_args: object, **kwargs: object) -> SimpleNamespace:
        assert kwargs["input"] == "encrypted test envelope"
        return SimpleNamespace(returncode=0, stdout=f"{recovered_key}\n", stderr="")

    monkeypatch.setattr(recovery.subprocess, "run", decrypt)

    original = keyring.get_keyring()
    keyring.set_keyring(SqlCipherKeyring(database_path=database_path))
    try:
        assert keyring.get_password("ui-test", "database-key") == "existing-value"
        keyring.set_password("ui-test", "database-key", "updated-value")
        assert keyring.get_password("ui-test", "database-key") == "updated-value"
    finally:
        keyring.set_keyring(original)


@pytest.mark.parametrize(
    ("envelope", "result"),
    [
        (None, None),
        ("encrypted", SimpleNamespace(returncode=1, stdout="", stderr="decryption failed")),
        ("encrypted", SimpleNamespace(returncode=0, stdout="not-a-key", stderr="")),
        pytest.param(
            "encrypted",
            TimeoutExpired("gpg", 300, output="partial-key", stderr="private-gpg-diagnostic"),
            id="timeout",
        ),
    ],
)
def test_recovery_failure_preserves_existing_store(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    envelope: str | None,
    result: SimpleNamespace | TimeoutExpired | None,
) -> None:
    database = tmp_path / "secrets.sqlite3"
    key = "c" * 64
    with SecretStore.create(database, key) as store:
        store.set("ui-test", "database-key", "existing-value")
    if envelope is not None:
        (tmp_path / "secrets-key.gpg").write_text(envelope, encoding="utf-8")

    def decrypt(*_args: object, **kwargs: object) -> SimpleNamespace:
        if isinstance(result, TimeoutExpired):
            assert kwargs.get("timeout") == 300
            raise result
        assert result is not None, "GPG should not run without an envelope"
        return result

    monkeypatch.setattr(recovery.subprocess, "run", decrypt)

    original = keyring.get_keyring()
    keyring.set_keyring(SqlCipherKeyring(database))
    try:
        with pytest.raises(KeyringError, match="Check the database and GPG envelope") as error:
            keyring.set_password("ui-test", "database-key", "replacement")
        assert "not-a-key" not in str(error.value)
        assert "decryption failed" not in str(error.value)
        assert "partial-key" not in str(error.value)
        assert "private-gpg-diagnostic" not in str(error.value)
        keyring.set_keyring(SqlCipherKeyring(database, lambda: key))
        assert keyring.get_password("ui-test", "database-key") == "existing-value"
    finally:
        keyring.set_keyring(original)
