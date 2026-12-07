from pathlib import Path

import keyring
import pytest
from keyring.errors import KeyringError, PasswordDeleteError

from auth_guide_ui_keyring.backend import SqlCipherKeyring
from auth_guide_ui_keyring.store import SecretStore


def test_public_keyring_operations_isolate_service_and_username(tmp_path: Path) -> None:
    database_path = tmp_path / "secrets.sqlite3"
    key = "b" * 64
    with SecretStore.create(database_path, key):
        backend = SqlCipherKeyring(database_path=database_path, key_resolver=lambda: key)
        original = keyring.get_keyring()
        keyring.set_keyring(backend)
        try:
            keyring.set_password("ui-test", "database-key", "test-value")
            keyring.set_password("ui-dev", "database-key", "development-value")
            keyring.set_password("ui-test", "signing-key", "signing-value")

            assert keyring.get_password("ui-test", "database-key") == "test-value"
            assert keyring.get_password("ui-dev", "database-key") == "development-value"
            assert keyring.get_password("ui-test", "signing-key") == "signing-value"

            keyring.delete_password("ui-test", "database-key")
            assert keyring.get_password("ui-test", "database-key") is None
            assert keyring.get_password("ui-dev", "database-key") == "development-value"
            assert keyring.get_password("ui-test", "signing-key") == "signing-value"

            with pytest.raises(PasswordDeleteError):
                keyring.delete_password("ui-test", "database-key")
        finally:
            keyring.set_keyring(original)


def test_public_keyring_access_translates_private_store_failures(tmp_path: Path) -> None:
    secret_key = "d" * 64
    backend = SqlCipherKeyring(database_path=tmp_path / "secrets.sqlite3", key_resolver=lambda: secret_key)
    original = keyring.get_keyring()
    keyring.set_keyring(backend)
    try:
        with pytest.raises(KeyringError, match="Local encrypted secrets are unavailable") as error:
            keyring.get_password("ui-test", "database-key")
    finally:
        keyring.set_keyring(original)

    assert secret_key not in str(error.value)
    assert not (tmp_path / "secrets.sqlite3").exists()


def test_public_keyring_access_hides_sqlcipher_failures(tmp_path: Path) -> None:
    database_path = tmp_path / "secrets.sqlite3"
    actual_key = "e" * 64
    supplied_key = "f" * 64
    with SecretStore.create(database_path, actual_key):
        backend = SqlCipherKeyring(database_path=database_path, key_resolver=lambda: supplied_key)
        original = keyring.get_keyring()
        keyring.set_keyring(backend)
        try:
            with pytest.raises(KeyringError, match="Local encrypted secrets are unavailable") as error:
                keyring.get_password("ui-test", "database-key")
        finally:
            keyring.set_keyring(original)

    assert supplied_key not in str(error.value)
