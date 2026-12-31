#!/usr/bin/env python3
"""
JOBSRO Phase 36 — Independent Pure-Python JMXV 3D Conversion Pipeline.

Converts original vSRO 1.188 JMXV binary assets into Godot 4.7.2-ready glTF 2.0
binary (.glb) files and structured JSON manifests using only Python stdlib
(plus optional Pillow only if alpha inspection is needed).

Supported formats:
  - JMXVBMT 0102 (.bmt) -> material definitions & texture linkage
  - JMXVBMS 0110 (.bms) -> static or skinned glTF 2.0 mesh (.glb)
  - JMXVBSK 0101 (.bsk) -> bone hierarchy JSON + glTF skin nodes & IBM
  - JMXVBAN 0102 (.ban) -> animation clip JSON + glTF animation tracks
  - JMXVCPD 0101 (.cpd) -> compound resource dependency JSON
  - JMXVEFF 0010..0013 (.efp) -> structural metadata & asset-ref JSON
    (full particle shader/command runtime parity flagged as unsupported)

No proprietary assets are bundled or modified; all writes go to --out-dir.
"""
import argparse
import json
import math
import os
import re
import struct
import sys
import time
from collections import Counter

DEFAULT_PK2_ROOT = "/opt/sro-mobile/extracted_pk2"
DEFAULT_P35_PNG = "/opt/JOBSRO_STAGING/phase35_assets/batch2_ddj_png"
DEFAULT_OUT_DIR = "/opt/JOBSRO_STAGING/phase36_jmxv"

BMS_STRIDE = 44
BMS_SKIN_BYTES = 6
BMS_TRI_BYTES = 6


# ---------------------------------------------------------------------------
# Low-level binary helpers
# ---------------------------------------------------------------------------
def read_str(buf, off):
    if off + 4 > len(buf):
        raise ValueError(f"string length EOF at {off}/{len(buf)}")
    ln = struct.unpack_from("<I", buf, off)[0]
    off += 4
    if ln > 8192 or off + ln > len(buf):
        raise ValueError(f"invalid string length {ln} at {off-4}/{len(buf)}")
    raw = buf[off:off + ln]
    try:
        s = raw.decode("ascii")
    except UnicodeDecodeError:
        s = raw.decode("cp949", errors="replace")
    return s, off + ln


def norm_rel(p):
    return p.replace("\\", "/").lstrip("/").lower()


# ---------------------------------------------------------------------------
# Quaternion & 4x4 column-major matrix math (pure Python)
# ---------------------------------------------------------------------------
def q_normalize(q):
    x, y, z, w = q
    n = math.sqrt(x * x + y * y + z * z + w * w)
    if n < 1e-12:
        return (0.0, 0.0, 0.0, 1.0)
    inv = 1.0 / n
    return (x * inv, y * inv, z * inv, w * inv)


def q_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def q_rot(q, v):
    x, y, z, w = q
    vx, vy, vz = v
    tx = 2.0 * (y * vz - z * vy)
    ty = 2.0 * (z * vx - x * vz)
    tz = 2.0 * (x * vy - y * vx)
    return (
        vx + w * tx + (y * tz - z * ty),
        vy + w * ty + (z * tx - x * tz),
        vz + w * tz + (x * ty - y * tx),
    )


def q_to_mat3(q):
    x, y, z, w = q_normalize(q)
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    return (
        (1.0 - 2.0 * (yy + zz), 2.0 * (xy - wz),       2.0 * (xz + wy)),
        (2.0 * (xy + wz),       1.0 - 2.0 * (xx + zz), 2.0 * (yz - wx)),
        (2.0 * (xz - wy),       2.0 * (yz + wx),       1.0 - 2.0 * (xx + yy)),
    )


def trs_to_mat4_colmajor(q, t):
    """Return rigid 4x4 matrix in glTF column-major flat list[16]."""
    r = q_to_mat3(q)
    return [
        r[0][0], r[1][0], r[2][0], 0.0,
        r[0][1], r[1][1], r[2][1], 0.0,
        r[0][2], r[1][2], r[2][2], 0.0,
        t[0],    t[1],    t[2],    1.0,
    ]


def rigid_inv_qt(q, t):
    """Inverse of rigid transform (q, t): q_inv = conj(q), t_inv = -R(q_inv)*t."""
    qn = q_normalize(q)
    qi = (-qn[0], -qn[1], -qn[2], qn[3])
    rt = q_rot(qi, t)
    return qi, (-rt[0], -rt[1], -rt[2])


def compose_qt(pq, pt, lq, lt):
    wq = q_normalize(q_mul(pq, lq))
    rt = q_rot(pq, lt)
    wt = (pt[0] + rt[0], pt[1] + rt[1], pt[2] + rt[2])
    return wq, wt


def lh_to_rh_vec3(v):
    """Flip Z axis to convert D3D left-handed (Y-up) to glTF right-handed (Y-up)."""
    return (v[0], v[1], -v[2])


def lh_to_rh_quat(q):
    """Corresponding quaternion conversion for Z-reflection: (-qx, -qy, qz, qw)."""
    return q_normalize((-q[0], -q[1], q[2], q[3]))


# ---------------------------------------------------------------------------
# JMXV Binary Parsers
# ---------------------------------------------------------------------------
def parse_bmt(path):
    d = open(path, "rb").read()
    if len(d) < 16 or d[:12] != b"JMXVBMT 0102":
        raise ValueError(f"unsupported BMT magic: {d[:12]!r}")
    count = struct.unpack_from("<I", d, 12)[0]
    p = 16
    mats = []
    for _ in range(count):
        name, p = read_str(d, p)
        if p + 72 > len(d):
            raise ValueError(f"truncated BMT material header at {p}/{len(d)}")
        diff = struct.unpack_from("<4f", d, p)
        amb = struct.unpack_from("<4f", d, p + 16)
        spec = struct.unpack_from("<4f", d, p + 32)
        emis = struct.unpack_from("<4f", d, p + 48)
        shin = struct.unpack_from("<f", d, p + 64)[0]
        flags = struct.unpack_from("<I", d, p + 68)[0]
        p += 72
        tex, p = read_str(d, p)
        if p + 7 > len(d):
            raise ValueError(f"truncated BMT tail at {p}/{len(d)}")
        unk_f = struct.unpack_from("<f", d, p)[0]
        flag_b, flag_w = struct.unpack_from("<BH", d, p + 4)
        p += 7
        mats.append({
            "name": name,
            "diffuse": list(diff),
            "ambient": list(amb),
            "specular": list(spec),
            "emissive": list(emis),
            "shininess": shin,
            "flags": flags,
            "double_sided": bool(flags & 0x01),
            "alpha_test": bool(flags & 0x04) or tex.lower().endswith("_al.ddj"),
            "texture": tex,
            "unk_f": unk_f,
            "flag_b": flag_b,
            "flag_w": flag_w,
        })
    return {"magic": "JMXVBMT 0102", "count": count, "materials": mats, "rem_bytes": len(d) - p}


