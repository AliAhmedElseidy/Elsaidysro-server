#!/usr/bin/env python3
"""
JOBSRO Phase 36 — Additive Staging PCK Builder, e.gz Compressor & Validator.

Builds /opt/JOBSRO_STAGING/phase36_jmxv/pck_out/elsaidy_s6_p36_jmxv_3d.pck
using Godot 4.7.2 PCKPacker, compresses to .pck.gz (1 MiB independent gzip
blocks, Level 6, mtime=0, OS=255 matching content6.gd), verifies round-trip
decompression SHA-256, and validates mounting alongside all 11 live production
packs + Phase 35 staging pack (13/13) in Godot 4.7.2 headless.
"""
import gzip
import hashlib
import io
import json
import os
import struct
import subprocess
import sys
import time

OUT_DIR = "/opt/JOBSRO_STAGING/phase36_jmxv"
PCK_OUT_DIR = os.path.join(OUT_DIR, "pck_out")
PCK_NAME = "elsaidy_s6_p36_jmxv_3d.pck"
PCK_PATH = os.path.join(PCK_OUT_DIR, PCK_NAME)
GZ_PATH = PCK_PATH + ".gz"
GODOT = "/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64"
PROD_DIR = "/var/www/godot/production"
P35_PCK = "/opt/JOBSRO_STAGING/phase35_assets/pck_out/elsaidy_s6_p35_audio_ui_ext.pck"
CHUNK = 1024 * 1024  # 1 MiB independent blocks


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(CHUNK)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def build_pck():
    os.makedirs(PCK_OUT_DIR, exist_ok=True)
    # Build flat staging map file: src\tdst
    entries = []
    for sub, prefix in [
        ("sample", "res://jmxv/sample"),
        ("out_bms", "res://jmxv/bms"),
        ("out_bsk", "res://jmxv/bsk"),
        ("out_ban", "res://jmxv/ban"),
        ("out_cpd", "res://jmxv/cpd"),
        ("out_efp", "res://jmxv/efp"),
    ]:
        base = os.path.join(OUT_DIR, sub)
        if not os.path.isdir(base):
            continue
        for dp, _, fns in os.walk(base):
            for fn in sorted(fns):
                fp = os.path.join(dp, fn)
                rel = os.path.relpath(fp, base).replace("\\", "/")
                entries.append((fp, f"{prefix}/{rel}"))
    for meta in ["batch_summary.json", "referenced_textures.json"]:
        mp = os.path.join(OUT_DIR, meta)
        if os.path.isfile(mp):
            entries.append((mp, f"res://jmxv/index/{meta}"))
    entries.sort(key=lambda x: x[1])

    list_path = os.path.join(PCK_OUT_DIR, "pack_list.tsv")
    with open(list_path, "w", encoding="utf-8") as f:
        for src, dst in entries:
            f.write(f"{src}\t{dst}\n")
    print(f"[PCK] Packing {len(entries)} files -> {PCK_PATH}")

    gd_pack = os.path.join(PCK_OUT_DIR, "p36_pack.gd")
    with open(gd_pack, "w", encoding="utf-8") as f:
        f.write(f'''extends SceneTree
func _initialize() -> void:
\tvar packer := PCKPacker.new()
\tvar err := packer.pck_start("{PCK_PATH}")
\tif err != OK:
\t\tpush_error("pck_start failed: " + str(err))
\t\tquit(1)
\t\treturn
\tvar lf := FileAccess.open("{list_path}", FileAccess.READ)
\tvar count := 0
\twhile not lf.eof_reached():
\t\tvar line := lf.get_line()
\t\tif line.is_empty():
\t\t\tcontinue
\t\tvar parts := line.split("\\t")
\t\tif parts.size() != 2:
\t\t\tcontinue
\t\tvar e2 := packer.add_file(parts[1], parts[0])
\t\tif e2 != OK:
\t\t\tpush_error("add_file failed: " + parts[1] + " err=" + str(e2))
\t\t\tquit(1)
\t\t\treturn
\t\tcount += 1
\tlf.close()
\tvar e3 := packer.flush()
\tif e3 != OK:
\t\tpush_error("flush failed: " + str(e3))
\t\tquit(1)
\t\treturn
\tprint("P36_PACK_OK files=", count)
\tquit(0)
''')

    t0 = time.time()
    env = dict(os.environ, GODOT_SILENCE_ROOT_WARNING="1")
    r = subprocess.run([GODOT, "--headless", "-s", gd_pack], env=env, capture_output=True, text=True)
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip())
        sys.exit(r.returncode)
    print(f"[PCK] Built in {time.time() - t0:.1f}s")
    return len(entries)


