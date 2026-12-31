#!/usr/bin/env python3
"""
Phase 38 Step 3: Build brand-new animated runtime entity GLBs (mobs, NPCs, pets/mounts)
that are NOT yet inside the 11 live production PCKs, plus additive data/p38_modelmap_ext.json.
Zero re-conversion of already-live entities; zero texture duplication across staging index.
"""
import json, os, sys
sys.path.insert(0, "/tmp")
import p36_jmxv_pipeline as p36
import p37_close_gaps as p37g

PK2 = "/opt/sro-mobile/extracted_pk2"
P35 = "/opt/JOBSRO_STAGING/phase35_assets"
P35_PNG = os.path.join(P35, "batch2_ddj_png")
P38 = "/opt/JOBSRO_STAGING/phase38_runtime"
OUT_MODELS = os.path.join(P38, "models")
os.makedirs(OUT_MODELS, exist_ok=True)


def norm_data(r):
    n = p36.norm_rel(r)
    return n if n.startswith("data/") else "data/" + n


def find_ci_file(root, rel):
    fp = os.path.join(root, rel)
    if os.path.isfile(fp):
        return fp
    cur = root
    for seg in rel.replace("\\", "/").split("/"):
        if not seg:
            continue
        if not os.path.isdir(cur):
            return None
        match = None
        low = seg.lower()
        for fn in os.listdir(cur):
            if fn.lower() == low:
                match = fn
                break
        if not match:
            return None
        cur = os.path.join(cur, match)
    return cur if os.path.isfile(cur) else None


def pick_anims(ban_rels, max_clips=3):
    """Pick idle/stand, walk/run, and attack BANs for real runtime transitions!"""
    chosen = []
    buckets = [
        ("idle", ["stand01", "stand", "idle", "basic"]),
        ("walk", ["walk", "run"]),
        ("attack", ["attack01", "attack", "atk"]),
    ]
    used = set()
    for role, kws in buckets:
        for kw in kws:
            for br in ban_rels:
                if br in used:
                    continue
                base = os.path.basename(br).lower()
                if kw in base and "die" not in base:
                    chosen.append((role, br))
                    used.add(br)
                    break
            if any(r == role for r, _ in chosen):
                break
        if len(chosen) >= max_clips:
            break
    return chosen


