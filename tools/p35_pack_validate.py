#!/usr/bin/env python3
"""Phase 35 — Additive Godot 4.7.2 PCKPacker Builder + e.gz + 12/12 Headless Mount Validator.
Strictly staging-only: never modifies /var/www/godot/production/ or live manifest.json.
"""
import gzip, hashlib, json, os, struct, subprocess, sys
from pathlib import Path

GODOT = Path("/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64")
STAGE = Path("/opt/JOBSRO_STAGING/phase35_assets")
SRC_DIR = STAGE / "batch1_audio_ui"
PCK_DIR = STAGE / "pck_out"
PCK_PATH = PCK_DIR / "elsaidy_s6_p35_audio_ui_ext.pck"
GZ_PATH = PCK_DIR / "elsaidy_s6_p35_audio_ui_ext.pck.gz"
PROJ_DIR = STAGE / "pck_proj"
LIVE_MANIFEST = Path("/var/www/godot/production/manifest.json")
LIVE_PROD = Path("/var/www/godot/production")

def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()

PCK_DIR.mkdir(parents=True, exist_ok=True)
PROJ_DIR.mkdir(parents=True, exist_ok=True)

# Gather all files in batch1_audio_ui
files = sorted(p for p in SRC_DIR.rglob("*") if p.is_file())
assert len(files) >= 1179, f"Expected >=1179 files, got {len(files)}"
entries_json = [{"abs": str(p), "res": "res://" + p.relative_to(SRC_DIR).as_posix()} for p in files]
(STAGE / "pck_entries.json").write_text(json.dumps(entries_json), encoding="utf-8")

# Create minimal dummy project.godot for PCKPacker script runner
(PROJ_DIR / "project.godot").write_text('config_version=5\n[application]\nconfig/name="p35_pack"\n', encoding="utf-8")

packer_gd = PROJ_DIR / "pack_p35.gd"
packer_gd.write_text(f"""extends SceneTree

func _init() -> void:
	var txt := FileAccess.get_file_as_string("{STAGE / 'pck_entries.json'}")
	var arr = JSON.parse_string(txt)
	if not (arr is Array) or arr.is_empty():
		printerr("FAIL: empty entries")
		quit(1); return
	var pk := PCKPacker.new()
	if pk.pck_start("{PCK_PATH}") != OK:
		printerr("FAIL: pck_start")
		quit(1); return
	var added: int = 0
	for item in arr:
		var rc := pk.add_file(str(item.res), str(item.abs))
		if rc != OK:
			printerr("FAIL add_file: ", item.res, " rc=", rc)
			quit(1); return
		added += 1
	if pk.flush(false) != OK:
		printerr("FAIL: flush")
		quit(1); return
	print("P35_PCK_FLUSHED count=", added)
	quit(0)
""", encoding="utf-8")

