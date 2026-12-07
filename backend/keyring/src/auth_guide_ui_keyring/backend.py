"""Standard-library keyring integration for encrypted local provider secrets."""

from __future__ import annotations

from collections.abc import Callable
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from keyring.backend import KeyringBackend
from keyring.errors import KeyringError, PasswordDeleteError

from .recovery import recover_database_key
from .store import SecretStore, StoreError

_RECOVERY_HINT = (
    "Local encrypted secrets are unavailable. Check the database and GPG envelope "
    "in backend/private/ and confirm that the envelope can be decrypted."
)


class SqlCipherKeyring(KeyringBackend):
    """Persist local provider secrets through the encrypted SQLCipher store."""

    priority = 1

    def __init__(
        self,
        database_path: Path | None = None,
        key_resolver: Callable[[], str] | None = None,
    ) -> None:
        self._database_path = database_path
        self._key_resolver = key_resolver

    def get_password(self, service: str, username: str) -> str | None:
        with self._open_store() as store:
            return store.get(service, username)

    def set_password(self, service: str, username: str, password: str) -> None:
        with self._open_store() as store:
            store.set(service, username, password)

    def delete_password(self, service: str, username: str) -> None:
        with self._open_store() as store:
            if not store.delete(service, username):
                raise PasswordDeleteError("No password is stored for this service and username.")

    @contextmanager
    def _open_store(self) -> Iterator[SecretStore]:
        try:
            database = self._database_path or self._private_directory() / "secrets.sqlite3"
            private_directory = database.parent.resolve()
            database = self._contained_path(private_directory, database)
            if self._key_resolver is None:
                envelope = self._contained_path(private_directory, private_directory / "secrets-key.gpg")
                key = recover_database_key(envelope)
            else:
                key = self._key_resolver()
            with SecretStore.open(database, key) as store:
                yield store
        except (OSError, RuntimeError):
            raise KeyringError(_RECOVERY_HINT) from None

    @staticmethod
    def _contained_path(directory: Path, target: Path) -> Path:
        resolved = target.resolve()
        if not resolved.is_relative_to(directory):
            raise StoreError("Local secret file is outside the private directory.")
        return resolved

    @staticmethod
    def _private_directory() -> Path:
        for directory in Path(__file__).resolve().parents:
            if (directory / ".git").exists():
                private_directory = directory / "backend" / "private"
                if private_directory.resolve() != private_directory:
                    raise StoreError("The local private directory is redirected.")
                return private_directory
        raise StoreError("The local keyring package is not within a repository checkout.")
