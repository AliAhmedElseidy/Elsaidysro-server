import csv, io, json, struct
from collections import Counter
from pathlib import Path
from PIL import Image

EXT_ROOT = Path("/opt/sro-mobile/extracted_pk2")
STAGE = Path("/opt/JOBSRO_STAGING/phase35_assets")
DDJ_OUT = STAGE / "batch2_ddj_png"
PROGRESS = STAGE / "progress.json"

def decode_dxt2_ddj(ddj_path: Path, out_png: Path) -> tuple[bool, str]:
    """Decode Joymax JMXVDDJ containing DXT2 (FourCC 0x32545844, premultiplied BC2).
    DXT2 shares the exact 16-byte block layout of DXT3 (BC2); we rewrite FourCC DXT2->DXT3
    in memory for Pillow decoding, then un-premultiply RGB by A to produce true straight RGBA PNG.
    """
    raw = ddj_path.read_bytes()
    if len(raw) < 148 or not raw.startswith(b"JMXVDDJ "):
        return False, "invalid_jmxvddj"
    dds = bytearray(raw[20:])
    if dds[:4] != b"DDS " or bytes(dds[84:88]) != b"DXT2":
        return False, f"not_dxt2:{bytes(dds[84:88])!r}"
    dds[84:88] = b"DXT3"
    with Image.open(io.BytesIO(dds)) as im:
        im = im.convert("RGBA")
        # Un-premultiply alpha cleanly (only where 0 < a < 255)
        px = bytearray(im.tobytes())
        for i in range(0, len(px), 4):
            a = px[i + 3]
            if 0 < a < 255:
                px[i] = min(255, (px[i] * 255 + (a >> 1)) // a)
                px[i + 1] = min(255, (px[i + 1] * 255 + (a >> 1)) // a)
                px[i + 2] = min(255, (px[i + 2] * 255 + (a >> 1)) // a)
        out_im = Image.frombytes("RGBA", im.size, bytes(px))
        out_png.parent.mkdir(parents=True, exist_ok=True)
        out_im.save(out_png, format="PNG")
    return True, "ok"

stats = Counter()
out_bytes = 0
sample_fail = []
seen = set()
with Path("/opt/JOBSRO_STAGING/asset_ledger/jobsro_asset_ledger.csv").open("r", encoding="utf-8", errors="ignore") as f:
    for r in csv.DictReader(f):
        if r["format"].lower() != ".ddj":
            continue
        arch = r["source_archive"].replace(".pk2", "")
        sp = r["source_path"].replace("\\", "/").lstrip("/")
        key = (arch, sp.lower())
        if key in seen:
            continue
        seen.add(key)
        src = EXT_ROOT / arch / sp
        if not src.is_file() or src.with_suffix(".png").is_file():
            continue
        dst = DDJ_OUT / arch / Path(sp).with_suffix(".png")
        if dst.is_file():
            continue
        ok, reason = decode_dxt2_ddj(src, dst)
        if ok:
            stats["dxt2_converted"] += 1
            out_bytes += dst.stat().st_size
        else:
            stats["dxt2_failed"] += 1
            if len(sample_fail) < 10:
                sample_fail.append({"src": f"{arch}/{sp}", "reason": reason})

# Update progress.json
prog = json.loads(PROGRESS.read_text(encoding="utf-8"))
prog["batch2b_dxt2"] = {
    "stats": dict(stats),
    "output_mb": round(out_bytes / (1024 * 1024), 2),
    "sample_fail": sample_fail,
}
PROGRESS.write_text(json.dumps(prog, indent=2) + "\n", encoding="utf-8")
print("BATCH2B_DXT2_DONE:", json.dumps(prog["batch2b_dxt2"]))