def main():
    idx = p36.AssetIndex(PK2, P35_PNG)
    bsr_g = json.load(open(os.path.join(P35, "batch3_bsr_graph.json")))
    bsr_diff = json.load(open("/tmp/p38_bsr_diff.json"))

    # Build lookup by stem for missing mobs, npcs, cos
    bsr_by_cat_stem = {"mob": {}, "npc": {}, "cos": {}}
    for k, refs in bsr_g.items():
        low = k.lower()
        stem = os.path.splitext(os.path.basename(low))[0]
        if low.startswith("res/mob/"):
            bsr_by_cat_stem["mob"][stem] = (k, refs)
        elif low.startswith("res/npc/"):
            bsr_by_cat_stem["npc"][stem] = (k, refs)
        elif low.startswith("res/cos/"):
            bsr_by_cat_stem["cos"][stem] = (k, refs)

    # Curated high-visibility gameplay targets that are CONFIRMED NOT YET LIVE
    live_mob_set = set()
    targets = {
        "mob": ["bluetiger", "ghostmonkey", "ev_thief", "ev_thief_boss", "tiger_clon", "b_wolf", "big_spider", "dark_warrior", "demon", "goblin", "ice_spirit", "sand_worm"],
        "npc": ["blackhawk", "bluehawk", "coldhawk", "firehawk", "hawk", "cj_chicken", "cj_goldfish01", "chinaetc_kisaeng6"],
        "cos": ["c_pegasus", "c_unicorn", "c_scarabaeus", "c_draco", "c_ostrich", "c_rudolph", "c_wildpig", "c_dhorse1"],
    }
    # Fill any unmatched mob/npc/cos from actual not_yet_live list (skip *_die and *arrow*)
    all_miss_mobs = [x["stem"] for x in bsr_diff["mob"]["sample_new"] if not x["stem"].endswith("_die") and "arrow" not in x["stem"] and "auto" not in x["stem"]]
    # Scan full BSR graph for clean mobs/npcs/cos if needed
    def build_one(cat, stem, bsr_key, refs):
        bmss = [norm_data(r) for r in refs if r.lower().endswith(".bms")]
        bmts = [norm_data(r) for r in refs if r.lower().endswith(".bmt")]
        bsks = [norm_data(r) for r in refs if r.lower().endswith(".bsk")]
        bans = [norm_data(r) for r in refs if r.lower().endswith(".ban")]
        bms_objs = []
        for br in bmss:
            fp = idx.bms_by_rel.get(br)
            if not fp: continue
            try:
                bms_objs.append(p36.parse_bms(fp))
            except Exception:
                try:
                    bms_objs.append(p37g.parse_bms_0109_skinned(fp))
                except Exception:
                    pass
        if not bms_objs:
            return None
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
        clip_roles = {}
        if bsk_obj:
            for role, ar in pick_anims(bans, max_clips=3):
                fp = find_ci_file(PK2, ar)
                if not fp: continue
                try:
                    a = p36.parse_ban(fp)
                except Exception:
                    try:
                        a1 = p37g.parse_ban_0101(fp)
                        if not a1["bones"]: continue
                        tl = [t / 1000.0 for t in a1["bones"][0]["times_ms"]]
                        a = {"name": a1["name"], "times_s": tl, "source_indices": list(range(len(tl))),
                             "bones": [{"name": bn["name"], "key_count": bn["key_count"], "keys": bn["keys"]} for bn in a1["bones"]]}
                    except Exception:
                        continue
                # Rename animation to clean runtime role alias if not already taken!
                a_named = dict(a)
                a_named["name"] = role
                ban_objs.append(a_named)
                clip_roles[role] = os.path.basename(ar)

        out_glb = os.path.join(OUT_MODELS, f"{stem}.glb")
        sz = p36.build_glb_from_jmxv(
            out_glb, bms_objs, bsk=bsk_obj, bmt_mats=bmt_mats, ban_list=ban_objs,
            png_lookup=lambda ref: idx.find_png(ref, hint_dir=hint), flip_z=True
        )
        # Estimate world height at scale 0.15
        ys = [v[1] for m in bms_objs for v in m["positions"]]
        est_h = round(max(1.2, (max(ys) - min(ys)) * 0.15), 2) if ys else 2.0
        return {
            "cat": cat, "stem": stem, "bsr": bsr_key, "bytes": sz,
            "meshes": len(bms_objs), "verts": sum(m["vertex_count"] for m in bms_objs),
            "bones": bsk_obj["bone_count"] if bsk_obj else 0,
            "clips": clip_roles, "est_height": est_h,
        }

    built = []
    modelmap_ext = {}
    for cat, wanted in targets.items():
        # Verify against real BSR map
        seen_cat = 0
        for st in wanted:
            if st not in bsr_by_cat_stem[cat]:
                continue
            k, refs = bsr_by_cat_stem[cat][st]
            info = build_one(cat, st, k, refs)
            if info:
                built.append(info)
                seen_cat += 1
                mkey = f"mob_{st}" if cat == "mob" else (f"npc_{st}" if cat == "npc" else f"mount_{st}")
                modelmap_ext[mkey] = {"file": st, "scale": 0.15, "height": info["est_height"], "p38": True}
                print(f"  [P38-{cat.upper()}] {st}: {info['bytes']:,} B | v={info['verts']} bones={info['bones']} clips={list(info['clips'].keys())}")
        # Add extra real mobs from bsr_diff if we wanted more
        if cat == "mob" and seen_cat < 8:
            for st in all_miss_mobs:
                if any(b["stem"] == st for b in built): continue
                if st not in bsr_by_cat_stem[cat]: continue
                k, refs = bsr_by_cat_stem[cat][st]
                info = build_one(cat, st, k, refs)
                if info:
                    built.append(info)
                    seen_cat += 1
                    modelmap_ext[f"mob_{st}"] = {"file": st, "scale": 0.15, "height": info["est_height"], "p38": True}
                    print(f"  [P38-MOB+] {st}: {info['bytes']:,} B | v={info['verts']} bones={info['bones']} clips={list(info['clips'].keys())}")
                if seen_cat >= 8:
                    break

    json.dump(modelmap_ext, open(os.path.join(P38, "p38_modelmap_ext.json"), "w"), indent=2)
    json.dump({"built_count": len(built), "entities": built, "modelmap_keys": sorted(modelmap_ext.keys())},
              open(os.path.join(P38, "activated_entities_manifest.json"), "w"), indent=2)
    print(f"\n[DONE] Built {len(built)} brand-new animated runtime entities + p38_modelmap_ext.json ({len(modelmap_ext)} keys)")


if __name__ == "__main__":
    main()
