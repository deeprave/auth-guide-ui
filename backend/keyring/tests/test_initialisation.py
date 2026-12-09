from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from subprocess import CompletedProcess
from threading import Barrier
from time import sleep

import keyring
import pytest
from keyring.errors import KeyringError

from auth_guide_ui_keyring import recovery
from auth_guide_ui_keyring.backend import SqlCipherKeyring

RECIPIENT = "A" * 40
ENVELOPE = "test recovery envelope"


class GpgDouble:
    def __init__(self) -> None:
        self.key: str | None = None
        self.encryptions = 0
        self.fail_encryption = False
        self.decryption_failure: str | None = None

    def run(self, command: list[str], *, input: str, **_: object) -> CompletedProcess[str]:
        if "--encrypt" in command:
            assert command[command.index("--recipient") + 1] == RECIPIENT
            self.encryptions += 1
            sleep(0.02)
            if self.fail_encryption:
                return CompletedProcess(command, 1, "", "private GPG diagnostic")
            assert len(bytes.fromhex(input)) == 32
            assert input not in command
            self.key = input
            return CompletedProcess(command, 0, ENVELOPE, "")
        assert input == ENVELOPE
        assert self.key is not None
        if self.decryption_failure == "unavailable":
            return CompletedProcess(command, 1, "", "private GPG diagnostic")
        if self.decryption_failure == "mismatch":
            return CompletedProcess(command, 0, ("b" if self.key[0] == "a" else "a") + self.key[1:], "")
        return CompletedProcess(command, 0, self.key, "")


@pytest.fixture
def local_keyring(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[Path, GpgDouble]]:
    gpg = GpgDouble()
    monkeypatch.setattr(recovery.subprocess, "run", gpg.run)
    monkeypatch.setenv("AUTH_GUIDE_UI_GPG_RECIPIENT", RECIPIENT)
    private = tmp_path / "private"
    original = keyring.get_keyring()
    keyring.set_keyring(SqlCipherKeyring(private / "secrets.sqlite3"))
    try:
        yield private, gpg
    finally:
        keyring.set_keyring(original)


def test_first_write_creates_encrypted_store(local_keyring: tuple[Path, GpgDouble]) -> None:
    private, gpg = local_keyring
    assert keyring.get_password("ui-test", "cert-key") is None
    assert not private.exists()

    keyring.set_password("ui-test", "cert-key", "first-secret")

    assert keyring.get_password("ui-test", "cert-key") == "first-secret"
    assert (private / "secrets-key.gpg").read_text() == ENVELOPE
    database = (private / "secrets.sqlite3").read_bytes()
    assert not database.startswith(b"SQLite format 3")
    assert b"first-secret" not in database
    assert gpg.encryptions == 1


def test_first_write_reuses_existing_envelope(
    local_keyring: tuple[Path, GpgDouble], monkeypatch: pytest.MonkeyPatch
) -> None:
    private, gpg = local_keyring
    monkeypatch.delenv("AUTH_GUIDE_UI_GPG_RECIPIENT")
    private.mkdir()
    gpg.key = "c" * 64
    envelope = private / "secrets-key.gpg"
    envelope.write_text(ENVELOPE)

    keyring.set_password("ui-test", "cert-key", "recovered")

    assert keyring.get_password("ui-test", "cert-key") == "recovered"
    assert envelope.read_text() == ENVELOPE
    assert gpg.encryptions == 0


def test_failed_envelope_creation_can_be_retried(local_keyring: tuple[Path, GpgDouble]) -> None:
    private, gpg = local_keyring
    gpg.fail_encryption = True
    with pytest.raises(KeyringError, match="Local encrypted secrets are unavailable") as error:
        keyring.set_password("ui-test", "cert-key", "first-secret")
    assert "private GPG diagnostic" not in str(error.value)
    assert not (private / "secrets.sqlite3").exists()
    assert not (private / "secrets-key.gpg").exists()

    gpg.fail_encryption = False
    keyring.set_password("ui-test", "cert-key", "retry-secret")
    assert keyring.get_password("ui-test", "cert-key") == "retry-secret"


@pytest.mark.parametrize("failure", ["unavailable", "mismatch"])
def test_first_write_rejects_unrecoverable_envelope(
    local_keyring: tuple[Path, GpgDouble], failure: str
) -> None:
    private, gpg = local_keyring
    gpg.decryption_failure = failure

    with pytest.raises(KeyringError, match="Local encrypted secrets are unavailable") as error:
        keyring.set_password("ui-test", "cert-key", "first-secret")

    assert gpg.encryptions == 1
    assert "private GPG diagnostic" not in str(error.value)
    assert not (private / "secrets.sqlite3").exists()
    assert not (private / "secrets-key.gpg").exists()

    gpg.decryption_failure = None
    keyring.set_password("ui-test", "cert-key", "retry-secret")
    assert keyring.get_password("ui-test", "cert-key") == "retry-secret"


def test_concurrent_first_writes_share_one_store(local_keyring: tuple[Path, GpgDouble]) -> None:
    _, gpg = local_keyring
    start = Barrier(2)

    def write(username: str) -> None:
        start.wait(timeout=5)
        keyring.set_password("ui-test", username, username)

    with ThreadPoolExecutor(max_workers=2) as workers:
        writes = [workers.submit(write, name) for name in ("cert-key", "signing-key")]
        for task in writes:
            task.result(timeout=5)

    assert keyring.get_password("ui-test", "cert-key") == "cert-key"
    assert keyring.get_password("ui-test", "signing-key") == "signing-key"
    assert gpg.encryptions == 1