def parse_bms(path):
    d = open(path, "rb").read()
    magic = d[:12].decode("ascii", errors="replace") if len(d) >= 12 else ""
    if len(d) < 76 or magic not in ("JMXVBMS 0110", "JMXVBMS 0109"):
        raise ValueError(f"unsupported BMS magic: {d[:12]!r}")
    ptrs = list(struct.unpack_from("<12I", d, 12))
    # u60 = (u60_0, lightmap_flag, u60_2); lightmap_flag & 0x400 -> stride 52 with UV1 + lightmap path string
    u60_0, lm_flag, u60_2 = struct.unpack_from("<3I", d, 60)
    has_lm = bool(lm_flag & 0x400)
    stride = 52 if has_lm else BMS_STRIDE

    # Header metadata at offset 0x3c (60) + 12 = 72
    p = 72
    mesh_name, p = read_str(d, p)
    mat_name, p = read_str(d, p)
    if p + 4 > len(d):
        raise ValueError(f"truncated BMS vertexFlags at {p}")
    vflags = struct.unpack_from("<I", d, p)[0]

    # Vertices @ ptrs[0]
    pv = ptrs[0]
    if pv + 4 > len(d):
        raise ValueError(f"bad BMS vert ptr {pv}/{len(d)}")
    vc = struct.unpack_from("<I", d, pv)[0]
    if pv + 4 + vc * stride > len(d):
        raise ValueError(f"truncated BMS verts: count={vc} stride={stride} at {pv}/{len(d)}")
    positions = []
    normals = []
    uvs = []
    uvs1 = [] if has_lm else None
    bad_normals = 0
    for i in range(vc):
        base = pv + 4 + i * stride
        x, y, z, nx, ny, nz, u, v = struct.unpack_from("<8f", d, base)
        if not (math.isfinite(x) and math.isfinite(y) and math.isfinite(z)):
            raise ValueError(f"non-finite vertex pos at {i}")
        if not (math.isfinite(u) and math.isfinite(v)):
            u, v = 0.0, 0.0
        nlen = math.sqrt(nx * nx + ny * ny + nz * nz)
        if not math.isfinite(nlen) or nlen < 1e-6:
            nx, ny, nz = 0.0, 1.0, 0.0
            bad_normals += 1
        else:
            if not (0.5 <= nlen <= 1.5):
                bad_normals += 1
            nx, ny, nz = nx / nlen, ny / nlen, nz / nlen
        positions.append((x, y, z))
        normals.append((nx, ny, nz))
        uvs.append((u, v))
        if has_lm:
            u1, v1 = struct.unpack_from("<2f", d, base + 32)
            if not (math.isfinite(u1) and math.isfinite(v1)):
                u1, v1 = 0.0, 0.0
            uvs1.append((u1, v1))

    # Optional lightmap path right after vertex array when has_lm
    lightmap_path = ""
    if has_lm:
        lm_off = pv + 4 + vc * stride
        if lm_off + 4 <= ptrs[1]:
            try:
                lightmap_path, _ = read_str(d, lm_off)
                lightmap_path = lightmap_path.replace("\\", "/")
            except ValueError:
                lightmap_path = ""

    # Skin @ ptrs[1]
    ps = ptrs[1]
    if ps + 4 > len(d):
        raise ValueError(f"bad BMS skin ptr {ps}/{len(d)}")
    bc = struct.unpack_from("<I", d, ps)[0]
    sp = ps + 4
    bone_names = []
    for _ in range(bc):
        bn, sp = read_str(d, sp)
        bone_names.append(bn)
    skin_end = sp + (vc * BMS_SKIN_BYTES if bc > 0 else 0)
    if skin_end > len(d):
        raise ValueError(f"truncated BMS skin table: end={skin_end}/{len(d)}")

    # Detect later-writer constant shift between skin end and ptrs[2]
    shift = 0
    if skin_end != ptrs[2]:
        cand_shift = skin_end - ptrs[2]
        cand_face = skin_end
        if cand_shift < 0 or cand_face + 4 > len(d):
            raise ValueError(f"BMS skin/face offset mismatch: skin_end={skin_end} ptr2={ptrs[2]}")
        fc_check = struct.unpack_from("<I", d, cand_face)[0]
        if cand_face + 4 + fc_check * BMS_TRI_BYTES != ptrs[3] + cand_shift:
            raise ValueError(f"BMS shifted face mismatch: shift={cand_shift} skin_end={skin_end}")
        shift = cand_shift
        for idx in range(2, len(ptrs)):
            if ptrs[idx]:
                ptrs[idx] += shift

    skin_joints = None
    skin_weights = None
    if bc > 0:
        skin_joints = []
        skin_weights = []
        for i in range(vc):
            b0, w0, b1, w1 = struct.unpack_from("<BHBH", d, sp + i * BMS_SKIN_BYTES)
            if b0 >= bc:
                b0 = 0
            if b1 == 0xFF or b1 >= bc:
                skin_joints.append((b0, 0, 0, 0))
                skin_weights.append((1.0, 0.0, 0.0, 0.0))
            else:
                tot = float(w0 + w1)
                if tot <= 0.0:
                    skin_joints.append((b0, 0, 0, 0))
                    skin_weights.append((1.0, 0.0, 0.0, 0.0))
                else:
                    skin_joints.append((b0, b1, 0, 0))
                    skin_weights.append((w0 / tot, w1 / tot, 0.0, 0.0))

    # Faces @ ptrs[2]
    pf = ptrs[2]
    if pf + 4 > len(d):
        raise ValueError(f"bad BMS face ptr {pf}/{len(d)}")
    fc = struct.unpack_from("<I", d, pf)[0]
    if pf + 4 + fc * BMS_TRI_BYTES > len(d):
        raise ValueError(f"truncated BMS faces: count={fc} at {pf}/{len(d)}")
    indices = list(struct.unpack_from(f"<{fc * 3}H", d, pf + 4))
    max_idx = max(indices) if indices else -1
    if max_idx >= vc:
        raise ValueError(f"BMS face index out of range: max={max_idx} >= vc={vc}")

    # Optional bbox @ ptrs[5]
    bbox = None
    if ptrs[5] and ptrs[5] + 24 <= len(d):
        bbox = list(struct.unpack_from("<6f", d, ptrs[5]))

    # Optional cloth counts @ ptrs[3], ptrs[4]
    cloth_v = struct.unpack_from("<I", d, ptrs[3])[0] if ptrs[3] and ptrs[3] + 4 <= len(d) else 0
    cloth_e = struct.unpack_from("<I", d, ptrs[4])[0] if ptrs[4] and ptrs[4] + 4 <= len(d) else 0

    return {
        "magic": magic,
        "mesh_name": mesh_name,
        "mat_name": mat_name,
        "vertex_flags": vflags,
        "vertex_stride": stride,
        "has_lightmap": has_lm,
        "lightmap_path": lightmap_path,
        "vertex_count": vc,
        "tri_count": fc,
        "positions": positions,
        "normals": normals,
        "uvs": uvs,
        "uvs1": uvs1,
        "bad_normals": bad_normals,
        "bone_names": bone_names,
        "skin_joints": skin_joints,
        "skin_weights": skin_weights,
        "indices": indices,
        "bbox": bbox,
        "cloth_verts": cloth_v,
        "cloth_edges": cloth_e,
        "offset_shift": shift,
    }


