# ELSAIDY SRO — Phase 16 Stabilization & Deployment Report

**Date:** 2026-12-30  
**Scope:** Server, Resources & Database Full Stabilization (**ZERO** APK rebuild, **PROTO=10** unchanged, **Node.js** backend active, FPS optimization out of scope).  
**Backup Directory:** `/root/server-backups/sro-mobile-p16-20261230_050322` (`baseline_p16_sha256.txt`, `39` baseline files unchanged, `9` modified, `6` new).  
**Live Server PID:** `2510009` (`sro-mobile` `online`, `0 B` in `/root/.pm2/logs/sro-mobile-error.log`, `server.js sha256:57d713e84eb1`).

> [!IMPORTANT]
> **Testing honesty:** All server/SQL/HTTP/WSS/PCK/Nginx checks below were executed live on the VPS and verified directly. **No real-device Android `SM-A165F` gameplay session has been run yet** after Phase 16 deployment; every Android client interaction is explicitly marked `PENDING SM-A165F` below.

---

## 1. Prioritized Defect Closure Matrix

| BUG ID | ROOT CAUSE | FILES | FIX | TEST | RESULT | PRODUCTION STATUS | ROLLBACK |
|---|---|---|---|---|---|---|---|
| **B-01** *(CRITICAL)* | PvP Cape protocol mismatch: `pvp_cape.gd` sends `pvp.cape.{state,on,off,revive}`; server accepted only `pvp.cape` and emitted `pvp.capeUpdate`. | `/opt/sro-mobile/app/server/sistem_pvp.js` | Added `normCape`, `GODOT_CAPES`, `zoneCapes`, `emitCapeState`, `applyCape`, and handlers for `pvp.cape.{state,on,off,revive}` with dual broadcast (`pvp.cape` + `pvp.capeUpdate`) and `pvp.cape.revive` flow. | `test_p16_compat.mjs` (5 assertions) + live boot | **PASS** (5/5) | **LIVE** (Android `SM-A165F` pending) | Restore `sistem_pvp.js` from backup + `pm2 restart sro-mobile` |
| **B-02** *(HIGH)* | Missing `zones/*/move.json` in all 5 provinces disabled client water & slope collision (`nav.gd:148`). | `/opt/JOBSRO_STAGING/phase16/tools/build_phase16_pck.py`, `/var/www/godot/production/elsaidy_s6_phase16_stabilization.pck`, `/var/www/godot/production/manifest.json` | Generated 5 `move.json` files strictly from `/opt/sro-mobile/app/server/world.json` + `data/game-config.json` (filtering `kind === 'ice'` to match `terrain.js:283`). Packed into additive 20.6 KB `GDPC v4 / 4.7.2` PCK; `nav_p8.bin` NOT imported. | Python parity check + MD5 + `GDRE --list-files` + live `curl` `HTTP/2 200` & `Range 206` | **PASS** (5/5 zones, 0 ice leaks) | **LIVE** (Android download/walk pending) | Restore `manifest.json` from backup & remove `elsaidy_s6_phase16_stabilization.pck` |
| **B-03** *(HIGH)* | `inv.autostack`, `inv.sell`, and `inv.drop` silently dropped (`server.js:3395`). | `/opt/sro-mobile/app/server/sistem_envanter.js` | Added `inv.autostack`, `inv.sell` (`P16_GOLD_CAP = 999_999_999_999`, checks `dead`/`tezgahAcik`/`itemId`/`plus`/`qty`), and `inv.drop` (removes & emits `sys.economy.destroyed`; no unpersisted ground loot yet). | `test_p16_compat.mjs` (4 assertions) + live boot | **PASS** (4/4) | **LIVE** (Android `SM-A165F` pending) | Restore `sistem_envanter.js` from backup + `pm2 restart sro-mobile` |
| **B-04** *(HIGH)* | Nginx cached `/assets/changelog/index.json` as `public, max-age=31536000, immutable`. | `/etc/nginx/sites-available/hag.elsaidy.org` (`L180–181`) | Added `changelog/index\.json` to `no-cache, must-revalidate` exception block above `immutable` rule. | `nginx -t`, `systemctl reload nginx`, live `curl -sSI` | **PASS** (`HTTP/2 200 | no-cache, must-revalidate`) | **LIVE** | Restore `nginx/hag.elsaidy.org` from backup + `nginx -t && systemctl reload nginx` |
| **B-05** *(HIGH)* | Multi-step bank gold, mastery/skill SP, and wallet-to-bag flows lacked transactions or immediate flush. | `/opt/sro-mobile/app/server/sistem_banka-depo.js`, `sistem_stat-ustalik.js`, `sistem_kucuk-sistemler.js`, `server.js` | Added `dbAltinTransferTx` (`_AccountJID.Gold` with `Gold >= @m` guard + `_Char.RemainGold` in one `sql.Transaction`); wrapped `ustalik()` & `beceri()` in `sql.Transaction`; flushed `await envanterKaydet(ws.char)` before `sys.mall.bought` in `mallAl` to close 10s crash window. | `test_p16_db_tx.mjs` (static guards + live SQL rollback tests) | **PASS** (0 leaked rows; `WebExchangeOrder rows=0`) | **LIVE** | Restore 4 files from backup + `pm2 restart sro-mobile` |
| **B-06** *(MED-HIGH)* | `100ms` heartbeat persisted `WebCharInventory` at ~1 Hz whenever `pet_wolf_flute` `petHgp` ticked. | `/opt/sro-mobile/app/server/server.js` (`L3500–3548`) | Added `ENVANTER_SON_YAZIM` + `ENVANTER_PER_MS = 10_000` debounce in periodic loop (`konumuKaydet` on logout/zone-transfer and `mallAl` remain immediate). | `test_p16_db_tx.mjs` + live boot | **PASS** (1 Hz churn capped to <=0.1 Hz) | **LIVE** (observe next Android session log) | Restore `server.js` from backup + `pm2 restart sro-mobile` |
| **B-07** *(MEDIUM)* | `elsaidy_s6_visual_recovery.pck`'s `data/hd_icons.json` (`38` keys) masked `13` existing mastery `@2x` icons present in the mounted PCKs. | `/opt/JOBSRO_STAGING/phase16/tools/build_phase16_pck.py`, `elsaidy_s6_phase16_stabilization.pck` | Merged `38` verified `visual_recovery` entries + `13` verified mastery `@2x` entries from `v8.apk` (`51/51` targets confirmed present). | `build_phase16_pck.py` existence assertions + overlap check | **PASS** (`51/51`, `0` missing) | **LIVE** (Android UI check pending) | Restore `manifest.json` from backup |
| **B-08** *(MEDIUM)* | Reported `qpt/slot` drop in `data/hd_ui.json` & `ranking.png` overwrite in `phase8_integration.pck`. | *(Audit-verified; no blind revert)* | `qpt/slot` target PNG does NOT exist in merged APK+6 PCKs (correctly omitted). `phase7`'s `ranking.png` (`152×24`) is a `$` money bar, NOT a rankings icon — kept `phase8`'s icon intact. | Direct visual inspection + PCK index scan | **WONTFIX / SAFE** (documented) | **UNCHANGED** | N/A |
| **B-11** *(MEDIUM)* | `macro.gd:4462` references missing `res://data/buff_families.json`. | *(Audit-verified; not fabricated)* | Confirmed absent in `JOBSRO-PC-1.1.4/JOBSRO.pck` and VPS; `macro.gd:4468–4471` already has regex fallback `_[a-z]$`. | Source inspection | **DEFERRED** (no authentic source file) | **UNCHANGED** | N/A |
| **B-12** *(MEDIUM)* | `67` unmatched WS messages silently discarded at `server.js:3395`; `23` of `67` (`+ unique.status.close`) now handled cleanly. | `/opt/sro-mobile/app/server/server.js`, `sistem_dukkan.js`, `sistem_p16_compat.js` | Removed silent discard (`if (!Object.values(C2S).includes(t)) return;`) so unsupported messages log once per session `(C2S)` or `(unmapped)`. Implemented `shop.info` + `sistem_p16_compat.js` (`friend.*`, `block.*`, `party.{resync,assist}`, `unique.status.{open,close}`, `rank.list`, `settings.save`, `view.players`, `world.logout.cancel`, `client.diag`, `world.ready`). **Also caught & fixed `'p16-compat'` → `'p16_compat'` loader filename mismatch in `SISTEM_ADLARI`!** | `test_p16_compat.mjs` (15/15 incl. SQL restart sim) + live log `sistem yuklendi: p16_compat` | **PASS** (15/15 + live loaded) | **LIVE** (`16` modules re-bound on SQL) | Restore `server.js`/`sistem_dukkan.js` + remove `sistem_p16_compat.js` + `pm2 restart sro-mobile` |
| **B-16** *(LOW)* | 3 missing auth REST routes (`/api/v1/auth/captcha`, `/forgot/email`, `/password/request`). | `routes_auth.js` *(not modified)* | SMTP email delivery & CAPTCHA image service are not configured on VPS; existing `/forgot/question` + `/forgot/reset` flow is live and rate-limited (`test_auth_security.mjs`: 15/15 PASS). | `test_auth_security.mjs` | **DEFERRED** (no SMTP configured) | **UNCHANGED** | N/A |
| **B-18** *(INFO)* | Duplicate `Accept-Ranges: bytes` header on Nginx `/godot/production/` responses. | `/etc/nginx/sites-available/hag.elsaidy.org` | Harmless duplicate header observed during `curl` verification; left untouched to avoid unnecessary Nginx churn. | `curl -sSI` | **ACCEPTED** | **UNCHANGED** | N/A |

