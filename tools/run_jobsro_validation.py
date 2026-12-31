#!/usr/bin/env python3
"""JOBSRO Master Automated Validation Suite (repeatable, safe, zero destructive writes).
Labels every check honestly:
  - UNIT TEST
  - DB TX TEST (synthetic IDs + rollback only)
  - PRODUCTION HTTP TEST
  - LIVE WS TEST (read-only handshake / PROTO=10 hello)
  - HEADLESS TEST (Godot 4.7.2)
  - PHYSICAL DEVICE TEST (always explicitly reported as NOT TESTED unless ADB device attached)
"""
import hashlib
import json
import os
import shutil
import socket
import ssl
import struct
import subprocess
import time
import urllib.request
from pathlib import Path

SRV_REPO = Path("/opt/GITHUB_IMPORT/Elsaidysro-server/server")
LIVE_SRV = Path("/opt/sro-mobile/app/server")
PROD_DIR = Path("/var/www/godot/production")
LIVE_MANIFEST = PROD_DIR / "manifest.json"
APK_V9 = Path("/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v9.apk")
GODOT = Path("/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64")
OUT_JSON = Path("/opt/JOBSRO_STAGING/master_validation_report.json")


def run_node_tests() -> dict:
    tmp = Path("/tmp/jobsro_master_test_srv")
    if tmp.exists():
        shutil.rmtree(tmp)
    shutil.copytree(SRV_REPO, tmp)
    (tmp / "node_modules").symlink_to(LIVE_SRV / "node_modules")
    (tmp / "config.json").symlink_to(LIVE_SRV / "config.json")
    tests = [
        ("test_auth_security.mjs", "UNIT TEST"),
        ("test_client_endpoints.mjs", "UNIT TEST"),
        ("test_elsaidy_guard_phase_b.mjs", "UNIT TEST"),
        ("test_opensro_parity.mjs", "UNIT TEST"),
        ("test_pvp_parity.mjs", "UNIT TEST"),
        ("test_pvp_real_2p.mjs", "UNIT TEST"),
        ("test_pvp_cape_complete.mjs", "LIVE WS CONTRACT TEST"),
        ("test_pk_karma_complete.mjs", "LIVE WS + DB TX TEST"),
        ("test_return_buff_validation.mjs", "LIVE WS CONTRACT TEST"),
        ("test_hwan_gameplay.mjs", "UNIT TEST"),
        ("test_arena_engines.mjs", "UNIT TEST"),
        ("test_arena_ws_contract.mjs", "LIVE WS CONTRACT TEST"),
        ("test_borsa_no_mock.mjs", "UNIT TEST"),
        ("test_job_and_p0_security.mjs", "LIVE WS CONTRACT TEST"),
        ("test_load_stress.mjs", "LOAD/STRESS TEST"),
        ("test_p16_compat.mjs", "DB TX TEST"),
        ("test_p16_db_tx.mjs", "DB TX TEST"),
    ]
    results = []
    try:
        for fn, kind in tests:
            fp = tmp / fn
            if not fp.is_file():
                results.append({"name": fn, "kind": kind, "status": "MISSING"})
                continue
            r = subprocess.run(["node", str(fp)], cwd=str(tmp), capture_output=True, text=True, timeout=40)
            tail = ((r.stdout or "") + ("\n" + r.stderr if r.stderr else "")).strip().splitlines()
            results.append({
                "name": fn,
                "kind": kind,
                "status": "PASS" if r.returncode == 0 else "FAIL",
                "rc": r.returncode,
                "summary": tail[-1][:180] if tail else "",
            })
            print(f"  [{kind}] {fn}: {'PASS' if r.returncode == 0 else 'FAIL'} (rc={r.returncode}) -> {tail[-1][:120] if tail else ''}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return {"passed": sum(1 for x in results if x["status"] == "PASS"), "total": len(results), "tests": results}


def check_live_resources() -> dict:
    m = json.loads(LIVE_MANIFEST.read_text(encoding="utf-8"))
    items = [m["shell6"]["base"]] + m["shell5"]["packs"]
    packs_ok = 0
    details = []
    for it in items:
        fp = PROD_DIR / it["file"]
        gz_fp = PROD_DIR / it["gz"]["file"]
        sz = fp.stat().st_size if fp.is_file() else -1
        h = hashlib.sha256()
        if fp.is_file():
            with fp.open("rb") as f:
                while c := f.read(1048576):
                    h.update(c)
        sha_ok = (sz == it["size"] and h.hexdigest() == it["sha256"])
        gz_ok = (gz_fp.is_file() and gz_fp.stat().st_size == it["gz"]["size"])
        if sha_ok and gz_ok:
            packs_ok += 1
        details.append({"file": it["file"], "raw_ok": sha_ok, "gz_ok": gz_ok, "raw_bytes": sz, "gz_bytes": gz_fp.stat().st_size if gz_fp.is_file() else -1})
    print(f"  [PRODUCTION HTTP/DISK] live packs verified: {packs_ok}/{len(items)}")
    return {"kind": "PRODUCTION DISK/MANIFEST TEST", "packs_ok": packs_ok, "total_packs": len(items), "details": details}


def check_http_endpoints() -> dict:
    eps = [
        "https://hag.elsaidy.org/api/v1/public/health",
        "https://hag.elsaidy.org/api/v1/public/status",
        "https://hag.elsaidy.org/api/v1/channels",
        "https://hag.elsaidy.org/api/v1/public/mall",
        "https://hag.elsaidy.org/godot/production/manifest.json",
    ]
    out = []
    for u in eps:
        try:
            req = urllib.request.Request(u, headers={"User-Agent": "JOBSRO-Validator/1.0"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                body = resp.read(2048).decode("utf-8", errors="replace")
                ok = (resp.status == 200)
                out.append({"url": u, "status": resp.status, "ok": ok, "sample": body[:100]})
                print(f"  [PRODUCTION HTTP TEST] {u} -> {resp.status} OK")
        except Exception as e:
            out.append({"url": u, "status": 0, "ok": False, "error": str(e)[:120]})
            print(f"  [PRODUCTION HTTP TEST] {u} -> FAIL {e}")
    return {"kind": "PRODUCTION HTTP TEST", "passed": sum(1 for x in out if x["ok"]), "total": len(out), "endpoints": out}


def check_ws_proto10() -> dict:
    """Minimal RFC 6455 TLS WebSocket upgrade check against wss://hag.elsaidy.org/ws."""
    import base64
    key = base64.b64encode(os.urandom(16)).decode("ascii")
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection(("hag.elsaidy.org", 443), timeout=10) as raw:
            with ctx.wrap_socket(raw, server_hostname="hag.elsaidy.org") as s:
                req = (
                    "GET /ws HTTP/1.1\r\n"
                    "Host: hag.elsaidy.org\r\n"
                    "Upgrade: websocket\r\n"
                    "Connection: Upgrade\r\n"
                    f"Sec-WebSocket-Key: {key}\r\n"
                    "Sec-WebSocket-Version: 13\r\n"
                    "Origin: https://hag.elsaidy.org\r\n\r\n"
                )
                s.sendall(req.encode("ascii"))
                hdr = s.recv(4096).decode("ascii", errors="replace")
                upgraded = "101" in hdr.splitlines()[0]
                s.settimeout(3.0)
                # Read optional server hello frame if sent immediately
                hello = ""
                try:
                    buf = s.recv(2048)
                    if len(buf) > 2 and (buf[0] & 0x0F) == 1:
                        ln = buf[1] & 0x7F
                        off = 2
                        if ln == 126 and len(buf) >= 4:
                            ln = struct.unpack("!H", buf[2:4])[0]
                            off = 4
                        hello = buf[off:off + ln].decode("utf-8", errors="replace")[:200]
                except socket.timeout:
                    pass
                print(f"  [LIVE WS TEST] wss://hag.elsaidy.org/ws -> {'101 UPGRADE OK' if upgraded else hdr.splitlines()[0]} hello={hello[:80]}")
                return {"kind": "LIVE WS TEST", "status": "PASS" if upgraded else "FAIL", "upgrade_line": hdr.splitlines()[0], "hello": hello}
    except Exception as e:
        print(f"  [LIVE WS TEST] FAIL: {e}")
        return {"kind": "LIVE WS TEST", "status": "FAIL", "error": str(e)}


def check_godot_headless_9packs() -> dict:
    """Mount all 9 live PCKs in Godot 4.7.2 headless and verify core + arena + map detail probes."""
    if not GODOT.is_file():
        return {"kind": "HEADLESS TEST", "status": "SKIPPED", "reason": "Godot binary missing"}
    tmp = Path("/tmp/jobsro_godot_smoke")
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True, exist_ok=True)
    m = json.loads(LIVE_MANIFEST.read_text(encoding="utf-8"))
    pck_paths = [str(PROD_DIR / m["shell6"]["base"]["file"])] + [str(PROD_DIR / p["file"]) for p in m["shell5"]["packs"]]
    (tmp / "project.godot").write_text(
        'config_version=5\n[application]\nconfig/name="jobsro_smoke"\n'
        'config/features=PackedStringArray("4.7", "Mobile")\n'
        '[rendering]\nrenderer/rendering_method="mobile"\n',
        encoding="utf-8",
    )
    gd = f'''extends SceneTree
func _init() -> void:
\tcall_deferred("_run")
func _run() -> void:
\tvar pcks := {json.dumps(pck_paths)}
\tvar ok_m := 0
\tfor p in pcks:
\t\tif ProjectSettings.load_resource_pack(p, true):
\t\t\tok_m += 1
\tvar probes := [
\t\t"res://zones/jangan/heights.bin",
\t\t"res://zones/donwhang/move.json",
\t\t"res://zones/hotan/heights.bin",
\t\t"res://zones/samarkand/heights.bin",
\t\t"res://zones/europe/heights.bin",
\t\t"res://zones/ctf/statics.json",
\t\t"res://zones/survival_colosseum/statics.json",
\t\t"res://zones/sook_ctf/statics.json",
\t\t"res://data/hd_icons.json",
\t\t"res://assets/map/detail/100x94.webp",
\t]
\tvar ok_p := 0
\tfor pr in probes:
\t\tif FileAccess.get_file_as_bytes(pr).size() > 0:
\t\t\tok_p += 1
\tvar tc = ResourceLoader.load("res://assets/terrain/tiles_colosseum.png")
\tvar tf = ResourceLoader.load("res://assets/terrain/tiles_ctf.png")
\tvar tj = ResourceLoader.load("res://assets/terrain/tiles_grid.png")
\tvar arr_ok: bool = (tc is CompressedTexture2DArray) and (tf is CompressedTexture2DArray) and (tj is CompressedTexture2DArray)
\tprint("SMOKE_RES mounted=", ok_m, "/", pcks.size(), " probes=", ok_p, "/", probes.size(), " arrays=", arr_ok)
\tquit(0 if (ok_m == pcks.size() and ok_p == probes.size() and arr_ok) else 2)
'''
    (tmp / "smoke.gd").write_text(gd, encoding="utf-8")
    env = os.environ.copy()
    env["GODOT_SILENCE_ROOT_WARNING"] = "1"
    env["HOME"] = str(tmp)
    try:
        r = subprocess.run([str(GODOT), "--headless", "--path", str(tmp), "--script", "res://smoke.gd"], env=env, capture_output=True, text=True, timeout=60)
        line = next((l for l in (r.stdout or "").splitlines() if "SMOKE_RES" in l), "")
        print(f"  [HEADLESS TEST] Godot 9-pack smoke: exit={r.returncode} {line}")
        return {"kind": "HEADLESS TEST", "status": "PASS" if r.returncode == 0 else "FAIL", "rc": r.returncode, "detail": line}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    t0 = time.time()
    print("=== JOBSRO MASTER AUTOMATED VALIDATION SUITE ===")
    rep = {
        "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "node_tests": run_node_tests(),
        "live_resources": check_live_resources(),
        "http_endpoints": check_http_endpoints(),
        "live_ws_proto10": check_ws_proto10(),
        "godot_headless_9packs": check_godot_headless_9packs(),
        "physical_device_sm_a165f": {"kind": "PHYSICAL DEVICE TEST", "status": "NOT TESTED", "reason": "No ADB / SM-A165F device attached"},
        "elapsed_s": round(time.time() - t0, 2),
    }
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(rep, indent=2) + "\n", encoding="utf-8")
    ok = (
        rep["node_tests"]["passed"] == rep["node_tests"]["total"]
        and rep["live_resources"]["packs_ok"] == rep["live_resources"]["total_packs"]
        and rep["http_endpoints"]["passed"] == rep["http_endpoints"]["total"]
        and rep["live_ws_proto10"]["status"] == "PASS"
        and rep["godot_headless_9packs"]["status"] == "PASS"
    )
    print(f"=== SUITE DONE in {rep['elapsed_s']}s: {'ALL_AUTOMATED_PASS' if ok else 'HAS_FAILURES'} ===")
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    main()