def parse_bsk(path):
    d = open(path, "rb").read()
    if len(d) < 16 or d[:12] != b"JMXVBSK 0101":
        raise ValueError(f"unsupported BSK magic: {d[:12]!r}")
    bc = struct.unpack_from("<I", d, 12)[0]
    p = 16
    bones = []
    for i in range(bc):
        if p + 1 > len(d):
            raise ValueError(f"truncated BSK bone {i}")
        btype = d[p]; p += 1
        name, p = read_str(d, p)
        parent, p = read_str(d, p)
        if p + 88 > len(d):
            raise ValueError(f"truncated BSK transforms at bone {i}")
        lq = struct.unpack_from("<4f", d, p); lt = struct.unpack_from("<3f", d, p + 16); p += 28
        wq = struct.unpack_from("<4f", d, p); wt = struct.unpack_from("<3f", d, p + 16); p += 28
        iq = struct.unpack_from("<4f", d, p); it = struct.unpack_from("<3f", d, p + 16); p += 28
        cc = struct.unpack_from("<I", d, p)[0]; p += 4
        children = []
        for _ in range(cc):
            cn, p = read_str(d, p)
            children.append(cn)
        bones.append({
            "index": i,
            "type": btype,
            "name": name,
            "parent": parent,
            "parent_idx": -1,
            "local_q": q_normalize(lq),
            "local_t": lt,
            "stored_world_q": q_normalize(wq),
            "stored_world_t": wt,
            "stored_inv_q": q_normalize(iq),
            "stored_inv_t": it,
            "children": children,
        })
    by_name = {b["name"].lower(): b["index"] for b in bones}
    for b in bones:
        if b["parent"]:
            b["parent_idx"] = by_name.get(b["parent"].lower(), -1)

    # Recompute bind world transforms recursively from local (fixes zeroed Spine_Base nodes!)
    computed = {}
    visiting = set()

    def get_world(idx):
        if idx in computed:
            return computed[idx]
        if idx in visiting:
            raise ValueError(f"BSK cycle detected at bone {bones[idx]['name']}")
        visiting.add(idx)
        b = bones[idx]
        if b["parent_idx"] >= 0:
            pq, pt = get_world(b["parent_idx"])
            wq, wt = compose_qt(pq, pt, b["local_q"], b["local_t"])
        else:
            wq, wt = b["local_q"], b["local_t"]
        visiting.remove(idx)
        computed[idx] = (wq, wt)
        return computed[idx]

    world_mismatch = 0
    for b in bones:
        wq, wt = get_world(b["index"])
        b["world_q"] = wq
        b["world_t"] = wt
        dist = math.sqrt(sum((wt[k] - b["stored_world_t"][k]) ** 2 for k in range(3)))
        if dist > 0.05:
            world_mismatch += 1

    return {
        "magic": "JMXVBSK 0101",
        "bone_count": bc,
        "bones": bones,
        "stored_world_mismatch_bones": world_mismatch,
        "rem_bytes": len(d) - p,
    }


def parse_ban(path):
    d = open(path, "rb").read()
    if len(d) < 20 or d[:12] != b"JMXVBAN 0102":
        raise ValueError(f"unsupported BAN magic: {d[:12]!r}")
    p = 12
    flag_a, flag_b = struct.unpack_from("<2I", d, p); p += 8
    name, p = read_str(d, p)
    if p + 16 > len(d):
        raise ValueError(f"truncated BAN header at {p}")
    duration_ms, field1, field2, frame_count = struct.unpack_from("<4I", d, p); p += 16
    if frame_count < 1 or p + frame_count * 4 + 4 > len(d):
        raise ValueError(f"invalid BAN frame_count={frame_count}")
    frame_times_ms = list(struct.unpack_from(f"<{frame_count}I", d, p)); p += frame_count * 4
    anim_bone_count = struct.unpack_from("<I", d, p)[0]; p += 4
    bones = []
    for _ in range(anim_bone_count):
        bn, p = read_str(d, p)
        if p + 4 > len(d):
            raise ValueError(f"truncated BAN bone {bn}")
        kc = struct.unpack_from("<I", d, p)[0]; p += 4
        if p + kc * 28 > len(d):
            raise ValueError(f"truncated BAN keys for {bn}: kc={kc}")
        keys = []
        for _ in range(kc):
            q = struct.unpack_from("<4f", d, p)
            t = struct.unpack_from("<3f", d, p + 16)
            p += 28
            keys.append((q_normalize(q), t))
        bones.append({"name": bn, "key_count": kc, "keys": keys})

    # Deduplicate equal timestamps keeping first insertion (native map behavior)
    first_by_ms = {}
    for idx, ms in enumerate(frame_times_ms):
        if ms not in first_by_ms:
            first_by_ms[ms] = idx
    ordered = sorted(first_by_ms.items(), key=lambda kv: kv[0])
    return {
        "magic": "JMXVBAN 0102",
        "name": name,
        "flag_a": flag_a,
        "flag_b": flag_b,
        "duration_ms": duration_ms,
        "frame_count": frame_count,
        "unique_frames": len(ordered),
        "times_s": [ms / 1000.0 for ms, _ in ordered],
        "source_indices": [idx for _, idx in ordered],
        "bones": bones,
        "rem_bytes": len(d) - p,
    }


def parse_cpd(path):
    d = open(path, "rb").read()
    if len(d) < 20 or d[:12] != b"JMXVCPD 0101":
        raise ValueError(f"unsupported CPD magic: {d[:12]!r}")
    p_col, p_res = struct.unpack_from("<2I", d, 12)
    # Optional compound name/metadata between 20 and p_col
    strings = []
    if p_res + 4 > len(d):
        raise ValueError(f"bad CPD p_res={p_res}/{len(d)}")
    cnt = struct.unpack_from("<I", d, p_res)[0]
    p = p_res + 4
    resources = []
    for _ in range(cnt):
        s, p = read_str(d, p)
        resources.append(s.replace("\\", "/"))
    return {
        "magic": "JMXVCPD 0101",
        "p_col": p_col,
        "p_res": p_res,
        "resource_count": cnt,
        "resources": resources,
        "rem_bytes": len(d) - p,
    }


_EFP_PATH_RE = re.compile(rb"[A-Za-z0-9_./\\-]{3,160}\.(?:ddj|bms|bmt|bsr|efp|ogg|wav)", re.IGNORECASE)
_EFP_TAG_RE = re.compile(
    rb"(NormalTimeLife|StaticEmit|LinkMode|NormalTimeExtin[A-Za-z]*|"
    rb"ScaleGraph|ColorGraph|AlphaGraph|RotateGraph|PosGraph|"
    rb"Billboard[A-Za-z]*|Mesh[A-Za-z]*|Ribbon[A-Za-z]*|Emit[A-Za-z]*)"
)


def parse_efp_metadata(path):
    """Extract structural header, command tags, and referenced asset paths from JMXVEFF 0010..0013."""
    d = open(path, "rb").read()
    if len(d) < 20:
        raise ValueError(f"truncated EFP file ({len(d)} B)")
    magic = d[:12].decode("ascii", errors="replace")
    if not magic.startswith("JMXVEFF 001"):
        raise ValueError(f"unsupported EFP magic: {magic!r}")
    data_off = struct.unpack_from("<I", d, 12)[0]
    root_name = ""
    try:
        root_name, _ = read_str(d, 16)
    except ValueError:
        root_name = ""
    refs = sorted({m.decode("ascii", errors="replace").replace("\\", "/") for m in _EFP_PATH_RE.findall(d)})
    tags = sorted({m.decode("ascii", errors="replace") for m in _EFP_TAG_RE.findall(d)})
    return {
        "magic": magic,
        "size_bytes": len(d),
        "root_name": root_name,
        "data_offset": data_off,
        "referenced_assets": refs,
        "command_tags": tags,
        "runtime_status": "metadata_only_particle_shader_runtime_not_converted",
    }