---

## 2. Exact Before / After SHA-256 Hash Ledger

### Modified Files (`9`)

| File | BEFORE SHA-256 | AFTER SHA-256 |
|---|---|---|
| `/opt/sro-mobile/app/server/server.js` | `9f2b70468406c91c9d170c423e728ebfe39e26dbdbacf213a6c83e8f26ae1893` | `57d713e84eb15b2ed1a77b98c8d349620019a4562a67f4b87a0a925066a5edad` |
| `/opt/sro-mobile/app/server/sistem_banka-depo.js` | `6f6fe5950c17a6d34e86ed02519fef72b09dfcafe6e48eeaa837dd8e4dbc0620` | `e32706756b970fbbc1517a61efd6cd047cfce76fdf4393a1325849b488c56108` |
| `/opt/sro-mobile/app/server/sistem_dukkan.js` | `fd10f0be96519fc2c445fb59b37ced5255f938260cec628b23537c78b564281c` | `4242103f303572f952c7b201f567ad46ff2a4954d15a7e7b2371eb5c4472fb1e` |
| `/opt/sro-mobile/app/server/sistem_envanter.js` | `4367c1931c7416d5ad512bdd10c42824d3aeb2a0cab180489c1a9f1b337034d0` | `0094ed2252e17440ec96da07fb09790f25fe70baaba9679ebf9fc88608013be6` |
| `/opt/sro-mobile/app/server/sistem_kucuk-sistemler.js` | `e3bb95f7ee4fe087f0f9e891f08df549050f03122b5584356623b1b2a99d9131` | `583407960ddff4c9f9de8facc74aa2aeee34ccded378c97f78003c3ffd0b62e` |
| `/opt/sro-mobile/app/server/sistem_pvp.js` | `32d9095f1ecaff63bc08cf88a5866753439451aa7fe0256f99afb8c01a57ed13` | `84dc5d4866fb33ed82b69acfba52bddafedc3196a62a72332ab98e9d4337ddcb` |
| `/opt/sro-mobile/app/server/sistem_stat-ustalik.js` | `098b647903d91c6ac0cbcf955ec39f80fc53126335f160dd88854bf28a0a0d4f` | `93f55e084772e9812ecc04d5b9353927de6f4f910bff072fc650706c702dcd6b` |
| `/etc/nginx/sites-available/hag.elsaidy.org` | `432d7d777468766361e49733c48dc2c25037f31a3a3eda7f41c2a498e0c462ca` | `b768b74ee8463bd5d7fe079e6e084bbec1b7e3f4c3f640abd24a1bbd0c6d9298` |
| `/var/www/godot/production/manifest.json` | `26969d40a30761241c71dc81b3ddc4ad18ee0602510403a30b36fec22c94c4db` | `066f5e453c8dc7d757d1c5491eafe3669a86cfe164304877238ad678f21c5ef2` |

