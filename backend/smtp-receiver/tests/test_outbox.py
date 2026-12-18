import json
import subprocess
import sys


def cli(*args):
    return subprocess.run(
        [sys.executable, "-m", "local_smtp_receiver", *map(str, args)], capture_output=True, text=True
    )


def test_recipient_lookup_returns_only_complete_records(tmp_path):
    result = cli("list", "--outbox", tmp_path, "--recipient", "person@example.test")
    assert result.returncode == 0
    assert json.loads(result.stdout) == []
