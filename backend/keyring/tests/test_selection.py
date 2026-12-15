import os
import shutil
import stat
import subprocess
import sys
from pathlib import Path

import pytest

from auth_guide_ui_keyring.store import SecretStore

PROJECT_DIRECTORY = Path(__file__).resolve().parents[1]
BACKEND = "auth_guide_ui_keyring.backend.SqlCipherKeyring"


@pytest.fixture(scope="session")
def locked_requirements(tmp_path_factory: pytest.TempPathFactory) -> Path:
    requirements = tmp_path_factory.mktemp("keyring-lock") / "requirements.txt"
    result = subprocess.run(
        [
            "uv",
            "export",
            "--locked",
            "--no-dev",
            "--no-emit-project",
            "--no-hashes",
            "--output-file",
            str(requirements),
        ],
        cwd=PROJECT_DIRECTORY,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    return requirements


@pytest.mark.parametrize("outside_target", [None, "secrets.sqlite3", "secrets-key.gpg"])
def test_editable_consumer_accesses_only_its_private_store(
    tmp_path: Path,
    outside_target: str | None,
    locked_requirements: Path,
) -> None:
    repository = tmp_path / "repository"
    package = repository / "backend" / "keyring"
    private_directory = repository / "backend" / "private"
    consumer = tmp_path / "consumer"
    consumer.mkdir()
    key = "a" * 64
    (repository / ".git").mkdir(parents=True)
    shutil.copytree(PROJECT_DIRECTORY / "src", package / "src", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copy2(PROJECT_DIRECTORY / "pyproject.toml", package)
    private_directory.mkdir()
    (private_directory / "secrets-key.gpg").write_text("test envelope", encoding="utf-8")
    with SecretStore.create(private_directory / "secrets.sqlite3", key) as store:
        store.set("ui-test", "database-key", "resolved-value")
    if outside_target:
        source = private_directory / outside_target
        target = tmp_path / outside_target
        source.rename(target)
        source.symlink_to(target)

    executable = tmp_path / "bin" / "gpg"
    executable.parent.mkdir()
    executable.write_text(f"#!/bin/sh\nprintf '%s\\n' '{key}'\n", encoding="utf-8")
    executable.chmod(executable.stat().st_mode | stat.S_IXUSR)
    environment = os.environ | {
        "PATH": f"{executable.parent}{os.pathsep}{os.environ['PATH']}",
        "XDG_CONFIG_HOME": str(tmp_path / "config"),
    }
    environment.pop("PYTHONPATH", None)
    environment.pop("PYTHON_KEYRING_BACKEND", None)
    command = [
        "uv",
        "run",
        "--no-project",
        "--python",
        sys.executable,
        "--with-requirements",
        str(locked_requirements),
        "--with-editable",
        str(package),
        "python",
        "-c",
    ]

    if outside_target is None:
        control = subprocess.run(
            [*command, "import keyring; print(type(keyring.get_keyring()).__name__)"],
            capture_output=True,
            check=False,
            cwd=consumer,
            env=environment,
            text=True,
            timeout=60,
        )
        assert control.returncode == 0, control.stderr
        assert control.stdout.strip() != "SqlCipherKeyring"

    result = subprocess.run(
        [
            *command,
            "import keyring; print(keyring.get_password('ui-test', 'database-key'))",
        ],
        capture_output=True,
        check=False,
        cwd=consumer,
        env=environment | {"PYTHON_KEYRING_BACKEND": BACKEND},
        text=True,
        timeout=60,
    )

    if outside_target:
        assert result.returncode != 0
        assert "Local encrypted secrets are unavailable" in result.stderr
        assert result.stdout == ""
    else:
        assert result.returncode == 0, result.stderr
        assert result.stdout == "resolved-value\n"
