# JOBSRO — End-to-End Player Journey & Acceptance Matrix

> **Updated:** 2026-12-31 · **Client baseline:** APK v11 / `PROTO=10` · **Asset baseline:** Phase 39 staging decision A.

A server/headless pass is not proof of physical Android rendering. Phase 28 verified an earlier v9 baseline on Samsung SM-A165F; v11 and Phase 35–39 additions remain NOT TESTED on the device.

| # | Player stage | Current implementation | Status | Device / remaining |
|---|---|---|---|---|
| 1 | Launch / resource download | 11 live production PCK baseline; staging combined PCK smoke 16/16 | Implemented baseline | APK v11 device acceptance NOT TESTED |
| 2 | Login / session | Login + auth + resume token | Implemented baseline | v11 NOT TESTED; SMTP recovery/captcha pending |
| 3 | Password recovery / captcha | Honest 503 when SMTP not configured | Partial | Configure approved SMTP/provider |
| 4 | Character select / preview | Login Roc continuity, +plus and Devil Spirit preview | Implemented headless | v11 physical test NOT TESTED |
| 5 | Character create / return to select | Lifecycle path validated 3/3 headless | Implemented headless | v11 physical test NOT TESTED |
| 6 | Enter world / spawn | Existing live world and Phase 28 Jangan device baseline; Phase 39 test used a ground fallback for its terrain probe | Partial acceptance | Re-run current build on device; do not treat fallback render as full terrain pass |
| 7 | Movement / camera / collision | Existing movement and touch paths | Implemented baseline | v11 physical test NOT TESTED |
| 8 | Gold / EXP / SP / level / stats | Server and SQL progression path | Implemented baseline | Balance/parity and current device acceptance |
| 9 | Silk / Item Mall | Mall and wallet transaction foundation | Partial | Real Silk gateway/redemption incomplete |
| 10 | Inventory / equipment / storage | Inventory, bank, equipment; Phase 39 male/female armor visual tests | Implemented baseline | New staged assets not tested on phone; Alchemy/durability incomplete |
| 11 | Skills / mastery / buffs / combat | Skill server, PvP, Return Buff, native FX2 reader | Partial | Full skill matrix and physical effect QA remain |
| 12 | Monsters / drops / NPC shops | 305/305 mob and 250/251 NPC assets activated across live+staging; existing world/shop flows | Partial | Full behavior/drop parity and device QA remain |
| 13 | Quests | Quest persistence and UI | Partial | Full localization and parity review |
| 14 | Return / Reverse Return + Buff confirmation | One-shot server confirmation and client window in v11 | Implemented automated | v11 device NOT TESTED |
| 15 | PvP Cape / Duel | Server Cape validation and Duel flows | Implemented automated baseline | Multi-device physical match NOT TESTED |
| 16 | Open-world PK / Karma | Server persistence + v10+ client UI wiring | Implemented automated baseline | v11 device NOT TESTED; exact vSRO constants partly UNKNOWN |
| 17 | Arena / CTF / Survival | UTC scheduler and WS contracts | Implemented automated baseline | Real two-device match NOT TESTED |
| 18 | Job registration / activate / cancel | `sistem_job.js`, `WebCharJob`, hostility and caravan deposit | Implemented core | Goods delivery loop remains |
| 19 | Job goods purchase / caravan delivery / unload | No complete end-to-end delivery implementation reported | **Missing — Phase 40** | Trader/Hunter/Thief lifecycle, cargo persistence and atomic settlement |
| 20 | Party / Guild / Union / Guild War | Party and Guild core; advanced guild systems incomplete | Partial | Union, War, Tax, Guild Boss and two-device QA |
| 21 | Reconnect / app resume | Resume token and state re-sync | Implemented baseline | v11 physical resume acceptance NOT TESTED |

## Asset Runtime Coverage Note

Phase 39 reports 826 merged modelmap keys, 305/305 mobs, 250/251 NPCs, 61/61 pets/mounts, representative male/female equipment, animation and FX2 verification. This is staging/runtime-path evidence; Phase 35–39 packs and the Phase 38 client patch are not production-promoted. See [Phase 39 report](phases/phase-39/PHASE_39_REPORT.md).

## Next Acceptance Target

Phase 40: complete one Job Goods Delivery vertical slice from NPC purchase through cargo ownership, transport, delivery/unload, reward settlement, SQL persistence, client UI and two-player validation. Physical Samsung acceptance remains a separate explicit gate.
