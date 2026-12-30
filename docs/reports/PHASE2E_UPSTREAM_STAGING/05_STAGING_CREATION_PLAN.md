# 05 — Isolated Staging Database & Server Creation Plan

> **DO NOT EXECUTE YET.** This plan awaits explicit approval after reviewing Phase 2E findings.  
> **Strategy:** Reuse the already-running `sro-mssql` SQL Server 2022 Express container with **strictly separate database names** (`SRO_STG_ACCOUNT`, `SRO_STG_SHARD`, `SRO_STG_WEB`) and a **dedicated low-privilege SQL login (`sro_staging_srv`)** that has **ZERO permissions** on `SRO_VT_*` or `SRO_WEB_GAME`.  
> *(Why not a second MSSQL container? Saving `1.5–2 GB` RAM and container disk overhead while keeping `/` free space above `12 GB`.)*

---

## 1. Pre-Flight Checks (Before Executing Anything)
1. Confirm free disk ≥ `5 GB` (`df -h /`) and free RAM ≥ `2.5 GB` (`free -h`).
2. Confirm staging ports `3010` (adapter) and `3011` (staging Node backend) are free (`ss -tlnp | grep -E ':3010|:3011'`).
3. Confirm production `.bak` files exist and are untouched:
   - `/opt/sro-mobile/backups/SRO_VT_ACCOUNT.bak` (`14M`)
   - `/opt/sro-mobile/backups/SRO_VT_SHARD.bak` (`71M`)
4. **Never** run `07_bakim_CleanDB.sql` in staging or production.

---

## 2. Step-by-Step Creation Commands (For Approval — Not Run Yet)

### Step A — Inspect logical filenames in `.bak` (read-only)
*(Supply `SA` password interactively via env/prompt; never hardcode in scripts or logs.)*
```bash
docker exec -i sro-mssql /opt/mssql-tools18/bin/sqlcmd -S 127.0.0.1 -U sa -C -Q \
  "RESTORE FILELISTONLY FROM DISK = N'/tmp_bak/SRO_VT_ACCOUNT.bak';
   RESTORE FILELISTONLY FROM DISK = N'/tmp_bak/SRO_VT_SHARD.bak';"
```
*(Copy `.bak` temporarily inside `sro-mssql` via `docker cp` only during restore, then delete from `/tmp_bak/` inside the container immediately afterward to save `85 MB`.)*

### Step B — Restore as `SRO_STG_ACCOUNT` and `SRO_STG_SHARD` (isolated `.mdf`/`.ldf`)
Replace `<ACC_DATA>`, `<ACC_LOG>`, `<SHARD_DATA>`, `<SHARD_LOG>` with the exact logical names returned in Step A:
```sql
RESTORE DATABASE [SRO_STG_ACCOUNT]
FROM DISK = N'/tmp_bak/SRO_VT_ACCOUNT.bak'
WITH MOVE N'<ACC_DATA>' TO N'/var/opt/mssql/data/SRO_STG_ACCOUNT.mdf',
     MOVE N'<ACC_LOG>'  TO N'/var/opt/mssql/data/SRO_STG_ACCOUNT_log.ldf',
     RECOVERY, STATS = 25;

RESTORE DATABASE [SRO_STG_SHARD]
FROM DISK = N'/tmp_bak/SRO_VT_SHARD.bak'
WITH MOVE N'<SHARD_DATA>' TO N'/var/opt/mssql/data/SRO_STG_SHARD.mdf',
     MOVE N'<SHARD_LOG>'  TO N'/var/opt/mssql/data/SRO_STG_SHARD_log.ldf',
     RECOVERY, STATS = 25;
```
*(Verify `ALTER DATABASE [SRO_STG_ACCOUNT] SET RECOVERY SIMPLE;` and `SRO_STG_SHARD` to keep `.ldf` growth minimal under `13G` free disk!)*

### Step C — Rewrite `01..06*.sql` into Isolated Staging Copies
```bash
mkdir -p /opt/JOBSRO_STAGING/sql_staging
for f in 01_web_veritabani.sql 02_web_semasi.sql 03_lonca_semasi.sql \
         04_meslek_semasi.sql 05_yordamlar.sql 06_shard_parite.sql; do
  sed -E \
    -e 's/\bSRO_WEB_GAME\b/SRO_STG_WEB/g' \
    -e 's/\bSRO_VT_ACCOUNT\b/SRO_STG_ACCOUNT/g' \
    -e 's/\bSRO_VT_SHARD\b/SRO_STG_SHARD/g' \
    "/opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/database/QUERY/$f" \
    > "/opt/JOBSRO_STAGING/sql_staging/$f"
done
# Verify ZERO production DB references remain in staging SQL copies:
grep -rnE '\b(SRO_WEB_GAME|SRO_VT_ACCOUNT|SRO_VT_SHARD|SRO_VT_LOG)\b' /opt/JOBSRO_STAGING/sql_staging/ || echo "CLEAN: zero prod DB refs"
```
**Manual pre-run check on `sql_staging/05_yordamlar.sql`:**
- Run `SELECT COL_LENGTH('SRO_STG_ACCOUNT.dbo.TB_User', 'Play123Time');` — if `NULL`, remove `Play123Time` and its trailing `0` from `WebRegisterAccount` (`L61, L68`).

