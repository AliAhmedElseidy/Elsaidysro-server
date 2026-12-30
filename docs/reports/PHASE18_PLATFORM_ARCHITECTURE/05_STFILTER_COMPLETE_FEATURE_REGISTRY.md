# Phase 18 — 05. STFilter 2.6.5 Complete Feature Registry

**Date:** 2026-12-30  
**Scope:** Complete inventory across `GameServer/` C++ addon, `SR_Proxy` C#, `sro_devkit` C++ (`IFST*`), `Query*/*.sql`, and `GSLib/*.ini`. Static analysis only — zero binaries executed.

**Classifications:** `A` Already Implemented · `B` Partially Implemented · `C` Node.js Only (no APK rebuild) · `D` Existing `PROTO=10` UI — Server Impl · `E` Godot Client Changes Required · `F` Windows-Only / Incompatible · `G` Unknown — Needs More Evidence.

**Reuse Rule:** Zero C++/C# code, binaries, offsets, or Joymax opcodes copied (`sro_devkit`: informal non-standard license; `SR_Proxy`: no formal OSS license). Clean-room Node.js only.

| # | Feature | STFilter Location | Original Purpose | JOBSRO Equivalent | Status | Class | Node.js / SQL / PROTO=10 / Godot Work | Deps | Risk | Priority |
|---:|---|---|---|---|---|---|---|---|---|---|
| 1 | Packet Flood (BP/S, PP/S) | `AgentModule.cs`, `GatewayModule.cs` | Rate-limit & block spam IPs | `server.js:2327` `hizSiniri` | Observe-only | **B/C** | Enable `hizSiniri` in `sunucu-ayarlari.json` (no SQL/APK) | Config | LOW | **P0** |
| 2 | Action Cooldown Delays | `AgentModule.cs`, `Settings.cs` (`*_DELAY`) | Throttle stall/exchange/global/zerk/exit/reverse | Partial (`sistem_ticaret.js`); staged `p17_security_guard.mjs` | Staged | **C** | Wire cooldowns into handlers (no SQL/APK) | Security | LOW | **P0** |
| 3 | Movement / Attack Validation | *(Absent in STFilter — delegated to `SR_GameServer`)* | Prevent speed/teleport/attack hacks | `nav.js` + staged `validateMoveDelta` | Staged | **C** | Hook `move.click` + `combat.attack` + teleport grace | World, Combat | LOW-MED | **P0** |
| 4 | Anti-Dupe / Town-Drop Lock | `Settings.cs` (`DISABLE_ITEM_OR_GOLD_DROP_INTOWN`) | Block town drop & concurrent trade/stall races | Phase 16 `inv.*` + staged `validateEconomyState` | Partial | **B/C** | Add `safe-areas.json` check + trade/stall mutex | Inventory, World | LOW | **P0** |
| 5 | SQLi Prefix Guard | `AgentModule.cs`, `Queries.cs` (`INJECTION_PREFIX`) | Mitigate string-concat SQLi | Parameterized `mssql` everywhere | Complete | **A** | Keep parameterized queries + `sanitizeText` | Repo | NONE | DONE |
| 6 | GM Command IP/User ACL | `GMPrivileges.cs`, `Privileged_GMs.ini` | Restrict dangerous GM cmds per IP/account | `gm.js` `isGm()` | Partial | **C** | Add command allowlist + `WebGmLog` audit | Perm | LOW | **P1** |
| 7 | HWID Multi-Client Limit | `HardwareID.cs`, `hwidmgr.cpp` (MD5 WMI) | Cap clients per PC across events/job | None; staged `registerSession` | Absent | **F** *(WMI)* / **C** *(IP/acct)* | Replace WMI with `maxSessionsPerAccount/Ip` | Session | LOW | **P1** |
| 8 | Windows Firewall IP Block | `FIREWALL LIBRARY/*.cs` (`INetFwPolicy2`) | OS-level IP ban | Cloudflare/Nginx/rate-limit | N/A | **F** | Use Linux/Nginx/app-level blocklist | Edge | LOW | SKIP |
| 9 | Malicious Opcode / AI Whitelist | `AgentModule.cs` | Block crash opcodes | `protocol.js`, `schemas.json`, `server.js:3395` | Complete | **A** | Keep schema strictness + unmapped log | Gateway | NONE | DONE |
| 10 | Exploit Packet Signatures (`0x70A7`, `0x7001`, Shard#12, Avatar, Mastery) | `AgentModule.cs:564,644,1096,1367,5998` | Patch vSRO 1.188 bugs | Authoritative Node validation | Complete | **A/F** | N/A to `PROTO=10` | N/A | NONE | DONE |
| 11 | AntiPhBot Challenge (`0x5117`) | `AgentModule.cs:8218` | Block headless bots | None | Absent | **E** | Needs client math responder | Client | LOW | P3 |
| 12 | Character Lock / PIN | `AgentModule.cs:1305` (`LOCK_SYSTEM`) | Protect hijacked accounts | None | Absent | **E** | New `WebCharLock` + Godot PIN UI | Auth, Inv | LOW-MED | P3 |
| 13 | Auto Text Events (Trivia/FirstType/ReType/LuckyParty/LuckyStaller) | `AgentModule.cs`, `Auto Events/*.txt` | Chat-triggered Silk events | `chat.*` + `sys.notice` + `WebWallet` live | Absent | **C** | New `sistem_auto_events.js` + `WebEventLog` (0 APK work) | Sched, Bus, Inv | LOW | **P1** |
| 14 | Daily Login Rewards | `AgentModule.cs` (`DAILY_LOGIN`), `IFSTDailyLogin.cpp` | Consecutive daily rewards | None | Absent | **C/D** | `WebDailyLogin` → delivers to Chest | Chest, Repo | LOW | **P1** |
| 15 | Chest Reward Box | `_CharChest.cs`, `AgentModule.cs` (`CHEST_FEATURE`) | Claimable item mailbox | `ui/chest_window.gd` in `v8 APK` | UI Only | **D** | `WebCharChest` + `chest.{list,claim}` | Inv, Tx | LOW-MED | **P1** |
| 16 | Unique Damage Meter (DPS) | `DamageMeter.cpp`, `UniqueDamageInfo.cs`, `IFSTDpsMetter.cpp` | Track top damage on uniques | `gameloop.js` aggro map live | Absent | **C** *(chat)* / **E** *(HUD)* | Hook damage → top-3 `sys.notice` + `WebUniqueDps` | Combat, Unique | LOW | **P1** |
| 17 | Unique Spawn/Kill History | `_OnUniqueEntered.sql`, `_OnUniqueKilled.sql`, `IFSTUniqueHistory.cpp` | Unique timers + kill log | `unique.status.*` live; `WebUniqueKill` (`0` rows) | Partial | **B/C** | Persist kills + serve `unique.op` | Unique | LOW | **P1** |
| 18 | Custom Ranking Window | `Rank.cs`, `IFSTCustomRank.cpp` | Multi-tab leaderboards | `rank.list` **LIVE** (Phase 16) | Live | **A/B** | Add `unique`/`pvp` board tabs | Repo | LOW | **P2** |
| 19 | Stall Network / Player Shop | `AgentModule.cs` (`STALL_NETWORK`, `0x70B1..B4`) | Browse/buy player stalls | `sistem_tezgah.js` (`7` `stall.*` live) | Partial | **B/C** | Add buy mutex + optional `market` sync | Inv, Sec | LOW-MED | **P2** |
| 20 | Flea Market / Auction v2 | `CFleaMarket.h` | Searchable listings & box | `ui/market_window.gd` (`8` `market.*` msgs); server has `auction.op` | UI Only | **D** | `WebMarketListing` + `WebMarketBox` + SQL tx escrow | Inv, Tx | MED | **P2** |
| 21 | Exchange / Silk-Gold | `AgentModule.cs` (`0x7081`) | P2P trade + Silk exchange | `sistem_ticaret.js`, `sistem_borsa.js` | Partial | **B** | Wrap multi-party `trade` + persistent `lockedGold` | Inv, Tx | MED | **P2** |
| 22 | Job / Caravan / Thief Town | `Job.ini`, `BOSS_JOB`, `THIEF_TOWN_REWARD_MENU` | Trader/Hunter/Thief runs | `job_client.gd`/`trade_client.gd` (`15` msgs) | UI Only | **D** | Dedicated module + `WebCharJob`/`WebCaravan` | World, PvP | HIGH | **P2** |
| 23 | PvP Cape & Duel | `AgentModule.cs`, `SR_GameServer` PK | Open-world PvP flags | `sistem_pvp.js` (`pvp.cape.*` **LIVE** Ph16, `duel.*`) | Live/Part | **A/B** | Real-device test; wager needs client UI | Combat | LOW | **P1** |
| 24 | PvP Challenge (Wager) | `AgentModule.cs` (`PVP_CHALLENGE`), `IFSTPvpChallenge*.cpp` | Gold-wager 1v1 challenge | `duel.*` (no Godot wager UI) | Backend Only | **E** | Escrow tx + Godot wager modal | PvP, Tx | MED | P3 |
| 25 | CTF / Flag World | `FlagWorld.ini`, `AgentModule.cs` (`CLIENT_FLAG`) | Team flag capture arena | `event_ctf.gd` (`4` `event.*` msgs) | UI Only | **D** | Arena instance + reward tx | Sched, PvP | MED-HIGH | **P3** |
| 26 | Battle Arena | `BattleArena.ini`, `AgentModule.cs` (`CLIENT_ARENA`) | Guild/Job/Party/Random arena | `event_window.gd` | UI Only | **D** | Arena queue + matchmaker + reward | Party, Guild | MED-HIGH | **P3** |
| 27 | Survival Arena | `SurvivalArena.cs`, `IFSTSurvivalKills.cpp` | FFA kill/death arena | None | Absent | **C/E** | Arena zone + `sys.notice` (HUD needs **E**) | PvP, Sched | MED | **P3** |
| 28 | Battle Royale | `_BattleRoyale*.sql`, `read me - important.txt` | Last-man-standing w/ inv swap | Missing Dimensional Desert map | Absent | **E/G** | Map asset licensing `[UNKNOWN]` + escrow | Map, Tx | HIGH | P4 |
| 29 | Event Register & Schedule | `IFSTEventRegister.cpp`, `IFSTEventTime.cpp`, `DANGKYEVENT` | Event timetable & signup | `event_window.gd` | UI Only | **D** | Unified schedule API (`event.*`) | Sched | LOW-MED | **P3** |
| 30 | FTW / Fortress War & DfTower | `FtwKillCounter.cs`, `IFSTFTWCounter.cpp`, `DfTower.ini` | Guild siege + kill counter | None | Absent | **E/G** | Major subsystem + map/UI `[UNKNOWN]` | Guild, World | HIGH | P4 |
| 31 | Guild & Union Enhancements | `Guild.ini`, `AgentModule.cs:5963` | Mercenaries, grant names, union chat | `sistem_lonca.js` (auto-DDL, bank) | Partial | **B** | Verify union chat / guild logs | Guild | LOW | P3 |
| 32 | Academy System | `Academy.ini`, `AgentModule.cs` (`CLIENT_ACADEMY`) | Mentor/apprentice bonus | None | Absent | **G** | Confirm if Godot `v8` has Academy UI | Social | LOW | P4 |
| 33 | Alchemy & Plus Notice | `Alchemy.ini`, `AgentModule.cs` (`0x180D`, `PLUS_NOTICE`) | Astral/max plus + global `+N` announce | `sistem_gelistirme.js` live | Partial | **B/C** | Add global `sys.notice` on high `+N` | Inv, Bus | LOW | **P2** |
| 34 | Auto-Repair | `AgentModule.cs` (`AUTO_REPAIR`) | Auto gear repair | `item.repair*` live in `sistem_dukkan.js` | Partial | **B/C** | Optional NPC auto-repair hook | Shop | LOW | P3 |
| 35 | Macro Auto-Hunt | `IFSTMacroAutoHunt.cpp` (`134 KB`) | Built-in auto-hunt bot | `macro.gd` + `sistem_arayuz-durumu.js` | Complete | **A** | Preserve | N/A | NONE | DONE |
| 36 | Pets & Loot Filter | `IFSTPetFilter.cpp` (`68 KB`), `Pet.ini` | Pet inv size + pickup filter | `sistem_binek-pet.js` + `pet_window.gd` | Partial | **A/B** | Check `pet_wolf_flute` persistence | Inv | LOW | P2 |
| 37 | Custom Titles / Name Color / Char Icon | `TitleScroll*.sql`, `Name Color*.sql`, `CHARICON_BUY`, `IFSTCustomTitle.cpp` | Cosmetic titles/colors/icons | `nameplates.gd` | Absent | **E** | `WebCharTitle` + Godot nameplate hook | Char | LOW | P3 |
| 38 | Reverse Return Scroll Plus | `IFSTReverseScrollPlus.cpp` | Extra recall points | `sistem_donus-isinlanma.js` | Complete | **A/B** | Verify `v8` UI | World | LOW | DONE |
| 39 | Party Match Member Viewer | `IFSTPartyMatchMemberViewer*.cpp` | Inspect matching party | `WebPartyMatch` (`2` rows), `sistem_parti.js` | Partial | **B/E** | Check existing Godot match viewer | Party | LOW | P3 |
| 40 | Chat Item Link | `AgentModule.cs` (`CLIENT_CHAT_ITEMLINK`) | Link item stats in chat | None | Absent | **E** | Needs Godot link parser | Chat, Inv | LOW | P4 |
| 41 | Skill Rebot / Reset | `AgentModule.cs` (`SKILL_REBOT`) | Reset skills/stats | `item.reset` (`sistem_gelistirme.js`) | Partial | **A/B** | Verify `esitle()` SP refund safety | Char, Tx | LOW | P2 |
| 42 | Drunk Event | `AgentModule.cs` (`#region DRUNK`) | Fun event disabling actions | None | Absent | **C/E** | Low-priority mini-event | Arena | LOW | P4 |
| 43 | Region Hide-Name | `RegionRestrictionMgr.cpp`, `RegionRestriction.ini` | Hide names/guilds in event zones | None | Absent | **C/E** | Mask names in spawn payload if needed | World | LOW | P4 |
| 44 | DbTriggerActions Bus | `DbTriggerActions.cpp`, `DbTriggerActions.ini` | 1s SQL polling queue for web/GM | `admin*.js` calls Node directly | Superseded | **A/C** | Keep direct calls; avoid 1s SQL polling | Admin | NONE | DONE |
| 45 | Static Patches & Debug Minidump | `StaticPatches.cpp`, `Debug.ini`, `Misc.ini`, `NPC.ini`, `Monster.ini` | Cap/rates/PK/null-ptr/crash dumps | `game-config.json` + Node error logs | Superseded | **F** | Windows `SR_GameServer.exe` offsets only | N/A | N/A | SKIP |
| 46 | Tooltip Currency Extensions | `CIFHelperBubbleWindow` hooks | Gold/Silk/ArenaCoin/Honor lines | Godot `item_db.gd` tooltips | Complete | **A** | Preserve | N/A | NONE | DONE |
| 47 | `OldLogin` / `StreamSetting` / `Discord` | `IFSTOldLogin.cpp`, `IFSTStreamSetting.cpp`, `DiscordAPI.cs` | Desktop UI / Discord SDK | N/A | Absent | **F** | Desktop/Windows-only | N/A | N/A | SKIP |
| 48 | `XSMB` Lottery / `TaiXiu` Dice / `NapThe` | `C_Event_XSMB_KQ.cs`, `IFSTTaiXiu.cpp`, `NapThe.cs` | VN lottery, dice gambling, top-up card | N/A | Absent | **F** | Region-specific / gambling compliance | N/A | N/A | SKIP |
| 49 | `ItemPoints` Column | `Query For SRO_VT_SHARD.sql` | Gear-score ranking on `_Char`/`_Guild` | None | Absent | **C** | Optional computed score in `rank.list` | Rank | LOW | P4 |
| 50 | `CGI_WebPurchaseSilk*` | `Query For SRO_VT_ACCOUNT*.sql` | Web Silk billing | `WebWallet` + `admin_mall.js` | Partial | **A/C** | Keep `WebWallet` atomic debit | Economy | LOW | DONE |
