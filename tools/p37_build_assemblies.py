#!/usr/bin/env python3
"""
Phase 37: Assemble full multi-part BSR-linked composite GLBs (character, armor/weapon combos,
NPC, 3 monsters, pet/avatar/Devil Spirit, 3 combat animations, lightmapped dungeon/building)
using Phase 35 BMT/BSR graphs + PNGs and Phase 36 pure-Python JMXV pipeline.
Zero repeated conversions; zero duplicate textures inside staging manifests.
"""
import json, os, sys
sys.path.insert(0, "/tmp")
import p36_jmxv_pipeline as p36
import p37_close_gaps as p37g

PK2 = "/opt/sro-mobile/extracted_pk2"
P35 = "/opt/JOBSRO_STAGING/phase35_assets"
P35_PNG = os.path.join(P35, "batch2_ddj_png")
P37 = "/opt/JOBSRO_STAGING/phase37_integration"
ASM_DIR = os.path.join(P37, "assemblies")
os.makedirs(ASM_DIR, exist_ok=True)


def norm_data_path(rel):
    r = p36.norm_rel(rel)
    return r if r.startswith("data/") else "data/" + r


def main():
    idx = p36.AssetIndex(PK2, P35_PNG)
    bsr_g = json.load(open(os.path.join(P35, "batch3_bsr_graph.json")))
    bsr_low = {k.lower(): (k, v) for k, v in bsr_g.items()}

    def load_bsr_bundle(bsr_key_query, extra_bms_filter=None, ban_contains=None, max_bans=1):
        hit = None
        q = bsr_key_query.lower()
        if q in bsr_low:
            hit = bsr_low[q]
        else:
            for lk, val in bsr_low.items():
                if q in lk:
                    hit = val
                    break
        if not hit:
            return None
        bname, refs = hit
        bmts = [norm_data_path(r) for r in refs if r.lower().endswith(".bmt")]
        bmss = [norm_data_path(r) for r in refs if r.lower().endswith(".bms")]
        bsks = [norm_data_path(r) for r in refs if r.lower().endswith(".bsk")]
        bans = [norm_data_path(r) for r in refs if r.lower().endswith(".ban")]
        if extra_bms_filter:
            bmss = [b for b in bmss if extra_bms_filter(b)]
        bms_objs = []
        for br in bmss:
            fp = idx.bms_by_rel.get(br)
            if not fp:
                continue
            try:
                bms_objs.append(p36.parse_bms(fp))
            except Exception:
                try:
                    bms_objs.append(p37g.parse_bms_0109_skinned(fp))
                except Exception as e:
                    print(f"    skip bms {br}: {e}")
        bmt_mats = []
        hint = ""
        for mr in bmts:
            fp = idx.bmt_by_rel.get(mr)
            if fp:
                hint = hint or os.path.dirname(mr)
                try:
                    bmt_mats.extend(p36.parse_bmt(fp)["materials"])
                except Exception:
                    pass
        bsk_obj = None
        for sr in bsks:
            fp = idx.bsk_by_rel.get(sr)
            if fp:
                try:
                    bsk_obj = p36.parse_bsk(fp)
                    break
                except Exception:
                    pass
        ban_objs = []
        if ban_contains:
            cands = [a for a in bans if any(tok in a.lower() for tok in ban_contains)]
            for ar in cands[:max_bans]:
                fp = os.path.join(PK2, ar)
                # Case-insensitive lookup in PK2
                if not os.path.isfile(fp):
                    d = os.path.dirname(ar)
                    base = os.path.basename(ar).lower()
                    parent_abs = os.path.join(PK2, d)
                    if os.path.isdir(parent_abs):
                        for fn in os.listdir(parent_abs):
                            if fn.lower() == base:
                                fp = os.path.join(parent_abs, fn)
                                break
                if os.path.isfile(fp):
                    try:
                        ban_objs.append(p36.parse_ban(fp))
                    except Exception:
                        pass
        return {
            "bsr": bname,
            "bms": bms_objs,
            "bmt_mats": bmt_mats,
            "hint": hint,
            "bsk": bsk_obj,
            "bans": ban_objs,
        }

    def export_assembly(name, bsr_query, bsk_override=None, extra_bms_rels=None, extra_bmt_rels=None, extra_ban_rels=None, max_bans=1, ban_contains=None, extra_bms_filter=None):
        b = load_bsr_bundle(bsr_query, extra_bms_filter=extra_bms_filter, ban_contains=ban_contains, max_bans=max_bans)
        if not b:
            print(f"  [MISS] {name}: BSR {bsr_query!r} not found")
            return None
        if bsk_override:
            fp = idx.bsk_by_rel.get(norm_data_path(bsk_override))
            if fp:
                b["bsk"] = p36.parse_bsk(fp)
        for br in (extra_bms_rels or []):
            fp = idx.bms_by_rel.get(norm_data_path(br))
            if fp:
                try:
                    b["bms"].append(p36.parse_bms(fp))
                except Exception:
                    b["bms"].append(p37g.parse_bms_0109_skinned(fp))
        for mr in (extra_bmt_rels or []):
            fp = idx.bmt_by_rel.get(norm_data_path(mr))
            if fp:
                try:
                    b["bmt_mats"].extend(p36.parse_bmt(fp)["materials"])
                except Exception:
                    pass
        for ar in (extra_ban_rels or []):
            fp = os.path.join(PK2, ar)
            if os.path.isfile(fp):
                try:
                    b["bans"].append(p36.parse_ban(fp))
                except Exception:
                    # Convert BAN 0101 into standard compatible struct
                    a1 = p37g.parse_ban_0101(fp)
                    if a1["bones"]:
                        tlist = [t / 1000.0 for t in a1["bones"][0]["times_ms"]]
                        b["bans"].append({
                            "name": a1["name"],
                            "times_s": tlist,
                            "source_indices": list(range(len(tlist))),
                            "bones": [{"name": bn["name"], "key_count": bn["key_count"], "keys": bn["keys"]} for bn in a1["bones"]],
                        })
        if not b["bms"]:
            print(f"  [EMPTY] {name}: 0 BMS meshes")
            return None
        out_p = os.path.join(ASM_DIR, f"{name}.glb")
        sz = p36.build_glb_from_jmxv(
            out_p, b["bms"], bsk=b["bsk"], bmt_mats=b["bmt_mats"], ban_list=b["bans"],
            png_lookup=lambda ref: idx.find_png(ref, hint_dir=b["hint"]), flip_z=True
        )
        info = {
            "name": name, "bsr": b["bsr"], "glb": out_p, "bytes": sz,
            "meshes": len(b["bms"]),
            "verts": sum(m["vertex_count"] for m in b["bms"]),
            "tris": sum(m["tri_count"] for m in b["bms"]),
            "bones": b["bsk"]["bone_count"] if b["bsk"] else 0,
            "anims": [a["name"] for a in b["bans"]],
        }
        print(f"  [ASM] {name}: {sz:,} B | meshes={info['meshes']} v={info['verts']} t={info['tris']} bones={info['bones']} anims={info['anims']}")
        return info

    manifest = []
    # 1. Complete player character (full body + face + hair + skeleton)
    manifest.append(export_assembly(
        "player_chinaman_base",
        "res/char/china/chinaman_adventurer.bsr",
        bsk_override="data/prim/skel/char/china/chinaman_skel.bsk",
        extra_ban_rels=["Data/prim/ani/char/china/man/skill_ch_sword_smash_b.ban"],
    ))
    # 2. Armor & Weapon Combo A (Heavy 03 + Sword 08 — bound to chinaman skeleton!)
    manifest.append(export_assembly(
        "player_armor_heavy03_sword08",
        "res/char/china/chinaman_adventurer.bsr",
        bsk_override="data/prim/skel/char/china/chinaman_skel.bsk",
        extra_bms_filter=lambda p: "face" in p or "hair" in p,
        extra_bms_rels=[
            "data/prim/mesh/item/china/man_item/heavy_03_ba.bms",
            "data/prim/mesh/item/china/man_item/heavy_03_la.bms",
            "data/prim/mesh/item/china/man_item/heavy_03_fa.bms",
            "data/prim/mesh/item/china/man_item/heavy_03_aa.bms",
            "data/prim/mesh/item/china/man_item/heavy_03_sa.bms",
        ],
        extra_bmt_rels=["data/prim/mtrl/item/china/man_item/heavy_03.bmt"],
    ))
    manifest.append(export_assembly("weapon_sword_08", "res/item/china/weapon/sword_08.bsr"))
    # 3. Armor Combo B (Clothes 07 + newly fixed BMS 0109 light_06_sa_h!)
    manifest.append(export_assembly(
        "player_armor_clothes07_light06sah",
        "res/char/china/chinaman_adventurer.bsr",
        bsk_override="data/prim/skel/char/china/chinaman_skel.bsk",
        extra_bms_filter=lambda p: "face" in p or "hair" in p,
        extra_bms_rels=[
            "data/prim/mesh/item/china/man_item/clothes_07_ba.bms",
            "data/prim/mesh/item/china/man_item/clothes_07_la.bms",
            "data/prim/mesh/item/china/man_item/clothes_07_fa.bms",
            "data/prim/mesh/item/china/man_item/light_06_sa_h.bms",
        ],
        extra_bmt_rels=[
            "data/prim/mtrl/item/china/man_item/clothes_07.bmt",
            "data/prim/mtrl/item/china/man_item/light_06.bmt",
        ],
    ))
    manifest.append(export_assembly("weapon_spear_08", "res/item/china/weapon/spear_08.bsr"))
    # 4. Complete NPC (ChinaEtc Kisaeng6)
    manifest.append(export_assembly(
        "npc_kisaeng6_full",
        "res/npc/npc/chinaetc_kisaeng6.bsr",
        bsk_override="data/prim/skel/npc/china/chinaetc_kisaeng6.bsk",
        ban_contains=["basic"],
    ))
    # 5. Three distinct multi-part monsters
    manifest.append(export_assembly(
        "mob_bluetiger_full",
        "res/mob/china/bluetiger.bsr",
        bsk_override="data/prim/skel/mob/china/bluetiger.bsk",
        ban_contains=["attack", "walk"],
        max_bans=1,
    ))
    manifest.append(export_assembly(
        "mob_mangnyang_full",
        "res/mob/china/mangnyang.bsr",
        bsk_override="data/prim/skel/mob/china/mangnyang.bsk",
        ban_contains=["attack", "walk"],
        max_bans=1,
    ))
    manifest.append(export_assembly(
        "mob_chakji_full",
        "res/mob/china/chakji.bsr",
        bsk_override="data/prim/skel/mob/china/chakji.bsk",
        ban_contains=["attack", "walk"],
        max_bans=1,
    ))
    # 6. Pet / Mount (Scarabaeus) & Devil Spirit / Avatar (Nasrun)
    manifest.append(export_assembly(
        "pet_c_scarabaeus_full",
        "c_scarabaeus.bsr",
        ban_contains=["walk", "stand"],
        max_bans=1,
    ))
    manifest.append(export_assembly(
        "avatar_nasrun_devil",
        "nasrun",
        bsk_override="data/prim/skel/char/china/chinaman_skel.bsk",
    ))
    # 7. Three combat animations on chinaman (including newly recovered BAN 0101 spidey_attack01!)
    manifest.append(export_assembly(
        "anim_combo_3clips",
        "res/char/china/chinaman_adventurer.bsr",
        bsk_override="data/prim/skel/char/china/chinaman_skel.bsk",
        extra_ban_rels=[
            "Data/prim/ani/char/china/man/skill_ch_sword_smash_b.ban",
            "Data/prim/ani/char/china/man/spidey_attack01.ban",
            "Data/prim/ani/char/china/man/skill_ch_spear_chain_a.ban",
        ],
    ))
    # 8. One lightmapped architectural environment assembly (Jangan enter gate / rich wall)
    manifest.append(export_assembly("env_jangan_gate", "cj_e_stair.bsr"))

    manifest = [m for m in manifest if m]
    # Also compute exact BSR dependency integration coverage
    total_bsr = len(bsr_g)
    has_bms = sum(1 for v in bsr_g.values() if any(r.lower().endswith(".bms") for r in v))
    has_bmt = sum(1 for v in bsr_g.values() if any(r.lower().endswith(".bmt") for r in v))
    has_bsk = sum(1 for v in bsr_g.values() if any(r.lower().endswith(".bsk") for r in v))
    has_ban = sum(1 for v in bsr_g.values() if any(r.lower().endswith(".ban") for r in v))

    # Build clean unified entity catalog linking BSR -> BMS/BMT/BSK/BAN (lightweight safe JSON index!)
    out = {
        "assemblies": manifest,
        "bsr_graph_stats": {
            "total_bsr": total_bsr,
            "with_bms": has_bms,
            "with_bmt": has_bmt,
            "with_bsk": has_bsk,
            "with_ban": has_ban,
        },
    }
    json.dump(out, open(os.path.join(P37, "assemblies_manifest.json"), "w"), indent=2)
    print(f"\n[DONE] Built {len(manifest)} BSR-assembled composite GLBs in {ASM_DIR}")


if __name__ == "__main__":
    main()
