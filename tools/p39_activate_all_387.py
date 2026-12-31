#!/usr/bin/env python3
"""
Phase 39 Step 2: Incrementally activate ALL remaining 387 BSR entities (185 mob, 163 npc, 39 cos)
not yet in live PCKs or Phase 38. Prioritizes gameplay-referenced entities first, preserves all
existing live + Phase 38 modelmap keys, and honestly records every empty/broken/missing BSR.
"""
import json, os, sys, time
from collections import Counter
sys.path.insert(0, "/tmp")
import p36_jmxv_pipeline as p36
import p37_close_gaps as p37g
import p38_build_new_entities as p38b

PK2 = "/opt/sro-mobile/extracted_pk2"
P35 = "/opt/JOBSRO_STAGING/phase35_assets"
P35_PNG = os.path.join(P35, "batch2_ddj_png")
P38 = "/opt/JOBSRO_STAGING/phase38_runtime"
P39 = "/opt/JOBSRO_STAGING/phase39_complete"
OUT_MODELS = os.path.join(P39, "models")
os.makedirs(OUT_MODELS, exist_ok=True)


def main():
    t0 = time.time()
    idx = p36.AssetIndex(PK2, P35_PNG)
    bsr_g = json.load(open(os.path.join(P35, "batch3_bsr_graph.json")))
    rem = json.load(open(os.path.join(P39, "remaining_bsrs.json")))
    p38_mm = json.load(open(os.path.join(P38, "p38_modelmap_ext.json")))
    server_mm = json.load(open("/opt/sro-mobile/app/server/data/modelmap.json"))["models"]
    protected_keys = set(server_mm.keys()) | set(p38_mm.keys())

    # Gameplay priority check (server mobs.json / npcshops / pets / mounts)
    server_mobs = json.load(open("/opt/sro-mobile/app/server/data/mobs.json"))
    sm_list = server_mobs.get("mobs", server_mobs)
    priority_stems = set()
    for m in sm_list:
        priority_stems.add(str(m.get("id", "")).replace("mob_", "").lower())
        priority_stems.add(str(m.get("modelKey", "")).replace("mob_", "").lower())

    ok_cnt = Counter()
    fail_cnt = Counter()
    fail_items = []
    built_items = []
    modelmap_ext = {}
    clip_stats = Counter()
    skel_stats = Counter()
    total_bytes = 0

    for cat in ["mob", "npc", "cos"]:
        items = rem[cat]
        # Sort gameplay-referenced & non-die entities first
        items = sorted(items, key=lambda x: (
            0 if x["stem"].lower() in priority_stems else 1,
            1 if x["stem"].lower().endswith("_die") else 0,
            x["stem"].lower(),
        ))
        for i, it in enumerate(items, 1):
            stem = it["stem"]
            bsr_key = it["bsr"]
            refs = bsr_g.get(bsr_key, [])
            bmss = [p38b.norm_data(r) for r in refs if r.lower().endswith(".bms")]
            bmts = [p38b.norm_data(r) for r in refs if r.lower().endswith(".bmt")]
            bsks = [p38b.norm_data(r) for r in refs if r.lower().endswith(".bsk")]
            bans = [p38b.norm_data(r) for r in refs if r.lower().endswith(".ban")]

            bms_objs = []
            missing_bms = 0
            for br in bmss:
                fp = idx.bms_by_rel.get(br)
                if not fp:
                    missing_bms += 1
                    continue
                try:
                    bms_objs.append(p36.parse_bms(fp))
                except Exception:
                    try:
                        bms_objs.append(p37g.parse_bms_0109_skinned(fp))
                    except Exception:
                        missing_bms += 1

            if not bms_objs:
                fail_cnt[cat] += 1
                reason = "no_bms_in_bsr" if not bmss else "all_bms_missing_or_unparseable"
                fail_items.append({"cat": cat, "stem": stem, "bsr": bsr_key, "reason": reason})
                continue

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
            clip_roles = []
            if bsk_obj:
                skel_stats["with_bsk"] += 1
                for role, ar in p38b.pick_anims(bans, max_clips=3):
                    fp = p38b.find_ci_file(PK2, ar)
                    if not fp:
                        continue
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
                    a_named = dict(a)
                    a_named["name"] = role
                    ban_objs.append(a_named)
                    clip_roles.append(role)
            else:
                skel_stats["no_bsk_rigid"] += 1

            for r in clip_roles:
                clip_stats[r] += 1

            out_glb = os.path.join(OUT_MODELS, f"{stem}.glb")
            try:
                sz = p36.build_glb_from_jmxv(
                    out_glb, bms_objs, bsk=bsk_obj, bmt_mats=bmt_mats, ban_list=ban_objs,
                    png_lookup=lambda ref: idx.find_png(ref, hint_dir=hint), flip_z=True
                )
            except Exception as e:
                fail_cnt[cat] += 1
                fail_items.append({"cat": cat, "stem": stem, "bsr": bsr_key, "reason": f"glb_export_err: {str(e)[:120]}"})
                continue

            total_bytes += sz
            ys = [v[1] for m in bms_objs for v in m["positions"]]
            est_h = round(max(0.8, (max(ys) - min(ys)) * 0.15), 2) if ys else 1.8
            mkey = f"mob_{stem}" if cat == "mob" else (f"npc_{stem}" if cat == "npc" else f"mount_{stem}")
            if mkey not in protected_keys and mkey not in modelmap_ext:
                modelmap_ext[mkey] = {"file": stem, "scale": 0.15, "height": est_h, "p39": True}
            ok_cnt[cat] += 1
            built_items.append({
                "cat": cat, "stem": stem, "key": mkey, "bytes": sz,
                "meshes": len(bms_objs), "missing_bms": missing_bms,
                "bones": bsk_obj["bone_count"] if bsk_obj else 0,
                "clips": clip_roles, "height": est_h,
                "gameplay_priority": stem.lower() in priority_stems,
            })
            if i % 50 == 0 or i == len(items):
                print(f"  [{cat.upper()}] {i}/{len(items)} ok={ok_cnt[cat]} fail={fail_cnt[cat]} ({time.time()-t0:.1f}s)")

    json.dump(modelmap_ext, open(os.path.join(P39, "p39_modelmap_ext.json"), "w"), indent=2)
    summary = {
        "total_seconds": round(time.time() - t0, 2),
        "total_bytes": total_bytes,
        "total_mib": round(total_bytes / (1024 * 1024), 2),
        "ok_by_cat": dict(ok_cnt),
        "fail_by_cat": dict(fail_cnt),
        "total_ok": sum(ok_cnt.values()),
        "total_fail": sum(fail_cnt.values()),
        "modelmap_ext_keys": len(modelmap_ext),
        "skel_stats": dict(skel_stats),
        "clip_stats": dict(clip_stats),
        "failures": fail_items,
        "items": built_items,
    }
    json.dump(summary, open(os.path.join(P39, "p39_activation_summary.json"), "w"), indent=2)
    print(f"\n[DONE] P39 activated {summary['total_ok']}/{summary['total_ok']+summary['total_fail']} ({summary['total_mib']} MiB) in {summary['total_seconds']}s | fails={summary['total_fail']}")
    if fail_items:
        print("  FAIL SAMPLES:", fail_items[:10])


if __name__ == "__main__":
    main()
