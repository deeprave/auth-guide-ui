import argparse
import asyncio
import json
import os
import shutil
import ssl
import sys
from pathlib import Path

from aiosmtpd.controller import Controller

from .lifecycle import start, status, stop
from .outbox import list_outcomes, recipient_key, record


class Handler:
    def __init__(self, outbox, rejected):
        self.outbox = outbox
        self.rejected = set(rejected)

    async def handle_DATA(self, server, session, envelope):
        rejected = any(recipient in self.rejected for recipient in envelope.rcpt_tos)
        code = 550 if rejected else 250
        response = "Configured recipient rejection" if rejected else "Message captured"
        try:
            record(self.outbox, envelope.rcpt_tos, envelope.original_content, code, response)
        except OSError:
            return "451 Unable to record message"
        return f"{code} {response}"


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    listing = commands.add_parser("list")
    listing.add_argument("--outbox", type=Path, required=True)
    listing.add_argument("--recipient", required=True)
    clear = commands.add_parser("clear")
    clear.add_argument("--outbox", type=Path, required=True)
    clear.add_argument("--recipient", required=True)
    for operation in ("status", "stop"):
        command = commands.add_parser(operation)
        command.add_argument("--state", type=Path, required=True)
    start_parser = commands.add_parser("start")
    start_parser.add_argument("--state", type=Path, required=True)
    serve = commands.add_parser("serve")
    serve.add_argument("--instance-token", default="")
    for command in (serve, start_parser):
        command.add_argument("--outbox", type=Path, required=True)
        command.add_argument("--port", type=int, required=True)
        command.add_argument("--cert", type=Path, required=True)
        command.add_argument("--key", type=Path, required=True)
        command.add_argument("--reject", action="append", default=[])
    args = parser.parse_args()
    if args.command == "start":
        start(args)
        return
    if args.command == "status":
        print(json.dumps(status(args.state)))
        return
    if args.command == "stop":
        stop(args.state)
        return
    if args.command == "list":
        print(json.dumps(list_outcomes(args.outbox, args.recipient)))
        return
    if args.command == "clear":
        shutil.rmtree(args.outbox / "recipients" / recipient_key(args.recipient), ignore_errors=False) if (
            args.outbox / "recipients" / recipient_key(args.recipient)
        ).exists() else None
        return
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(args.cert, args.key)
    controller = Controller(
        Handler(args.outbox, args.reject),
        hostname="127.0.0.1",
        port=args.port,
        tls_context=context,
        require_starttls=True,
    )
    controller.start()
    if args.instance_token:
        print("READY", flush=True)
        sys.stdout.close()
    try:
        asyncio.run(asyncio.Event().wait())
    finally:
        controller.stop()
