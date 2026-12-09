"""SQLCipher access compatible with the existing local secrets store."""

from __future__ import annotations

import re
from contextlib import AbstractContextManager
from datetime import UTC, datetime
from pathlib import Path

import sqlcipher3

_KEY_PATTERN = re.compile(r"^[0-9a-f]{64}$", re.IGNORECASE)
_SCHEMA = """
CREATE TABLE IF NOT EXISTS records (
    environment TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (environment, key)
)
"""


class StoreError(RuntimeError):
    """The encrypted local secret store cannot be used safely."""


class SecretStore(AbstractContextManager["SecretStore"]):
    """One short-lived connection to the repository's encrypted secret store."""

    def __init__(self, connection: sqlcipher3.Connection) -> None:
        self._connection = connection

    @classmethod
    def create(cls, path: Path, key: str) -> "SecretStore":
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        store = cls(cls._connect(path, key))
        try:
            store._connection.execute(_SCHEMA)
            store._connection.commit()
            return store
        except sqlcipher3.Error:
            store.close()
            raise StoreError("Encrypted secrets storage could not be created.") from None
        except BaseException:
            store.close()
            raise

    @classmethod
    def open(cls, path: Path, key: str) -> "SecretStore":
        store = cls(cls._connect(path, key, create=False))
        try:
            record = store._connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'records'"
            ).fetchone()
            if record is None:
                raise StoreError("Secrets storage is invalid. Restore a valid private directory.")
            return store
        except sqlcipher3.Error as error:
            store.close()
            raise StoreError("Encrypted secrets storage could not be opened.") from error
        except BaseException:
            store.close()
            raise

    @staticmethod
    def _connect(path: Path, key: str, *, create: bool = True) -> sqlcipher3.Connection:
        if not _KEY_PATTERN.fullmatch(key):
            raise StoreError("The SQLCipher key must be 32 bytes encoded as hexadecimal.")
        connection = None
        try:
            flags = sqlcipher3.SQLITE_OPEN_READWRITE
            if create:
                flags |= sqlcipher3.SQLITE_OPEN_CREATE
            connection = sqlcipher3.connect(path, flags=flags)
            connection.execute("PRAGMA cipher_compatibility = 4")
            connection.execute(f"PRAGMA key = \"x'{key}'\"")
            connection.execute("PRAGMA busy_timeout = 5000")
            return connection
        except sqlcipher3.Error as error:
            if connection is not None:
                connection.close()
            raise StoreError("Encrypted secrets storage could not be opened.") from error

    def get(self, service: str, username: str) -> str | None:
        try:
            row = self._connection.execute(
                "SELECT value FROM records WHERE environment = ? AND key = ?", (service, username)
            ).fetchone()
            return None if row is None else str(row[0])
        except sqlcipher3.Error as error:
            raise StoreError("Encrypted secrets storage could not be read.") from error

    def set(self, service: str, username: str, password: str) -> None:
        try:
            self._connection.execute(
                """
                INSERT INTO records (environment, key, value, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(environment, key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = excluded.updated_at
                """,
                (service, username, password, datetime.now(UTC).isoformat()),
            )
            self._connection.commit()
        except sqlcipher3.Error as error:
            raise StoreError("Encrypted secrets storage could not be written.") from error

    def delete(self, service: str, username: str) -> bool:
        try:
            cursor = self._connection.execute(
                "DELETE FROM records WHERE environment = ? AND key = ?", (service, username)
            )
            self._connection.commit()
            return cursor.rowcount == 1
        except sqlcipher3.Error as error:
            raise StoreError("Encrypted secrets storage could not be written.") from error

    def close(self) -> None:
        self._connection.close()

    def __exit__(self, *_: object) -> None:
        self.close()
