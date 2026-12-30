# 01 — Source Diff Report (Upstream `FORUM-SHARE` vs `/opt/sro-mobile/app/server/`)

> **Date:** `2026-12-29` | **Mode:** Strictly `READ-ONLY` against `/opt/sro-mobile/app/server/` and Phase 2D artifacts.  
> **Phase 2D Integrity:** `sha256sum -c SHA256SUMS.txt` verified **`67/67 OK` (`FAIL_COUNT=0`)**.  
> **Unified diffs directory:** [diffs/](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/) (`60K`, `9` `.diff` files).

---

## 1. Upstream Identity, Version, Commit & License

| Attribute | Value | Evidence |
|---|---|---|
| **Package Name** | `son-server` | `packages/package.json` (`"name": "son-server"`) |
| **Version** | `1.0.0` | `packages/package.json` (`"version": "1.0.0"`) |
| **Archive Origin** | `/opt/sro-mobile/downloads/FORUM-SHARE.rar` (`1.07 GB`) | Elitepvpers release `[RELEASE] Silkroad Online in your Browser` |
| **Git Repository URL** | **UNKNOWN / NOT PUBLISHED** | Absent on GitHub, GitLab, Codeberg, npm, Docker Hub |
| **Commit Hash** | **UNKNOWN (no `.git` metadata)** | Archive contains raw files only |
| **License** | **UNKNOWN / NONE** | No `LICENSE` or `COPYING` file inside archive or `package.json` |
| **Parity with live `game.job-sro.com`** | **NOT identical** | `FORUM-SHARE` is the public common ancestor; live `JOBSRO` adds closed-source modules (`market.*`, `job.*`, `trade.*` caravans, `event.*`/`arena.*`, `chest.*`, `friend.*`/`block.*`, 16 channels) |

---

## 2. Exact Comparison Summary

Excluded from comparison (runtime/backup/deps metadata, listed for transparency): `node_modules/`, `config.json` (never read), and `11` `.bak*` backup files (`gameloop.js.bak_v42`, `routes_auth.js.bak_v44`, `routes_auth.js.bak_v48_sec`, `server.js.bak_v42`, `server.js.bak_v48_sec`, `sistem_beceri.js.bak_v44`, `sistem_dirilis-unique.js.bak_v44`, `sistem_donus-isinlanma.js.bak_v40`, `sistem_envanter.js.bak_v42`, `world.js.bak_v42`, `world.json.bak_v47`).

| Classification | Count | Notes |
|---|---:|---|
| **`IDENTICAL`** (SHA-256 byte-for-byte) | **`41`** | Out of `50` recovered upstream server files (`82%`) |
| **`MODIFIED`** | **`9`** | Out of `50` recovered upstream server files (`18%`) — full unified diffs in `diffs/` |
| **`NEW_IN_ELSAIDY`** | **`51`** | Breakdown: **`2`** new code/test files (`sistem_pvp.js`, `test_auth_security.mjs`) + **`3`** upstream files relocated in Phase 2D (`config.example.json`, `package.json`, `package-lock.json` — **all 3 byte-identical** via `cmp -s`) + **`46`** data/config JSON & doc files (`charmap.json`, `itemmap.json`, `world.json`, `zones.json`, and `42` files in `data/`) |
| **`MISSING_IN_ELSAIDY`** | **`0`** | Every one of the `50` recovered upstream server code files exists in `/opt/sro-mobile/app/server/` |
| **`UPSTREAM_ONLY`** | **`0`** | Among `server/` code files (`0` missing). *(Note: `BASLAT.bat`, `README.md`, `SURUM-UYARISI.txt`, and `DATABASE/QUERY/01..08*.sql` reside outside `server/` in upstream.)* |

---

## 3. Complete Inventory of All 50 Recovered Upstream Server Files

### A. Core Named Modules (Prompt Focus)

| File | Bytes (Up) | Classification | Diff Stats | Notes |
|---|---:|---|---|---|
| `server.js` | `183,392` | **`MODIFIED`** | `+69 / -12` (`169` diff lines) | PvP wiring, `Retry-After` headers, Elsaidy branding, Linux case-insensitive static lookup |
| `gameloop.js` | `145,954` | **`MODIFIED`** | `+8 / -6` (`31` diff lines) | HP/MP regen every `2.5s` (`2.5%`/`6%`), removes out-of-combat check, adds `maxHp`/`maxMp` |
| `combat.js` | `75,875` | **`IDENTICAL`** | `0 / 0` | Unchanged upstream damage/derived-stats engine |
| `routes_auth.js` | `69,933` | **`MODIFIED`** | `+289 / -9` (`395` diff lines) | Trusted Cloudflare IP + sliding-window 429 rate limiter + min password 8 + Starter Pack |
| `kalicilik.js` | `48,205` | **`IDENTICAL`** | `0 / 0` | Hybrid inventory persistence (`_Items`/`_Inventory` + `WebCharInventory`) |
| `giris.js` | `13,770` | **`IDENTICAL`** | `0 / 0` | World-entry `batch` envelope & `env.clock` |
| `db.js` | `13,549` | **`MODIFIED`** | `+3 / -3` (`23` diff lines) | `port: c.port ?? 1433`, drops `Play123Time` from unused `Db.register()` |
| `protocol.js` | `7,544` | **`IDENTICAL`** | `0 / 0` | Opcodes `16..244`, `rateClass` map |

