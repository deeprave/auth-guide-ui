"""Recovery of the SQLCipher key from the project-private GPG envelope."""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

from .store import StoreError

_KEY_PATTERN = re.compile(r"^[0-9a-f]{64}$", re.IGNORECASE)
_FINGERPRINT_PATTERN = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})", re.IGNORECASE)
_RECOVERY_TIMEOUT_SECONDS = 300


def recover_database_key(envelope: Path) -> str:
    """Recover the store key without exposing it to callers or diagnostics."""
    try:
        encrypted_key = envelope.read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        raise StoreError("Local secrets recovery is unavailable.") from None
    key = _run_gpg(["--decrypt"], encrypted_key).strip()
    if not _KEY_PATTERN.fullmatch(key):
        raise StoreError("Local secrets recovery is unavailable.")
    return key


def encrypt_database_key(recipient: str, key: str) -> str:
    """Protect a newly generated key for the configured GPG recipient."""
    if not _FINGERPRINT_PATTERN.fullmatch(recipient):
        raise StoreError("A GPG recipient fingerprint is required to initialise the store.")
    envelope = _run_gpg(["--armor", "--encrypt", "--recipient", recipient], key)
    if not envelope.strip():
        raise StoreError("Local secrets recovery is unavailable.")
    return envelope


def _run_gpg(arguments: list[str], data: str) -> str:
    try:
        result = subprocess.run(
            ["gpg", "--batch", *arguments],
            capture_output=True,
            check=False,
            input=data,
            text=True,
            timeout=_RECOVERY_TIMEOUT_SECONDS,
        )
    except (OSError, UnicodeError, subprocess.TimeoutExpired):
        raise StoreError("Local secrets recovery is unavailable.") from None

    if result.returncode != 0:
        raise StoreError("Local secrets recovery is unavailable.")
    return result.stdout
