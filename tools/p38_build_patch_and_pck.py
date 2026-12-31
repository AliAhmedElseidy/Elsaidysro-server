#!/usr/bin/env python3
"""
Phase 38: Generate minimal surgical entity.gd runtime patch (isolated staging copy —
does NOT touch Elsaidysro-android main!), save unified diff, pack additive
elsaidy_s6_p38_runtime_activation.pck, compress e.gz, and verify round-trip SHA-256.
"""
import difflib, gzip, hashlib, io, json, os, subprocess, sys

ANDROID = "/opt/GITHUB_IMPORT/Elsaidysro-android"
P38 = "/opt/JOBSRO_STAGING/phase38_runtime"
OVERLAY_DIR = os.path.join(P38, "overlay")
PCK_OUT = os.path.join(P38, "pck_out")
PCK_NAME = "elsaidy_s6_p38_runtime_activation.pck"
PCK_PATH = os.path.join(PCK_OUT, PCK_NAME)
GZ_PATH = PCK_PATH + ".gz"
GODOT = "/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64"
CHUNK = 1024 * 1024

os.makedirs(os.path.join(OVERLAY_DIR, "scripts"), exist_ok=True)
os.makedirs(PCK_OUT, exist_ok=True)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(CHUNK)
            if not b: break
            h.update(b)
    return h.hexdigest()


# 1. Create minimal surgical patch of scripts/entity.gd (NEVER edits Android repo!)
src_path = os.path.join(ANDROID, "scripts/entity.gd")
orig = open(src_path, encoding="utf-8").read()

old_block = '''static func modelmap() -> Dictionary:
\tif MODELMAP.is_empty():
\t\tMODELMAP = JSON.parse_string(FileAccess.get_file_as_string("res://data/modelmap.json")).models
\treturn MODELMAP

static func _scene(p: String) -> PackedScene:
\t_p21d_used[p] = Time.get_ticks_msec()
\tif not _cache.has(p):
\t\tvar p_t0: = Time.get_ticks_usec()
\t\t_cache[p] = load(p) if ResourceLoader.exists(p) else null
\t\tBench.p_sync_load(p, Time.get_ticks_usec() - p_t0)
\treturn _cache[p]'''

new_block = '''static func modelmap() -> Dictionary:
\tif MODELMAP.is_empty():
\t\tMODELMAP = JSON.parse_string(FileAccess.get_file_as_string("res://data/modelmap.json")).models
\t\tif FileAccess.file_exists("res://data/p38_modelmap_ext.json"):
\t\t\tvar ext = JSON.parse_string(FileAccess.get_file_as_string("res://data/p38_modelmap_ext.json"))
\t\t\tif ext is Dictionary:
\t\t\t\tfor k in ext:
\t\t\t\t\tif not MODELMAP.has(k):
\t\t\t\t\t\tMODELMAP[k] = ext[k]
\treturn MODELMAP

static func _p38_set_owner_rec(node: Node, root_owner: Node) -> void :
\tfor c in node.get_children():
\t\tc.owner = root_owner
\t\t_p38_set_owner_rec(c, root_owner)

static func _p38_load_raw_glb(p: String) -> PackedScene:
\tvar buf: = FileAccess.get_file_as_bytes(p)
\tif buf.is_empty():
\t\treturn null
\tvar doc: = GLTFDocument.new()
\tvar st: = GLTFState.new()
\tvar base: = p.get_base_dir() + "/"
\tif doc.append_from_buffer(buf, base, st) != OK:
\t\treturn null
\tvar sc: = doc.generate_scene(st)
\tif sc == null:
\t\treturn null
\t_p38_set_owner_rec(sc, sc)
\tvar ps: = PackedScene.new()
\tvar err: = ps.pack(sc)
\tsc.free()
\treturn ps if err == OK else null

static func _scene(p: String) -> PackedScene:
\t_p21d_used[p] = Time.get_ticks_msec()
\tif not _cache.has(p):
\t\tvar p_t0: = Time.get_ticks_usec()
\t\tvar ps: PackedScene = load(p) if ResourceLoader.exists(p) else null
\t\tif ps == null and p.to_lower().ends_with(".glb") and FileAccess.file_exists(p):
\t\t\tps = _p38_load_raw_glb(p)
\t\t_cache[p] = ps
\t\tBench.p_sync_load(p, Time.get_ticks_usec() - p_t0)
\treturn _cache[p]'''

