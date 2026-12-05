"""Create and restore local auth-guide logical SQL dataset dumps."""

from __future__ import annotations

import argparse
import base64
import os
from pathlib import Path
from tempfile import mkstemp

import keyring
from sqlcipher3 import dbapi2 as sqlcipher


def quoted_identifier(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def database_key(namespace: str, reference: str) -> bytes:
    encoded = keyring.get_password(namespace, reference)
    if encoded is None:
        raise RuntimeError("Selected provider database key is unavailable. Run restore first.")
    try:
        key = base64.b64decode(encoded, validate=True)
    except ValueError as error:
        raise RuntimeError("Selected provider database key is invalid.") from error
    if len(key) != 32:
        raise RuntimeError("Selected provider database key is invalid.")
    return key


def open_database(path: Path, key: bytes) -> sqlcipher.Connection:
    connection = sqlcipher.connect(path, isolation_level=None)
    connection.set_key(key)
    return connection


def export_dump(database: Path, dump: Path, key: bytes) -> None:
    connection = open_database(database, key)
    try:
        objects = connection.execute(
            """
            SELECT type, name, tbl_name, sql
            FROM sqlite_master
            WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
            ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 WHEN 'trigger' THEN 2 ELSE 3 END, name
            """
        ).fetchall()
        with dump.open("w", encoding="utf-8", newline="\n") as output:
            output.write("PRAGMA foreign_keys=OFF;\nBEGIN TRANSACTION;\n")
            for object_type, name, _table_name, statement in objects:
                if object_type != "table":
                    continue
                output.write(f"{statement};\n")
                rows = connection.execute(f"SELECT * FROM {quoted_identifier(name)}")
                for row in rows:
                    values = ", ".join(
                        connection.execute("SELECT quote(?)", (value,)).fetchone()[0]
                        for value in row
                    )
                    output.write(f"INSERT INTO {quoted_identifier(name)} VALUES({values});\n")
            for object_type, _name, _table_name, statement in objects:
                if object_type != "table":
                    output.write(f"{statement};\n")
            output.write("COMMIT;\n")
    finally:
        connection.close()


def import_dump(database: Path, dump: Path, key: bytes) -> None:
    descriptor, temporary_name = mkstemp(
        prefix=f".{database.stem}-import-", suffix=".sqlite3", dir=database.parent
    )
    os.close(descriptor)
    temporary = Path(temporary_name)
    temporary.unlink()
    try:
        connection = open_database(temporary, key)
        try:
            connection.executescript(dump.read_text(encoding="utf-8"))
        finally:
            connection.close()
        os.replace(temporary, database)
        Path(f"{database}-wal").unlink(missing_ok=True)
        Path(f"{database}-shm").unlink(missing_ok=True)
    finally:
        temporary.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=("export", "import"))
    parser.add_argument("--database", required=True, type=Path)
    parser.add_argument("--dump", required=True, type=Path)
    parser.add_argument("--namespace", required=True)
    parser.add_argument("--key-reference", required=True)
    arguments = parser.parse_args()
    key = database_key(arguments.namespace, arguments.key_reference)
    if arguments.operation == "export":
        export_dump(arguments.database, arguments.dump, key)
    else:
        import_dump(arguments.database, arguments.dump, key)


if __name__ == "__main__":
    main()
