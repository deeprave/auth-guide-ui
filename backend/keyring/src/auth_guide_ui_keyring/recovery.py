"""Recovery of the SQLCipher key from the project-private GPG envelope."""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

from .store import StoreError

_KEY_PATTERN = re.compile(r"^[0-9a-f]{64}$", re.IGNORECASE)
_RECOVERY_TIMEOUT_SECONDS = 300


def recover_database_key(envelope: Path) -> str:
    """Recover the store key without exposing it to callers or diagnostics."""
    try:
        encrypted_key = envelope.read_text(encoding="utf-8")
        result = subprocess.run(
            ["gpg", "--batch", "--decrypt"],
            capture_output=True,
            check=False,
            input=encrypted_key,
            text=True,
            timeout=_RECOVERY_TIMEOUT_SECONDS,
        )
    except (OSError, UnicodeError, subprocess.TimeoutExpired):
        raise StoreError("Local secrets recovery is unavailable.") from None

    key = result.stdout.strip()
    if result.returncode != 0 or not _KEY_PATTERN.fullmatch(key):
        raise StoreError("Local secrets recovery is unavailable.")
    return key