# ---------------------------------------------------------------------------
# Pure-Python glTF 2.0 binary (.glb) Writer
# ---------------------------------------------------------------------------
class GlbBuilder:
    def __init__(self):
        self.bin_buf = bytearray()
        self.buffer_views = []
        self.accessors = []
        self.images = []
        self.textures = []
        self.materials = []
        self.meshes = []
        self.nodes = []
        self.skins = []
        self.animations = []

    def _align4(self):
        rem = len(self.bin_buf) % 4
        if rem:
            self.bin_buf.extend(b"\x00" * (4 - rem))

    def add_bytes(self, data, target=None):
        self._align4()
        off = len(self.bin_buf)
        self.bin_buf.extend(data)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target is not None:
            bv["target"] = target
        idx = len(self.buffer_views)
        self.buffer_views.append(bv)
        return idx

    def add_accessor(self, bv_idx, comp_type, count, acc_type, mins=None, maxs=None):
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": count,
            "type": acc_type,
        }
        if mins is not None:
            acc["min"] = mins
        if maxs is not None:
            acc["max"] = maxs
        idx = len(self.accessors)
        self.accessors.append(acc)
        return idx

    def add_png_material(self, name, png_path=None, double_sided=False, alpha_mask=False, diffuse=(1.0, 1.0, 1.0, 1.0), external_uri=None):
        pbr = {"metallicFactor": 0.0, "roughnessFactor": 0.85}
        if external_uri:
            img_idx = len(self.images)
            self.images.append({"uri": external_uri})
            tex_idx = len(self.textures)
            self.textures.append({"source": img_idx})
            pbr["baseColorTexture"] = {"index": tex_idx}
        elif png_path and os.path.isfile(png_path):
            png_bytes = open(png_path, "rb").read()
            bv = self.add_bytes(png_bytes)
            img_idx = len(self.images)
            self.images.append({"bufferView": bv, "mimeType": "image/png"})
            tex_idx = len(self.textures)
            self.textures.append({"source": img_idx})
            pbr["baseColorTexture"] = {"index": tex_idx}
        else:
            pbr["baseColorFactor"] = [float(diffuse[0]), float(diffuse[1]), float(diffuse[2]), float(diffuse[3])]
        mat = {"name": name or "default", "pbrMetallicRoughness": pbr}
        if double_sided:
            mat["doubleSided"] = True
        if alpha_mask:
            mat["alphaMode"] = "MASK"
            mat["alphaCutoff"] = 0.5
        idx = len(self.materials)
        self.materials.append(mat)
        return idx

    def write(self, out_path):
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        self._align4()
        root_nodes = [i for i in range(len(self.nodes))]
        # Determine actual root nodes (not referenced as any child)
        children_set = set()
        for n in self.nodes:
            children_set.update(n.get("children", []))
        root_nodes = [i for i in range(len(self.nodes)) if i not in children_set]

        gltf = {
            "asset": {"version": "2.0", "generator": "JOBSRO Phase 36 p36_jmxv_pipeline.py"},
            "scene": 0,
            "scenes": [{"nodes": root_nodes}],
            "nodes": self.nodes,
            "meshes": self.meshes,
            "buffers": [{"byteLength": len(self.bin_buf)}],
            "bufferViews": self.buffer_views,
            "accessors": self.accessors,
        }
        if self.materials:
            gltf["materials"] = self.materials
        if self.textures:
            gltf["textures"] = self.textures
        if self.images:
            gltf["images"] = self.images
        if self.skins:
            gltf["skins"] = self.skins
        if self.animations:
            gltf["animations"] = self.animations

        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        jpad = (4 - (len(json_bytes) % 4)) % 4
        json_bytes += b" " * jpad

        total_len = 12 + 8 + len(json_bytes) + 8 + len(self.bin_buf)
        with open(out_path, "wb") as f:
            f.write(struct.pack("<4sII", b"glTF", 2, total_len))
            f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
            f.write(json_bytes)
            f.write(struct.pack("<I4s", len(self.bin_buf), b"BIN\x00"))
            f.write(self.bin_buf)
        return total_len


