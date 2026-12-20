"""Content-checked, replace-on-success records for the offline motion pipeline."""

from __future__ import annotations

import hashlib
import json
from importlib import metadata
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

from . import CACHE_ROOT

# Never migrate, overwrite or read the unverified pre-fingerprinting artifacts.
CONTENT_ROOT = CACHE_ROOT / "content-v1"
POSE_CACHE_DIR = CONTENT_ROOT / "poses"


def read_object(path: Path) -> dict[str, Any]:
    try:
        record = json.loads(path.read_bytes())
    except (OSError, ValueError) as exc:
        raise ValueError(f"Unable to read motion metadata: {path.name}") from exc
    if not isinstance(record, dict):
        raise ValueError(f"Expected a JSON object in {path.name}")
    return record


def digest(value: Any) -> str:
    canonical = json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def file_digest(path: Path) -> str | None:
    """Missing optional candidates are inputs too: their arrival must invalidate a hit."""
    try:
        with path.open("rb") as source:
            return hashlib.file_digest(source, "sha256").hexdigest()
    except FileNotFoundError:
        return None


def versions(*names: str) -> dict[str, str | None]:
    result = {}
    for name in names:
        try:
            result[name] = metadata.version(name)
        except metadata.PackageNotFoundError:
            result[name] = None
    return result


def atomic_write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp_path = Path(tmp.name)
        try:
            tmp.write(data)
            tmp.close()  # Windows requires a closed handle before replacement.
            temp_path.replace(path)
        finally:
            temp_path.unlink(missing_ok=True)


def write_record(path: Path, key: str, payload: dict[str, Any]) -> None:
    # Keep public fields at the top level for the offline evidence readers.
    record = {**payload, "_cache": {"inputs": key, "payload": digest(payload)}}
    atomic_write(path, (json.dumps(record, allow_nan=False) + "\n").encode("utf-8"))


def read_record(path: Path, key: str) -> dict[str, Any] | None:
    try:
        payload = json.loads(path.read_bytes())
        if not isinstance(payload, dict):
            return None
        stamp = payload.pop("_cache", None)
        if stamp == {"inputs": key, "payload": digest(payload)}:
            return payload
    except (OSError, ValueError, RecursionError):
        pass  # Malformed, partial or missing records are misses, never evidence.
    return None