### New Files (`6`)

| File | Size (B) | SHA-256 |
|---|---:|---|
| `/opt/sro-mobile/app/server/sistem_p16_compat.js` | 14,299 | `05b00e7c96a1540c82a28a7aa95c7ae8811e07824a4577d16d94856e9f8153b7` |
| `/opt/sro-mobile/app/server/test_p16_compat.mjs` | 13,866 | `3ca22a9e9dbb02267c7f439dbde929ea8909fb9ead5e7873bd8ae0a3df29ebfc` |
| `/opt/sro-mobile/app/server/test_p16_db_tx.mjs` | 4,933 | `82e983135a7348ee196fd08987bec35b8f26140db826350ee3b713cce2d55352` |
| `/opt/JOBSRO_STAGING/phase16/tools/build_phase16_pck.py` | 12,607 | `2c78224144762070127f177a145c678fbed15898d339f38c892b3e685039a0a4` |
| `/opt/JOBSRO_STAGING/phase16/pck_out/elsaidy_s6_phase16_stabilization.pck` | 20,612 | `7408af6a35ae08a6f6365cfbe7ef49e7bccd33fc4e578889b9de1d8ede19cde5` |
| `/var/www/godot/production/elsaidy_s6_phase16_stabilization.pck` | 20,612 | `7408af6a35ae08a6f6365cfbe7ef49e7bccd33fc4e578889b9de1d8ede19cde5` |

