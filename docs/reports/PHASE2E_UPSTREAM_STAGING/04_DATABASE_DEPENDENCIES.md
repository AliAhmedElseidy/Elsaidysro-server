# 04 — Database Dependencies & Static SQL Audit (`01..08*.sql`)

> **Mode:** 100% static audit — **ZERO SQL scripts were executed** and **zero production DB queries were run**.  
> **SQL Server version** obtained read-only from `/var/opt/mssql/log/errorlog` inside container `sro-mssql`.

---

## 1. Environment & Resource Baseline

| Metric | Live Value | Assessment |
|---|---|---|
| **SQL Server Container** | `sro-mssql` (`mcr.microsoft.com/mssql/server:2022-latest`, `Up 5 days`, `127.0.0.1:1433`) | Healthy |
| **Exact Engine Version** | `Microsoft SQL Server 2022 (RTM-CU28-GDR) (KB5133578) - 16.0.4335.5 (X64) Express Edition` on Linux (Ubuntu 22.04.5 LTS) | **10 GB max data file per DB** (Express limit) |
| **Root Disk (`/`)** | `193G` total, `181G` used, **`13G` free (`94%`)** | **TIGHT** — avoid large copies or `.bak` duplication |
| **RAM / Swap** | `11Gi` total (`4.6Gi` available) / `8.0Gi` swap (`4.6Gi` free) | Sufficient for staging DBs + 1 extra Node process |
| **Live `/var/opt/mssql/data/`** | **`893M` total:** `SRO_VT_ACCOUNT` (`199M` mdf + `101M` ldf), `SRO_VT_SHARD` (`304M` mdf + `201M` ldf), `SRO_WEB_GAME` (`8M` mdf + `8M` ldf), system DBs (`~72M`) | Well below 10 GB Express limit |
| **Existing Clean `.bak` Files** | `/opt/sro-mobile/backups/SRO_VT_ACCOUNT.bak` (`14M`), `SRO_VT_SHARD.bak` (`71M`) | Ready for isolated restore without downloading |
| **`.bak` Warning (`SURUM-UYARISI.txt`)** | `03_SRO_WEB_GAME.bak` (upstream) is **SQL Server 2025 (`17.0.1125.2`)** — rejected by SQL 2022! | **Must use `QUERY/01..06*.sql`** to create staging web DB |

---

## 2. Static Audit of All 8 Recovered SQL Scripts

