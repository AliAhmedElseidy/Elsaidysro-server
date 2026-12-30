# STFilter 2.6.5 — Security & Anti-Exploit Static Analysis

**Date:** 2026-12-30  
**Scope:** Confirmed source-code findings from `AgentModule.cs`, `GatewayModule.cs`, `GMPrivileges.cs`, `HardwareID.cs`, `Settings.cs`, `GameServer/StaticPatches.cpp`, and `sro_devkit/HWID Manager`.

---

## 1. Key Myth Debunked (Confirmed Fact)

> [!IMPORTANT]
> **STFilter 2.6.5 does NOT implement physics-based speed-hack detection, teleport-hack detection, or attack-speed validation.**  
> - `case 0x7021` (movement, `AgentModule.cs:5718`) only blocks movement if a fellow pet is summoned in Fortress War (`DISABLE_SUMMON_FW_PETS`).  
> - `case 0x7074` (action/attack, `AgentModule.cs:1494`) only blocks actions during the Drunk event.  
> - `case 0x705A` (teleport, `AgentModule.cs:1763`) only enforces event/PC-limit gates.  
> In vSRO, physics validation lives inside `SR_GameServer.exe`. **Our Node.js server owns physics directly, so we can enforce stricter movement/attack checks than STFilter itself.**

---

## 2. Protection Mechanisms Inventory

