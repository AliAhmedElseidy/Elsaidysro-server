# Phase 15 — Report 01: Executive Status

**Audit Mode:** STRICT READ-ONLY (zero modifications to APK, PCK, manifest, DB, backend, Nginx, or production services)  
**Date:** 2026-12-30  
**Target Stack:** `JOBSRO_ELSAIDY_TEST_v8.apk` (`client_p12`, `216` `.gd` scripts) + 6 live PCKs (`990.30 MiB`) + Node.js `sro-mobile` (`46` `.js` files, `19/19` system modules) + SQL Server (`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`)  
**Real-Device Evidence Source:** `SM-A165F` (`Mali-G57 MC2`, `7,662 MB` RAM, Vulkan `1.3.303`), `client-crashes.jsonl` Reports `#1`–`#8`, Nginx `hag-access.log*`, `sro-mobile` logs (`pid1918559`, `pid1942459`), read-only SQL table counts.

---

## 1. Headline Verdict

- **16 Required Gameplay Systems Classification:**
  - `VERIFIED_WORKING`: **3 / 16 (18.75%)** — #3 Monsters/Targeting/Combat, #4 Skills/Mastery/Buffs/Imbues (core trees), #7 Quests/Rewards (code + DB verified; individual Android quest turn-in still `NOT_TESTED` in logs).
  - `PARTIALLY_WORKING`: **12 / 16 (75.00%)** — #1 Login/CharSelect/Create, #2 Movement/Transitions, #5 Inventory/Equip/Storage, #6 NPC/Shops/Teleport, #8 Pets/Mounts, #9 Party/Friends/Chat, #10 Guild/Storage, #11 PvP/Capes *(protocol-broken in Godot!)*, #12 P2P Trade/Stalls *(untested on device & no SQL tx)*, #14 Unique Bosses *(never killed live, `WebUniqueKill=0`)*, #15 Auto-Hunt/Macro, #16 Mall/Premium.
  - `UI_ONLY`: **1 / 16 (6.25%)** — #13 Job / Trader / Hunter / Thief / Caravan (`15` client messages, `0` server handlers).
  - *(Strict sub-system breakdown in Report `03` exposes major `BACKEND_ONLY` and `UI_ONLY` islands hidden inside the `PARTIALLY_WORKING` buckets — e.g., Friends/Block, Market v2, Events/CTF, Duels, Inspect, Exchange Orderbook, Auction, Professions/Gathering.)*

