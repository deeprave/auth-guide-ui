"""Fixed, isolated local receiver profiles and explicit certificate provisioning."""

import argparse
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=("setup", "start", "status", "stop", "list", "clear"))
    parser.add_argument("profile", choices=("ui-dev", "ui-test"))
    parser.add_argument("--recipient")
    parser.add_argument("--reject", action="append", default=[])
    args = parser.parse_args()
    base = Path(
        os.environ.get("AUTH_GUIDE_UI_SMTP_ROOT", Path(__file__).resolve().parents[4] / "backend" / "private" / "smtp")
    )
    root = base / args.profile
    state, outbox = root / "receiver.json", root / "outbox"
    cert, key, ca = root / "localhost.pem", root / "localhost-key.pem", root / "ca.pem"
    os.umask(0o077)
    if args.operation == "setup":
        root.mkdir(parents=True, exist_ok=True, mode=0o700)
        if any((root / name).exists() for name in ("ca.pem", "ca-key.pem", "localhost.pem", "localhost-key.pem")):
            raise SystemExit("Certificate material already exists; retain it or remove the profile explicitly.")

        def openssl(*arguments):
            subprocess.run(["openssl", *arguments], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        with TemporaryDirectory(prefix=".certificate-setup-", dir=root) as temporary:
            stage = Path(temporary)
            openssl(
                "req",
                "-x509",
                "-newkey",
                "rsa:2048",
                "-noenc",
                "-keyout",
                str(stage / "ca-key.pem"),
                "-out",
                str(stage / "ca.pem"),
                "-days",
                "30",
                "-subj",
                "/CN=auth-guide-ui local SMTP CA",
                "-addext",
                "basicConstraints=critical,CA:TRUE",
            )
            request = stage / "localhost.csr"
            extensions = stage / "localhost.ext"
            try:
                openssl(
                    "req",
                    "-new",
                    "-newkey",
                    "rsa:2048",
                    "-noenc",
                    "-keyout",
                    str(stage / "localhost-key.pem"),
                    "-out",
                    str(request),
                    "-subj",
                    "/CN=localhost",
                )
                extensions.write_text("subjectAltName=DNS:localhost\nextendedKeyUsage=serverAuth\n")
                openssl(
                    "x509",
                    "-req",
                    "-in",
                    str(request),
                    "-CA",
                    str(stage / "ca.pem"),
                    "-CAkey",
                    str(stage / "ca-key.pem"),
                    "-CAcreateserial",
                    "-out",
                    str(stage / "localhost.pem"),
                    "-days",
                    "30",
                    "-extfile",
                    str(extensions),
                )
            finally:
                request.unlink(missing_ok=True)
                extensions.unlink(missing_ok=True)
            published = []
            try:
                for name in ("ca.pem", "ca-key.pem", "localhost.pem", "localhost-key.pem"):
                    destination = root / name
                    os.link(stage / name, destination)
                    published.append(destination)
            except OSError:
                for destination in published:
                    destination.unlink(missing_ok=True)
                raise
        print(f"CA created at {ca}. Install its public certificate in system trust explicitly.")
        return
    command = [sys.executable, "-m", "local_smtp_receiver", args.operation]
    if args.operation == "start":
        command += [
            "--state",
            str(state),
            "--outbox",
            str(outbox),
            "--port",
            "1025" if args.profile == "ui-dev" else "1026",
            "--cert",
            str(cert),
            "--key",
            str(key),
        ]
        for recipient in args.reject:
            command += ["--reject", recipient]
    elif args.operation in ("stop", "status"):
        command += ["--state", str(state)]
    else:
        if not args.recipient:
            parser.error("--recipient is required for list and clear")
        command += ["--outbox", str(outbox), "--recipient", args.recipient]
    os.execv(sys.executable, command)


if __name__ == "__main__":
    main()