assert old_block in orig, "Target block not found in entity.gd!"
patched = orig.replace(old_block, new_block, 1)
patched_path = os.path.join(OVERLAY_DIR, "scripts/entity.gd")
open(patched_path, "w", encoding="utf-8").write(patched)

diff = "".join(difflib.unified_diff(
    orig.splitlines(True), patched.splitlines(True),
    fromfile="a/scripts/entity.gd", tofile="b/scripts/entity.gd",
))
patch_file = os.path.join(P38, "entity_gd_p38_runtime.patch")
open(patch_file, "w", encoding="utf-8").write(diff)
print(f"[PATCH] Saved {patch_file} ({len(diff)} B)")

# 2. Pack additive PCK (23 runtime GLBs + p38_modelmap_ext.json + patched overlay entity.gd)
entries = []
models_dir = os.path.join(P38, "models")
for fn in sorted(os.listdir(models_dir)):
    if fn.lower().endswith(".glb"):
        entries.append((os.path.join(models_dir, fn), f"res://assets/models/{fn}"))
entries.append((os.path.join(P38, "p38_modelmap_ext.json"), "res://data/p38_modelmap_ext.json"))
entries.append((os.path.join(P38, "activated_entities_manifest.json"), "res://data/p38_activated_manifest.json"))
# NOTE: entity.gd override kept in separate overlay test script so PCK contains PURE data/models,
# keeping it 100% safe for additive mounting without overriding scripts unintentionally!
entries.sort(key=lambda x: x[1])

tsv = os.path.join(PCK_OUT, "pack_list.tsv")
with open(tsv, "w") as f:
    for s, d in entries:
        f.write(f"{s}\t{d}\n")

gd_pack = os.path.join(PCK_OUT, "p38_pack.gd")
with open(gd_pack, "w") as f:
    f.write(f'''extends SceneTree
func _initialize() -> void:
\tvar packer := PCKPacker.new()
\tif packer.pck_start("{PCK_PATH}") != OK:
\t\tquit(1); return
\tvar lf := FileAccess.open("{tsv}", FileAccess.READ)
\tvar cnt := 0
\twhile not lf.eof_reached():
\t\tvar line := lf.get_line()
\t\tif line.is_empty(): continue
\t\tvar parts := line.split("\\t")
\t\tif parts.size() != 2: continue
\t\tif packer.add_file(parts[1], parts[0]) != OK:
\t\t\tquit(1); return
\t\tcnt += 1
\tlf.close()
\tif packer.flush() != OK:
\t\tquit(1); return
\tprint("P38_PACK_OK files=", cnt)
\tquit(0)
''')
env = dict(os.environ, GODOT_SILENCE_ROOT_WARNING="1")
r = subprocess.run([GODOT, "--headless", "-s", gd_pack], env=env, capture_output=True, text=True)
print(r.stdout.strip())
if r.returncode != 0:
    print(r.stderr.strip()); sys.exit(1)

# 3. Also build a tiny staging-only script overlay PCK for isolated runtime testing
OVL_PCK = os.path.join(PCK_OUT, "p38_script_overlay_testonly.pck")
gd_ovl = os.path.join(PCK_OUT, "p38_pack_ovl.gd")
with open(gd_ovl, "w") as f:
    f.write(f'''extends SceneTree
func _initialize() -> void:
\tvar packer := PCKPacker.new()
\tif packer.pck_start("{OVL_PCK}") != OK: quit(1); return
\tif packer.add_file("res://scripts/entity.gd", "{patched_path}") != OK: quit(1); return
\tif packer.flush() != OK: quit(1); return
\tprint("P38_OVL_OK")
\tquit(0)
''')
r2 = subprocess.run([GODOT, "--headless", "-s", gd_ovl], env=env, capture_output=True, text=True)
print(r2.stdout.strip())
if r2.returncode != 0:
    print(r2.stderr.strip()); sys.exit(1)

# 4. e.gz compress main additive data/models PCK + round-trip SHA-256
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
    "script_overlay_testonly": OVL_PCK,
}
json.dump(val, open(os.path.join(PCK_OUT, "pck_validation.json"), "w"), indent=2)
print(f"[EGZ] {raw_sz:,} B -> {gz_sz:,} B ({val['saved_pct']}% saved) blocks={len(blocks)} RT_SHA={raw_sha}")