### Step D — Execute `01..06` Strictly on `SRO_STG_*`
```bash
for f in 01_web_veritabani.sql 02_web_semasi.sql 03_lonca_semasi.sql \
         04_meslek_semasi.sql 05_yordamlar.sql 06_shard_parite.sql; do
  echo ">>> Running $f"
  docker exec -i sro-mssql /opt/mssql-tools18/bin/sqlcmd -S 127.0.0.1 -U sa -C -b \
    -i "/tmp_sql/$f" || { echo "FAILED at $f"; exit 1; }
done
```
*(After Step D, verify `06_shard_parite.sql` validation output: 0 missing `_Inventory` rows, `MAX(Slot) = 239`, all 8 `B-DOGRULAMA` columns = `1`, and `_DeleteCharPermanently_NoTX` patched cleanly.)*

### Step E — Create Isolated Low-Privilege Staging SQL Login
*(Use a fresh random password stored only in `/opt/JOBSRO_STAGING/server_staging/config.json` with `chmod 600`.)*
```sql
CREATE LOGIN [sro_staging_srv] WITH PASSWORD=<REDACTED>'<STRONG_RANDOM_PASSWORD>', CHECK_POLICY = ON;
USE [SRO_STG_ACCOUNT]; CREATE USER [sro_staging_srv] FOR LOGIN [sro_staging_srv]; ALTER ROLE db_owner ADD MEMBER [sro_staging_srv];
USE [SRO_STG_SHARD];   CREATE USER [sro_staging_srv] FOR LOGIN [sro_staging_srv]; ALTER ROLE db_owner ADD MEMBER [sro_staging_srv];
USE [SRO_STG_WEB];     CREATE USER [sro_staging_srv] FOR LOGIN [sro_staging_srv]; ALTER ROLE db_owner ADD MEMBER [sro_staging_srv];
-- Confirm ZERO access to production DBs (do NOT add sro_staging_srv to SRO_VT_* or SRO_WEB_GAME!).
```

### Step F — Staging Backend Config (Reusing `/opt/sro-mobile/app/server/` Without Modifying It)
- Create `/opt/JOBSRO_STAGING/server_staging/` with symlinks or copy of JS files (only ~`2.4 MB`, zero `node_modules` duplication by symlinking `node_modules` + read-only data files!) and a staging `config.json` (`chmod 600`):
  - `http.host`: `"127.0.0.1"`, `http.port`: `3011`
  - `sql.databases`: `{ "shard": "SRO_STG_SHARD", "account": "SRO_STG_ACCOUNT", "log": "SRO_STG_WEB", "web": "SRO_STG_WEB" }`
  - `sql.user`: `"sro_staging_srv"`
- Point `adapter.mjs` (`127.0.0.1:3010`) → `UPSTREAM_HTTP=http://127.0.0.1:3011`, `UPSTREAM_WS=ws://127.0.0.1:3011/ws`.
- Switch `adapter.mjs` manifest path to `manifest_imported.json` (`448.97 MB`, Godot `4.7.2`-imported `elsaidy_s6_base_imported.pck`) instead of raw `manifest.json`.
- Fix the 3 verified `adapter.mjs` bugs before device testing (listed in [06_ADAPTER_VERIFICATION.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/06_ADAPTER_VERIFICATION.md)).

---

## 3. Verification Queries (Post-Creation)
```sql
SELECT name, state_desc, recovery_model_desc FROM sys.databases WHERE name LIKE 'SRO_STG_%';
SELECT DB_NAME(database_id) AS db, SUM(size)*8/1024 AS size_mb
  FROM sys.master_files WHERE DB_NAME(database_id) LIKE 'SRO_STG_%' GROUP BY database_id;
SELECT COUNT(*) AS web_tables FROM SRO_STG_WEB.sys.tables;   -- expect >= 39
SELECT COUNT(*) AS web_procs  FROM SRO_STG_WEB.sys.procedures; -- expect >= 42
```

---

## 4. Clean Rollback Procedure (Zero Impact on Production)
```bash
# 1. Stop staging adapter & staging node process only (never touch pm2 sro-mobile!)
# 2. Drop staging databases and login:
docker exec -i sro-mssql /opt/mssql-tools18/bin/sqlcmd -S 127.0.0.1 -U sa -C -Q "
  IF DB_ID('SRO_STG_WEB') IS NOT NULL BEGIN ALTER DATABASE [SRO_STG_WEB] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [SRO_STG_WEB]; END;
  IF DB_ID('SRO_STG_SHARD') IS NOT NULL BEGIN ALTER DATABASE [SRO_STG_SHARD] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [SRO_STG_SHARD]; END;
  IF DB_ID('SRO_STG_ACCOUNT') IS NOT NULL BEGIN ALTER DATABASE [SRO_STG_ACCOUNT] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [SRO_STG_ACCOUNT]; END;
  IF EXISTS (SELECT 1 FROM sys.server_principals WHERE name='sro_staging_srv') DROP LOGIN [sro_staging_srv];
"
# 3. Remove temp staging copies:
rm -rf /opt/JOBSRO_STAGING/sql_staging /opt/JOBSRO_STAGING/server_staging
# 4. Verify production databases remain ONLINE and untouched:
docker exec -i sro-mssql /opt/mssql-tools18/bin/sqlcmd -S 127.0.0.1 -U sa -C -Q \
  "SELECT name, state_desc FROM sys.databases WHERE name IN ('SRO_VT_ACCOUNT','SRO_VT_SHARD','SRO_WEB_GAME');"
```
