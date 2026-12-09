"""Standard-library keyring integration for encrypted local provider secrets."""

from __future__ import annotations

import os
from collections.abc import Callable
from contextlib import contextmanager
from fcntl import LOCK_EX, flock
from pathlib import Path
from secrets import token_hex
from tempfile import TemporaryDirectory
from typing import Iterator

from keyring.backend import KeyringBackend
from keyring.errors import KeyringError, PasswordDeleteError

from .recovery import encrypt_database_key, recover_database_key
from .store import SecretStore, StoreError

_RECOVERY_HINT = (
    "Local encrypted secrets are unavailable. Check the database and GPG envelope "
    "in backend/private/ and confirm that the envelope can be decrypted. "
    "For a fresh store, set AUTH_GUIDE_UI_GPG_RECIPIENT to the fingerprint of a key you can decrypt with."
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
            return None if store is None else store.get(service, username)

    def set_password(self, service: str, username: str, password: str) -> None:
        try:
            directory, database, envelope = self._store_paths()
            if not database.exists():
                self._write_first_password(directory, service, username, password)
            else:
                with SecretStore.open(database, self._load_key(envelope)) as store:
                    store.set(service, username, password)
        except (OSError, RuntimeError):
            raise KeyringError(_RECOVERY_HINT) from None

    def delete_password(self, service: str, username: str) -> None:
        with self._open_store() as store:
            if store is None or not store.delete(service, username):
                raise PasswordDeleteError("No password is stored for this service and username.")

    @contextmanager
    def _open_store(self) -> Iterator[SecretStore | None]:
        try:
            _, database, envelope = self._store_paths()
            if not database.exists():
                yield None
                return
            with SecretStore.open(database, self._load_key(envelope)) as store:
                yield store
        except (OSError, RuntimeError):
            raise KeyringError(_RECOVERY_HINT) from None

    def _store_paths(self) -> tuple[Path, Path, Path]:
        database = self._database_path or self._private_directory() / "secrets.sqlite3"
        private_directory = database.parent.resolve()
        return (
            private_directory,
            self._contained_path(private_directory, database),
            self._contained_path(private_directory, private_directory / "secrets-key.gpg"),
        )

    def _load_key(self, envelope: Path) -> str:
        return self._key_resolver() if self._key_resolver is not None else recover_database_key(envelope)

    def _write_first_password(
        self, directory: Path, service: str, username: str, password: str
    ) -> None:
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        # Keep this lock file in place so concurrent writers always lock the same inode.
        lock = directory / ".keyring-init.lock"
        with os.fdopen(os.open(lock, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600), "r+b") as stream:
            flock(stream, LOCK_EX)
            _, database, envelope = self._store_paths()
            if database.exists():
                with SecretStore.open(database, self._load_key(envelope)) as store:
                    store.set(service, username, password)
                return

            with TemporaryDirectory(prefix=".keyring-init-", dir=directory) as temporary:
                staging = Path(temporary)
                if envelope.exists() or self._key_resolver is not None:
                    key = self._load_key(envelope)
                else:
                    key = token_hex(32)
                    encrypted_key = encrypt_database_key(os.environ.get("AUTH_GUIDE_UI_GPG_RECIPIENT", ""), key)
                    staged_envelope = staging / "envelope"
                    with staged_envelope.open("w", encoding="utf-8") as output:
                        staged_envelope.chmod(0o600)
                        output.write(encrypted_key)
                        output.flush()
                        os.fsync(output.fileno())
                    if recover_database_key(staged_envelope) != key:
                        raise StoreError("The recovery envelope does not match the generated database key.")
                    os.link(staged_envelope, envelope)
                    self._sync_directory(envelope.parent)

                staged_database = staging / "database"
                with SecretStore.create(staged_database, key) as store:
                    staged_database.chmod(0o600)
                    store.set(service, username, password)
                os.link(staged_database, database)
                self._sync_directory(database.parent)

    @staticmethod
    def _sync_directory(directory: Path) -> None:
        descriptor = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)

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
