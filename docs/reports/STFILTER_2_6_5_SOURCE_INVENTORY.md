# STFilter 2.6.5 — Complete Static Source Inventory

**Date:** 2026-12-30  
**Mode:** **STRICT STATIC ANALYSIS ONLY** — zero `.exe`, `.dll`, installers, or scripts executed.  
**Audit Directory:** `/opt/STFILTER_AUDIT/` (completely isolated from `/opt/sro-mobile/` and production).

---

## 1. Archive Metadata & Pre-Extraction Safety Checks

| Property | Value |
|---|---|
| Forum Reference | `vsro.org` topic `17206` (HTTP `200`, `192,524 B` page) |
| Download Source | `https://vsupload.com/tr/Zyq7gB7cOaXe2Zc/file` (no login, no CAPTCHA; standard 5-second countdown + CSRF `download/create`) |
| Saved File | `/opt/STFILTER_AUDIT/downloads/STFILTER_V2.6.5_BAK.rar` |
| Format | RAR v5 (`application/octet-stream`) |
| Compressed Size | `357,626,428 B` (`341.06 MiB`) — matches `Content-Length` |
| Uncompressed Size | `657.59 MiB` across `244` files |
| SHA-256 | `73622a67adf533b86f2b12f69fae4ec85cea14699b522d177279074db35652d1` |
| Path Traversal Check | **0** malicious relative paths (`..` / leading `/`) inside archive |
| Symlinks / Encrypted | **0** symlinks, **0** encrypted entries |
| Extraction Tool | `unrar x -o+` (skipped `.ipch`, `.pch`, `.obj`, `.tlog`, `.db` build caches to protect VPS disk) |

---

## 2. Three-Layer Architecture Inside Archive

STFilter 2.6.5 is **not** a single filter binary — it is a **3-layer Windows/vSRO 1.188 stack**:

1. **`GameServer/` (C++ DLL addon for Windows `SR_GameServer.exe`)**
   - `122` source files (`41 .cpp`, `81 .h`), `GameServer.sln`, `GameServer.vcxproj`, `detours.h`/`detours.lib`.
   - Core modules: `MainProcess.cpp`, `StaticPatches.cpp` (`522` lines), `ConfigMgr.cpp`, `DamageMeter.cpp`, `RegionRestrictionMgr.cpp`, `DbTriggerActions.cpp`, `DbTriggerActionDBSet.cpp`, `FilterContentDBSet.cpp`, `SettingsDBSet.cpp`, `CGStorage.cpp`, `GObjPC.cpp`, `ItemManager.cpp`, `ObjMgr.cpp`, `hook.cpp`, `DebugHelper.cpp`.
   - Binaries present (NOT executed): `GameServer.dll` (`0.14 MiB`), `ShardManager.dll` (`0.03 MiB`), `SR_GameServer.exe` (`8.52 MiB`), `SR_ShardManager.exe` (`4.35 MiB`), plus `.pdb`/`.lib`.