| # | Script | Size / Lines | `USE` / `CREATE DB` | Cross-DB Refs | Creates (Comment-Stripped) | Destructive / DML Risk | Credential-Keyword Hits |
|---:|---|---:|---|---|---|---|---|
| 1 | `01_web_veritabani.sql` | `7.0K / 155 L` | `CREATE DATABASE [SRO_WEB_GAME]`, `USE SRO_WEB_GAME` | `SRO_WEB_GAME` | **6 tables:** `WebAuth`, `WebSecurity`, `WebSession`, `WebLoginLog`, `WebCharStyle`, `WebSecurityQuestion` + seed (`6` TR questions, `16` styles) | Safe (`IF OBJECT_ID ... IS NULL`, `MERGE` update on `WebCharStyle`) | Comments only (`L7, L45`) — **0 secrets** |
| 2 | `02_web_semasi.sql` | `19K / 412 L` | `USE SRO_WEB_GAME` | `SRO_WEB_GAME` *(comments note `SRO_VT_ACCOUNT`/`SHARD`)* | **25 tables:** `WebWallet`, `WebExchangeOrder`, `WebExchangeTrade`, `WebStake`, `WebPremium`, `WebAchievement`, `WebReferral`, `WebSocialLink`, `WebBugReport`, `WebFeatureRequest`, `WebAuction`, `WebAuctionBid`, `WebCharUi`, `WebCharGrowthPet`, `WebCharCarrier`, `WebCharMarks`, `WebPartyMatch`, `WebPartyMatchApplication`, `WebUniqueKill`, `WebGmLog`, `WebCharInventory`, `WebCharInventoryEk`, `WebBank`, `WebBankInfo`, `WebCharZone` | Safe (0 destructive DDL/DML) | **0 hits** |
| 3 | `03_lonca_semasi.sql` | `13K / 330 L` | `USE SRO_WEB_GAME` | `SRO_WEB_GAME`, `SRO_VT_SHARD` | **6 tables:** `WebGuild`, `WebGuildMember`, `WebGuildApplication`, `WebGuildChest`, `WebGuildLog`, `WebGuildPenalty` + **10 procs:** `WebLoadGuilds`, `WebSaveGuild`, `WebDeleteGuild`, `WebSaveGuildMember`, `WebDeleteGuildMember`, `WebSetGuildApplication`, `WebSetGuildChestSlot`, `WebAddGuildLog`, `WebGetGuildLog`, `WebSetGuildPenalty` | `DROP PROCEDURE` (re-create idempotent) + `DELETE`/`UPDATE` inside procs only | **0 hits** |
| 4 | `04_meslek_semasi.sql` | `2.6K / 69 L` | `USE SRO_WEB_GAME` | `SRO_WEB_GAME` | **1 table:** `WebCharProfession` + **2 procs:** `WebGetCharProfessions`, `WebSaveCharProfession` | Safe (`MERGE` inside proc) | **0 hits** |
| 5 | `05_yordamlar.sql` | `30K / 772 L` | `USE SRO_WEB_GAME` | `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME` | **30 procs:** `WebRegisterAccount`, `WebGetAuth`, `WebCreateSession`, `WebResolveSession`, `WebDropSession`, `WebPurgeSessions`, `WebCreateCharacter`, `WebListCharacters`, `WebDeleteCharacter`, `WebSaveCharPos`, `WebSaveCharUi`, `WebGetWallet`, `WebPlaceOrder`, `WebCancelOrder`, `WebGetBook`, `WebCreateStake`, `WebClaimStake`, `WebSetPremium`, `WebMigrateAuth`, `WebRepairOrphans`, `WebGetSecurityQuestion`, `WebGetSecurityAnswer`, `WebResetPassword`, `WebSetSecurity`, `WebListSecurityQuestions`, `WebSetGm`, `WebListGms`, `WebLogGmAction`, `WebAddBugReport`, `WebAddFeatureRequest` | `DROP PROCEDURE` (re-create idempotent) + DML inside procs. **NOTE `L61-68`:** `WebRegisterAccount` inserts `Play123Time` into `TB_User`! | Column/param names only (`L36, 61, 113, 553, 571, 572, 642`) — **0 secrets** |
| 6 | `06_shard_parite.sql` | `11K / 193 L` | `USE SRO_WEB_GAME`, `USE SRO_VT_SHARD` | `SRO_VT_SHARD`, `SRO_WEB_GAME` | **2 tables:** `WebCharPet`, `WebFeatureRequest` + **12 `ALTER TABLE`** (`WebBugReport`, `WebCharGrowthPet`, `WebCharMarks`, `WebCharPet`) + **Section C:** patches `_DeleteCharPermanently_NoTX` (`@charid` → `@CharID` Turkish collation fix) | **`UPDATE SRO_VT_SHARD.dbo._Char SET InventorySize = 397`** + `INSERT _Inventory` (`109..239`) + **`ALTER` proc** in `SRO_VT_SHARD` | **0 hits** |
| 7 | `07_bakim_CleanDB.sql` | `20K / 343 L` | `USE SRO_WEB_GAME` | **`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_VT_LOG`, `SRO_WEB_GAME`** | **1 proc:** `CleanDB` | **EXTREME DANGER IF `EXEC`d!** Hardcodes 3-part names `[SRO_VT_ACCOUNT]`, `[SRO_VT_SHARD]`, `[SRO_VT_LOG]` and runs `TRUNCATE TABLE` (`115` DML/DDL hits!). **DO NOT INSTALL/RUN FOR STAGING.** | **0 hits** |
| 8 | `08_gm_yetki_ornekleri.sql` | `2.3K / 55 L` | `USE SRO_WEB_GAME` | `SRO_VT_ACCOUNT`, `SRO_WEB_GAME` | Example GM grant only | Placeholder `'KULLANICI_ADINIZI_YAZIN'`; calls `WebSetGm` (`sec_primary=1, sec_content=1`) | **0 hits** |

**Also checked:** `sistem_lonca_sema.sql` (`12,009 B`, identical between upstream & Elsaidy; duplicate/companion of `03_lonca_semasi.sql` targeting `USE SRO_WEB_GAME`).

