# STFilter 2.6.5 ↔ JOBSRO Mobile Compatibility Matrix

**Date:** 2026-12-30  
**Architecture Preserved:** `Godot Android (v8 APK)` → `JSON/WSS PROTO=10` → `Node.js Authoritative Server` → `SQL Server 2022`.  
*(Zero Joymax binary opcodes copied into `PROTO=10` handlers.)*

---

## Classification Legend
1. **DIRECTLY REUSABLE** — Concept/data directly fits existing handlers with minimal config.
2. **PORTABLE TO NODE.JS** — Cleanly re-implementable in Node.js with zero APK rebuild.
3. **REQUIRES PROTO=10 IMPLEMENTATION** — Godot `v8 APK` UI already exists, server contract handler needed.
4. **REQUIRES GODOT CLIENT CHANGES** — Needs new UI/APK rebuild.
5. **WINDOWS-ONLY / INCOMPATIBLE** — Tied to `SR_GameServer.exe`, `sro_client.exe`, WMI, or Windows Firewall COM.
6. **UNKNOWN — NEEDS MORE EVIDENCE** — Insufficient verified contract data.

---

## Full Compatibility Matrix

| FEATURE | STFILTER IMPLEMENTATION | JOBSRO CURRENT STATE | COMPATIBILITY | REQUIRED WORK | RISK |
|---|---|---|---|---|---|
| **Packet Flood / Rate Limit** | `FLOOD_LIST_*` + Win Firewall COM (`AgentModule.cs`, `GatewayModule.cs`) | `server.js:2327` `hizSiniri` exists, currently **observe-only (`GOZLEM`)** (absent in `sunucu-ayarlari.json`) | **1. DIRECTLY REUSABLE** *(enable existing)* | Observe peak traffic on `SM-A165F`, then enable `soft`/`hard` thresholds in `sunucu-ayarlari.json` | LOW |
| **Action Cooldown Delays** | `STALL_DELAY`, `EXCHANGE_REQ_DELAY`, `GLOBAL_CHAT_DELAY`, `ZERK_DELAY`, `REVERSE_SCROLL_DELAY`, `EXIT/RESTART_DELAY` | Partial ad-hoc checks (`sistem_ticaret.js`); **staged** unified `p17_security_guard.mjs` | **2. PORTABLE TO NODE.JS** | Integrate tested `p17_security_guard.mjs` into `sistem_tezgah`/`ticaret`/`server.js` after staging soak | LOW |
| **Movement / Teleport Speed Check** | **Absent** in `AgentModule.cs` (delegated to `SR_GameServer.exe`) | `nav.js` + `world.json` + **staged** `validateMoveDelta` + `grantTeleportGrace` | **2. PORTABLE TO NODE.JS** | Hook into `move.click` after tuning latency tolerance (`1.35x + 4U` grace) | LOW-MED |
| **Attack / Skill Rate Sanity** | **Absent** in `AgentModule.cs` | `sistem_beceri.js` cooldowns + **staged** `attackMinMs`/`skillMinMs` | **2. PORTABLE TO NODE.JS** | Wire min-interval guard against packet spam | LOW |
| **Town Drop & Trade/Stall Dupe Locks** | `DISABLE_ITEM_OR_GOLD_DROP_INTOWN` + state checks | Phase 16 added `inv.{sell,drop,autostack}`, `dbAltinTransferTx`, `stat-ustalik` tx + **staged** `validateEconomyState` | **2. PORTABLE TO NODE.JS** | Add `inTown` check from `data/safe-areas.json` + lock concurrent trade/stall | LOW |
| **SQL Injection Protection** | String-concat `Queries.cs` + `INJECTION_PREFIX` sanitizer | Parameterized `mssql` inputs everywhere (`routes_auth.js`, `sistem_*.js`) | **1. ALREADY SUPERIOR** | Keep parameterized queries; keep `sanitizeText` only for control chars | NONE |
| **GM Privilege Whitelist** | `GMPrivileges.cs` + `Privileged_GMs.ini` (IP + user + per-cmd) | `isGm()` checks `sec_primary=1 & sec_content=1` (`routes_auth.js:403`) | **2. PORTABLE TO NODE.JS** | Optional per-command allowlist in `gm.js` / `admin.js` | LOW |
| **Account/IP Session Limits** | Windows WMI MD5 `HardwareID.cs` / `hwidmgr.cpp` | No multi-session IP cap yet; **staged** `registerSession` | **2. PORTABLE TO NODE.JS** *(WMI itself is **5. WINDOWS-ONLY**)* | Replace WMI HWID with `maxSessionsPerAccount` + `maxSessionsPerIp` | LOW |
| **Auto Text Events (Trivia / FirstType / ReType / LuckyParty / LuckyStaller)** | `AgentModule.cs` + `Auto Events/*.txt` | Chat (`chat.send`/`chat.recv`) + `sys.notice` + `WebWallet` live | **2. PORTABLE TO NODE.JS** | New additive `sistem_auto_events.js` (zero APK rebuild!) | LOW |
| **Unique Damage Meter (DPS) & History** | `DamageMeter.cpp` + `IFSTDpsMetter` + `_OnUniqueKilled.sql` | `unique.status.{open,close}` **LIVE** (Phase 16); `gameloop.js` owns aggro | **2. PORTABLE TO NODE.JS** *(text summary)* / **4. GODOT CHANGES** *(overlay)* | Record per-player damage on unique mobs in `gameloop.js`, announce top 3 via `sys.notice` | LOW |
| **Chest Reward Box & Daily Login** | `_CharChest.cs`, `DAILY_LOGIN`, `IFSTDailyLogin` | `ui/chest_window.gd` exists in `v8 APK` (`chest.{list,claim}` deferred!) | **3. REQUIRES PROTO=10 IMPLEMENTATION** | Inspect `chest_window.gd` exact contract, add `dbo.WebCharChest` + handler | LOW-MED |
| **Market v2** | `CFleaMarket.h` / stall network | `ui/market_window.gd` exists (`8` `market.*` msgs deferred); server has `auction.op` | **3. REQUIRES PROTO=10 IMPLEMENTATION** | Dedicated Wave 2 task with `WebMarketListing` + `WebMarketBox` + SQL tx escrow | MEDIUM |
| **CTF / Battle Arena / Event Register** | `FlagWorld.ini`, `BattleArena.ini`, `IFSTEventRegister` | `event_ctf.gd`, `event_window.gd` exist (`4` `event.*` msgs deferred) | **3. REQUIRES PROTO=10 IMPLEMENTATION** | Wave 3 event scheduler + arena instance + reward tx | MED-HIGH |
| **Survival Arena / PvP Wager** | `SurvivalArena.cs`, `IFSTSurvivalKills`, `IFSTPvpChallenge` | `sistem_pvp.js` has `duel.*` & `pvp.cape.*` (no Godot wager UI) | **4. REQUIRES GODOT CLIENT CHANGES** | Needs arena map + Godot scoreboard/wager popup | MEDIUM |
| **Battle Royale** | `_BattleRoyale*.sql` + external Dimensional Desert map | Missing map + inventory swap escrow | **4. REQUIRES GODOT CLIENT CHANGES** + **6. UNKNOWN** *(map licensing)* | Requires approved map asset + atomic escrow design | HIGH |
| **Job / Caravan / Trade Run** | `Job.ini`, `BOSS_JOB`, `THIEF_TOWN_REWARD_MENU` | `15` `job.*`/`caravan.*`/`trade.*` msgs deferred (`1,706L` client code) | **3. REQUIRES PROTO=10 IMPLEMENTATION** | Full Wave 3 dedicated milestone | HIGH |
| **Character Lock / PIN** | `LOCK_SYSTEM` (`0x70B4`) | Not implemented | **4. REQUIRES GODOT CLIENT CHANGES** | Server state + Godot PIN dialog | LOW-MED |
| **AntiPhBot Challenge (`0x5117`)** | `AgentModule.cs:8218` `(r3-r2)/r1` | Not implemented | **4. REQUIRES GODOT CLIENT CHANGES** | Not recommended before server flood/rate limits | LOW |
| **Custom Title / Name Color Scrolls** | `TitleScroll*.sql`, `IFSTCustomTitle` | `nameplates.gd` exists | **4. REQUIRES GODOT CLIENT CHANGES** | Cosmetic wave after core gameplay | LOW |
| **`GameServer.dll` Static Patches & Detours** | `StaticPatches.cpp`, `detours.lib`, `SR_GameServer.exe` | Node.js server (no `SR_GameServer.exe`) | **5. WINDOWS-ONLY / INCOMPATIBLE** | Do NOT use | N/A |
| **`sro_devkit` MinHook / DX9 / Discord SDK** | `DevKit_DLL.dll`, `sro_client.exe` | Godot 4.7.2 ARM64 | **5. WINDOWS-ONLY / INCOMPATIBLE** | Do NOT use | N/A |
| **Windows Firewall COM (`INetFwPolicy2`)** | `FIREWALL LIBRARY/*.cs` | Linux Ubuntu + Nginx + Cloudflare | **5. WINDOWS-ONLY / INCOMPATIBLE** | Use Nginx/rate-limit/fail2ban if ever needed | N/A |
| **XSMB Lottery & TaiXiu Dice** | `IFSTEventXoSoMienBac`, `IFSTTaiXiu` | Not implemented | **5. WINDOWS-ONLY / SKIP** | Out of scope (region-specific gambling) | N/A |