2. **`SR_Proxy v.3.0.0 - Form (Vietnam) v2.6.5.rar` (C# WinForms MITM Proxy/Filter)**
   - `5,571` archive entries; extracted text-only source (`2.9 MiB`, excluding `packages/`, `bin/`, `obj/`).
   - Core files: `SECURITY OBJECTS/AgentModule.cs` (`9,442` lines, `626 KB`, **`107` handled Joymax opcodes**, `163` `#region` blocks), `GatewayModule.cs` (`552` lines, `9` opcodes), `DownloadModule.cs` (`227` lines), `WebModule.cs`, `FORMS/MAIN.cs` (`3,466` lines), `MSSQL SERVER/Queries.cs` (`330 KB`), `ENGINES/Utils.cs` (`194 KB`), `ENGINES/Reader.cs` (`149 KB`), `ENGINES/HardwareID.cs`, `ENGINES/GMPrivileges.cs`, `AUTO_EVENT/SurvivalArena.cs`, `Settings.cs`, `DISCORD/DiscordAPI.cs`, `SILKROAD SECURITY/*` (Blowfish/Packet/Security API), `FIREWALL LIBRARY/*` (Windows COM `INetFwPolicy2`).
3. **`sro_devkit v2.6.5.rar` (C++ Client DLL hook for Windows `sro_client.exe`)**
   - `5,031` archive entries; extracted text-only source (`12 MiB`, excluding `cmake-build-*`, `third-party`, `build`).
   - Built on **SRO_DevKit** (`florian0`-lineage C++ binary-compatible `sro_client.exe` framework, VS 2005 + CMake + DirectX SDK 9b + MinHook + ImGui + DiscordRichPresence + embedded `HWID Manager` + `IFST*` custom Silkroad UI windows).

---

## 3. SQL Scripts, Configs & Nested Archives

- **SQL Scripts (`16` files under `STFilter v2.6.5/Query*`):**
  - `AddlogChar.sql` (`25.7 KB`), `clean_sr_proxy.sql`, `Custom Name Scroll - add to logitem.sql`, `Name Color Scroll - add to logitem.sql`, `TitleScroll - add to logitem.sql`, `Query For SRO_VT_ACCOUNT{, 2, 3}.sql` (`CGI_WebPurchaseSilk*`), `Query For SRO_VT_SHARD.sql` (`ItemPoints` columns), `_OnUniqueEntered.sql`, `_OnUniqueKilled.sql`.
  - Battle Royale (`Query for v2.6.2++/`): `_BattleRoyaleBackupAndClearINV.sql`, `_BattleRoyaleClientConfigBak.sql`, `_BattleRoyaleKillCount.sql`, `_BattleRoyaleRestoreCharINV.sql`.
- **Server Config INIs (`17` files under `Server Files/GSLib/` + `vSRO-ShardManager.ini`):**
  - `Academy.ini`, `Alchemy.ini`, `BattleArena.ini`, `DbTriggerActions.ini`, `Debug.ini`, `DfTower.ini`, `FlagWorld.ini`, `GameServer.ini`, `Guild.ini`, `Job.ini`, `Misc.ini`, `Monster.ini`, `NPC.ini`, `PK.ini`, `Pet.ini`, `RegionRestriction.ini`, `vSRO-ShardManager.ini`.
- **Nested Archives Not Executed / Only Text-Indexed:**
  - `Client Patch v2.6.2 English.rar` (`75.05 MiB`), `Client Patch v2.6.2 Tieng Viet.rar` (`75.05 MiB`), `DevKit_DLL v2.6.5 (dll).rar` (`0.47 MiB`), `Server Files v2.6.2++.rar` (`2.42 MiB`), `STFilter v2.6.5 (proxy).rar` (`3.15 MiB`), `SRO_VT_PROXY For v2.6.2++.zip` (`7.1 MB` SQL `.bak`).
  - `read me - important.txt` links to an external "Dimensional Desert Map" release for Battle Royale.

---

## 4. License & Legal Provenance Notes (Confirmed Facts)

- **`sro_devkit` (`LICENSE.txt`):** Contains **"DON'T BE A DICK PUBLIC LICENSE"** (informal permissive attribution/no-harm/no-warranty license; prohibits outright renaming/reselling unmodified originals or inserting malware).
- **Embedded third-party libraries:** Microsoft Detours (`detours.h`/`.lib`), MinHook, ImGui, Discord Game SDK, `ncurses-6.2`, `Silkroad Security API` (`SILKROAD SECURITY/readme.txt`).
- **STFilter / SR_Proxy Vietnam fork:** No formal OSS license (`MIT`/`Apache`/`GPL`) included. **Contains hardcoded license HWID string** in `Settings.cs` (`ALLOWED_LICENSE_HWID`).
- **Reuse Policy for Elsaidy:** **Do NOT copy STFilter C#/C++ code, binaries, or Joymax offsets.** Study the documented protection/event concepts only and re-implement cleanly in Node.js + `PROTO=10`.
