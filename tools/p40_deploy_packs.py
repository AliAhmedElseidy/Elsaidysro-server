#!/usr/bin/env python3
"""
Phase 40 Step 4: Deploy the 5 verified additive packs (P35..P39) to /var/www/godot/production/,
compute exact e.gz member lengths directly from each deployed .pck.gz, verify SHA-256,
and atomically update manifest.json (10 -> 15 shell5.packs[] + base = 16 total live packs).
"""
import hashlib, json, os, shutil, struct, subprocess, sys, zlib
from datetime import datetime, timezone

PROD = "/var/www/godot/production"
CHUNK = 1024 * 1024

PACKS = [
    ("P35", "/opt/JOBSRO_STAGING/phase35_assets/pck_out/elsaidy_s6_p35_audio_ui_ext.pck"),
    ("P36", "/opt/JOBSRO_STAGING/phase36_jmxv/pck_out/elsaidy_s6_p36_jmxv_3d.pck"),
    ("P37", "/opt/JOBSRO_STAGING/phase37_integration/pck_out/elsaidy_s6_p37_integrated_assets.pck"),
    ("P38", "/opt/JOBSRO_STAGING/phase38_runtime/pck_out/elsaidy_s6_p38_runtime_activation.pck"),
    ("P39", "/opt/JOBSRO_STAGING/phase39_complete/pck_out/elsaidy_s6_p39_remaining_entities.pck"),
]


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(CHUNK)
            if not b: break
            h.update(b)
    return h.hexdigest()


def parse_gzip_members(gz_path, expected_raw_sha):
    """Read every independent gzip member byte length and verify decompressed SHA-256 == raw PCK SHA-256!"""
    data = open(gz_path, "rb").read()
    pos = 0
    total = len(data)
    gzs = []
    raw_h = hashlib.sha256()
    raw_total = 0
    while pos < total:
        assert data[pos:pos+2] == b"\x1f\x8b", f"Bad gzip header at {pos}/{total}"
        dobj = zlib.decompressobj(16 + zlib.MAX_WBITS)
        out = dobj.decompress(data[pos:])
        out += dobj.flush()
        used = (total - pos) - len(dobj.unused_data)
        assert used > 0, f"Zero-length gzip member at {pos}"
        gzs.append(used)
        raw_h.update(out)
        raw_total += len(out)
        pos += used
    assert raw_h.hexdigest() == expected_raw_sha, f"Decompressed SHA mismatch on {gz_path}!"
    return gzs, total, raw_total


# 1. Copy each .pck and .pck.gz safely (temp file -> fsync -> rename) & verify exact SHA-256
new_entries = []
deploy_records = []
for tag, src_pck in PACKS:
    src_gz = src_pck + ".gz"
    fn = os.path.basename(src_pck)
    fn_gz = fn + ".gz"
    dst_pck = os.path.join(PROD, fn)
    dst_gz = os.path.join(PROD, fn_gz)

    src_sha = sha256_file(src_pck)
    src_gz_sha = sha256_file(src_gz)

    for s, d in ((src_pck, dst_pck), (src_gz, dst_gz)):
        tmp = d + f".tmp.{os.getpid()}"
        shutil.copy2(s, tmp)
        os.chmod(tmp, 0o644)
        os.replace(tmp, d)

    dst_sha = sha256_file(dst_pck)
    dst_gz_sha = sha256_file(dst_gz)
    assert dst_sha == src_sha and dst_gz_sha == src_gz_sha, f"Copy SHA mismatch for {tag}"

    gzs, gz_size, raw_check = parse_gzip_members(dst_gz, dst_sha)
    raw_size = os.path.getsize(dst_pck)
    assert raw_check == raw_size and sum(gzs) == gz_size, f"Size invariant failed for {tag}"

    entry = {
        "file": fn,
        "size": raw_size,
        "sha256": dst_sha,
        "gz": {
            "file": fn_gz,
            "size": gz_size,
            "block": CHUNK,
            "gzs": gzs,
        },
    }
    new_entries.append(entry)
    deploy_records.append({
        "phase": tag, "file": fn, "raw_bytes": raw_size, "raw_sha256": dst_sha,
        "gz_file": fn_gz, "gz_bytes": gz_size, "gz_sha256": dst_gz_sha, "blocks": len(gzs),
        "url": f"https://hag.elsaidy.org/godot/production/{fn_gz}",
    })
    print(f"[DEPLOY {tag}] {fn} raw={raw_size:,} gz={gz_size:,} blocks={len(gzs)} sha={dst_sha[:16]}... VERIFIED")

