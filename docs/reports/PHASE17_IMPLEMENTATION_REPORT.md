# ELSAIDY JOBSRO Mobile — Phase 17 Implementation & Executive Report

**Date:** 2026-12-30  
**Scope:** `iBallo` Level 80 European Wizard/Cleric setup + full static reverse-engineering of STFilter 2.6.5 + isolated staging security guard (**ZERO** APK rebuild, **ZERO** production JS/PCK/manifest modifications, **PROTO=10** unchanged).

---

## 1. Direct Answers to Every Required Question

| Question | Verified Answer |
|---|---|
| **Is `iBallo` Level 80?** | **YES — now verified in SQL.** Previously `iBallo` (`CharID=3`, `europewoman_amazoness`) was **Level 1** (the `"Lv 80 - Bogy"` seen earlier was `Elsaidy`, `CharID=2`, on the same account `JID=3`). `iBallo` is now **`CurLevel=80, MaxLevel=80, ExpOffset=0, STR=20, INT=257, HP=955, MP=12284, RemainGold=0`** via single SQL transaction with backup & rollback script. |
| **Is Wizard + Cleric correctly configured?** | **YES.** `MasteryID 514 (eu_wizard_mastery) = 80`, `MasteryID 518 (eu_cleric_mastery) = 80`, all other EU masteries (`513, 515, 516, 517`) = `0`. Total = `160` (**exact legal EU cap `80 × 2`**). SP accounted: `94,640` mastery + `302,005` skills + `50,000` unspent = `446,645`. |
| **Which skills are available and working?** | **`421` active legal JOBSRO skills** across `28` Wizard + `23` Cleric groups (`542` total `_CharSkill` rows including all `10` starter skills preserved; `0` disabled, `0` unmapped, `0` prerequisite violations). **Wizard skills + 5 Cleric passives** work immediately with starter `ITEM_EU_TSTAFF_01_A`; active Cleric skills display in the Skills window and require equipping a Cleric Rod (`eu_staff`) in-game (no arbitrary items were granted). Android in-game test is still **PENDING `SM-A165F`**. |
| **What did STFilter 2.6.5 actually contain?** | A complete 3-layer Windows/vSRO 1.188 package (`341.06 MiB` RAR v5, SHA-256 `73622a67…52d1`): (1) `GameServer/` C++ Detours DLL addon (`122` files), (2) `SR_Proxy` C# WinForms MITM proxy (`AgentModule.cs` `9,442` lines / `107` opcodes), and (3) `sro_devkit` C++ `sro_client.exe` DLL (`IFST*` UI + MinHook + HWID Manager + Discord SDK), plus `16` SQL scripts & `17` `GSLib/*.ini` configs. **Zero binaries were executed.** |
| **Which security features can we reuse?** | Conceptually portable to Node.js: action cooldown delays (`STALL`/`EXCHANGE`/`GLOBAL`/`ZERK`/`REVERSE`/`EXIT`), flood/rate limits (enable `server.js` `hizSiniri`!), town-drop & concurrent trade/stall anti-dupe locks, GM command IP/user allowlist, and account/IP session caps. **Plus STFilter lacked physics speed/teleport/attack-rate checks** — we staged real ones in Node.js (`p17_security_guard.mjs`, tested PASS)! |
| **Which events can we implement?** | **Fastest (zero APK rebuild):** Auto Text Events (`Trivia`, `FirstType`, `ReType`, `LuckyParty`, `LuckyStaller`) and Unique DPS announcements via `chat.recv`/`sys.notice`. **Using existing v8 UI:** Chest Reward Box (`chest.{list,claim}`), Unique History, Market v2, CTF/Events, Job/Caravan (Wave 2/3). |
| **Which parts are Windows-only?** | `GameServer.dll` / Detours / x86 memory patches (`StaticPatches.cpp`), `sro_devkit` / MinHook / DX9 `sro_client.exe` hooks, WMI MD5 `HardwareID.cs`, Windows Firewall COM (`INetFwPolicy2`), Discord desktop SDK, and Vietnamese `XSMB`/`TaiXiu` gambling modules. |
| **What can be implemented without APK rebuild?** | Enabling `hizSiniri` rate limits, integrating `p17_security_guard.mjs` (cooldowns + move/attack checks + town-drop/dupe locks + IP/account session caps), GM command allowlists, Auto Text Events, Unique DPS chat summaries, `chest.{list,claim}`, `market.*`, `event.*`, and `job.*`/`caravan.*` handlers matching existing `v8` scripts. |
| **What requires Android client changes?** | Custom HUD overlays (DPS meter bar, Survival/FTW live kill counters, Battle Royale HUD), 1v1 PvP wager dialog, Character Lock PIN UI, AntiPhBot opcode challenge, Discord Rich Presence, and custom title-color switchers. |
| **What is the next highest-value development step?** | **1)** Run the real-device `SM-A165F` test of Phase 16 + `iBallo` Lv 80 Wizard/Cleric (confirming `20.6 KB` PCK download, water/slope parity, `pvp.cape`, `inv.*`, `friend/block`, Wizard casting, and capturing real peak WS rates). **2)** Promote `p17_security_guard.mjs` + active `hizSiniri` thresholds into production with backup/rollback, then implement `chest.{list,claim}` + Auto Trivia + Unique DPS summary (zero APK rebuild). |

