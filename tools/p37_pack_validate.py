#!/usr/bin/env python3
"""
JOBSRO Phase 37 — Additive Non-Duplicative Staging PCK Builder & 14/14 Mount Validator.

Packs ONLY NEW Phase 37 outputs (zero duplication of live 11 PCKs, Phase 35, Phase 36, or EFPs):
  - 14 newly recovered skinned JMXVBMS 0109 GLBs
  - 2 newly recovered JMXVBAN 0101 animation JSONs
  - 12 BSR-assembled composite GLBs
  - 4 safe integration/audit JSON manifests
"""
import gzip, hashlib, io, json, os, subprocess, sys, time

P37 = "/opt/JOBSRO_STAGING/phase37_integration"
PCK_OUT = os.path.join(P37, "pck_out")
PCK_NAME = "elsaidy_s6_p37_integrated_assets.pck"
PCK_PATH = os.path.join(PCK_OUT, PCK_NAME)
GZ_PATH = PCK_PATH + ".gz"
GODOT = "/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64"
PROD_DIR = "/var/www/godot/production"
P35_PCK = "/opt/JOBSRO_STAGING/phase35_assets/pck_out/elsaidy_s6_p35_audio_ui_ext.pck"
P36_PCK = "/opt/JOBSRO_STAGING/phase36_jmxv/pck_out/elsaidy_s6_p36_jmxv_3d.pck"
CHUNK = 1024 * 1024


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(CHUNK)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def main():
    os.makedirs(PCK_OUT, exist_ok=True)
    entries = []
    for sub, prefix in [
        ("gaps_fixed/bms_0109", "res://jmxv/p37_gaps/bms_0109"),
        ("gaps_fixed/ban_0101", "res://jmxv/p37_gaps/ban_0101"),
        ("assemblies", "res://jmxv/p37_assemblies"),
    ]:
        base = os.path.join(P37, sub)
        for dp, _, fns in os.walk(base):
            for fn in sorted(fns):
                fp = os.path.join(dp, fn)
                rel = os.path.relpath(fp, base).replace("\\", "/")
                entries.append((fp, f"{prefix}/{rel}"))
    for jf in ["integration_index.json", "assemblies_manifest.json", "gaps_fixed_summary.json", "efp_runtime_audit.json"]:
        jp = os.path.join(P37, jf)
        if os.path.isfile(jp):
            entries.append((jp, f"res://jmxv/p37_index/{jf}"))
    entries.sort(key=lambda x: x[1])

    tsv = os.path.join(PCK_OUT, "pack_list.tsv")
    with open(tsv, "w", encoding="utf-8") as f:
        for s, d in entries:
            f.write(f"{s}\t{d}\n")

    gd = os.path.join(PCK_OUT, "p37_pack.gd")
    with open(gd, "w", encoding="utf-8") as f:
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
\tprint("P37_PACK_OK files=", cnt)
\tquit(0)
''')
    env = dict(os.environ, GODOT_SILENCE_ROOT_WARNING="1")
    r = subprocess.run([GODOT, "--headless", "-s", gd], env=env, capture_output=True, text=True)
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip()); sys.exit(1)

    # e.gz compress (1 MiB independent blocks, L6, mtime=0, OS=255)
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
    print(f"[EGZ] {raw_sz:,} B -> {gz_sz:,} B ({100*(1-gz_sz/raw_sz):.2f}% saved) blocks={len(blocks)} RT_SHA={raw_sha}")

    # 14/14 mount smoke test (base + 10 live shell5.packs[] + P35 + P36 + P37)
    man = json.load(open(os.path.join(PROD_DIR, "manifest.json")))
    packs = [os.path.join(PROD_DIR, "elsaidy_s6_base_imported.pck")]
    for p in man["shell5"]["packs"]:
        packs.append(os.path.join(PROD_DIR, p["file"]))
    packs.extend([P35_PCK, P36_PCK, PCK_PATH])
    pgd = "[" + ", ".join(f'"{p}"' for p in packs) + "]"
    gds = os.path.join(PCK_OUT, "p37_smoke14.gd")
    with open(gds, "w", encoding="utf-8") as f:
        f.write(f'''extends SceneTree
var _done := false
func _process(_dt: float) -> bool:
\tif _done: return true
\t_done = true
\tvar pcks: Array = {pgd}
\tvar m := 0
\tfor p in pcks:
\t\tif ProjectSettings.load_resource_pack(p, false): m += 1
\tvar probes := [
\t\t"res://jmxv/p37_assemblies/player_chinaman_base.glb",
\t\t"res://jmxv/p37_assemblies/player_armor_heavy03_sword08.glb",
\t\t"res://jmxv/p37_assemblies/player_armor_clothes07_light06sah.glb",
\t\t"res://jmxv/p37_assemblies/npc_kisaeng6_full.glb",
\t\t"res://jmxv/p37_assemblies/mob_bluetiger_full.glb",
\t\t"res://jmxv/p37_assemblies/pet_c_scarabaeus_full.glb",
\t\t"res://jmxv/p37_assemblies/avatar_nasrun_devil.glb",
\t\t"res://jmxv/p37_assemblies/anim_combo_3clips.glb",
\t\t"res://jmxv/p37_gaps/bms_0109/Data/prim/mesh/item/china/man_item/light_06_sa_h.glb",
\t\t"res://jmxv/p37_gaps/ban_0101/spidey_attack01.ban.json",
\t\t"res://jmxv/p37_index/integration_index.json",
\t\t"res://assets/fx2/particles/skill/china/cold_bingbyeok_keep_c.efp",
\t]
\tvar ok := 0
\tfor pr in probes:
\t\tif FileAccess.file_exists(pr) and FileAccess.get_file_as_bytes(pr).size() > 0: ok += 1
\tvar anim_ok := false
\tvar buf := FileAccess.get_file_as_bytes("res://jmxv/p37_assemblies/anim_combo_3clips.glb")
\tvar doc := GLTFDocument.new()
\tvar st := GLTFState.new()
\tif doc.append_from_buffer(buf, "", st) == OK:
\t\tvar sc := doc.generate_scene(st)
\t\tif sc != null:
\t\t\tanim_ok = (st.animations.size() == 3 and st.skins.size() == 1)
\t\t\tsc.free()
\tprint("P37_SMOKE_14 mounted=", m, "/", pcks.size(), " probes=", ok, "/", probes.size(), " anim3_ok=", anim_ok)
\tquit(0 if (m == pcks.size() and ok == probes.size() and anim_ok) else 1)
\treturn true
''')
    r2 = subprocess.run([GODOT, "--headless", "--path", "/opt/JOBSRO_STAGING/phase35_assets/pck_proj", "-s", gds],
                        env=env, capture_output=True, text=True)
    print(r2.stdout.strip())
    if r2.returncode != 0:
        print(r2.stderr.strip()); sys.exit(1)

    val = {
        "pck_name": PCK_NAME, "pck_path": PCK_PATH, "gz_path": GZ_PATH,
        "files": len(entries), "raw_bytes": raw_sz, "raw_sha256": raw_sha,
        "gz_bytes": gz_sz, "gz_sha256": gz_sha, "saved_pct": round(100*(1-gz_sz/raw_sz), 2),
        "block_count": len(blocks), "block_size": CHUNK, "roundtrip_ok": True,
        "smoke": "14/14 mounted, 12/12 probes, anim3_ok=true",
    }
    json.dump(val, open(os.path.join(PCK_OUT, "pck_validation.json"), "w"), indent=2)
    print("[DONE] Saved pck_validation.json")


if __name__ == "__main__":
    main()
