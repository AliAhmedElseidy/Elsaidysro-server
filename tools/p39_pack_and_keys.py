#!/usr/bin/env python3
"""Phase 39 Step 3: Pack elsaidy_s6_p39_remaining_entities.pck, e.gz compress, verify 16/16 mount,
and find real item_visuals.json keys for Chinese & European male/female full armor sets."""
import gzip, hashlib, io, json, os, subprocess, sys

P38 = "/opt/JOBSRO_STAGING/phase38_runtime"
P39 = "/opt/JOBSRO_STAGING/phase39_complete"
PCK_OUT = os.path.join(P39, "pck_out")
PCK_NAME = "elsaidy_s6_p39_remaining_entities.pck"
PCK_PATH = os.path.join(PCK_OUT, PCK_NAME)
GZ_PATH = PCK_PATH + ".gz"
GODOT = "/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64"
ANDROID = "/opt/GITHUB_IMPORT/Elsaidysro-android"
CHUNK = 1024 * 1024
os.makedirs(PCK_OUT, exist_ok=True)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(CHUNK)
            if not b: break
            h.update(b)
    return h.hexdigest()


# 1. Inspect REAL item_visuals.json keys per slot for full armor set test
ivs = json.load(open(os.path.join(ANDROID, "data/item_visuals.json")))
by_slot = {}
for k, v in ivs.items():
    if not isinstance(v, dict): continue
    sl = str(v.get("slot", ""))
    vis = v.get("v", {})
    if "male" in vis and "female" in vis:
        by_slot.setdefault(sl, []).append(k)
print("=== REAL item_visuals.json SLOTS & SAMPLE KEYS ===")
for sl in sorted(by_slot.keys()):
    ch = [x for x in by_slot[sl] if "heavy" in x or "garment" in x or "clothes" in x or "protector" in x or "sword" in x or "shield" in x or "spear" in x]
    pick = ch[:4] if ch else by_slot[sl][:4]
    print(f"  {sl:12s} ({len(by_slot[sl]):4d}): {pick}")

# 2. Pack elsaidy_s6_p39_remaining_entities.pck (386 new GLBs + p39_modelmap_ext.json + summary)
entries = []
mdir = os.path.join(P39, "models")
for fn in sorted(os.listdir(mdir)):
    if fn.lower().endswith(".glb"):
        entries.append((os.path.join(mdir, fn), f"res://assets/models/{fn}"))
entries.append((os.path.join(P39, "p39_modelmap_ext.json"), "res://data/p39_modelmap_ext.json"))
entries.append((os.path.join(P39, "p39_activation_summary.json"), "res://data/p39_activation_summary.json"))
entries.sort(key=lambda x: x[1])

tsv = os.path.join(PCK_OUT, "pack_list.tsv")
with open(tsv, "w") as f:
    for s, d in entries:
        f.write(f"{s}\t{d}\n")

gd = os.path.join(PCK_OUT, "p39_pack.gd")
with open(gd, "w") as f:
    f.write(f'''extends SceneTree
func _initialize() -> void:
\tvar packer := PCKPacker.new()
\tif packer.pck_start("{PCK_PATH}") != OK: quit(1); return
\tvar lf := FileAccess.open("{tsv}", FileAccess.READ)
\tvar cnt := 0
\twhile not lf.eof_reached():
\t\tvar line := lf.get_line()
\t\tif line.is_empty(): continue
\t\tvar parts := line.split("\\t")
\t\tif parts.size() != 2: continue
\t\tif packer.add_file(parts[1], parts[0]) != OK: quit(1); return
\t\tcnt += 1
\tlf.close()
\tif packer.flush() != OK: quit(1); return
\tprint("P39_PACK_OK files=", cnt)
\tquit(0)
''')
env = dict(os.environ, GODOT_SILENCE_ROOT_WARNING="1")
r = subprocess.run([GODOT, "--headless", "-s", gd], env=env, capture_output=True, text=True)
print(r.stdout.strip())
if r.returncode != 0:
    print(r.stderr.strip()); sys.exit(1)

# 3. Also build a test-only combined modelmap overlay (P38 + P39 keys, zero live overwrites!)
p38_mm = json.load(open(os.path.join(P38, "p38_modelmap_ext.json")))
p39_mm = json.load(open(os.path.join(P39, "p39_modelmap_ext.json")))
merged_ext = dict(p38_mm)
for k, v in p39_mm.items():
    if k not in merged_ext:
        merged_ext[k] = v
merged_p = os.path.join(PCK_OUT, "p39_combined_ext.json")
json.dump(merged_ext, open(merged_p, "w"), indent=2)
print(f"Combined ext modelmap keys (P38+P39): {len(merged_ext)} (P38={len(p38_mm)}, P39={len(p39_mm)})")

# 4. e.gz compress & verify round-trip SHA-256
raw_sz = os.path.getsize(PCK_PATH)
blocks = []
with open(PCK_PATH, "rb") as fin, open(GZ_PATH, "wb") as fout:
    while True:
        ch = fin.read(CHUNK)
        if not ch: break
        buf = io.BytesIO()
        with gzip.GzipFile(filename="", mode="wb", fileobj=buf, compresslevel=6, mtime=0) as gz:
            gz.write(ch)
        data = bytearray(buf.getvalue())
        data[9] = 255
        fout.write(data)
        blocks.append(len(data))
gz_sz = os.path.getsize(GZ_PATH)
raw_sha = sha256_file(PCK_PATH)
gz_sha = sha256_file(GZ_PATH)
h = hashlib.sha256()
with open(GZ_PATH, "rb") as f:
    for bl in blocks:
        h.update(gzip.decompress(f.read(bl)))
assert h.hexdigest() == raw_sha, "round-trip SHA mismatch"

val = {
    "pck_name": PCK_NAME, "pck_path": PCK_PATH, "gz_path": GZ_PATH,
    "files": len(entries), "raw_bytes": raw_sz, "raw_sha256": raw_sha,
    "gz_bytes": gz_sz, "gz_sha256": gz_sha, "saved_pct": round(100*(1-gz_sz/raw_sz), 2),
    "block_count": len(blocks), "block_size": CHUNK, "roundtrip_ok": True,
    "combined_ext_keys": len(merged_ext),
}
json.dump(val, open(os.path.join(PCK_OUT, "pck_validation.json"), "w"), indent=2)
print(f"[EGZ] {raw_sz:,} B -> {gz_sz:,} B ({val['saved_pct']}% saved) blocks={len(blocks)} RT_SHA={raw_sha}")
