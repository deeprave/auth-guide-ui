import json
import smtplib
import socket
import ssl
import subprocess
import sys
import time
from email.message import EmailMessage

import pytest


@pytest.fixture
def receiver(tmp_path):
    cert = tmp_path / "cert.pem"
    key = tmp_path / "key.pem"
    subprocess.run(
        [
            "openssl",
            "req",
            "-x509",
            "-newkey",
            "rsa:2048",
            "-nodes",
            "-keyout",
            str(key),
            "-out",
            str(cert),
            "-days",
            "1",
            "-subj",
            "/CN=localhost",
            "-addext",
            "subjectAltName=DNS:localhost",
        ],
        check=True,
        capture_output=True,
    )
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    outbox = tmp_path / "outbox"
    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "local_smtp_receiver",
            "serve",
            "--outbox",
            str(outbox),
            "--port",
            str(port),
            "--cert",
            str(cert),
            "--key",
            str(key),
            "--reject",
            "reject@example.test",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    try:
        for _ in range(100):
            if process.poll() is not None:
                pytest.fail(process.stderr.read().decode())
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=0.1):
                    break
            except OSError:
                time.sleep(0.05)
        else:
            pytest.fail("receiver did not start")
        yield port, cert, outbox
    finally:
        process.terminate()
        process.wait(timeout=5)


def outcomes(outbox, recipient):
    result = subprocess.run(
        [sys.executable, "-m", "local_smtp_receiver", "list", "--outbox", str(outbox), "--recipient", recipient],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(result.stdout)


def send(port, cert, recipients):
    message = EmailMessage()
    message["From"] = "sender@example.test"
    message["To"] = ", ".join(recipients)
    message["Subject"] = "Test"
    message.set_content("Hello")
    with smtplib.SMTP("localhost", port, timeout=3) as client:
        client.starttls(context=ssl.create_default_context(cafile=str(cert)))
        return client.send_message(message, to_addrs=recipients)


def test_accept_and_reject_are_recorded_for_each_recipient(receiver):
    port, cert, outbox = receiver
    assert send(port, cert, ["ok@example.test"]) == {}
    with pytest.raises(smtplib.SMTPDataError) as rejected:
        send(port, cert, ["ok@example.test", "reject@example.test"])
    assert rejected.value.smtp_code == 550
    good = outcomes(outbox, "ok@example.test")
    bad = outcomes(outbox, "reject@example.test")
    assert sorted(x["outcome"] for x in good) == ["accepted", "rejected"]
    assert len(bad) == 1 and bad[0]["status_code"] == 550
    assert "Hello" in open(bad[0]["message_path"], encoding="utf-8").read()
    assert not outcomes(outbox, "other@example.test")


def test_repeated_attempts_and_scoped_cleanup(receiver):
    port, cert, outbox = receiver
    for _ in range(2):
        send(port, cert, ["first@example.test"])
    send(port, cert, ["second@example.test"])
    assert len(outcomes(outbox, "first@example.test")) == 2
    subprocess.run(
        [
            sys.executable,
            "-m",
            "local_smtp_receiver",
            "clear",
            "--outbox",
            str(outbox),
            "--recipient",
            "first@example.test",
        ],
        check=True,
    )
    assert outcomes(outbox, "first@example.test") == []
    assert len(outcomes(outbox, "second@example.test")) == 1


def test_partial_write_failure_does_not_publish_acceptance(receiver):
    import hashlib

    port, cert, outbox = receiver
    recipient = "blocked@example.test"
    folder = outbox / "recipients" / hashlib.sha256(recipient.encode()).hexdigest()
    folder.parent.mkdir(parents=True)
    folder.write_text("blocks directory creation")
    with pytest.raises(smtplib.SMTPDataError) as error:
        send(port, cert, ["good@example.test", recipient])
    assert error.value.smtp_code == 451
    assert outcomes(outbox, "good@example.test") == []
    folder.unlink()
    assert outcomes(outbox, recipient) == []


def test_concurrent_delivery_to_same_recipient_preserves_each_attempt(receiver):
    from concurrent.futures import ThreadPoolExecutor

    port, cert, outbox = receiver
    with ThreadPoolExecutor(max_workers=5) as executor:
        results = list(executor.map(lambda _: send(port, cert, ["parallel@example.test"]), range(5)))
    assert results == [{}] * 5
    assert len(outcomes(outbox, "parallel@example.test")) == 5


def test_tls_is_required_and_untrusted_certificate_is_rejected(receiver):
    port, _, outbox = receiver
    with smtplib.SMTP("localhost", port, timeout=3) as client:
        code, _ = client.mail("sender@example.test")
        assert code == 530
    with smtplib.SMTP("localhost", port, timeout=3) as client:
        with pytest.raises(ssl.SSLCertVerificationError):
            client.starttls(context=ssl.create_default_context())
    assert outcomes(outbox, "first@example.test") == []


def test_managed_receiver_can_start_check_and_stop(tmp_path):
    cert = tmp_path / "cert.pem"
    key = tmp_path / "key.pem"
    subprocess.run(
        [
            "openssl",
            "req",
            "-x509",
            "-newkey",
            "rsa:2048",
            "-nodes",
            "-keyout",
            str(key),
            "-out",
            str(cert),
            "-days",
            "1",
            "-subj",
            "/CN=localhost",
            "-addext",
            "subjectAltName=DNS:localhost",
        ],
        check=True,
        capture_output=True,
    )
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    base = [sys.executable, "-m", "local_smtp_receiver"]
    state = tmp_path / "state"
    try:
        subprocess.run(
            base
            + [
                "start",
                "--state",
                str(state),
                "--outbox",
                str(tmp_path / "outbox"),
                "--port",
                str(port),
                "--cert",
                str(cert),
                "--key",
                str(key),
            ],
            check=True,
            capture_output=True,
        )
        result = subprocess.run(base + ["status", "--state", str(state)], capture_output=True, text=True)
        assert result.returncode == 0
        assert send(port, cert, ["ok@example.test"]) == {}
    finally:
        subprocess.run(base + ["stop", "--state", str(state)], capture_output=True)
    assert subprocess.run(base + ["status", "--state", str(state)], capture_output=True).returncode != 0


def test_managed_start_rejects_occupied_port_without_stopping_other_service(tmp_path):
    cert, key = tmp_path / "cert.pem", tmp_path / "key.pem"
    subprocess.run(
        [
            "openssl",
            "req",
            "-x509",
            "-newkey",
            "rsa:2048",
            "-nodes",
            "-keyout",
            str(key),
            "-out",
            str(cert),
            "-days",
            "1",
            "-subj",
            "/CN=localhost",
        ],
        check=True,
        capture_output=True,
    )
    state = tmp_path / "state"
    with socket.socket() as occupied:
        occupied.bind(("127.0.0.1", 0))
        occupied.listen()
        port = occupied.getsockname()[1]
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "local_smtp_receiver",
                "start",
                "--state",
                str(state),
                "--outbox",
                str(tmp_path / "outbox"),
                "--port",
                str(port),
                "--cert",
                str(cert),
                "--key",
                str(key),
            ],
            capture_output=True,
        )
        assert result.returncode != 0
        assert not state.exists()
        with socket.create_connection(("127.0.0.1", port), timeout=1):
            pass