def build_glb_from_jmxv(out_path, bms_list, bsk=None, bmt_mats=None, ban_list=None, png_lookup=None, flip_z=True, external_tex_fn=None):
    """
    Build a glTF 2.0 .glb combining 1+ BMS meshes, optional BSK skeleton,
    optional BMT materials/PNGs, and optional BAN animations.
    """
    gb = GlbBuilder()
    bmt_by_name = {m["name"].lower(): m for m in (bmt_mats or [])}

    # Build skeleton nodes if BSK supplied
    bone_node_idx = []
    bsk_name_to_joint = {}
    skin_idx = None
    skel_root_node = None

    if bsk and bsk["bones"]:
        bones = bsk["bones"]
        base_node = len(gb.nodes)
        for b in bones:
            q = lh_to_rh_quat(b["local_q"]) if flip_z else b["local_q"]
            t = lh_to_rh_vec3(b["local_t"]) if flip_z else b["local_t"]
            node = {
                "name": b["name"],
                "translation": [round(float(x), 6) for x in t],
                "rotation": [round(float(x), 6) for x in q],
            }
            ni = len(gb.nodes)
            gb.nodes.append(node)
            bone_node_idx.append(ni)
            bsk_name_to_joint[b["name"].lower()] = b["index"]
        for b in bones:
            if b["parent_idx"] >= 0:
                pnode = gb.nodes[bone_node_idx[b["parent_idx"]]]
                pnode.setdefault("children", []).append(bone_node_idx[b["index"]])
            elif skel_root_node is None:
                skel_root_node = bone_node_idx[b["index"]]

        # Inverse bind matrices computed from RH-converted recomputed world pose
        ibm_bytes = bytearray()
        for b in bones:
            wq = lh_to_rh_quat(b["world_q"]) if flip_z else b["world_q"]
            wt = lh_to_rh_vec3(b["world_t"]) if flip_z else b["world_t"]
            iq, it = rigid_inv_qt(wq, wt)
            mat = trs_to_mat4_colmajor(iq, it)
            ibm_bytes.extend(struct.pack("<16f", *mat))
        bv_ibm = gb.add_bytes(bytes(ibm_bytes))
        acc_ibm = gb.add_accessor(bv_ibm, 5126, len(bones), "MAT4")  # FLOAT
        skin_idx = len(gb.skins)
        gb.skins.append({
            "inverseBindMatrices": acc_ibm,
            "skeleton": skel_root_node,
            "joints": bone_node_idx,
        })

    # Add each BMS mesh
    mat_cache = {}
    for bms in bms_list:
        mkey = bms["mat_name"].lower()
        if mkey not in mat_cache:
            bmt_m = bmt_by_name.get(mkey)
            png_path = None
            dbl = False
            amask = False
            diff = (0.8, 0.8, 0.8, 1.0)
            if bmt_m:
                dbl = bmt_m["double_sided"]
                amask = bmt_m["alpha_test"]
                diff = bmt_m["diffuse"]
                if png_lookup and bmt_m["texture"]:
                    png_path = png_lookup(bmt_m["texture"])
            elif png_lookup:
                png_path = png_lookup(bms["mat_name"] + ".ddj")
            if "2side" in mkey or "_2s" in mkey:
                dbl = True
            ext_uri = external_tex_fn(png_path) if (external_tex_fn and png_path) else None
            mat_cache[mkey] = gb.add_png_material(
                bms["mat_name"] or bms["mesh_name"],
                png_path=png_path if not ext_uri else None,
                double_sided=dbl,
                alpha_mask=amask,
                diffuse=diff,
                external_uri=ext_uri,
            )
        mat_idx = mat_cache[mkey]

        vc = bms["vertex_count"]
        pos_data = bytearray(vc * 12)
        nrm_data = bytearray(vc * 12)
        uv_data = bytearray(vc * 8)
        pmin = [1e30, 1e30, 1e30]
        pmax = [-1e30, -1e30, -1e30]
        for i in range(vc):
            px, py, pz = lh_to_rh_vec3(bms["positions"][i]) if flip_z else bms["positions"][i]
            nx, ny, nz = lh_to_rh_vec3(bms["normals"][i]) if flip_z else bms["normals"][i]
            u, v = bms["uvs"][i]
            struct.pack_into("<3f", pos_data, i * 12, px, py, pz)
            struct.pack_into("<3f", nrm_data, i * 12, nx, ny, nz)
            struct.pack_into("<2f", uv_data, i * 8, u, v)
            if px < pmin[0]: pmin[0] = px
            if py < pmin[1]: pmin[1] = py
            if pz < pmin[2]: pmin[2] = pz
            if px > pmax[0]: pmax[0] = px
            if py > pmax[1]: pmax[1] = py
            if pz > pmax[2]: pmax[2] = pz

        attrs = {
            "POSITION": gb.add_accessor(gb.add_bytes(bytes(pos_data), 34962), 5126, vc, "VEC3", pmin, pmax),
            "NORMAL": gb.add_accessor(gb.add_bytes(bytes(nrm_data), 34962), 5126, vc, "VEC3"),
            "TEXCOORD_0": gb.add_accessor(gb.add_bytes(bytes(uv_data), 34962), 5126, vc, "VEC2"),
        }
        if bms.get("uvs1"):
            uv1_data = bytearray(vc * 8)
            for i in range(vc):
                u1, v1 = bms["uvs1"][i]
                struct.pack_into("<2f", uv1_data, i * 8, u1, v1)
            attrs["TEXCOORD_1"] = gb.add_accessor(gb.add_bytes(bytes(uv1_data), 34962), 5126, vc, "VEC2")

        use_skin = skin_idx is not None and bool(bms["bone_names"]) and bms["skin_joints"] is not None
        if use_skin:
            # Remap mesh-local bone indices to BSK joint indices
            remap = []
            for bn in bms["bone_names"]:
                ji = bsk_name_to_joint.get(bn.lower())
                remap.append(ji if ji is not None else 0)
            j_data = bytearray(vc * 8)   # UNSIGNED_SHORT VEC4
            w_data = bytearray(vc * 16)  # FLOAT VEC4
            for i in range(vc):
                j0, j1, j2, j3 = bms["skin_joints"][i]
                w0, w1, w2, w3 = bms["skin_weights"][i]
                rj0 = remap[j0] if j0 < len(remap) else 0
                rj1 = remap[j1] if j1 < len(remap) else 0
                struct.pack_into("<4H", j_data, i * 8, rj0, rj1, 0, 0)
                struct.pack_into("<4f", w_data, i * 16, w0, w1, 0.0, 0.0)
            attrs["JOINTS_0"] = gb.add_accessor(gb.add_bytes(bytes(j_data), 34962), 5123, vc, "VEC4")
            attrs["WEIGHTS_0"] = gb.add_accessor(gb.add_bytes(bytes(w_data), 34962), 5126, vc, "VEC4")

        # Triangle indices (reverse winding when Z-flipping!)
        raw_idx = bms["indices"]
        if flip_z:
            idx_list = []
            for t in range(0, len(raw_idx), 3):
                idx_list.append(raw_idx[t])
                idx_list.append(raw_idx[t + 2])
                idx_list.append(raw_idx[t + 1])
        else:
            idx_list = raw_idx
        if vc <= 65535:
            idx_bytes = struct.pack(f"<{len(idx_list)}H", *idx_list)
            idx_acc = gb.add_accessor(gb.add_bytes(idx_bytes, 34963), 5123, len(idx_list), "SCALAR")
        else:
            idx_bytes = struct.pack(f"<{len(idx_list)}I", *idx_list)
            idx_acc = gb.add_accessor(gb.add_bytes(idx_bytes, 34963), 5125, len(idx_list), "SCALAR")

        mesh_idx = len(gb.meshes)
        gb.meshes.append({
            "name": bms["mesh_name"] or f"mesh_{mesh_idx}",
            "primitives": [{
                "attributes": attrs,
                "indices": idx_acc,
                "material": mat_idx,
                "mode": 4,
            }],
        })
        mnode = {"name": bms["mesh_name"] or f"mesh_{mesh_idx}", "mesh": mesh_idx}
        if use_skin:
            mnode["skin"] = skin_idx
        gb.nodes.append(mnode)

    # Add optional BAN animation clips
    if bsk and ban_list:
        for ban in ban_list:
            times = ban["times_s"]
            sidx = ban["source_indices"]
            if len(times) < 1:
                continue
            t_bytes = struct.pack(f"<{len(times)}f", *times)
            t_acc = gb.add_accessor(
                gb.add_bytes(t_bytes), 5126, len(times), "SCALAR",
                [float(times[0])], [float(times[-1])]
            )
            samplers = []
            channels = []
            for ab in ban["bones"]:
                ji = bsk_name_to_joint.get(ab["name"].lower())
                if ji is None:
                    continue
                target_node = bone_node_idx[ji]
                # Guard against mismatched key counts
                if ab["key_count"] < max(sidx) + 1:
                    continue
                r_bytes = bytearray(len(sidx) * 16)
                tr_bytes = bytearray(len(sidx) * 12)
                for k, src_i in enumerate(sidx):
                    q, t = ab["keys"][src_i]
                    if flip_z:
                        q = lh_to_rh_quat(q)
                        t = lh_to_rh_vec3(t)
                    struct.pack_into("<4f", r_bytes, k * 16, q[0], q[1], q[2], q[3])
                    struct.pack_into("<3f", tr_bytes, k * 12, t[0], t[1], t[2])
                r_acc = gb.add_accessor(gb.add_bytes(bytes(r_bytes)), 5126, len(sidx), "VEC4")
                tr_acc = gb.add_accessor(gb.add_bytes(bytes(tr_bytes)), 5126, len(sidx), "VEC3")
                si_r = len(samplers)
                samplers.append({"input": t_acc, "output": r_acc, "interpolation": "LINEAR"})
                channels.append({"sampler": si_r, "target": {"node": target_node, "path": "rotation"}})
                si_t = len(samplers)
                samplers.append({"input": t_acc, "output": tr_acc, "interpolation": "LINEAR"})
                channels.append({"sampler": si_t, "target": {"node": target_node, "path": "translation"}})
            if channels:
                gb.animations.append({"name": ban["name"], "samplers": samplers, "channels": channels})

    return gb.write(out_path)


