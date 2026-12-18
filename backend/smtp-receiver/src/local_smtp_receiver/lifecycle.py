import json
import os
import select
import signal
import subprocess
import sys
import time
import uuid
from pathlib import Path


def _read(state: Path):
    try:
        data = json.loads(state.read_text())
        pid, token = data["pid"], data["token"]
        if not isinstance(pid, int) or pid <= 1 or not isinstance(token, str) or len(token) != 32:
            return None
        result = subprocess.run(["ps", "-ww", "-p", str(pid), "-o", "command="], capture_output=True, text=True)
        if (
            result.returncode
            or "local_smtp_receiver" not in result.stdout
            or f"--instance-token {token}" not in result.stdout
        ):
            return None
        return data
    except (OSError, ValueError, KeyError, TypeError):
        return None


def start(args):
    state = args.state
    state.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    descriptor = os.open(state, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    token = uuid.uuid4().hex
    command = [
        sys.executable,
        "-m",
        "local_smtp_receiver",
        "serve",
        "--outbox",
        str(args.outbox),
        "--port",
        str(args.port),
        "--cert",
        str(args.cert),
        "--key",
        str(args.key),
        "--instance-token",
        token,
    ]
    for address in args.reject:
        command.extend(["--reject", address])
    child = None
    try:
        child = subprocess.Popen(
            command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, start_new_session=True
        )
        target = os.fdopen(descriptor, "w")
        descriptor = -1
        with target:
            json.dump({"pid": child.pid, "token": token, "port": args.port}, target)
        ready, _, _ = select.select([child.stdout], [], [], 5)
        if not ready or child.stdout.readline() != b"READY\n" or child.poll() is not None:
            raise RuntimeError("Receiver failed to become ready")
        child.stdout.close()
        return
    except BaseException:
        if descriptor >= 0:
            os.close(descriptor)
        if child and child.poll() is None:
            child.terminate()
            child.wait(timeout=5)
        state.unlink(missing_ok=True)
        raise


def status(state):
    data = _read(state)
    if data is None:
        raise RuntimeError("Receiver is not running or ownership cannot be verified")
    return data


def stop(state):
    data = status(state)
    os.kill(data["pid"], signal.SIGTERM)
    for _ in range(100):
        if _read(state) is None:
            state.unlink(missing_ok=True)
            return
        time.sleep(0.05)
    raise RuntimeError("Receiver did not stop; state was retained")