def test_stopping_one_managed_receiver_preserves_another(receiver, tmp_path):
    dev_port, cert, dev_outbox = receiver
    # The independent managed receiver uses its own private state and outbox.
    key = cert.parent / "key.pem"
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        test_port = sock.getsockname()[1]
    base = [sys.executable, "-m", "local_smtp_receiver"]
    state = tmp_path / "test-state"
    subprocess.run(
        base
        + [
            "start",
            "--state",
            str(state),
            "--outbox",
            str(tmp_path / "test-outbox"),
            "--port",
            str(test_port),
            "--cert",
            str(cert),
            "--key",
            str(key),
        ],
        check=True,
        capture_output=True,
    )
    try:
        send(dev_port, cert, ["dev@example.test"])
        send(test_port, cert, ["test@example.test"])
    finally:
        subprocess.run(base + ["stop", "--state", str(state)], check=True, capture_output=True)
    send(dev_port, cert, ["dev@example.test"])
    assert len(outcomes(dev_outbox, "dev@example.test")) == 2
    assert len(outcomes(tmp_path / "test-outbox", "test@example.test")) == 1


def test_state_write_failure_cleans_up_and_allows_retry(receiver, tmp_path):
    import os
    import resource
    import signal

    dev_port, cert, _ = receiver
    key = cert.parent / "key.pem"
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        test_port = sock.getsockname()[1]
    state = tmp_path / "failed-state"
    outbox = tmp_path / "failed-start-outbox"
    base = [sys.executable, "-m", "local_smtp_receiver"]
    command = base + [
        "start",
        "--state",
        str(state),
        "--outbox",
        str(outbox),
        "--port",
        str(test_port),
        "--cert",
        str(cert),
        "--key",
        str(key),
    ]

    def fail_file_writes():
        resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
        signal.signal(signal.SIGXFSZ, signal.SIG_IGN)

    def owned_children():
        processes = subprocess.run(["ps", "-ww", "-ax", "-o", "pid=", "-o", "command="], capture_output=True, text=True)
        return [
            int(line.strip().split(None, 1)[0])
            for line in processes.stdout.splitlines()
            if "local_smtp_receiver serve" in line and str(outbox) in line
        ]

    try:
        failed = subprocess.run(command, preexec_fn=fail_file_writes, capture_output=True, timeout=10)
        assert failed.returncode != 0
        assert not state.exists()
        assert owned_children() == []
        subprocess.run(command, check=True, capture_output=True, timeout=10)
        assert send(test_port, cert, ["retry@example.test"]) == {}
        subprocess.run(base + ["stop", "--state", str(state)], check=True, capture_output=True, timeout=10)
        assert send(dev_port, cert, ["dev@example.test"]) == {}
    finally:
        # Remove only a uniquely identified child if the regression leaves it behind.
        for pid in owned_children():
            try:
                os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