# 2. Atomically update manifest.json (preserve ALL existing entries untouched!)
man_path = os.path.join(PROD, "manifest.json")
man = json.load(open(man_path, encoding="utf-8"))
existing_files = {p["file"] for p in man["shell5"]["packs"]}
for e in new_entries:
    if e["file"] not in existing_files:
        man["shell5"]["packs"].append(e)
        existing_files.add(e["file"])
man["shell5"]["version"] = "elsaidy-s6-fullworld-p40"
man["version"] = "elsaidy-s6-fullworld-p40"
if isinstance(man.get("meta"), dict):
    man["meta"]["phase40_released_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    man["meta"]["pack_count"] = len(man["shell5"]["packs"])

tmp_man = os.path.join(PROD, f".manifest.json.tmp.{os.getpid()}")
raw_man = (json.dumps(man, indent=2) + "\n").encode("utf-8")
with open(tmp_man, "wb") as f:
    f.write(raw_man)
    f.flush()
    os.fsync(f.fileno())
os.chmod(tmp_man, 0o644)
os.replace(tmp_man, man_path)
man_sha = sha256_file(man_path)
print(f"\n[MANIFEST] Updated {man_path} -> shell5.packs={len(man['shell5']['packs'])} sha256={man_sha}")

# 3. Verify external HTTPS (HTTP 200 HEAD, Range 206, Accept-Ranges: bytes, NO Content-Encoding!)
print("\n=== EXTERNAL HTTPS VERIFICATION ===")
checks = []
for rec in deploy_records:
    url = rec["url"]
    rh = subprocess.run(["curl", "-sSI", "--max-time", "20", url], capture_output=True, text=True)
    hdrs = rh.stdout.lower()
    ok_200 = "http/2 200" in hdrs or "http/1.1 200" in hdrs
    ok_ar = "accept-ranges: bytes" in hdrs
    no_ce = "content-encoding:" not in hdrs
    ok_cl = f"content-length: {rec['gz_bytes']}" in hdrs

    rr = subprocess.run(["curl", "-sS", "--max-time", "20", "-D", "-", "-o", "/dev/null", "-r", "0-1023", url], capture_output=True, text=True)
    rh2 = rr.stdout.lower()
    ok_206 = "http/2 206" in rh2 or "http/1.1 206" in rh2
    ok_cr = f"content-range: bytes 0-1023/{rec['gz_bytes']}" in rh2

    all_ok = ok_200 and ok_ar and no_ce and ok_cl and ok_206 and ok_cr
    print(f"  {rec['phase']} {rec['gz_file']}: 200={ok_200} 206={ok_206} AR={ok_ar} noCE={no_ce} CL={ok_cl} CR={ok_cr}")
    assert all_ok, f"External HTTPS check FAILED for {url}:\n{rh.stdout}\n{rr.stdout}"
    checks.append({"phase": rec["phase"], "url": url, "ok": all_ok})

# Verify manifest.json over HTTPS
rm = subprocess.run(["curl", "-sS", "--max-time", "20", "https://hag.elsaidy.org/godot/production/manifest.json"], capture_output=True)
live_man_sha = hashlib.sha256(rm.stdout).hexdigest()
print(f"  manifest.json HTTPS sha256={live_man_sha} match={live_man_sha==man_sha}")
assert live_man_sha == man_sha, f"Live HTTPS manifest mismatch (CDN cache?): {live_man_sha} != {man_sha}"

out = {"manifest_sha256": man_sha, "shell5_pack_count": len(man["shell5"]["packs"]), "deployed_packs": deploy_records, "https_checks": checks}
json.dump(out, open("/tmp/p40_deploy_report.json", "w"), indent=2)
print("\n[DONE] ALL 5 ADDITIVE PCKs DEPLOYED & EXTERNALLY VERIFIED!")