# ---------------------------------------------------------------------------
# Texture & Resource Indexing (reuses Phase 35 converted PNGs!)
# ---------------------------------------------------------------------------
class AssetIndex:
    def __init__(self, pk2_root, p35_png_root):
        self.pk2_root = pk2_root
        self.p35_png_root = p35_png_root
        self.png_by_name = {}
        self.png_by_rel = {}
        self.bmt_by_name = {}
        self.bsk_by_rel = {}
        self.bsk_by_name = {}
        self.bms_by_rel = {}
        self.bmt_by_rel = {}
        self._build()

    def _build(self):
        # 1. Existing PNGs in extracted_pk2 first
        for dp, _, fns in os.walk(self.pk2_root):
            for fn in fns:
                low = fn.lower()
                fp = os.path.join(dp, fn)
                rel = norm_rel(os.path.relpath(fp, self.pk2_root))
                if low.endswith(".png"):
                    self.png_by_rel[rel] = fp
                    self.png_by_name.setdefault(low, fp)
                elif low.endswith(".bms"):
                    self.bms_by_rel[rel] = fp
                elif low.endswith(".bsk"):
                    self.bsk_by_rel[rel] = fp
                    self.bsk_by_name.setdefault(low, fp)
                elif low.endswith(".bmt"):
                    self.bmt_by_rel[rel] = fp
                    self.bmt_by_name.setdefault(low, fp)
        # 2. Phase 35 newly converted PNGs (DXT2 + standard DDJ)
        if os.path.isdir(self.p35_png_root):
            for dp, _, fns in os.walk(self.p35_png_root):
                for fn in fns:
                    if fn.lower().endswith(".png"):
                        fp = os.path.join(dp, fn)
                        rel = norm_rel(os.path.relpath(fp, self.p35_png_root))
                        self.png_by_rel[rel] = fp
                        self.png_by_name[fn.lower()] = fp

    def find_png(self, tex_ref, hint_dir=""):
        if not tex_ref:
            return None
        base = os.path.splitext(os.path.basename(tex_ref.replace("\\", "/")))[0].lower() + ".png"
        if hint_dir:
            cand = norm_rel(os.path.join(hint_dir, base))
            if cand in self.png_by_rel:
                return self.png_by_rel[cand]
        rel = norm_rel(tex_ref)
        rel_png = os.path.splitext(rel)[0] + ".png"
        for prefix in ("", "data/", "data/prim/mtrl/", "map/"):
            k = prefix + rel_png
            if k in self.png_by_rel:
                return self.png_by_rel[k]
        return self.png_by_name.get(base)


# ---------------------------------------------------------------------------
# Sample Mode (5-item representative validation BEFORE batch!)
# ---------------------------------------------------------------------------
def run_sample(pk2_root, p35_png_root, out_dir):
    idx = AssetIndex(pk2_root, p35_png_root)
    sdir = os.path.join(out_dir, "sample")
    os.makedirs(sdir, exist_ok=True)
    results = []

    def conv_item(label, bms_rels, bsk_rel, bmt_rel, ban_rels=None, out_name=None):
        bms_list = [parse_bms(os.path.join(pk2_root, r)) for r in bms_rels]
        bsk = parse_bsk(os.path.join(pk2_root, bsk_rel)) if bsk_rel else None
        bmt = parse_bmt(os.path.join(pk2_root, bmt_rel)) if bmt_rel else None
        bans = [parse_ban(os.path.join(pk2_root, r)) for r in (ban_rels or [])]
        hint = os.path.dirname(bmt_rel) if bmt_rel else ""
        out_glb = os.path.join(sdir, out_name or f"{label}.glb")
        sz = build_glb_from_jmxv(
            out_glb,
            bms_list=bms_list,
            bsk=bsk,
            bmt_mats=bmt["materials"] if bmt else [],
            ban_list=bans,
            png_lookup=lambda ref: idx.find_png(ref, hint_dir=hint),
            flip_z=True,
        )
        # Verify texture embedding
        raw = open(out_glb, "rb").read()
        jlen = struct.unpack_from("<I", raw, 12)[0]
        gj = json.loads(raw[20:20 + jlen].decode("utf-8"))
        info = {
            "label": label,
            "output": out_glb,
            "size_bytes": sz,
            "meshes": len(bms_list),
            "verts": sum(b["vertex_count"] for b in bms_list),
            "tris": sum(b["tri_count"] for b in bms_list),
            "bones": bsk["bone_count"] if bsk else 0,
            "bsk_world_mismatch_recomputed": bsk["stored_world_mismatch_bones"] if bsk else 0,
            "animations": len(gj.get("animations", [])),
            "anim_channels": sum(len(a.get("channels", [])) for a in gj.get("animations", [])),
            "embedded_images": len(gj.get("images", [])),
            "has_skins": bool(gj.get("skins")),
        }
        results.append(info)
        print(f"  [SAMPLE] {label}: {sz:,} B | v={info['verts']} t={info['tris']} bones={info['bones']} imgs={info['embedded_images']} anims={info['animations']} ch={info['anim_channels']}")
        return info

    # 1. Character (hair + face/body part with matching char skeleton)
    conv_item(
        "char_chinaman",
        ["Data/prim/mesh/char/china/man/chinaman_adventurer_hair.bms",
         "Data/prim/mesh/char/china/man/chinaman_adventurer_face.bms"],
        "Data/prim/skel/char/china/chinaman_skel.bsk",
        "Data/prim/mtrl/char/china/man/chinaman_adventurer.bmt",
    )
    # 2. Weapon
    conv_item(
        "weapon_sword_08",
        ["Data/prim/mesh/item/china/weapon/sword_08.bms"],
        "Data/prim/skel/item/china/weapon/sword_08.bsk",
        "Data/prim/mtrl/item/china/weapon/sword_8_12.bmt",
    )
    # 3. Monster (2side + part1 + part2)
    conv_item(
        "mob_bluetiger",
        ["Data/prim/mesh/mob/china/bluetiger_2side.bms",
         "Data/prim/mesh/mob/china/bluetiger_part1.bms",
         "Data/prim/mesh/mob/china/bluetiger_part2.bms"],
        "Data/prim/skel/mob/china/bluetiger.bsk",
        "Data/prim/mtrl/mob/china/bluetiger.bmt",
    )
    # 4. NPC
    conv_item(
        "npc_kisaeng6",
        ["Data/prim/mesh/npc/china/chinaetc_kisaeng6_body_part1.bms",
         "Data/prim/mesh/npc/china/chinaetc_kisaeng6_body_part2.bms"],
        "Data/prim/skel/npc/china/chinaetc_kisaeng6.bsk",
        "Data/prim/mtrl/npc/china/chinaetc_kisaeng6.bmt",
    )
    # 5. Animation (paired with chinaman character + skill_ch_sword_smash_b.ban)
    conv_item(
        "anim_sword_smash",
        ["Data/prim/mesh/char/china/man/chinaman_adventurer_hair.bms",
         "Data/prim/mesh/char/china/man/chinaman_adventurer_face.bms"],
        "Data/prim/skel/char/china/chinaman_skel.bsk",
        "Data/prim/mtrl/char/china/man/chinaman_adventurer.bmt",
        ban_rels=["Data/prim/ani/char/china/man/skill_ch_sword_smash_b.ban"],
    )

    # Also validate 1 CPD & 1 EFP metadata sample
    cpd_obj = parse_cpd(os.path.join(pk2_root, "Data/compound/dunch3.cpd"))
    cpd_out = os.path.join(sdir, "cpd_dunch3.json")
    json.dump(cpd_obj, open(cpd_out, "w"), indent=2)
    print(f"  [SAMPLE] cpd_dunch3: resources={cpd_obj['resource_count']} rem={cpd_obj['rem_bytes']}")

    efp_obj = parse_efp_metadata(os.path.join(pk2_root, "Particles/skill/china/lightning_gwantong_effect_c.efp"))
    efp_out = os.path.join(sdir, "efp_lightning_gwantong.json")
    json.dump(efp_obj, open(efp_out, "w"), indent=2)
    print(f"  [SAMPLE] efp_lightning_gwantong: refs={len(efp_obj['referenced_assets'])} tags={efp_obj['command_tags'][:6]}")

    summary = {"samples": results, "cpd": cpd_obj, "efp": efp_obj}
    json.dump(summary, open(os.path.join(sdir, "sample_manifest.json"), "w"), indent=2)
    return 0