---

## 2. Isolated Staging Implementation (NOT Deployed to Production)

- Module: `/opt/JOBSRO_STAGING/phase17/staging/p17_security_guard.mjs`
- Unit Test: `/opt/JOBSRO_STAGING/phase17/staging/test_p17_security_guard.mjs`
- Includes: action cooldowns (`stallOpen`, `exchangeReq`, `globalChat`, `guildReq`, `unionReq`, `zerk`, `reverseScroll`, `attackMinMs`, `skillMinMs`), sliding-window flood score (`soft` vs `hard`), authoritative movement/teleport anomaly detector + `grantTeleportGrace`, town-drop & concurrent trade/stall lock, Android-safe account/IP session caps, and control-char text sanitizer.
- Result: **`node --check` OK**, **`ALL_PHASE17_STAGING_SECURITY_GUARD_TESTS_PASS`**.

---

## 3. Production Preservation Verification

- `sha256sum -c /opt/JOBSRO_STAGING/phase17/backups/pre_phase17_sha256.txt`: **10/10 OK** (`v7.apk`, `v8.apk`, all `6` original PCKs, `elsaidy_s6_phase16_stabilization.pck`, `manifest.json` unchanged byte-for-byte!).
- `sro-mobile`: `online`, `health` `{"status":"ok","checks":{"ws":true,"db":true}}`, `channels` `ok:true canli:true`.
- `CharID=1 ([GM] Admin)` and `CharID=2 (Elsaidy)`: verified **100% unchanged**.
- VPS disk remaining after isolated audit extraction (`332M` + `2.9M` + `12M` + `342M` archive): `12G` free (`95%` used on `/dev/sda1`).

---

## 4. Complete Deliverable Index

1. [PHASE17_IBALLO_CHARACTER_REPORT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE17_IBALLO_CHARACTER_REPORT.md)
2. [STFILTER_2_6_5_SOURCE_INVENTORY.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/STFILTER_2_6_5_SOURCE_INVENTORY.md)
3. [STFILTER_SECURITY_ANALYSIS.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/STFILTER_SECURITY_ANALYSIS.md)
4. [STFILTER_EVENTS_ANALYSIS.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/STFILTER_EVENTS_ANALYSIS.md)
5. [STFILTER_CLIENT_ENHANCEMENTS.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/STFILTER_CLIENT_ENHANCEMENTS.md)
6. [STFILTER_JOBSRO_COMPATIBILITY.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/STFILTER_JOBSRO_COMPATIBILITY.md)
7. [PHASE17_IMPLEMENTATION_REPORT.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE17_IMPLEMENTATION_REPORT.md)
