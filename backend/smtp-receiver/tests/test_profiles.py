import os
import subprocess
import sys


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