| Mechanism | Protects Against | How It Works (Source) | Where It Runs | EXE / Client Deps | Rebuildable in Node.js? |
|---|---|---|---|---|---|
| **Flood / BP/S & PP/S Limiter** | Packet spam / DoS | Counts packets/bytes per socket, pushes IPs to `FLOOD_LIST_*`, calls `Utils.BLOCK_IP()` via Windows Firewall COM (`INetFwPolicy2`) | `AgentModule.cs`, `GatewayModule.cs` | Windows Firewall COM only | **YES** (upgrade `server.js` `hizSiniri` from observe-only `GOZLEM` → active `soft`/`hard`!) |
| **Malicious Opcode Blocklist & AI Whitelist** | Exploit/crash packets | Rejects banned opcodes + restricts unknown packets | `AgentModule.cs` (`#region MALICIOUS_OPCODE_COMPARISON`, `AI PACKET WHITELIST SYSTEM`) | Joymax opcodes | **YES** (already covered by `protocol.js` + `schemas.json` + `server.js:3395`!) |
| **AntiPhBot Challenge (`0x5117`)** | Headless clientless bots | Sends random `(r1, r2, r3)` formula expecting computed opcode `(r3-r2)/r1` (`AgentModule.cs:8218`) | `AgentModule.cs` | Requires modified client (`sro_devkit`) | **PARTIAL** (needs Godot client change; not needed yet vs session/rate guards) |
| **Action Cooldown Delays** | Stall/exchange/zerk/global/exit/restart spam & glitching | Compares `DateTime.Now - LAST_*_TIME < Settings.*_DELAY` (`STALL_DELAY`, `EXCHANGE_REQ_DELAY`, `GLOBAL_CHAT_DELAY`, `EXIT_DELAY`, `RESTART_DELAY`, `ZERK_DELAY`, `REVERSE_SCROLL_DELAY`, `JOB_RESS_ACCEPTION_DELAY`) | `AgentModule.cs` + `Settings.cs` | None (pure state) | **YES — DIRECT CONCEPT** (staged in `p17_security_guard.mjs`!) |
| **SQL Injection Prefix Sanitizer** | SQLi via CharName, GrantName, PartyTitle, Fortress Tax, Guild Notice | Calls `Utils.INJECTION_PREFIX(...)` (`AgentModule.cs:574, 4461, 5438, 5660, 5963`) | `AgentModule.cs` + `Queries.cs` | None | **SUPERSEDED** (Node.js uses parameterized `mssql` inputs — strictly safer!) |
| **Zerk / Spawn / Avatar / Mastery / Unique Exploit Guards** | Classic vSRO 1.188 dupe/crash bugs (`0x70A7` zerk-invis, DC-players `Length > 1`, Avatar blues, Mastery exploit, Unique spawn exploit, Shard #12) | Packet-length/state checks + instant disconnect/IP block | `AgentModule.cs` (`L564, L644, L1096, L1367, L5998`) | Joymax packet bugs | **N/A / CONCEPT** (Node `schemas.json` + server-authoritative mastery/skill checks prevent these natively) |
| **Bot Action Policy Flags** | Automated bot exchange/stall/alchemy/CTF/BA/PvP | Checks `NONE_CLIENTLESS_MARKER` + `BOT_ALLOW_*` flags | `AgentModule.cs` (`L1205, L1380`) + `Settings.cs` | Client flag | **PARTIAL** (needs client attestation if wanted) |
| **Town Drop Disable / Job Anti-Split / Trace Block** | Town littering/lag, job-mode trading exploits, auto-trace PK abuse | Flags `DISABLE_ITEM_OR_GOLD_DROP_INTOWN`, `ANTI_SPLIT_GOODS_INJOB_MODE`, `JOB_ANTI_TRACE`, `FW_TRACE_PREVENTION` | `AgentModule.cs` + `Settings.cs` | None | **YES** (staged `validateEconomyState` handles town-drop + concurrent trade/stall lock!) |
| **Character Lock / PIN (`LOCK_SYSTEM`)** | Hijacked-account item/gold theft | Blocks stall buy (`0x70B4`), exchange, etc. when `LOCK_STATUS == true` | `AgentModule.cs:1305` | Needs UI | **YES** (server state + future PIN modal) |
| **GM Privilege Whitelist** | Compromised GM accounts executing destructive commands | `GMPrivileges.cs` reads `Privileged_GMs.ini` (`AllowedIP`, `VerifyIPCheck`, `AllowedStrUserID`, per-command toggles) | `GMPrivileges.cs` | None | **YES** (great defense-in-depth addon for `admin.js` / `gm.js`!) |
| **HWID / PC-Limit Multi-Client Cap** | Multi-client farming in Server/Job/CTF/BA/FW/FGW/Temple/Jupiter | `HardwareID.cs` / `hwidmgr.cpp` hashes CPU+BIOS+Disk+MAC with **MD5** (`AgentModule.cs:595, 628, 783, 804, 823, 843, 863, 1824`) | `GatewayModule.cs`, `AgentModule.cs`, `DevKit_DLL` | **Windows WMI + native DLL (incompatible w/ Android 10+!)** | **REPLACE** with account/IP limits (`registerSession` staged!) + optional installId hash |
| **Exception Minidump / Null-Instance Fix** | `SR_GameServer.exe` crashes (`>Lv110`, null instance pointer) | `StaticPatches.cpp:306, 325` + `Debug.ini` | `GameServer.dll` (x86 memory patches) | **Windows `SR_GameServer.exe` offsets** | **N/A** (Node.js doesn't suffer x86 memory corruption) |

---

## 3. Confirmed Security Weaknesses Inside STFilter 2.6.5 Itself

1. **String-concatenated SQL (`Queries.cs`):** Relies on `INJECTION_PREFIX` blacklisting rather than parameterized queries — unsafe to port.
2. **Weak MD5 hardware fingerprint (`HardwareID.cs`):** Client-reported and trivially spoofable; Windows WMI only.
3. **Hardcoded x86 offsets & Detours/MinHook (`StaticPatches.cpp`, `DllMain.cpp`):** Fragile across binary builds; strictly Windows-only.
4. **Hardcoded `ALLOWED_LICENSE_HWID` in `Settings.cs`:** Operational single-point licensing check inside the proxy fork.
5. **No authoritative speed/teleport/attack-rate checks** in `AgentModule.cs` (only delegated to `SR_GameServer.exe`).