p = subprocess.run([str(GODOT), "--headless", "--path", str(PROJ_DIR), "-s", str(packer_gd)],
                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
print(p.stdout)
assert p.returncode == 0 and "P35_PCK_FLUSHED" in p.stdout, "PCKPacker failed"

pck_sz = PCK_PATH.stat().st_size
pck_sha = sha256_file(PCK_PATH)

# Build deterministic e.gz (1 MiB independent blocks, level 6, mtime=0, OS=255)
BLOCK = 1024 * 1024
blocks = []
with PCK_PATH.open("rb") as fin, GZ_PATH.open("wb") as fout:
    while True:
        chunk = fin.read(BLOCK)
        if not chunk:
            break
        raw_gz = bytearray(gzip.compress(chunk, compresslevel=6, mtime=0))
        raw_gz[9] = 255  # OS=255 deterministic
        fout.write(raw_gz)
        blocks.append(len(raw_gz))

# Round-trip decompress SHA-256 verification
h_rt = hashlib.sha256()
with GZ_PATH.open("rb") as fin:
    for blen in blocks:
        blk = fin.read(blen)
        assert len(blk) == blen
        h_rt.update(gzip.decompress(blk))
assert h_rt.hexdigest() == pck_sha, "e.gz round-trip SHA-256 mismatch!"
gz_sz = GZ_PATH.stat().st_size
gz_sha = sha256_file(GZ_PATH)
saved_pct = round((1.0 - gz_sz / pck_sz) * 100.0, 2)

# Validate mounting ALL 11 live PCKs + new staging PCK (12/12) in Godot 4.7.2 headless!
mf = json.loads(LIVE_MANIFEST.read_text(encoding="utf-8"))
live_pcks = [str(LIVE_PROD / mf["shell6"]["base"]["file"])] + [
    str(LIVE_PROD / pk["file"]) for pk in mf["shell5"]["packs"]
]
all_pcks = live_pcks + [str(PCK_PATH)]
(STAGE / "mount_12.json").write_text(json.dumps(all_pcks), encoding="utf-8")

probe_paths = [
    "res://assets/audio/vsro/music/jangan_town.ogg",
    "res://assets/audio/vsro/music/donwhang_stone_cave.ogg",
    "res://assets/audio/vsro/music/hotan_field.ogg",
    "res://assets/ui/vsro_ext/icon/action/cos_cmd_inventory.png",
]
# Add 3 real WAV probes
wav_probes = [e["res"] for e in entries_json if e["res"].endswith(".wav")][:3]
tga_probes = [e["res"] for e in entries_json if e["res"].endswith(".png") and "cos_cmd_inventory" not in e["res"]][:2]
probes = probe_paths + wav_probes + tga_probes
(STAGE / "probes_12.json").write_text(json.dumps(probes), encoding="utf-8")

smoke_gd = PROJ_DIR / "smoke_12.gd"
smoke_gd.write_text(f"""extends SceneTree

func _init() -> void:
	var pcks = JSON.parse_string(FileAccess.get_file_as_string("{STAGE / 'mount_12.json'}"))
	var mounted: int = 0
	for p in pcks:
		if ProjectSettings.load_resource_pack(str(p), true):
			mounted += 1
		else:
			printerr("FAIL mount: ", p)
	var probes = JSON.parse_string(FileAccess.get_file_as_string("{STAGE / 'probes_12.json'}"))
	var ok_p: int = 0
	for pr in probes:
		var fa := FileAccess.open(str(pr), FileAccess.READ)
		if fa != null and fa.get_length() > 16:
			var b := fa.get_buffer(12)
			var valid: bool = (b.slice(0,4).get_string_from_ascii() == "OggS") or (b.slice(0,4).get_string_from_ascii() == "RIFF") or (b[0] == 137 and b[1] == 80)
			if valid:
				ok_p += 1
			else:
				printerr("BAD MAGIC: ", pr)
			fa.close()
		else:
			printerr("MISSING PROBE: ", pr)
	print("P35_SMOKE_12 mounted=", mounted, "/", pcks.size(), " probes=", ok_p, "/", probes.size())
	quit(0 if mounted == pcks.size() and ok_p == probes.size() else 1)
""", encoding="utf-8")

ps = subprocess.run([str(GODOT), "--headless", "--path", str(PROJ_DIR), "-s", str(smoke_gd)],
                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
print(ps.stdout)
assert ps.returncode == 0 and "P35_SMOKE_12 mounted=12/12" in ps.stdout, "12/12 mount smoke failed"

report = {
    "pck": str(PCK_PATH),
    "pck_bytes": pck_sz,
    "pck_mb": round(pck_sz / (1024 * 1024), 2),
    "pck_sha256": pck_sha,
    "gz": str(GZ_PATH),
    "gz_bytes": gz_sz,
    "gz_mb": round(gz_sz / (1024 * 1024), 2),
    "gz_sha256": gz_sha,
    "gz_blocks": len(blocks),
    "gz_saved_pct": saved_pct,
    "files_packed": len(entries_json),
    "mounted_packs": "12/12",
    "probes_passed": f"{len(probes)}/{len(probes)}",
    "production_modified": False,
}
(STAGE / "batch4_pck_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print("BATCH4_DONE:", json.dumps(report, indent=2))
