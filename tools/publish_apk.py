#!/usr/bin/env python3
"""JOBSRO Atomic Android APK Publisher (Production & Staging safe).

Guarantees:
- Never modifies releases.json, latest.apk, or existing APKs until the new APK
  passes filename, size, ZIP CRC, ARM64 libgodot, forbidden-file, and SHA-256 checks.
- Preserves all previous APK versions and URLs immutably (never deletes files).
- Updates APK, latest.apk symlink, and releases.json atomically (fsync + os.replace).
- Creates a timestamped backup of releases.json before every update.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

SAFE_APK_NAME = re.compile(r"^[A-Za-z0-9._-]+\.apk$")
FORBIDDEN_EXTS = (".keystore", ".jks", ".p12", ".pfx", ".pem", ".key", ".pck")
PUBLIC_BASE_URL = "https://hag.elsaidy.org/downloads"
DEFAULT_PACKAGE_ID = "org.elsaidy.sro.jobsro.test"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def fmt_size_mb(size_bytes: int) -> str:
    return f"{size_bytes / (1024 * 1024):.2f} MB"


def atomic_write_bytes(dest: Path, data: bytes, mode: int = 0o644) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.parent / f".{dest.name}.tmp.{os.getpid()}"
    with tmp.open("wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.chmod(tmp, mode)
    os.replace(tmp, dest)


def atomic_copy(src: Path, dest: Path, mode: int = 0o644) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.parent / f".{dest.name}.tmp.{os.getpid()}"
    with src.open("rb") as fin, tmp.open("wb") as fout:
        shutil.copyfileobj(fin, fout, length=1024 * 1024)
        fout.flush()
        os.fsync(fout.fileno())
    os.chmod(tmp, mode)
    os.replace(tmp, dest)


def atomic_symlink(target_name: str, link_path: Path) -> None:
    tmp = link_path.parent / f".{link_path.name}.tmp.{os.getpid()}"
    if tmp.is_symlink() or tmp.exists():
        # Should never happen with PID suffix, fail closed instead of deleting
        raise RuntimeError(f"Temp symlink path already exists: {tmp}")
    os.symlink(target_name, tmp)
    os.replace(tmp, link_path)


def validate_apk(
    apk_path: Path,
    filename: str,
    expected_sha256: str | None,
    min_bytes: int,
    strict_apk: bool,
    allow_debug: bool,
) -> dict:
    if not SAFE_APK_NAME.match(filename):
        raise ValueError(f"Unsafe APK filename: {filename!r}")
    if not allow_debug and "debug" in filename.lower():
        raise ValueError(f"Refusing to publish debug APK: {filename!r}")
    if not apk_path.is_file():
        raise FileNotFoundError(f"APK file not found: {apk_path}")

    size_bytes = apk_path.stat().st_size
    if size_bytes < min_bytes:
        raise ValueError(f"APK too small ({size_bytes} B < {min_bytes} B)")

    actual_sha = sha256_file(apk_path)
    if expected_sha256 and actual_sha.lower() != expected_sha256.lower().strip():
        raise ValueError(
            f"SHA-256 mismatch: expected={expected_sha256.lower()} actual={actual_sha.lower()}"
        )

    with zipfile.ZipFile(apk_path, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise ValueError(f"Corrupt ZIP entry inside APK: {bad}")
        names = set(zf.namelist())
        if strict_apk:
            if "AndroidManifest.xml" not in names:
                raise ValueError("Missing AndroidManifest.xml in APK")
            if "lib/arm64-v8a/libgodot_android.so" not in names:
                raise ValueError("Missing lib/arm64-v8a/libgodot_android.so in APK")
        forbidden = [
            n for n in names
            if n.lower().endswith(FORBIDDEN_EXTS) or n.lower().startswith("assets/seed_packs/")
        ]
        if forbidden:
            raise ValueError(f"Forbidden files inside APK: {forbidden[:5]}")

    return {"size_bytes": size_bytes, "sha256": actual_sha}


def load_existing_metadata(path: Path) -> dict:
    if not path.is_file():
        return {"schemaVersion": 2, "androidReleases": [], "releases": []}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("releases.json must be a JSON object")
    return data


def build_updated_metadata(
    existing: dict,
    entry: dict,
    promote_only: bool = False,
) -> dict:
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    prior_android = list(existing.get("androidReleases", []))
    other_platforms = [
        r for r in existing.get("releases", [])
        if str(r.get("platform", "")).lower().find("android") == -1
        and str(r.get("id", "")) != "android-current"
    ]
    if not other_platforms:
        other_platforms = [
            {
                "id": "ios-coming",
                "title": "نسخة iOS (آيفون / آيباد)",
                "platform": "iOS",
                "size": "",
                "date": "",
                "status": "pending",
                "recommended": False,
                "label": "",
                "url": None,
                "description": "غير متاحة حاليًا. سيُضاف الرابط الرسمي هنا فور توفرها.",
            },
            {
                "id": "pc-coming",
                "title": "نسخة الكمبيوتر (Windows)",
                "platform": "Windows",
                "size": "",
                "date": "",
                "status": "pending",
                "recommended": False,
                "label": "",
                "url": None,
                "description": "غير متاحة حاليًا. التركيز الأساسي الآن هو تجربة الهواتف الذكية.",
            },
        ]

    # Mark all existing entries as Previous, replace if same versionCode matched in promote_only
    new_list = []
    matched = False
    for item in prior_android:
        it = dict(item)
        it["isLatest"] = False
        it["recommended"] = False
        it["releaseStatus"] = "Previous"
        it["status"] = "previous"
        if promote_only and int(it.get("versionCode", -1)) == int(entry["versionCode"]):
            it["isLatest"] = True
            it["recommended"] = True
            it["releaseStatus"] = "Latest"
            it["status"] = "available"
            new_list.append(it)
            matched = True
        elif int(it.get("versionCode", -1)) != int(entry["versionCode"]):
            new_list.append(it)

    if not promote_only:
        new_list.append(entry)
    elif not matched:
        raise ValueError(f"versionCode={entry['versionCode']} not found in androidReleases")

    # Sort newest versionCode first
    new_list.sort(key=lambda x: int(x.get("versionCode", 0)), reverse=True)

    # Ensure strictly one Latest
    latest = next((x for x in new_list if x.get("isLatest")), new_list[0])
    for x in new_list:
        is_lat = x is latest
        x["isLatest"] = is_lat
        x["recommended"] = is_lat
        x["releaseStatus"] = "Latest" if is_lat else "Previous"
        x["status"] = "available" if is_lat else "previous"

    # Backward-compatible top-level "releases" array for any legacy consumer
    legacy_android = {
        "id": "android-current",
        "title": f"ELSAIDY SRO — أندرويد ({latest['version']} · Build {latest['versionCode']})",
        "platform": latest.get("platform", "Android 10+ (ARM64)"),
        "version": latest["version"],
        "versionCode": latest["versionCode"],
        "buildDate": latest["buildDate"],
        "size": latest["sizeFormatted"],
        "fileSize": latest["fileSize"],
        "sha256": latest["sha256"],
        "date": latest["buildDate"][:10],
        "status": "available",
        "releaseStatus": "Latest",
        "recommended": True,
        "label": f"APK v{latest['versionCode']}",
        "url": latest["downloadUrl"],
        "downloadUrl": latest["downloadUrl"],
        "releaseNotes": latest.get("releaseNotes", ""),
        "description": latest.get("releaseNotes") or "أحدث نسخة رسمية لأندرويد. بعد التثبيت ستُحمّل ملفات العالم تلقائيًا.",
    }

    return {
        "schemaVersion": 2,
        "updatedAt": now_iso,
        "project": "ELSAIDY SRO",
        "packageId": latest.get("packageId", DEFAULT_PACKAGE_ID),
        "proto": int(latest.get("proto", 10)),
        "latest": latest,
        "androidReleases": new_list,
        "releases": [legacy_android] + other_platforms,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Atomically verify & publish an Android APK release")
    ap.add_argument("--apk", required=True, help="Path to staged APK file")
    ap.add_argument("--filename", required=True, help="Target public filename (e.g. JOBSRO_ELSAIDY_TEST_v10.apk)")
    ap.add_argument("--version", required=True, help="Version name (e.g. 0.10.0)")
    ap.add_argument("--version-code", type=int, required=True, help="Numeric build/versionCode")
    ap.add_argument("--notes", default="", help="Release notes text")
    ap.add_argument("--build-date", default="", help="ISO-8601 UTC date (defaults to now)")
    ap.add_argument("--sha256", default="", help="Expected SHA-256 hex digest")
    ap.add_argument("--source-commit", default="", help="Optional source git commit SHA")
    ap.add_argument("--base-url", default=PUBLIC_BASE_URL, help="Public download base URL")
    ap.add_argument("--target-dir", default="/var/www/jobsro-downloads", help="APK storage directory")
    ap.add_argument("--metadata-path", default="/var/www/elsaidy-site/data/releases.json", help="Website releases.json path")
    ap.add_argument("--backup-dir", default="/opt/JOBSRO_STAGING/backups/apk_releases", help="Metadata backup directory")
    ap.add_argument("--min-bytes", type=int, default=10_000_000, help="Minimum APK size in bytes")
    ap.add_argument("--no-strict-apk", action="store_true", help="Skip Godot ARM64 entry check (staging unit tests only)")
    ap.add_argument("--allow-debug", action="store_true", help="Allow debug filename (staging tests only)")
    ap.add_argument("--dry-run", action="store_true", help="Validate only; make no filesystem changes")
    args = ap.parse_args()

    apk_src = Path(args.apk).resolve()
    target_dir = Path(args.target_dir).resolve()
    meta_path = Path(args.metadata_path).resolve()
    backup_dir = Path(args.backup_dir).resolve()

    info = validate_apk(
        apk_path=apk_src,
        filename=args.filename,
        expected_sha256=args.sha256 or None,
        min_bytes=args.min_bytes,
        strict_apk=not args.no_strict_apk,
        allow_debug=args.allow_debug,
    )

    build_date = args.build_date.strip() or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    dest_apk = target_dir / args.filename
    if dest_apk.exists():
        existing_sha = sha256_file(dest_apk)
        if existing_sha != info["sha256"]:
            raise RuntimeError(
                f"Refusing to overwrite existing immutable APK {dest_apk} "
                f"(existing={existing_sha[:12]} new={info['sha256'][:12]})"
            )

    entry = {
        "version": args.version.strip(),
        "versionCode": int(args.version_code),
        "filename": args.filename,
        "buildDate": build_date,
        "fileSize": info["size_bytes"],
        "sizeFormatted": fmt_size_mb(info["size_bytes"]),
        "sha256": info["sha256"],
        "downloadUrl": f"{args.base_url.rstrip('/')}/{args.filename}",
        "latestUrl": f"{args.base_url.rstrip('/')}/latest.apk",
        "releaseNotes": args.notes.strip(),
        "packageId": DEFAULT_PACKAGE_ID,
        "platform": "Android 10+ (ARM64)",
        "proto": 10,
        "sourceCommit": args.source_commit.strip(),
        "status": "available",
        "releaseStatus": "Latest",
        "isLatest": True,
        "recommended": True,
    }

    existing_meta = load_existing_metadata(meta_path)
    updated_meta = build_updated_metadata(existing_meta, entry, promote_only=False)

    if args.dry_run:
        print(json.dumps({"dryRun": True, "entry": entry}, indent=2, ensure_ascii=False))
        return 0

    # Backup existing metadata before any change
    if meta_path.is_file():
        backup_dir.mkdir(parents=True, exist_ok=True)
        ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        shutil.copy2(meta_path, backup_dir / f"releases_{ts}.json")

    # 1. Atomically install APK
    if not dest_apk.exists():
        atomic_copy(apk_src, dest_apk, mode=0o644)

    # Verify installed APK matches expected SHA-256
    installed_sha = sha256_file(dest_apk)
    if installed_sha != info["sha256"]:
        raise RuntimeError(f"Post-copy SHA-256 mismatch for {dest_apk}")

    # 2. Atomically flip latest.apk symlink
    atomic_symlink(args.filename, target_dir / "latest.apk")

    # 3. Atomically publish updated releases.json
    payload = (json.dumps(updated_meta, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    atomic_write_bytes(meta_path, payload, mode=0o644)

    print(json.dumps({
        "published": True,
        "version": entry["version"],
        "versionCode": entry["versionCode"],
        "filename": entry["filename"],
        "fileSize": entry["fileSize"],
        "sha256": entry["sha256"],
        "downloadUrl": entry["downloadUrl"],
        "metadataPath": str(meta_path),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"PUBLISH_FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
