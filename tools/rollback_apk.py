#!/usr/bin/env python3
"""JOBSRO Atomic APK Release Rollback (promotes an existing previous APK back to Latest).
Never deletes any APK file or backup.
"""
import argparse
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

from publish_apk import (
    atomic_symlink,
    atomic_write_bytes,
    build_updated_metadata,
    load_existing_metadata,
    sha256_file,
)


def main() -> int:
    ap = argparse.ArgumentParser(description="Rollback Latest APK pointer to a previous versionCode")
    ap.add_argument("--to-version-code", type=int, required=True, help="versionCode to promote as Latest")
    ap.add_argument("--target-dir", default="/var/www/jobsro-downloads")
    ap.add_argument("--metadata-path", default="/var/www/elsaidy-site/data/releases.json")
    ap.add_argument("--backup-dir", default="/opt/JOBSRO_STAGING/backups/apk_releases")
    args = ap.parse_args()

    target_dir = Path(args.target_dir).resolve()
    meta_path = Path(args.metadata_path).resolve()
    backup_dir = Path(args.backup_dir).resolve()

    existing = load_existing_metadata(meta_path)
    match = next(
        (x for x in existing.get("androidReleases", []) if int(x.get("versionCode", -1)) == args.to_version_code),
        None,
    )
    if not match:
        raise ValueError(f"versionCode={args.to_version_code} not found in {meta_path}")

    apk_path = target_dir / match["filename"]
    if not apk_path.is_file():
        raise FileNotFoundError(f"Target APK missing on disk: {apk_path}")

    actual_sha = sha256_file(apk_path)
    if actual_sha != match.get("sha256"):
        raise ValueError(f"SHA-256 mismatch on rollback APK {apk_path}")

    updated = build_updated_metadata(existing, match, promote_only=True)

    backup_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    shutil.copy2(meta_path, backup_dir / f"releases_prerollback_{ts}.json")

    atomic_symlink(match["filename"], target_dir / "latest.apk")
    atomic_write_bytes(meta_path, (json.dumps(updated, indent=2, ensure_ascii=False) + "\n").encode("utf-8"), mode=0o644)

    print(json.dumps({
        "rolledBack": True,
        "latestVersion": match["version"],
        "latestVersionCode": match["versionCode"],
        "filename": match["filename"],
        "sha256": actual_sha,
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"ROLLBACK_FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