# ---------------------------------------------------------------------------
# Full Resumable Batch Conversion
# ---------------------------------------------------------------------------
def run_batch(pk2_root, p35_png_root, out_dir, bmt_graph_path=None, bsr_graph_path=None, only_formats=None, resume=True):
    t0 = time.time()
    os.makedirs(out_dir, exist_ok=True)
    prog_path = os.path.join(out_dir, "progress.json")
    prog = json.load(open(prog_path)) if (resume and os.path.isfile(prog_path)) else {}

    fmts = set(only_formats.split(",")) if only_formats else {"bsk", "ban", "cpd", "efp", "bms"}
    print(f"[BATCH] Starting Phase 36 JMXV batch formats={sorted(fmts)} resume={resume}")

    # Load Phase 35 BSR graph for BMS -> BMT texture & BSK skeleton mapping
    bms_to_bmt = {}
    bms_to_bsk = {}
    if bsr_graph_path and os.path.isfile(bsr_graph_path):
        bsr_g = json.load(open(bsr_graph_path))
        for _, refs in bsr_g.items():
            bmts = [r for r in refs if r.lower().endswith(".bmt")]
            bsks = [r for r in refs if r.lower().endswith(".bsk")]
            bmss = [r for r in refs if r.lower().endswith(".bms")]
            bmt_ref = None
            if bmts:
                bmt_ref = norm_rel(bmts[0])
                if not bmt_ref.startswith("data/"):
                    bmt_ref = "data/" + bmt_ref
            bsk_ref = None
            if bsks:
                bsk_ref = norm_rel(bsks[0])
                if not bsk_ref.startswith("data/"):
                    bsk_ref = "data/" + bsk_ref
            for br in bmss:
                nb = norm_rel(br)
                if not nb.startswith("data/"):
                    nb = "data/" + nb
                if bmt_ref:
                    bms_to_bmt.setdefault(nb, bmt_ref)
                if bsk_ref:
                    bms_to_bsk.setdefault(nb, bsk_ref)

    idx = AssetIndex(pk2_root, p35_png_root)
    bmt_cache = {}
    bsk_cache = {}
    used_tex_paths = set()

    def get_bsk_parsed(bsk_rel):
        if not bsk_rel:
            return None
        if bsk_rel in bsk_cache:
            return bsk_cache[bsk_rel]
        fp = idx.bsk_by_rel.get(bsk_rel)
        if not fp:
            bsk_cache[bsk_rel] = None
            return None
        try:
            res = parse_bsk(fp)
        except Exception:
            res = None
        bsk_cache[bsk_rel] = res
        return res

    def get_bmt_mats(bmt_rel):
        if bmt_rel in bmt_cache:
            return bmt_cache[bmt_rel]
        fp = idx.bmt_by_rel.get(bmt_rel)
        if not fp:
            bmt_cache[bmt_rel] = []
            return []
        try:
            res = parse_bmt(fp)["materials"]
        except Exception:
            res = []
        bmt_cache[bmt_rel] = res
        return res

    def save_prog():
        tmp = prog_path + ".tmp"
        with open(tmp, "w") as f:
            json.dump(prog, f, indent=2)
        os.replace(tmp, prog_path)

    # Walk once and bucket files
    buckets = {"bsk": [], "ban": [], "cpd": [], "efp": [], "bms": []}
    for dp, _, fns in os.walk(pk2_root):
        for fn in fns:
            ext = os.path.splitext(fn)[1].lower().lstrip(".")
            if ext in buckets and ext in fmts:
                fp = os.path.join(dp, fn)
                rel = os.path.relpath(fp, pk2_root).replace("\\", "/")
                buckets[ext].append((rel, fp))
    for k in buckets:
        buckets[k].sort()

    def process_fmt(fmt_name, fn):
        if fmt_name not in fmts:
            return
        if prog.get(fmt_name, {}).get("done"):
            print(f"[{fmt_name.upper()}] already complete ({prog[fmt_name]['ok']}/{prog[fmt_name]['total']}) — skipping")
            return
        items = buckets[fmt_name]
        ok = 0
        fail = 0
        errs = Counter()
        extra = Counter()
        ft0 = time.time()
        f_out = os.path.join(out_dir, f"out_{fmt_name}")
        os.makedirs(f_out, exist_ok=True)
        man_path = os.path.join(out_dir, f"manifest_{fmt_name}.jsonl")
        with open(man_path, "w", encoding="utf-8") as mf:
            for i, (rel, fp) in enumerate(items, 1):
                try:
                    rec = fn(rel, fp, f_out)
                    ok += 1
                    rec["rel"] = rel
                    rec["status"] = "ok"
                    if "tag" in rec:
                        extra[rec["tag"]] += 1
                    mf.write(json.dumps(rec) + "\n")
                except Exception as e:
                    fail += 1
                    reason = f"{type(e).__name__}: {str(e).split(':')[0][:80]}"
                    errs[reason] += 1
                    mf.write(json.dumps({"rel": rel, "status": "fail", "error": str(e)[:200]}) + "\n")
                if i % 2000 == 0 or i == len(items):
                    print(f"  [{fmt_name.upper()}] {i}/{len(items)} ok={ok} fail={fail} ({time.time()-ft0:.1f}s)")
        prog[fmt_name] = {
            "done": True,
            "total": len(items),
            "ok": ok,
            "fail": fail,
            "seconds": round(time.time() - ft0, 2),
            "top_errors": errs.most_common(12),
            "extra_counts": dict(extra.most_common(12)),
        }
        save_prog()

    def do_bsk(rel, fp, f_out):
        b = parse_bsk(fp)
        out_p = os.path.join(f_out, os.path.splitext(rel)[0] + ".bsk.json")
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        slim = {
            "magic": b["magic"],
            "bone_count": b["bone_count"],
            "stored_world_mismatch_bones": b["stored_world_mismatch_bones"],
            "bones": [{
                "index": bn["index"],
                "name": bn["name"],
                "parent": bn["parent"],
                "parent_idx": bn["parent_idx"],
                "type": bn["type"],
                "local_q": [round(x, 6) for x in lh_to_rh_quat(bn["local_q"])],
                "local_t": [round(x, 6) for x in lh_to_rh_vec3(bn["local_t"])],
            } for bn in b["bones"]],
        }
        json.dump(slim, open(out_p, "w"), separators=(",", ":"))
        tag = "world_recomputed" if b["stored_world_mismatch_bones"] > 0 else "exact_match"
        return {"bones": b["bone_count"], "rem": b["rem_bytes"], "tag": tag}

    def do_ban(rel, fp, f_out):
        a = parse_ban(fp)
        out_p = os.path.join(f_out, os.path.splitext(rel)[0] + ".ban.json")
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        slim = {
            "magic": a["magic"],
            "name": a["name"],
            "duration_ms": a["duration_ms"],
            "frame_count": a["frame_count"],
            "unique_frames": a["unique_frames"],
            "times_s": [round(t, 6) for t in a["times_s"]],
            "bones": [{
                "name": bn["name"],
                "q": [[round(x, 5) for x in lh_to_rh_quat(bn["keys"][si][0])] for si in a["source_indices"] if si < bn["key_count"]],
                "t": [[round(x, 5) for x in lh_to_rh_vec3(bn["keys"][si][1])] for si in a["source_indices"] if si < bn["key_count"]],
            } for bn in a["bones"]],
        }
        json.dump(slim, open(out_p, "w"), separators=(",", ":"))
        tag = "rem_zero" if a["rem_bytes"] == 0 else f"rem_{a['rem_bytes']}"
        return {"frames": a["unique_frames"], "bones": len(a["bones"]), "dur_ms": a["duration_ms"], "tag": tag}

    def do_cpd(rel, fp, f_out):
        c = parse_cpd(fp)
        out_p = os.path.join(f_out, os.path.splitext(rel)[0] + ".cpd.json")
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        json.dump(c, open(out_p, "w"), separators=(",", ":"))
        tag = "rem_zero" if c["rem_bytes"] == 0 else f"rem_{c['rem_bytes']}"
        return {"res": c["resource_count"], "rem": c["rem_bytes"], "tag": tag}

    def do_efp(rel, fp, f_out):
        e = parse_efp_metadata(fp)
        out_p = os.path.join(f_out, os.path.splitext(rel)[0] + ".efp.json")
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        json.dump(e, open(out_p, "w"), separators=(",", ":"))
        return {"refs": len(e["referenced_assets"]), "tags": len(e["command_tags"]), "tag": e["magic"]}

    def do_bms(rel, fp, f_out):
        m = parse_bms(fp)
        out_p = os.path.join(f_out, os.path.splitext(rel)[0] + ".glb")
        os.makedirs(os.path.dirname(out_p), exist_ok=True)
        nrel = norm_rel(rel)
        bmt_rel = bms_to_bmt.get(nrel)
        bmt_mats = get_bmt_mats(bmt_rel) if bmt_rel else []
        hint = os.path.dirname(bmt_rel) if bmt_rel else ""
        # Attach matching BSK skeleton when BMS is skinned and BSR links a BSK
        bsk_obj = None
        if m["bone_names"]:
            bsk_obj = get_bsk_parsed(bms_to_bsk.get(nrel))
            # Verify at least 1 mesh bone matches BSK; avoid mismatching skeletons
            if bsk_obj:
                bset = {bn["name"].lower() for bn in bsk_obj["bones"]}
                if not any(bn.lower() in bset for bn in m["bone_names"]):
                    bsk_obj = None

        tex_refs = []

        def ext_tex(png_path):
            used_tex_paths.add(png_path)
            tex_refs.append(png_path)
            # Store clean relative path from out_bms/ root (or basename under tex/)
            base_rel = None
            if png_path.startswith(p35_png_root):
                base_rel = os.path.relpath(png_path, p35_png_root).replace("\\", "/")
            elif png_path.startswith(pk2_root):
                base_rel = os.path.relpath(png_path, pk2_root).replace("\\", "/")
            else:
                base_rel = os.path.basename(png_path)
            # Return relative URI from GLB folder to out_dir/tex/<base_rel>
            target_abs = os.path.join(out_dir, "tex", base_rel)
            return os.path.relpath(target_abs, os.path.dirname(out_p)).replace("\\", "/")

        sz = build_glb_from_jmxv(
            out_p,
            bms_list=[m],
            bsk=bsk_obj,
            bmt_mats=bmt_mats,
            png_lookup=lambda ref: idx.find_png(ref, hint_dir=hint),
            flip_z=True,
            external_tex_fn=ext_tex,
        )
        if m["offset_shift"]:
            tag = "shifted_offset"
        elif m["has_lightmap"]:
            tag = "lightmap_uv1"
        elif m["magic"] == "JMXVBMS 0109":
            tag = "legacy_0109"
        elif m["bone_names"] and bsk_obj:
            tag = "skinned_with_bsk"
        elif m["bone_names"]:
            tag = "skinned_no_bsk_link"
        else:
            tag = "rigid"
        return {
            "magic": m["magic"],
            "verts": m["vertex_count"],
            "tris": m["tri_count"],
            "glb_bytes": sz,
            "bones_src": len(m["bone_names"]),
            "has_bsk": bool(bsk_obj),
            "has_lm": m["has_lightmap"],
            "lm_path": m["lightmap_path"],
            "tex_found": len(tex_refs),
            "shift": m["offset_shift"],
            "tag": tag,
        }

    process_fmt("bsk", do_bsk)
    process_fmt("ban", do_ban)
    process_fmt("cpd", do_cpd)
    process_fmt("efp", do_efp)
    process_fmt("bms", do_bms)

    # Save unique referenced texture list for staging PCK packaging (no duplication!)
    if used_tex_paths:
        tex_list_path = os.path.join(out_dir, "referenced_textures.json")
        json.dump(sorted(used_tex_paths), open(tex_list_path, "w"), indent=1)
        print(f"[BATCH] Unique referenced textures: {len(used_tex_paths)} -> {tex_list_path}")

    summary = {"total_seconds": round(time.time() - t0, 2), "unique_textures": len(used_tex_paths), "formats": prog}
    json.dump(summary, open(os.path.join(out_dir, "batch_summary.json"), "w"), indent=2)
    print(f"[BATCH] DONE in {summary['total_seconds']}s -> {os.path.join(out_dir, 'batch_summary.json')}")
    return 0


def main():
    ap = argparse.ArgumentParser(description="JOBSRO Phase 36 JMXV 3D Converter")
    ap.add_argument("--mode", choices=["sample", "batch"], required=True)
    ap.add_argument("--pk2-root", default=DEFAULT_PK2_ROOT)
    ap.add_argument("--p35-png-root", default=DEFAULT_P35_PNG)
    ap.add_argument("--out-dir", default=DEFAULT_OUT_DIR)
    ap.add_argument("--bsr-graph", default="/opt/JOBSRO_STAGING/phase35_assets/batch3_bsr_graph.json")
    ap.add_argument("--only", default=None, help="Comma-separated formats: bsk,ban,cpd,efp,bms")
    ap.add_argument("--no-resume", action="store_true")
    args = ap.parse_args()
    if args.mode == "sample":
        sys.exit(run_sample(args.pk2_root, args.p35_png_root, args.out_dir))
    else:
        sys.exit(run_batch(args.pk2_root, args.p35_png_root, args.out_dir, bsr_graph_path=args.bsr_graph, only_formats=args.only, resume=not args.no_resume))


if __name__ == "__main__":
    main()