- **Protocol Truth (far wider than Phase 12's 40-call regex scan):**
  - **138** literal client WS outgoing message types + **3** dynamic/wrapped families (`bank.*`, `stall.*` via `MSG` dict, `trade.setGold` via `_send_q`) + **19** REST `/api/v1/` calls.
  - **WS Match:** `70` exact literals + `1` prefix family (`bank.`) + `8` dynamic (`stall.*` ×7 + `trade.setGold`) = **`79` client WS message families matched on server**; **`67` client WS literal messages have ZERO server handler** (silently dropped at `server.js:3395`).
  - **Server `C2S` Unused by Client:** **`19+` server opcodes/handlers** exist with zero Godot client callers (`BACKEND_ONLY`), including `duel.*`, `pvp.attack`, `char.inspect`, `auction.op`, `exch.place/cancel/stake/claimStake/withdrawGold/mock*`, `carrier.op`, `profession.*`, `gather.*`, `stone.craft`, `item.expand`, `item.spscroll`.
  - **REST Match:** **`16 / 19`** hit live routes; **`3 / 19`** missing (`/api/v1/auth/captcha`, `/api/v1/auth/forgot/email`, `/api/v1/auth/password/request`).

---

## 2. Summary Scorecard Table (16 Gameplay Systems)

| # | Gameplay System | Status | Real Android Tested (`SM-A165F`) | Confidence | Key Blocker / Note |
|---:|---|---|---|---|---|
| 1 | Login, Char Select & Create | `PARTIALLY_WORKING` | Yes (`v7` & `v8` launch) | HIGH | 3 REST auth routes missing; `v8` safe-area fix awaiting device screenshots |
| 2 | Movement & World Transitions | `PARTIALLY_WORKING` | Partial (`JG`, `SM`, `HT`) | HIGH | `move.json` missing in all 5 provinces (water/slope desync); `nav_p8.bin` absent; `DW`/`EU` untested |
| 3 | Monsters, Targeting, Attacks, Dmg | `VERIFIED_WORKING` | Yes (`JG`, `SM`, `HT`) | HIGH | `7,350` spawns, 10 Hz loop; `DW`/`EU` combat unlogged |
| 4 | Skills, Mastery, Buffs & Imbues | `VERIFIED_WORKING` | Partial (core hunting) | MEDIUM-HIGH | `_CharSkill:336`, `_CharSkillMastery:20`; `hwan`/`devil`/`loadout` unimplemented |
| 5 | Inventory, Equipment & Storage | `PARTIALLY_WORKING` | Partial (`bag`/`pet` saves) | HIGH | `inv.sell`/`inv.drop`/`inv.autostack` missing; `_InventoryForAvatar` unmapped (`5–6` backup items/save) |
| 6 | NPC Interactions, Shops & Teleport | `PARTIALLY_WORKING` | Partial (`shop`/logs) | MEDIUM-HIGH | `shop.info` missing on server; `teleport.use`/`return.*` wired (`WebCharMarks:1`) |
| 7 | Quests & Rewards | `VERIFIED_WORKING` | Not directly logged | MEDIUM-HIGH | `81` defs, `_CharQuest:23` live SQL proof; Android turn-in UI `NOT_TESTED` |
| 8 | Pets & Mounts | `PARTIALLY_WORKING` | Yes (`CRUMB win pet`) | HIGH | `WebCharPet:1`, `WebCharGrowthPet:1`; `pet_wolf_flute` falls into backup table |
| 9 | Party, Friends & Chat | `PARTIALLY_WORKING` | Partial (`party_last.cfg`) | HIGH | Party & chat work; **Friends & Block = `UI_ONLY`** (`6` msgs, `WebSocialLink:0`); `party.assist`/`resync`/`trace.*` missing |
| 10 | Guild & Guild Storage | `PARTIALLY_WORKING` | No | MEDIUM | `WebGuild:1`, `WebGuildMember:1` auto-created; `WebGuildChest:0`; `guildboss.join` missing |
| 11 | PvP & Capes | `PARTIALLY_WORKING` *(broken in APK)* | No | HIGH | **Protocol mismatch:** APK sends `pvp.cape.{on,off,revive,state}`, server only handles `pvp.cape`; `duel.*` & `pvp.attack` are `BACKEND_ONLY` |
| 12 | P2P Trade & Stalls | `PARTIALLY_WORKING` | No | MEDIUM | All 9 P2P Trade + 7 Stall msgs wired end-to-end, but in-memory only & no SQL tx & untested on device |
| 13 | Job / Trader / Hunter / Thief | `UI_ONLY` | No | HIGH | `15` client messages (`job.*`, `caravan.*`, `cargo.unload`, caravan `trade.*`), `0` server handlers |
| 14 | Unique Monsters & Drops | `PARTIALLY_WORKING` | No | MEDIUM-HIGH | 6 uniques + `changelog 0023` drops coded, `WebUniqueKill:0`; `unique.status.open` & `unique.goActivity` missing |
| 15 | Auto-Hunt & Macros | `PARTIALLY_WORKING` | Yes (`macro_full_2.json`) | HIGH | `macro.save`/`autopotion.save`/`hotbar.save` wired; `loadout.*`/`autowalk.*`/`devil`/`hwan` missing |
| 16 | Mall & Premium Systems | `PARTIALLY_WORKING` | Partial (`mall_live.json`) | HIGH | `mall` REST `200`, `mall.buy`/`premium.buy` wired (`WebPremium:12`); `silk.redeem`/`chest.*`/`market.*` missing |

---

## 3. Deliverable Index

- [02_PROTOCOL_TRACE_MATRIX.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/02_PROTOCOL_TRACE_MATRIX.md)
- [03_GAMEPLAY_SYSTEMS_MATRIX.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/03_GAMEPLAY_SYSTEMS_MATRIX.md)
- [04_WORLD_NAVIGATION_AUDIT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/04_WORLD_NAVIGATION_AUDIT.md)
- [05_DATABASE_PERSISTENCE_AUDIT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/05_DATABASE_PERSISTENCE_AUDIT.md)
- [06_ANDROID_RUNTIME_AUDIT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/06_ANDROID_RUNTIME_AUDIT.md)
- [07_RESOURCE_DEPENDENCY_AUDIT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/07_RESOURCE_DEPENDENCY_AUDIT.md)
- [08_CONFIRMED_BUGS_AND_EVIDENCE.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/08_CONFIRMED_BUGS_AND_EVIDENCE.md)
- [09_MISSING_FEATURES_AND_GAPS.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/09_MISSING_FEATURES_AND_GAPS.md)
- [10_PRIORITIZED_IMPLEMENTATION_ROADMAP.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE15_FUNCTIONAL_COMPLETENESS/10_PRIORITIZED_IMPLEMENTATION_ROADMAP.md)
