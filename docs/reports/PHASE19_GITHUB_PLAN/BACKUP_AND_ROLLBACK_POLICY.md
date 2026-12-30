# Backup, Disaster Recovery & Rollback Policy

**Date:** 2026-12-30  
**Current Disk Constraint:** `/dev/sda1` is **`95%` full (`12G` free)** — keeping large historical copies only on this single VPS is a high operational risk. Off-VPS encrypted backups are **mandatory**.

---

## 1. 3-2-1 Backup Strategy

| Data Tier | Frequency | Retention | Encryption & Destination | Classification |
|---|---|---|---|---|
| **SQL Server DBs** (`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`) | Nightly full + pre-deploy snapshot | `14` daily, `8` weekly, `6` monthly | **AES-256 encrypted** (`age` / `rclone crypt`) → off-VPS object storage (e.g., R2/B2/S3) + 1 local rolling copy | **`EXTERNAL_STORAGE` / `NEVER_UPLOAD` to Git** |
| **Android Signing Keystore** (`elsaidy_jobsro_test.keystore`) | On creation + quarterly verify | Permanent (losing keystore breaks APK upgrades!) | **Encrypted offline copy** (password manager / encrypted USB) + protected CI secret | **`NEVER_UPLOAD` to Git** |
| **Server Secrets** (`config.json`, `.env`, Nginx TLS/configs) | On change | Latest `5` encrypted versions | Encrypted vault / offline copy | **`NEVER_UPLOAD` to Git** |
| **Source Code & Docs** (`jobsro-server`, `jobsro-android`, `jobsro-releases`) | Every commit / tag | Full Git history | Private GitHub + local VPS clone | **`TRACK`** |
| **Published PCKs & APKs** | On release | All active PCKs + latest `2` APKs live; older archived | Object storage/CDN + `jobsro-releases` checksums (`SHA256SUMS.txt`) | **`RELEASE_ASSET` / `EXTERNAL_STORAGE`** |
| **Crash Logs & Server Logs** | Daily rotate | `30` days local (`0600`), prune older | Compress locally; do not commit to Git | **`NEVER_UPLOAD`** |

---

## 2. Pre-Deploy Backup Requirement (Zero Exceptions)

Before **every** production deployment or DB mutation:
1. Snapshot modified files & `manifest.json` + compute `baseline_sha256.txt`.
2. Export targeted SQL rows (or full DB `.bak` for schema migrations) + generate paired rollback script (example: Phase 17 `iballo_rollback.mjs`).
3. Create Git rollback tag `rollback/prod-YYYYMMDD-<milestone>` on `main`.
4. Verify disk headroom (`>= 2 GB` free before any DB `.bak` or staging copy!).

---

## 3. Rollback Targets (RTO)

| Failure Scenario | Target RTO | Action |
|---|---|---|
| **Bad Node.js deploy** | `< 1 min` | Repoint symlink / restore backup files + `pm2 restart sro-mobile` + check `health` |
| **Bad additive PCK / `manifest.json`** | `< 15 sec` | Restore previous `manifest.json` atomically (`no-store`); old immutable `.pck`s stay live |
| **Bad APK release** | `< 1 min` | Point `/download` page back to prior `JOBSRO_ELSAIDY_TEST_v7.apk` (keep prior APK on disk!) |
| **Bad SQL data mutation** | `< 5 min` | Run paired transactional rollback script (e.g., `iballo_rollback.mjs`) verified against pre-change JSON |
| **Catastrophic VPS disk loss** | `< 60 min` | Provision fresh VPS → clone `jobsro-server` tag → restore encrypted SQL `.bak` + `config.json` → mount PCK CDN → start PM2 & Nginx |

---

## 4. Recommended Disk Relief Actions (Do ONLY After Approval!)
- Archive obsolete staging builds (`/opt/JOBSRO_STAGING/builds/`, `pck_out/`, `phase5–11` ~`4.2 GB`) and superseded APKs (`v5`, `v6` `68 MB`) to off-VPS encrypted storage, freeing space so `/dev/sda1` drops cleanly below `85%`.
- Schedule a monthly **restore drill** verifying an encrypted SQL `.bak` actually restores into `SRO_WEB_GAME_STAGING` with zero errors.
