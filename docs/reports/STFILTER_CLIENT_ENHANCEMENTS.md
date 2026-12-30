# STFilter 2.6.5 — Client Enhancements Analysis (`sro_devkit` vs Godot Android)

**Date:** 2026-12-30  
**Scope:** Static inspection of `src_devkit/` (`DevKit_DLL`, `libs/ClientLib/src/IFST*`, `HWID Manager`, `DiscordRichPresence`, `MinHook`). Zero binaries executed.

---

## 1. How STFilter Modifies the Original Windows Client

`sro_devkit v2.6.5` builds a native x86 DLL (`DevKit_DLL.dll`) injected into `sro_client.exe` (compiled with Visual Studio 2005 + DirectX SDK 9b):
- Uses `replaceOffset()`, `replaceAddr()`, and `MinHook` to hook hardcoded `sro_client.exe` addresses (`0x00686ed0`, `0x00678e1f`, `0x00DD440C` `CPSMission::OnPacketRecv`, `0x00DE2C4C` `CICPlayer::OnRender`, `0x00D9841C` `CNIFUnderMenuBar::Update`, etc.).
- Registers custom Silkroad UI windows (`IFST*`) inside the legacy Joymax `CGWnd`/`CIFMainFrame` engine and pairs them with custom Joymax opcodes (`0x1318–0x1324`, `0x170C`, `0x1789`, `0x1790`, `0x180D`, etc.).
- Loads `HWID Manager` (`hwidmgr.cpp`, `HawidManager.cpp`) and `DiscordRichPresence` (`discord_game_sdk`).

---

## 2. Applicability to Godot 4.7.2 Android (`JOBSRO_ELSAIDY_TEST_v8.apk`)

| STFilter Client Component | Purpose | Applicability to Godot Android | Classification |
|---|---|---|---|
| **MinHook / `replaceOffset` / `replaceAddr`** | x86 binary detouring of `sro_client.exe` | Completely incompatible (ARM64 Godot, not x86 DX9) | `WINDOWS-ONLY / INCOMPATIBLE` |
| **`HWID Manager` (WMI CPU/BIOS/Disk/MAC + MD5)** | Multi-client limit & HWID ban | Android 10+ forbids MAC/serial access; spoofable MD5 anyway | `WINDOWS-ONLY / INCOMPATIBLE` (use account/IP limits instead) |
| **Discord Rich Presence (`discord_game_sdk`)** | Windows desktop game activity badge | Desktop-only SDK | `WINDOWS-ONLY / INCOMPATIBLE` |
| **`IFSTMacroAutoHunt.cpp` (`134 KB`) & `IFSTPetFilter.cpp` (`68 KB`)** | Built-in auto-hunt bot & loot filter | **Already native in Godot v8** (`macro.gd`, `pet_window.gd`!) | `ALREADY PRESENT IN JOBSRO` |
| **`IFSTDpsMetter.cpp` & `IFSTUniqueHistory.cpp`** | Live unique damage meter & kill history | Already partially present (`unique.status` live in Phase 16; DPS meter needs new UI or `chat.recv`/`sys.notice`) | `REQUIRES GODOT CLIENT CHANGES` (or text-only via `PROTO=10`) |
| **`IFSTEventTime.cpp` & `IFSTEventRegister.cpp`** | Event schedule & registration panel | `event_window.gd` already exists in v8 (`event.*` msgs deferred) | `REQUIRES PROTO=10 IMPLEMENTATION` |
| **`IFSTCustomRank.cpp` (`140 KB`)** | Multi-tab custom rankings window | `rankings_window.gd` already exists (`rank.list` **LIVE** in Phase 16!) | `ALREADY PRESENT IN JOBSRO` |
| **`IFSTDailyLogin.cpp` & Chest (`_CharChest`)** | Daily login & claimable reward box | `chest_window.gd` already exists in v8 (`chest.{list,claim}` deferred) | `REQUIRES PROTO=10 IMPLEMENTATION` |
| **`IFSTReverseScrollPlus.cpp`** | Enhanced reverse return scroll UI | Already supported server-side via `sistem_donus-isinlanma.js` | `ALREADY PRESENT / PARTIAL` |
| **`IFSTPvpChallenge.cpp` / `Answer`** | 1v1 wager challenge dialog | Server has `duel.*` in `sistem_pvp.js` (no Godot caller yet) | `REQUIRES GODOT CLIENT CHANGES` |
| **`IFSTSurvivalKills.cpp` & `IFSTFTWCounter.cpp`** | Live arena/FTW kill scoreboard HUD | Requires arena backend + either `sys.notice` or Godot HUD overlay | `REQUIRES GODOT CLIENT CHANGES` |
| **`IFSTCustomTitle.cpp`, `IFSTSwitchTitle.cpp`** | Custom titles & color switching | Server title persistence + nameplate hook needed | `REQUIRES GODOT CLIENT CHANGES` |
| **`IFSTOldLogin.cpp` & `IFSTStreamSetting.cpp`** | Classic login UI / streaming mode toggle | Not relevant to mobile client | `WINDOWS-ONLY / INCOMPATIBLE` |
| **`IFSTEventXoSoMienBac*.cpp` & `IFSTTaiXiu.cpp`** | Vietnamese lottery & dice gambling UI | Region-specific gambling mini-games | `WINDOWS-ONLY / SKIP` |
| **Tooltip Price/Currency Hooks (`CIFHelperBubbleWindow`)** | Gold/Silk/ArenaCoin/Honor colored lines | Already handled natively in Godot `item_db.gd` / `tooltip` | `ALREADY PRESENT IN JOBSRO` |
| **Client Integrity / Anti-Tamper** | Checks `DevKit_DLL` presence & HWID packet | Native DLL check inapplicable; on Android, rely on **authoritative server validation** + signed APK/manifest SHA-256 checks | `REPLACE SERVER-SIDE` |
