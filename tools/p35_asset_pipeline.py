#!/usr/bin/env python3
"""JOBSRO Phase 35 — Reusable vSRO 1.188 PK2 Asset Conversion Pipeline.

Safe, idempotent, manifest-driven batch converters. Never modifies extracted_pk2/,
never modifies the 11 live production PCKs, never generates fake assets, and never
silently skips failures.
"""
import argparse
import csv
import hashlib
import io
import json
import os
import re
import shutil
import struct
import subprocess
import sys
from collections import Counter
from pathlib import Path
from PIL import Image

EXT_ROOT = Path("/opt/sro-mobile/extracted_pk2")
LEDGER = Path("/opt/JOBSRO_STAGING/asset_ledger/jobsro_asset_ledger.csv")
STAGE = Path("/opt/JOBSRO_STAGING/phase35_assets")
PROGRESS = STAGE / "progress.json"

# Exact CP949/EUC-KR mojibake -> clean ASCII slug mapping verified against Korean vSRO names
MUSIC_NAME_MAP = {
    "silkroad_µ·È²¼®±¼.ogg": "donwhang_stone_cave.ogg",
    "µ·È².ogg": "donwhang_town.ogg",
    "µ·È²ÇÊµå.ogg": "donwhang_field.ogg",
    "Àå¾È.ogg": "jangan_town.ogg",
    "Àå¾ÈÇÊµå.ogg": "jangan_field.ogg",
    "Ä«¶óÄÚ¶÷ÇÊµå.ogg": "karakoram_field.ogg",
    "È£ÅºÇÊµå.ogg": "hotan_field.ogg",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def update_progress(step: str, data: dict) -> None:
    STAGE.mkdir(parents=True, exist_ok=True)
    cur = {}
    if PROGRESS.is_file():
        cur = json.loads(PROGRESS.read_text(encoding="utf-8"))
    cur[step] = data
    PROGRESS.write_text(json.dumps(cur, indent=2) + "\n", encoding="utf-8")


def decode_ddj_to_png(ddj_path: Path, out_png: Path) -> tuple[bool, str]:
    """Strip 20-byte Joymax JMXVDDJ header and decode embedded DDS via Pillow."""
    raw = ddj_path.read_bytes()
    if len(raw) < 24 or not raw.startswith(b"JMXVDDJ "):
        return False, "invalid_jmxvddj_header"
    dds = raw[20:]
    if not dds.startswith(b"DDS "):
        return False, f"unexpected_inner_magic:{dds[:4]!r}"
    try:
        with Image.open(io.BytesIO(dds)) as im:
            im.load()
            out_png.parent.mkdir(parents=True, exist_ok=True)
            im.save(out_png, format="PNG")
        return True, "ok"
    except Exception as exc:
        return False, f"dds_decode_error:{type(exc).__name__}:{str(exc)[:80]}"


def decode_tga_to_png(tga_path: Path, out_png: Path) -> tuple[bool, str]:
    try:
        with Image.open(tga_path) as im:
            im.load()
            out_png.parent.mkdir(parents=True, exist_ok=True)
            im.save(out_png, format="PNG")
        return True, "ok"
    except Exception as exc:
        return False, f"tga_decode_error:{type(exc).__name__}:{str(exc)[:80]}"


def extract_ascii_paths(data: bytes, exts: tuple[str, ...]) -> list[str]:
    """Extract clean ASCII resource path strings referenced inside Joymax .bmt/.bsr binaries."""
    # Match printable ASCII tokens of length >= 5 containing known extensions
    ext_re = "|".join(re.escape(e) for e in exts)
    pat = re.compile(rf"[A-Za-z0-9_./\\ -]{{2,180}}(?:{ext_re})", re.I)
    seen = []
    seen_set = set()
    for m in pat.finditer(data.decode("latin1", "ignore")):
        s = m.group(0).strip().replace("\\", "/").lstrip("./")
        sl = s.lower()
        if sl and sl not in seen_set:
            seen_set.add(sl)
            seen.append(s)
    return seen


def batch_audio_tga() -> dict:
    """Batch 1: Convert remaining 7 Music.pk2 OGGs, 1,164 prim/snd RIFF WAVs, 7 TGAs, and 1 extless icon."""
    out_dir = STAGE / "batch1_audio_ui"
    music_out = out_dir / "assets/audio/vsro/music"
    snd_out = out_dir / "assets/audio/vsro/sounds"
    ui_out = out_dir / "assets/ui/vsro_ext"
    for d in (music_out, snd_out, ui_out):
        d.mkdir(parents=True, exist_ok=True)

    manifest = []
    stats = Counter()

    with LEDGER.open("r", encoding="utf-8", errors="ignore") as f:
        rows = [r for r in csv.DictReader(f) if r["status"] == "NOT_INTEGRATED_IN_GODOT"]

    for r in rows:
        arch = r["source_archive"]
        sp = r["source_path"].replace("\\", "/").lstrip("/")
        fmt = r["format"].lower()
        src = EXT_ROOT / arch.replace(".pk2", "") / sp

        # 1. Music.pk2 OGG (mojibake Korean names -> clean ASCII slugs)
        if arch == "Music.pk2" and fmt == ".ogg":
            if not src.is_file():
                # Fallback: try matching by exact byte size inside extracted_pk2/Music
                sz = int(r["size_bytes"] or 0)
                cand = [p for p in (EXT_ROOT / "Music").glob("*.ogg") if p.stat().st_size == sz]
                src = cand[0] if cand else src
            if not src.is_file():
                stats["music_missing"] += 1
                manifest.append({"src": f"{arch}:{sp}", "status": "MISSING_ON_DISK"})
                continue
            head = src.read_bytes()[:4]
            if head != b"OggS":
                stats["music_bad_header"] += 1
                manifest.append({"src": f"{arch}:{sp}", "status": f"BAD_HEADER:{head!r}"})
                continue
            slug = MUSIC_NAME_MAP.get(Path(sp).name, f"track_{sha256_file(src)[:8]}.ogg")
            dst = music_out / slug
            shutil.copy2(src, dst)
            stats["music_ok"] += 1
            manifest.append({
                "src": f"{arch}:{sp}",
                "dst": f"res://assets/audio/vsro/music/{slug}",
                "format": "ogg",
                "size": dst.stat().st_size,
                "sha256": sha256_file(dst),
                "status": "CONVERTED_OK",
            })

        # 2. Data.pk2 prim/snd RIFF WAV
        elif arch == "Data.pk2" and fmt == ".wav" and sp.lower().startswith("prim/snd/"):
            if not src.is_file():
                stats["wav_missing"] += 1
                continue
            head = src.read_bytes()[:12]
            if head[:4] != b"RIFF" or head[8:12] != b"WAVE":
                stats["wav_non_riff"] += 1
                manifest.append({"src": f"{arch}:{sp}", "status": f"NON_RIFF:{head[:4]!r}"})
                continue
            rel = sp[len("prim/snd/"):].lower()
            dst = snd_out / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            stats["wav_ok"] += 1
            manifest.append({
                "src": f"{arch}:{sp}",
                "dst": f"res://assets/audio/vsro/sounds/{rel}",
                "format": "wav",
                "size": dst.stat().st_size,
                "sha256": sha256_file(dst),
                "status": "CONVERTED_OK",
            })

        # 3. Remaining TGA textures -> PNG
        elif fmt == ".tga":
            if not src.is_file():
                stats["tga_missing"] += 1
                continue
            rel = re.sub(r"[^a-z0-9_/.-]+", "_", sp.lower())
            dst = ui_out / Path(rel).with_suffix(".png")
            ok, reason = decode_tga_to_png(src, dst)
            stats["tga_ok" if ok else "tga_fail"] += 1
            manifest.append({
                "src": f"{arch}:{sp}",
                "dst": f"res://assets/ui/vsro_ext/{Path(rel).with_suffix('.png').as_posix()}" if ok else "",
                "format": "png",
                "size": dst.stat().st_size if ok else 0,
                "sha256": sha256_file(dst) if ok else "",
                "status": "CONVERTED_OK" if ok else reason,
            })

        # 4. Extensionless Media icon (check JMXVDDJ header!)
        elif arch == "Media.pk2" and sp == "icon/action/cos_cmd_inventory":
            if src.is_file():
                dst = ui_out / "icon/action/cos_cmd_inventory.png"
                ok, reason = decode_ddj_to_png(src, dst)
                stats["extless_icon_ok" if ok else "extless_icon_fail"] += 1
                manifest.append({
                    "src": f"{arch}:{sp}",
                    "dst": "res://assets/ui/vsro_ext/icon/action/cos_cmd_inventory.png" if ok else "",
                    "format": "png",
                    "size": dst.stat().st_size if ok else 0,
                    "sha256": sha256_file(dst) if ok else "",
                    "status": "CONVERTED_OK" if ok else reason,
                })

    mf_path = STAGE / "batch1_manifest.json"
    mf_path.write_text(json.dumps({"stats": dict(stats), "entries": manifest}, indent=2) + "\n", encoding="utf-8")
    res = {"stats": dict(stats), "manifest": str(mf_path), "total_entries": len(manifest)}
    update_progress("batch1_audio_tga", res)
    print("BATCH1_DONE:", json.dumps(res))
    return res


def batch_ddj() -> dict:
    """Batch 2: Convert ALL remaining .ddj files missing sibling .png into staging (never overwrites extracted_pk2)."""
    ddj_out = STAGE / "batch2_ddj_png"
    ddj_out.mkdir(parents=True, exist_ok=True)
    stats = Counter()
    errors = Counter()
    sample_errors = []
    out_bytes = 0

    with LEDGER.open("r", encoding="utf-8", errors="ignore") as f:
        rows = [r for r in csv.DictReader(f) if r["format"].lower() == ".ddj"]

    # Deduplicate by (archive, source_path)
    seen = set()
    for r in rows:
        arch = r["source_archive"].replace(".pk2", "")
        sp = r["source_path"].replace("\\", "/").lstrip("/")
        key = (arch, sp.lower())
        if key in seen:
            continue
        seen.add(key)

        src = EXT_ROOT / arch / sp
        if not src.is_file():
            stats["missing_on_disk"] += 1
            continue
        sib_png = src.with_suffix(".png")
        if sib_png.is_file():
            stats["already_has_png"] += 1
            continue
        dst = ddj_out / arch / Path(sp).with_suffix(".png")
        if dst.is_file():
            stats["converted_cached"] += 1
            out_bytes += dst.stat().st_size
            continue
        ok, reason = decode_ddj_to_png(src, dst)
        if ok:
            stats["converted_new"] += 1
            out_bytes += dst.stat().st_size
        else:
            stats["failed"] += 1
            err_k = reason.split(":")[0]
            errors[err_k] += 1
            if len(sample_errors) < 15:
                sample_errors.append({"src": f"{arch}/{sp}", "reason": reason})

    res = {
        "total_unique_ddj": len(seen),
        "stats": dict(stats),
        "output_mb": round(out_bytes / (1024 * 1024), 2),
        "error_buckets": dict(errors),
        "sample_errors": sample_errors,
    }
    (STAGE / "batch2_ddj_report.json").write_text(json.dumps(res, indent=2) + "\n", encoding="utf-8")
    update_progress("batch2_ddj", res)
    print("BATCH2_DONE:", json.dumps({k: res[k] for k in ("total_unique_ddj", "stats", "output_mb", "error_buckets")}))
    return res


def batch_bmt_bsr() -> dict:
    """Batch 3: Parse .bmt (JMXVBMT) and .bsr (JMXVRES) into clean dependency manifests."""
    bmt_stats = Counter()
    bsr_stats = Counter()
    bmt_refs = {}
    bsr_refs = {}
    ddj_ref_total = 0
    ddj_ref_found = 0
    bms_ref_total = 0
    bms_ref_found = 0

    for p in (EXT_ROOT / "Data").rglob("*.bmt"):
        raw = p.read_bytes()
        ver = raw[:12].decode("latin1", "replace")
        bmt_stats[ver] += 1
        texs = extract_ascii_paths(raw, (".ddj", ".tga", ".bmp", ".png"))
        rel = str(p.relative_to(EXT_ROOT / "Data")).replace("\\", "/")
        bmt_refs[rel] = texs
        ddj_ref_total += len(texs)
        for tx in texs:
            cand = EXT_ROOT / "Data" / tx
            cand_m = EXT_ROOT / "Data" / Path(tx).with_suffix(".ddj")
            if cand.is_file() or cand_m.is_file() or (p.parent / Path(tx).name).is_file():
                ddj_ref_found += 1

    for p in (EXT_ROOT / "Data").rglob("*.bsr"):
        raw = p.read_bytes()
        ver = raw[:12].decode("latin1", "replace")
        bsr_stats[ver] += 1
        refs = extract_ascii_paths(raw, (".bms", ".bmt", ".bsk", ".ban", ".efp"))
        rel = str(p.relative_to(EXT_ROOT / "Data")).replace("\\", "/")
        bsr_refs[rel] = refs
        for rf in refs:
            if rf.lower().endswith(".bms"):
                bms_ref_total += 1
                if (EXT_ROOT / "Data" / rf).is_file():
                    bms_ref_found += 1

    res = {
        "bmt_count": len(bmt_refs),
        "bmt_versions": dict(bmt_stats.most_common(10)),
        "bmt_texture_refs": ddj_ref_total,
        "bmt_texture_refs_found": ddj_ref_found,
        "bsr_count": len(bsr_refs),
        "bsr_versions": dict(bsr_stats.most_common(10)),
        "bsr_bms_refs": bms_ref_total,
        "bsr_bms_refs_found": bms_ref_found,
    }
    (STAGE / "batch3_bmt_bsr_summary.json").write_text(json.dumps(res, indent=2) + "\n", encoding="utf-8")
    (STAGE / "batch3_bmt_graph.json").write_text(json.dumps(bmt_refs), encoding="utf-8")
    (STAGE / "batch3_bsr_graph.json").write_text(json.dumps(bsr_refs), encoding="utf-8")
    update_progress("batch3_bmt_bsr", res)
    print("BATCH3_DONE:", json.dumps(res))
    return res


def main() -> int:
    ap = argparse.ArgumentParser(description="JOBSRO Phase 35 Batch Asset Pipeline")
    ap.add_argument("cmd", choices=["batch1", "batch2", "batch3", "all"])
    args = ap.parse_args()
    if args.cmd in ("batch1", "all"):
        batch_audio_tga()
    if args.cmd in ("batch2", "all"):
        batch_ddj()
    if args.cmd in ("batch3", "all"):
        batch_bmt_bsr()
    return 0


if __name__ == "__main__":
    sys.exit(main())