### B. All `sistem_*.js` Modules (21 Upstream + 1 Elsaidy-Only)

| File | Bytes (Up) | Classification | Diff Stats |
|---|---:|---|---|
| `sistem_arayuz-durumu.js` | `24,541` | `IDENTICAL` | `0 / 0` |
| `sistem_banka-depo.js` | `56,108` | `IDENTICAL` | `0 / 0` |
| `sistem_beceri.js` | `184,928` | **`MODIFIED`** | `+2 / -1` (`13` diff lines) |
| `sistem_binek-pet.js` | `124,788` | `IDENTICAL` | `0 / 0` |
| `sistem_borsa.js` | `55,339` | `IDENTICAL` | `0 / 0` |
| `sistem_dirilis-unique.js` | `87,580` | **`MODIFIED`** | `+35 / -1` (`53` diff lines) |
| `sistem_donus-isinlanma.js` | `45,600` | **`MODIFIED`** | `+35 / -13` (`84` diff lines) |
| `sistem_dukkan.js` | `30,109` | `IDENTICAL` | `0 / 0` |
| `sistem_envanter.js` | `40,796` | **`MODIFIED`** | `+4 / -2` (`17` diff lines) |
| `sistem_gelistirme.js` | `46,743` | `IDENTICAL` | `0 / 0` |
| `sistem_gorev.js` | `48,599` | `IDENTICAL` | `0 / 0` |
| `sistem_kucuk-sistemler.js` | `118,652` | `IDENTICAL` | `0 / 0` |
| `sistem_lonca.js` | `86,902` | `IDENTICAL` | `0 / 0` |
| `sistem_meslek.js` | `53,910` | `IDENTICAL` | `0 / 0` |
| `sistem_npc-yasam.js` | `51,031` | `IDENTICAL` | `0 / 0` |
| `sistem_parti.js` | `56,518` | `IDENTICAL` | `0 / 0` |
| `sistem_stat-ustalik.js` | `34,050` | `IDENTICAL` | `0 / 0` |
| `sistem_tezgah.js` | `41,262` | `IDENTICAL` | `0 / 0` |
| `sistem_ticaret.js` | `44,067` | `IDENTICAL` | `0 / 0` |
| `sistem_yerinde-dirilis.js` | `13,117` | `IDENTICAL` | `0 / 0` |
| `sistem_lonca_sema.sql` | `12,009` | `IDENTICAL` | `0 / 0` |
| *(Elsaidy only)* `sistem_pvp.js` | `el=12,875` | **`NEW_IN_ELSAIDY`** | PvP Cape, 1v1 Duel & Inspect |

### C. Remaining 21 Identical Upstream Server Files + 1 Modified (`world.js`)

- **`MODIFIED` (1):** `world.js` (`40,690 B`, `+1 / -0`, `10` diff lines).
- **`IDENTICAL` (20):** `admin.js`, `admin_bildirim.js`, `admin_gm.js`, `admin_karakter.js`, `admin_kutuk.js`, `admin_mall.js`, `bacak.js`, `bolge.js`, `charcreate.js`, `durumlar.js`, `esya.js`, `gen_drops2.mjs`, `gen_manifest_guncelle.mjs`, `gen_navbin_duvar.mjs`, `gen_sikistir.mjs`, `gen_statik_carpisma.mjs`, `gezinme.js`, `gm.js`, `nav.js`, `terrain.js`. *(Reconciliation: `8` core [`4` ID + `4` MOD] + `21` `sistem_*` incl. `sistem_lonca_sema.sql` [`17` ID + `4` MOD] + `21` other [`20` ID + `1` MOD `world.js`] = **`50`** total [`41` ID + `9` MOD].)*
- **`NEW_IN_ELSAIDY` test suite:** `test_auth_security.mjs` (`17,043 B`).
- **Relocated upstream files (byte-identical):** `package.json` (`282 B`), `package-lock.json` (`33,929 B`), `config.example.json` (`805 B`).
- **Data/config files present only in live server dir (`46`):** `charmap.json`, `itemmap.json`, `world.json`, `zones.json`, and `42` files in `data/` (incl. `data/gelistirme/` `7` files, `items.json` `5.9 MB`, `skills.json` `5.9 MB`, `itemstats.json` `5.6 MB`, `drops.json` `3.9 MB`, `spawns.json` `2.8 MB`, `sunucu-ayarlari.json`). Note: `FORUM-SHARE/server/data/` was simply not copied into Phase 2D's compact `2.6 MB` source archive.
