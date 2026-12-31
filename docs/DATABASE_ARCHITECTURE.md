# JOBSRO — Database Architecture & `SRO_VT_LOG` Investigation

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


**Live Engine:** SQL Server 2022 (`127.0.0.1:1433`, credentials strictly in server-only `config.json` — never committed).

## 1. Live Databases Verified (`sys.databases`)
| Database | State | Base Tables | Stored Procs | Role in JOBSRO |
| --- | --- | --- | --- | --- |
| `SRO_VT_ACCOUNT` | `ONLINE` | **`50`** | **`97`** | Legacy vSRO account schema (`TB_User`, etc.) |
| `SRO_VT_SHARD` | `ONLINE` | **`210`** | **`383`** | vSRO 1.188 character/world schema (`_Char`, `_User`, `_CharQuest`, etc.) |
| `SRO_WEB_GAME` | `ONLINE` | **`48`** | **`42`** | Active JOBSRO runtime persistence (all `Web*` tables below) |
| `SRO_VT_LOG` | **ABSENT** | — | — | **NOT REQUIRED** (see Section 2 proof) |

### Active `SRO_WEB_GAME` Tables (`48`, verified live)
`WebAchievement`, `WebAuction`, `WebAuctionBid`, `WebAuth`, `WebBank`, `WebBankInfo`, `WebBlocks`, `WebBugReport`, `WebCharCarrier`, `WebCharChest`, `WebCharGrowthPet`, `WebCharInventory`, `WebCharInventoryEk`, **`WebCharJob`**, `WebCharLoadout`, `WebCharMarks`, `WebCharPet`, **`WebCharPK`**, `WebCharProfession`, `WebCharSettings`, `WebCharStyle`, `WebCharUi`, `WebCharZone`, `WebExchangeOrder`, `WebExchangeTrade`, `WebFeatureRequest`, `WebFriends`, **`WebGmLog`**, `WebGuild`, `WebGuildApplication`, `WebGuildChest`, **`WebGuildLog`**, `WebGuildMember`, `WebGuildPenalty`, **`WebLoginLog`**, `WebMarketBox`, `WebMarketListing`, `WebPartyMatch`, `WebPartyMatchApplication`, `WebPremium`, `WebReferral`, `WebSecurity`, `WebSecurityQuestion`, `WebSession`, `WebSocialLink`, `WebStake`, **`WebUniqueKill`**, **`WebWallet`**.

## 2. `SRO_VT_LOG` Dependency Investigation Verdict (Phase E)

> **VERDICT: `SRO_VT_LOG` is NOT REQUIRED for current JOBSRO runtime.** Do **NOT** create `SRO_VT_LOG` unless legacy vSRO C++ `ShardManager`/`GameServer` binaries are ever attached.

### Hard Evidence
- **SQL modules referencing `SRO_VT_LOG` across all `522` procs/views/triggers:**
  - `SRO_VT_ACCOUNT`: **`0`**
  - `SRO_VT_SHARD`: **`0`**
  - `SRO_WEB_GAME`: **`0`**
- **Node.js runtime references (`server/*.js`):** **`0`**.
- **Only remaining string references in repo:**
  - `server/config.example.json:29` (`"log": "SRO_VT_LOG"`) & live `config.json` key (unused placeholder).
  - `DATABASE/QUERY/07_bakim_CleanDB.sql` (legacy optional maintenance script when `@Vsro=1`).
- **Actual JOBSRO logging:** Handled natively in `SRO_WEB_GAME` (`WebLoginLog`, `WebGmLog`, `WebGuildLog`, `WebUniqueKill`, `WebExchangeTrade`).

## 3. Core Persistence Map
| Data Domain | Table(s) | Write Safety |
| --- | --- | --- |
| Gold, EXP, SP, Level, Stats, Pos | `SRO_VT_SHARD.dbo._Char` + `WebCharZone` | Server-authoritative save + `Number()` normalization |
| Silk / Mall Wallet | `SRO_WEB_GAME.dbo.WebWallet` | Transactional SQL (`mall.buy` flushes immediately) |
| Inventory & Equipment | `WebCharInventory` + `WebCharInventoryEk` | Periodic `10s` save + trade/mall flush (`char 3` `MaxStack` cleanup pending) |
| Storage / Bank | `WebBank` + `WebBankInfo` | Server-validated slot moves |
| Job System (Phase Audit) | `WebCharJob` | Sibling table, zero edits to `_Char` |
| Open-World PK & Karma (Phase 31) | `WebCharPK` | Sibling table, MERGE upsert (`_EditCharPK` anomaly in `SRO_VT_SHARD` left untouched!) |
| Market / Auction Escrow | `WebMarketListing` + `WebMarketBox` | Atomic SQL transactions |