### Preserved Immutable Production Artifacts (Verified Unchanged)

- `JOBSRO_ELSAIDY_TEST_v8.apk`: `35,617,911 B`, SHA-256 `e4fb7ef806fd045ca132b81ca90714a3682b1d6ba42dd78b1b2becea70cc0153`
- `JOBSRO_ELSAIDY_TEST_v7.apk`: `35,613,815 B`, SHA-256 `b008ddc8fd82966a68e7cdb3c9192fccb31825c0bfd0cc1ebe0b68a99c8d290c`
- All `6` prior PCKs verified byte-for-byte against `manifest.json` (`build_phase16_pck.py`)
- `39` other backed-up server files unchanged; `sro.elsaidy.org` (`HTTP/2 200`), `erp.elsaidy.org` (`HTTP/2 302`) unaffected.

---

## 3. World & Resource Integrity Verification (`elsaidy_s6_phase16_stabilization.pck`)

- **Header:** `GDPC v4`, engine `4.7.2`, `6` entries, zero forbidden root metadata (`project.binary`, `.godot/uid_cache.bin`, `.godot/global_script_class_cache.cfg`).
- **Overlaps across all 7 PCKs:** strictly **1** intended overlap: `data/hd_icons.json` (updates `elsaidy_s6_visual_recovery.pck`'s `38` entries → `51/51` verified entries, restoring all `13` mastery `@2x` icons).
- **Authoritative `move.json` parity (`server/world.json` + `data/game-config.json`, `radius=0.5`, `slope_up=1000`, `slope_down=1000`, `derived_terrain_floor=false`):**

| Zone | PCK Path | Water Written | Ice Filtered (`terrain.js:283`) | Slope Overrides |
|---|---|---:|---:|---:|
| `jangan_province` | `zones/jangan/move.json` | 139 | 1 | 0 |
| `donwhang_province` | `zones/donwhang/move.json` | 69 | 1 | 0 |
| `europe_province` | `zones/europe/move.json` | 124 | 0 | 2 |
| `hotan_province` | `zones/hotan/move.json` | 113 | 26 | 1 |
| `samarkand_province` | `zones/samarkand/move.json` | 68 | 0 | 0 |

*(Note: Filtering `kind === 'ice'` prevents `nav.gd` — which has no `ice` field — from applying phantom water-floor limits on ice in Hotan/Jangan/Donwhang. `nav_p8.bin` was NOT imported.)*

---

## 4. Updated 67 Unmatched Client WS Messages Contract Matrix

### Implemented & Live in Phase 16 (`23` of `67` + `unique.status.close`)

| Messages | Count | Module | Persistence / Contract |
|---|---:|---|---|
| `pvp.cape.{on,off,revive,state}` | 4 | `sistem_pvp.js` | RAM zone cape map; emits BOTH `pvp.cape` + `pvp.capeUpdate` + `pvp.cape.revive` |
| `inv.{autostack,sell,drop}` | 3 | `sistem_envanter.js` | `inv.update` + `sys.economy.{sold,destroyed}` + gold cap check |
| `shop.info` | 1 | `sistem_dukkan.js` | Returns `{ npcId, name, tabs, buyQty:[1,10,50], maxQty:1000 }` |
| `friend.{list,add,remove}` | 3 | `sistem_p16_compat.js` | Additive `dbo.WebFriends` (NOT `WebSocialLink`, which is OAuth!) |
| `block.{list,add,remove}` | 3 | `sistem_p16_compat.js` | Additive `dbo.WebBlocks` |
| `party.{assist,resync}` | 2 | `sistem_p16_compat.js` | Delegates to `sistem_parti` |
| `unique.status.open` *(+ `.close`)* | 1 | `sistem_p16_compat.js` | Delegates to `sistem_dirilis-unique.timersPayload()` |
| `rank.list` | 1 | `sistem_p16_compat.js` | Read-only SQL top 50 (`player`, `rich`, `guild`), 30s cache, zero PII |
| `settings.save` | 1 | `sistem_p16_compat.js` | Additive `dbo.WebCharSettings` |
| `view.players` | 1 | `sistem_p16_compat.js` | Clamps `0..100` & echoes |
| `world.logout.cancel` | 1 | `sistem_p16_compat.js` | Clears `ws.cikisIstendi` |
| `client.diag`, `world.ready` | 2 | `sistem_p16_compat.js` | Sanitized structured telemetry log sink |

### Deferred to Wave 2 / Wave 3 (`44` of `67` — logged cleanly at `server.js:3395`, never silently dropped)

- **Job / Caravan / Trade Run (`15`):** `job.{register,activate,info,leave,cancel}`, `caravan.{deposit,state}`, `cargo.unload`, `trade.{buy,deliver,pick,sell,shop,transport,walk}` (`1,706` lines across `job_client.gd` + `trade_client.gd`; full server job/caravan simulation out of scope for stabilization).
- **Market v2 (`8`):** `market.{balance,box,buy,cancel,claim,list,mine,sell}` (distinct from `auction.op`; requires verified `WebMarketListing`/`WebMarketBox`, search/filter/sort/paging, tax & persistent escrow).
- **Events / CTF / Solo Unique (`4`):** `event.{enter,key,register,revive}`
- **Auto-Walk & Trace (`4`):** `autowalk.{start,stop}`, `trace.{start,stop}`
- **Avatar Bless / Chest / Devil / Hwan (`7`):** `avatar.{bless,blessInfo}`, `chest.{claim,list}`, `devil.{activate,ignore}`, `hwan.activate`
- **Loadouts (`3`):** `inv.loadout`, `loadout.{get,save}`
- **Misc (`3`):** `unique.goActivity`, `guildboss.join`, `silk.redeem`

---

## 5. Database Persistence & Staging Findings

- **`WebSocialLink` vs Friends/Block:** Verified `WebSocialLink` stores OAuth provider links `(JID, provider, externalId, username, linkedAt, rewardPaid)` — additive `dbo.WebFriends`, `dbo.WebBlocks`, and `dbo.WebCharSettings` were created safely without touching `WebSocialLink`.
- **`WebExchangeOrder` Escrow:** Confirmed **`0` live rows**; persistent `lockedGold` escrow schema deferred to Wave 2 alongside client `exch.place` wiring.
- **`_InventoryForAvatar` Mapping:** Confirmed `_InventoryForAvatar` has Slots `0..4` (all `ItemID='0'` for `CharID=1..3`) and `inventory_window.gd:1464` maps `avatarHat:0, avatarDress:1, avatarAttach:2, avatarFlag:3`. Kept existing safe `WebCharInventory` backup fallback in `kalicilik.js` pending isolated staging migration.
- **SQL Transaction Hardening:** `sistem_banka-depo.js` (`dbAltinTransferTx`) and `sistem_stat-ustalik.js` (`ustalik`, `beceri`) now execute inside explicit `sql.Transaction` with rollback-on-error guards; `sistem_kucuk-sistemler.js` `mallAl` flushes `envanterKaydet` immediately before `sys.mall.bought`.

---

## 6. Automated & Live Verification Results

| Check | Result |
|---|---|
| `node --check` (10 server/test `.js`/`.mjs` files) | **PASS** |
| `test_client_endpoints.mjs` | **PASS** (`ALL_PHASE10_CLIENT_ENDPOINT_TESTS_PASS`) |
| `test_auth_security.mjs` | **PASS** (`ALL 15 AUTH SECURITY TESTS PASSED`) |
| `test_p16_compat.mjs` (incl. live SQL + fresh instance restart sim) | **PASS** (`ALL 15 TESTS PASSED!`) |
| `test_p16_db_tx.mjs` (incl. live SQL transaction rollback tests) | **PASS** (`ALL_PHASE16_DB_TX_TESTS_PASS`) |
| `pm2 restart sro-mobile` + live startup log | **PASS** (`PID 2510009`, `sistem yuklendi: p16_compat`, `4 webBagla + 16 yeniden kurularak`, `0 B` error log) |
| Live HTTPS (`health`, `channels`, `public/mall?client=godot`, `security-questions`) | **PASS** (`HTTP/2 200`, `checks: {ws:true, db:true}`) |
| Live HTTPS Nginx cache headers (`changelog/index.json`, `manifest.json`, `.pck`, `Range 206`) | **PASS** (`no-cache` / `no-store` / `immutable` / `HTTP/2 206 bytes 0-15/20612`) |
| Live WS (`ws://127.0.0.1:3000/ws`) & TLS WSS (`wss://hag.elsaidy.org/ws`) | **PASS** (`hello proto:10`, invalid auth → `ERR_AUTH`) |
| Full Rollback Command (if ever needed) | `cp /root/server-backups/sro-mobile-p16-20261230_050322/server/*.js /opt/sro-mobile/app/server/ && rm -f /opt/sro-mobile/app/server/sistem_p16_compat.js && cp /root/server-backups/sro-mobile-p16-20261230_050322/godot/manifest.json /var/www/godot/production/manifest.json && cp /root/server-backups/sro-mobile-p16-20261230_050322/nginx/hag.elsaidy.org /etc/nginx/sites-available/hag.elsaidy.org && nginx -t && systemctl reload nginx && pm2 restart sro-mobile` |

---

## 7. Real-Device Android Checklist (`SM-A165F` — **NOT YET TESTED**)

1. Launch `JOBSRO_ELSAIDY_TEST_v8.apk` → verify only **`20.6 KB`** (`elsaidy_s6_phase16_stabilization.pck`) downloads cleanly while all 6 prior PCKs stay cached.
2. Verify changelog opens fresh (`no-cache`) and mastery icons render crisp `@2x` in Skills window.
3. Walk near water in Jangan/Hotan/Donwhang/Europe/Samarkand → verify `move.json` shore/deep-water behavior matches server with zero teleport rubber-banding on Hotan ice.
4. Test PvP Cape ON → check overhead cape + snapshot + OFF; verify `inv.autostack`, `inv.sell`, `inv.drop`, `shop.info`, Friends add/list/remove (re-login persistence), Block add/list/remove, Rankings (`player`/`rich`/`guild`), Party Assist/Resync, and Unique Status.
5. Check server log for reduced `WebCharInventory` save cadence (`>=10s` intervals) and any unexpected `(unmapped)` WS message tags.
