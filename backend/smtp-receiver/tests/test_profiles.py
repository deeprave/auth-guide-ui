import os
import shutil
import subprocess
import sys

import pytest


def test_profiles_provision_separate_certificates_and_preserve_existing_material(tmp_path):
    env = {**os.environ, "AUTH_GUIDE_UI_SMTP_ROOT": str(tmp_path)}
    command = [sys.executable, "-m", "local_smtp_receiver.profile"]
    for profile in ("ui-dev", "ui-test"):
        subprocess.run(command + ["setup", profile], env=env, check=True, capture_output=True)
    dev_ca = (tmp_path / "ui-dev" / "ca.pem").read_bytes()
    test_ca = (tmp_path / "ui-test" / "ca.pem").read_bytes()
    assert dev_ca != test_ca
    assert subprocess.run(command + ["setup", "ui-test"], env=env, capture_output=True).returncode != 0
    assert (tmp_path / "ui-dev" / "ca.pem").read_bytes() == dev_ca
    assert (tmp_path / "ui-test" / "ca.pem").read_bytes() == test_ca


@pytest.mark.parametrize("failure_step", [1, 2, 3])
def test_failed_setup_can_retry_without_deleting_existing_files(tmp_path, failure_step):
    profiles = tmp_path / "profiles"
    dev = profiles / "ui-dev"
    dev.mkdir(parents=True)
    (dev / "ca.pem").write_text("existing development CA")
    test = profiles / "ui-test"
    test.mkdir()
    for name in ("localhost.csr", "localhost.ext", "ca.srl"):
        (test / name).write_text(f"existing {name}")

    fakebin = tmp_path / "bin"
    fakebin.mkdir()
    wrapper = fakebin / "openssl"
    wrapper.write_text("""#!/bin/sh
count=0
if [ -f "$FAIL_COUNT" ]; then count=$(cat "$FAIL_COUNT"); fi
count=$((count + 1))
printf '%s' "$count" > "$FAIL_COUNT"
if [ "$count" = "$FAIL_AT" ]; then
    while [ "$#" -gt 0 ]; do
        case "$1" in
            -out|-keyout) printf partial > "$2"; shift ;;
        esac
        shift
    done
    exit 1
fi
exec "$REAL_OPENSSL" "$@"
""")
    wrapper.chmod(0o700)
    env = {
        **os.environ,
        "AUTH_GUIDE_UI_SMTP_ROOT": str(profiles),
        "PATH": f"{fakebin}{os.pathsep}{os.environ['PATH']}",
        "REAL_OPENSSL": shutil.which("openssl"),
        "FAIL_COUNT": str(tmp_path / "count"),
        "FAIL_AT": str(failure_step),
    }
    command = [sys.executable, "-m", "local_smtp_receiver.profile", "setup", "ui-test"]
    failed = subprocess.run(command, env=env, capture_output=True)
    assert failed.returncode != 0
    for name in ("ca.pem", "ca-key.pem", "localhost.pem", "localhost-key.pem"):
        assert not (test / name).exists()
    for name in ("localhost.csr", "localhost.ext", "ca.srl"):
        assert (test / name).read_text() == f"existing {name}"
    assert (dev / "ca.pem").read_text() == "existing development CA"
    env["FAIL_AT"] = "never"
    subprocess.run(command, env=env, check=True, capture_output=True)
    assert (test / "ca.pem").is_file()
    subprocess.run(
        [env["REAL_OPENSSL"], "verify", "-CAfile", str(test / "ca.pem"), str(test / "localhost.pem")],
        check=True,
        capture_output=True,
    )
    for name in ("localhost.csr", "localhost.ext", "ca.srl"):
        assert (test / name).read_text() == f"existing {name}"
