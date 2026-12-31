#!/usr/bin/env python3
"""Phase 40 Step 2: Create timestamped backup & executable rollback.sh BEFORE any production change."""
import hashlib, json, os, shutil, stat
from datetime import datetime, timezone

TS = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
BK = f"/opt/JOBSRO_STAGING/backups/phase40_prod_release_{TS}"
os.makedirs(BK, exist_ok=True)

PROD = "/var/www/godot/production"
SITE_META = "/var/www/elsaidy-site/data/releases.json"
NGINX_CFG = "/etc/nginx/sites-enabled/hag.elsaidy.org"

targets = [
    ("manifest.json", os.path.join(PROD, "manifest.json")),
    ("releases.json", SITE_META),
    ("nginx_hag.conf", NGINX_CFG),
]
manifest_hashes = {}
for name, src in targets:
    if os.path.isfile(src):
        dst = os.path.join(BK, name)
        shutil.copy2(src, dst)
        manifest_hashes[name] = {
            "src": src,
            "sha256": hashlib.sha256(open(src, "rb").read()).hexdigest(),
            "size": os.path.getsize(src),
        }

# Record immutable existing 11 PCKs list (never deleted or overwritten!)
existing_pcks = sorted(f for f in os.listdir(PROD) if f.endswith(".pck") or f.endswith(".pck.gz"))
json.dump({
    "backup_dir": BK,
    "timestamp_utc": TS,
    "backed_up_files": manifest_hashes,
    "existing_prod_pck_files": existing_pcks,
    "rollback_apk_cmd": "python3 /opt/jobsro-release/rollback_apk.py --to-version-code 11",
}, open(os.path.join(BK, "backup_meta.json"), "w"), indent=2)

# Write executable rollback.sh (restores manifest.json + rolls back APK to v11 — never deletes files!)
rb = f"""#!/usr/bin/env bash
set -euo pipefail
BK="{BK}"
echo "[ROLLBACK] Restoring live manifest.json from $BK/manifest.json ..."
cp -p "$BK/manifest.json" "{PROD}/.manifest.json.rollback.$$"
chmod 644 "{PROD}/.manifest.json.rollback.$$"
mv -f "{PROD}/.manifest.json.rollback.$$" "{PROD}/manifest.json"
echo "[ROLLBACK] Restoring APK latest -> v11 (versionCode 11) ..."
python3 /opt/jobsro-release/rollback_apk.py --to-version-code 11
echo "[ROLLBACK] Verifying manifest SHA-256 ..."
sha256sum "{PROD}/manifest.json"
echo "[ROLLBACK] COMPLETE (additive PCKs preserved untouched; no files deleted)."
"""
rb_path = os.path.join(BK, "rollback.sh")
open(rb_path, "w").write(rb)
os.chmod(rb_path, os.stat(rb_path).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

# Store pointer for later Phase 40 scripts
open("/tmp/p40_backup_dir.txt", "w").write(BK)
print(f"[BACKUP] Created {BK}")
print(f"[BACKUP] manifest.json sha256={manifest_hashes['manifest.json']['sha256']}")
print(f"[BACKUP] releases.json sha256={manifest_hashes['releases.json']['sha256']}")
print(f"[BACKUP] existing_prod_pck_files={len(existing_pcks)}")
print(f"[BACKUP] executable rollback: {rb_path}")
