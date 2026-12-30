# STFilter 2.6.5 — Events & Game Systems Static Analysis

**Date:** 2026-12-30  
**Scope:** Confirmed event implementations across `SR_Proxy` (`AgentModule.cs`, `MAIN.cs`, `SurvivalArena.cs`), `GameServer/` (`DamageMeter.cpp`, `DbTriggerActions.cpp`, `GSLib/*.ini`), `sro_devkit` (`IFST*`), and SQL scripts (`Query*`).

---

## 1. Event Systems Inventory

| Event / System | Where Implemented | Completeness | External Dependencies | Rebuildable on Node.js + `PROTO=10`? |
|---|---|---|---|---|
| **Survival Arena** | `AgentModule.cs` (`#region SURVIVAL_ARENA`), `SurvivalArena.cs`, `IFSTSurvivalKills.cpp` | Complete (kill/death tracker, teleport gate, rewards) | Dedicated arena map region + custom UI | **YES** (Wave 3; server logic clean, HUD uses existing event/notice frames or future overlay) |
| **Battle Royale** | `AgentModule.cs` (`#region BATTLEROYALE`), `_BattleRoyaleBackupAndClearINV.sql`, `_BattleRoyaleRestoreCharINV.sql`, `_BattleRoyaleKillCount.sql`, `_BattleRoyaleClientConfigBak.sql` | Partial/Map-dependent (`read me - important.txt` requires external Dimensional Desert map!) | External custom map + inventory swap SQL | **PARTIAL** (concept reusable; requires dedicated arena map & atomic inventory escrow!) |
| **PvP Challenge (1v1 / Gold Wager)** | `AgentModule.cs` (`#region PVP_CHALLENGE`, `goldtopvp`), `IFSTPvpChallenge.cpp`, `IFSTPvpChallengeAnswer.cpp` | Complete (invite, wager, notice EN/VN) | Custom UI for wager popup | **YES** (extend existing `sistem_pvp.js` `duel.*`!) |
| **Unique Damage Meter (DPS) & Unique History** | `GameServer/DamageMeter.cpp`, `UniqueDamageInfo.cs`, `_OnUniqueEntered.sql`, `_OnUniqueKilled.sql`, `IFSTDpsMetter.cpp`, `IFSTUniqueHistory.cpp` | Complete (aggro map hook → top damage rankings + kill history) | `SR_GameServer` hook in vSRO; Node already owns aggro! | **YES — HIGH VALUE!** (`gameloop.js` already tracks threat/damage; `sistem_dirilis-unique.js` owns unique spawns!) |
| **CTF / Flag World & Battle Arena** | `GSLib/FlagWorld.ini`, `GSLib/BattleArena.ini`, `Settings.cs` (`CTF_*`, `BA_*`), `AgentModule.cs` | Partial (uses native `SR_GameServer` arenas + INI reward overrides + PC limits) | Native arena maps + client `event_ctf.gd` (`4` msgs currently deferred) | **YES** (Wave 3; `event.{enter,key,register,revive}` exist in client!) |
| **FTW Kill Counter** | `FtwKillCounter.cs`, `IFSTFTWCounter.cpp` | Complete counter | Fortress War zone | **LATER** (requires Fortress War backend) |
| **Boss Job / Thief Town Reward** | `AgentModule.cs` (`#region BOSS_JOB`, `THIEF_TOWN_REWARD_MENU`), `GSLib/Job.ini` | Partial (event triggers + job-mode limits) | Full Job/Caravan system (`15` msgs deferred in `JOBSRO`) | **DEFERRED** (after Job/Caravan Wave 3) |
| **Auto Text Events (Trivia, FirstType, ReType, LuckyPartyNumber, LuckyStaller)** | `AgentModule.cs` (`AUTO EVENTS ANSWERS`), `Auto Events/*.txt`, `Settings.cs` (`ENABLE_TRIVIA`, `ENABLE_LUCKY_STALLER`) | Complete (chat-based answers + Silk rewards!) | **ZERO client changes!** Uses standard `chat.recv` / `sys.notice`! | **YES — QUICKEST WIN!** Pure Node.js server timer + chat hook + `WebWallet` reward! |
| **Drunk Event** | `AgentModule.cs` (`#region DRUNK`, blocks `0x7074`) | Partial | Arena + notice | **LOW PRIORITY** |
| **XSMB (Vietnam Lottery) & TaiXiu (Dice)** | `C_Event_XSMB_KQ.cs`, `IFSTEventXoSoMienBac*.cpp`, `IFSTTaiXiu.cpp` | Region-specific gambling mini-games | Custom UI + external lottery feed (`xsmb.txt`) | **SKIP** (Vietnamese-specific / gambling compliance) |
| **Daily Login & Chest Reward System** | `AgentModule.cs` (`DAILY_LOGIN`, `CHEST_FEATURE`), `_CharChest.cs`, `IFSTDailyLogin.cpp` | Complete (reward box claimed by player) | Matches JOBSRO's existing `chest.{claim,list}` UI! | **YES — HIGH VALUE!** (`chest.*` already exists in Godot v8 APK!) |
| **Custom Title / Name Color / Char Icon** | `TitleScroll*.sql`, `Name Color Scroll*.sql`, `Custom Name Scroll*.sql`, `IFSTCustomTitle.cpp`, `IFSTSwitchTitle.cpp` | Complete (scroll item → DB update → reload) | Matches Godot nameplates / title hooks | **LATER** (Wave 3 cosmetics) |
| **Event Schedule & Registration UI** | `IFSTEventTime.cpp`, `IFSTEventRegister.cpp`, `AgentModule.cs` (`DANGKYEVENT`) | Complete | Client `event_window.gd` | **YES** (pairs with `event.*` Wave 3) |
| **DbTriggerActions Polling Bus** | `GameServer/DbTriggerActions.cpp`, `DbTriggerActions.ini` (`DbPollInterval=1000` for items/gold/SP/stat/damage/teleport/buffs/silk/mob spawns) | Complete (SQL queue bridge for web/admin tools) | SQL polling | **PARTIAL** (useful concept for `admin.js` live actions, though Node can invoke RAM directly without 1s SQL polling!) |

---

## 2. Biggest Practical Opportunity for Elsaidy

1. **Zero-APK-Rebuild Auto Events (`Trivia`, `Lucky Party`, `Lucky Staller`, `Unique Damage Meter` via `sys.notice`/`chat.recv`):** Require **zero** Godot client edits and fit directly inside `PROTO=10`.
2. **Chest Reward Box (`chest.{list,claim}`) & Unique History:** Godot `v8 APK` already contains `ui/chest_window.gd` and `unique.status` — wiring `chest.*` uses already-shipped UI!
3. **PvP Wager/Duel:** `sistem_pvp.js` already supports `duel.*` and `pvp.cape.*` cleanly.