---

## 3. Execution Order & Dependency Graph

```text
Existing vSRO base (NOT included in 01..08!):
  SRO_VT_ACCOUNT  (TB_User, ...)
  SRO_VT_SHARD    (_Char, _Inventory, _RefDummySlot, _AccountJID, _DeleteCharPermanently_NoTX, ...)
        │
        ▼
  [1] 01_web_veritabani.sql   ──► creates SRO_WEB_GAME + 6 core tables + seed
  [2] 02_web_semasi.sql       ──► 25 gameplay/economy/inventory/bank tables
  [3] 03_lonca_semasi.sql     ──► 6 guild tables + 10 procs (reads SRO_VT_SHARD)
  [4] 04_meslek_semasi.sql    ──► 1 profession table + 2 procs
  [5] 05_yordamlar.sql        ──► 30 core procs (cross-DB refs to ACCOUNT + SHARD)
  [6] 06_shard_parite.sql     ──► updates _Char.InventorySize=397, _Inventory 109..239,
                                  web column parity, Turkish-I fix on _DeleteCharPermanently_NoTX
  [X] 07_bakim_CleanDB.sql    ──► SKIP (maintenance wiper; hardcoded prod DB names!)
  [O] 08_gm_yetki_ornekleri   ──► OPTIONAL (only to promote a staging test account to GM)
```

---

## 4. Can `01..08` Create an Independent Database?
**NO.** `01..08` only create **`SRO_WEB_GAME`** (`40` tables total + `42` stored procedures). They strictly require an existing **`SRO_VT_ACCOUNT`** + **`SRO_VT_SHARD`** (restored from `SRO_VT_ACCOUNT.bak` `14M` + `SRO_VT_SHARD.bak` `71M`) because:
- `WebRegisterAccount`, `WebGetAuth`, `WebCreateSession`, `WebResetPassword`, `WebSetGm` reference `SRO_VT_ACCOUNT.dbo.TB_User`.
- `WebCreateCharacter`, `WebListCharacters`, `WebDeleteCharacter`, `WebSaveCharPos`, guild procs, and `06_shard_parite.sql` reference `SRO_VT_SHARD.dbo._Char`, `_Inventory`, `_RefDummySlot`, `_AccountJID`, `_DeleteCharPermanently_NoTX`, and vSRO item/skill reference tables (`_RefObjCommon`, etc.).
- Note: `SRO_VT_LOG` is **NOT** required by `01..06` or runtime gameplay (`SURUM-UYARISI.txt` confirms).

## 5. Production References & Hardcoded Names to Rewrite
- **Hardcoded DB names in `01..06`:** `SRO_WEB_GAME`, `SRO_VT_ACCOUNT`, `SRO_VT_SHARD` (must be search-replaced to `SRO_STG_WEB`, `SRO_STG_ACCOUNT`, `SRO_STG_SHARD` inside separate staging copies before executing — NEVER run raw `01..06` against `sro-mssql` or they will hit production!).
- **Hardcoded credentials / hostnames / IPs:** **NONE** in `01..08*.sql`. (`configs/config.example.json` uses `"DEGISTIRIN"` placeholders.)
- **Schema check before `05_yordamlar.sql`:** Confirm whether `TB_User` inside `SRO_VT_ACCOUNT.bak` contains column `Play123Time` (if missing, remove `Play123Time` from staging copy of `05_yordamlar.sql:61,68`).

## 6. Estimated Staging Database Size & Disk Requirements
| Item | Estimated Disk |
|---|---|
| `SRO_STG_ACCOUNT` (`.mdf` + `.ldf` from `14M` `.bak`) | `~300 MB` |
| `SRO_STG_SHARD` (`.mdf` + `.ldf` from `71M` `.bak`) | `~505 MB` |
| `SRO_STG_WEB` (fresh from `01..06` + 2 test accounts) | `~16–32 MB` |
| Staging SQL copies + logs | `< 1 MB` |
| **Total Additional Disk Needed** | **`~850 MB` (`< 1 GB`, leaves `~12 GB` free on `/`)** |
| **SQL Server Express 10 GB/DB limit** | `< 6%` used per DB — **SAFE** |
| **RAM overhead** | ~`150–300 MB` for extra Node staging process + buffer pool share (from `4.6Gi` available) |
