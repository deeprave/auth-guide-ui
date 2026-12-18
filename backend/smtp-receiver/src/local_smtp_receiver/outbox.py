import hashlib
import json
from pathlib import Path


def recipient_key(recipient: str) -> str:
    return hashlib.sha256(recipient.encode("utf-8")).hexdigest()


def list_outcomes(root: Path, recipient: str) -> list[dict]:
    folder = root / "recipients" / recipient_key(recipient)
    if not folder.exists():
        return []
    results = []
    for entry in sorted(folder.iterdir()):
        if not entry.is_dir() or not (root / "commits" / entry.name).is_file():
            continue
        outcome = json.loads((entry / "outcome.json").read_text(encoding="utf-8"))
        if outcome["recipient"] == recipient:
            results.append({**outcome, "message_path": str(entry / "message.eml")})
    return results


def record(root: Path, recipients: list[str], message: bytes, status_code: int, response: str) -> None:
    import os
    import shutil
    import uuid

    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    commits = root / "commits"
    commits.mkdir(mode=0o700, exist_ok=True)
    transaction = uuid.uuid4().hex
    created = []
    marker = commits / transaction
    try:
        for recipient in dict.fromkeys(recipients):
            folder = root / "recipients" / recipient_key(recipient)
            folder.mkdir(parents=True, exist_ok=True, mode=0o700)
            entry = folder / transaction
            staging = folder / f".{transaction}.tmp"
            staging.mkdir(mode=0o700)
            created.append(staging)
            (staging / "message.eml").write_bytes(message)
            (staging / "outcome.json").write_text(
                json.dumps(
                    {
                        "recipient": recipient,
                        "outcome": "accepted" if status_code < 400 else "rejected",
                        "status_code": status_code,
                        "response": response,
                    }
                ),
                encoding="utf-8",
            )
            staging.rename(entry)
            created[-1] = entry
        fd = os.open(marker, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        os.close(fd)
    except OSError:
        for entry in created:
            shutil.rmtree(entry, ignore_errors=True)
        raise