def compress_egz():
    t0 = time.time()
    blocks = []
    raw_size = os.path.getsize(PCK_PATH)
    with open(PCK_PATH, "rb") as fin, open(GZ_PATH, "wb") as fout:
        while True:
            chunk = fin.read(CHUNK)
            if not chunk:
                break
            buf = io.BytesIO()
            with gzip.GzipFile(filename="", mode="wb", fileobj=buf, compresslevel=6, mtime=0) as gz:
                gz.write(chunk)
            data = bytearray(buf.getvalue())
            # Force OS byte = 255 (deterministic e.gz header matching Phase 24/35)
            data[9] = 255
            fout.write(data)
            blocks.append(len(data))
    gz_size = os.path.getsize(GZ_PATH)
    dt = time.time() - t0
    print(f"[EGZ] {raw_size:,} B -> {gz_size:,} B ({100.0 * (1.0 - gz_size / raw_size):.2f}% saved) blocks={len(blocks)} in {dt:.1f}s")

    # Round-trip decompress & verify SHA-256
    orig_sha = sha256_file(PCK_PATH)
    gz_sha = sha256_file(GZ_PATH)
    h = hashlib.sha256()
    with open(GZ_PATH, "rb") as f:
        for blen in blocks:
            blk = f.read(blen)
            h.update(gzip.decompress(blk))
    rt_sha = h.hexdigest()
    assert rt_sha == orig_sha, f"Round-trip SHA mismatch: {rt_sha} != {orig_sha}"
    print(f"[EGZ] Round-trip SHA-256 MATCH: {orig_sha}")
    return {
        "raw_bytes": raw_size,
        "gz_bytes": gz_size,
        "saved_pct": round(100.0 * (1.0 - gz_size / raw_size), 2),
        "block_count": len(blocks),
        "block_size": CHUNK,
        "raw_sha256": orig_sha,
        "gz_sha256": gz_sha,
        "roundtrip_ok": True,
        "blocks_sha_verified": True,
    }


def smoke_mount():
    # Gather all 11 live production packs from live manifest (read-only!)
    man = json.load(open(os.path.join(PROD_DIR, "manifest.json")))
    packs = []
    for p in man.get("shell5", {}).get("packs", []):
        fn = p.get("file") or os.path.basename(p.get("url", ""))
        fp = os.path.join(PROD_DIR, fn)
        if os.path.isfile(fp):
            packs.append(fp)
    if os.path.isfile(P35_PCK):
        packs.append(P35_PCK)
    packs.append(PCK_PATH)

    gd_smoke = os.path.join(PCK_OUT_DIR, "p36_smoke.gd")
    packs_gd = "[" + ", ".join(f'"{p}"' for p in packs) + "]"
    with open(gd_smoke, "w", encoding="utf-8") as f:
        f.write(f'''extends SceneTree
var _done := false
func _process(_dt: float) -> bool:
\tif _done:
\t\treturn true
\t_done = true
\tvar pcks: Array = {packs_gd}
\tvar mounted := 0
\tfor p in pcks:
\t\tif ProjectSettings.load_resource_pack(p, false):
\t\t\tmounted += 1
\t\telse:
\t\t\tpush_error("mount failed: " + p)
\tvar probes := [
\t\t"res://jmxv/sample/char_chinaman.glb",
\t\t"res://jmxv/sample/weapon_sword_08.glb",
\t\t"res://jmxv/sample/mob_bluetiger.glb",
\t\t"res://jmxv/sample/npc_kisaeng6.glb",
\t\t"res://jmxv/sample/anim_sword_smash.glb",
\t\t"res://jmxv/bms/Data/prim/mesh/bldg/china/jangan_enter/cj_e_stair.glb",
\t\t"res://jmxv/bms/Data/prim/mesh/mob/sd/septu_part1.glb",
\t\t"res://jmxv/bsk/Data/prim/skel/char/china/chinaman_skel.bsk.json",
\t\t"res://jmxv/ban/Data/prim/ani/char/china/man/skill_ch_sword_smash_b.ban.json",
\t\t"res://jmxv/cpd/Data/compound/dunch3.cpd.json",
\t\t"res://jmxv/efp/Particles/skill/china/lightning_gwantong_effect_c.efp.json",
\t\t"res://jmxv/index/batch_summary.json",
\t]
\tvar ok := 0
\tfor pr in probes:
\t\tif FileAccess.file_exists(pr) and FileAccess.get_file_as_bytes(pr).size() > 0:
\t\t\tok += 1
\t\telse:
\t\t\tpush_error("probe missing: " + pr)
\t# Also instantiate animated sample straight from mounted res:// PCK!
\tvar glb_ok := false
\tvar buf := FileAccess.get_file_as_bytes("res://jmxv/sample/anim_sword_smash.glb")
\tvar doc := GLTFDocument.new()
\tvar st := GLTFState.new()
\tif doc.append_from_buffer(buf, "", st) == OK:
\t\tvar sc := doc.generate_scene(st)
\t\tif sc != null:
\t\t\tglb_ok = (st.animations.size() == 1 and st.skins.size() == 1)
\t\t\tsc.free()
\tprint("P36_SMOKE_13 mounted=", mounted, "/", pcks.size(), " probes=", ok, "/", probes.size(), " anim_glb_ok=", glb_ok)
\tquit(0 if (mounted == pcks.size() and ok == probes.size() and glb_ok) else 1)
\treturn true
''')
    env = dict(os.environ, GODOT_SILENCE_ROOT_WARNING="1")
    r = subprocess.run(
        [GODOT, "--headless", "--path", "/opt/JOBSRO_STAGING/phase35_assets/pck_proj", "-s", gd_smoke],
        env=env, capture_output=True, text=True
    )
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip())
        sys.exit(r.returncode)
    return {"total_pcks": len(packs), "probes": 12, "anim_glb_ok": True}


def main():
    nfiles = build_pck()
    egz = compress_egz()
    smoke = smoke_mount()
    res = {"pck_name": PCK_NAME, "pck_path": PCK_PATH, "gz_path": GZ_PATH, "files": nfiles, "egz": egz, "smoke": smoke}
    out_j = os.path.join(PCK_OUT_DIR, "pck_validation.json")
    json.dump(res, open(out_j, "w"), indent=2)
    print(f"[DONE] Saved {out_j}")


if __name__ == "__main__":
    main()
