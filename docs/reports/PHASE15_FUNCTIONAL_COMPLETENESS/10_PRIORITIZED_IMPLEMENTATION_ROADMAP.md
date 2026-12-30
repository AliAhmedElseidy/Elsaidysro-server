# Phase 15 — Report 10: Prioritized Implementation Roadmap

**Audit Mode:** STRICT READ-ONLY (this roadmap is a proposal only — awaiting explicit approval before any step begins)  
**Date:** 2026-12-30  
**Guiding Principle:** **PRESERVE → FIX SERVER/DATA FIRST → PATCH PCK MINIMALLY → KEEP JOBSRO APK INTACT.**

---

## Top 10 Highest-Priority Gaps (Ordered by Player Impact & Risk)

| Rank | Gap / Action | Requires APK Rebuild? | Target Layer | Effort |
|---:|---|---|---|---|
| **1** | **Verify `v8` live on `SM-A165F`** (safe areas on CharSelect/Create, Donwhang & Europe visits, background-stall crash classification, core UI walkthroughs) | **No** (testing only) | QA on device | Small |
| **2** | **Fix PvP Cape protocol mismatch (`B-01`)** — add `pvp.cape.{state,on,off,revive}` shim + emit `pvp.cape.{state,bar,revive}` & `pvp.cape` in `sistem_pvp.js` + persist cape/kills | **No** (server-only!) | Node.js | Small |
| **3** | **Add `move.json` for all 5 provinces (`B-02`)** — generate strictly from `server/world.json` and ship in a tiny patch PCK (`~160 KB`) so client/server water & slope rules match | **No** (patch PCK!) | Data / PCK | Small |
| **4** | **Fix `inv.sell`, `inv.drop`, `inv.autostack` + `shop.info` (`B-03`)** — wire in `sistem_envanter.js` & `sistem_dukkan.js` (reuse `shop.sell` checks!) | **No** (server-only!) | Node.js | Small |
| **5** | **Fix Nginx 1-year `immutable` cache bug on `/assets/changelog/index.json` (`B-04`)** — add `no-cache, must-revalidate` exception + start publishing ELSAIDY entries `0027+` | **No** (Nginx/JSON!) | Nginx / Server | Tiny |
| **6** | **Implement Friends & Block (`friend.*`, `block.*`)** using existing `SRO_WEB_GAME.dbo.WebSocialLink` + `party.{assist,resync}`, `trace.*`, `world.logout.cancel` | **No** (server-only!) | Node.js / SQL | Medium |
| **7** | **Harden SQL Transactions & `_InventoryForAvatar` (`B-05`, `B-06`)** — wrap bank/mall/exchange/stat mutations in `sql.Transaction`, add escrow column to `WebExchangeOrder`, map `_InventoryForAvatar` safely (after backup & schema verification!), throttle redundant 1 Hz `kalicilik` saves | **No** (server/SQL!) | Node.js / SQL | Medium-Large |
| **8** | **Bridge `market.*` (8 msgs) to existing `WebAuction` / Exchange backend** (and verify `stall` / `trade` end-to-end) | **No** (server-only!) | Node.js / SQL | Medium |
| **9** | **Clean Patch PCK for Resource Integrity (`B-07`, `B-08`, `B-11`)** — restore `13` mastery `@2x` icons in `hd_icons.json`, restore `qpt/slot` in `hd_ui.json` (keep `scale: 1.0`), fix `ranking.png` overwrite, add missing `buff_families.json` & priority missing UI sprites, expand `WORLD_PROBES` (requires tiny script update *only* for `WORLD_PROBES` / `changelog_window.gd` DE/TR later) | **No** for assets/JSON; **Optional v9** for `boot.gd`/`changelog_window.gd` | Patch PCK (+ opt APK) | Small-Medium |
| **10** | **Implement Core Job / Caravan / Trader-Hunter-Thief (`job.*`, `caravan.*`, `cargo.unload`, caravan `trade.*`)** — the namesake identity of JOB SRO! | **No** (server-only matching `job_client.gd` & `trade_client.gd`!) | Node.js / SQL | Large |

---

## Phased Execution Plan (Recommended Sequence)

### Wave 1 — Stabilization & Zero-Risk Fixes (Server / Nginx / Tiny Asset Patch, NO APK Change)
1. Finish real-device `v8` test checklist on `SM-A165F` (incl. `donwhang_province`, `europe_province`, quests, shop, bank, trade, stall, alchemy, guild, unique kill, background pause/resume).
2. Fix Nginx cache exception for `/assets/changelog/index.json` (`B-04`).
3. Server compatibility patch: `pvp.cape.*` (`B-01`), `inv.{sell,drop,autostack}`, `shop.info`, `unique.{status.open,goActivity}`, `party.{assist,resync}`, `world.logout.cancel`, `settings.save`, `client.diag`, `rank.list`, `silk.redeem` (audit first), log unmatched C2S messages cleanly (`B-12`).
4. Tiny asset patch PCK (strictly additive/verified mount order): `5× move.json` (`B-02`), restored `13` mastery `@2x` icons in `hd_icons.json` (`B-07`), `qpt/slot` in `hd_ui.json` (`B-08`), proper `ranking.png` (`B-08`), `buff_families.json` (`B-11`).

### Wave 2 — Persistence Hardening & Missing Social/Economy Systems (Server / SQL, NO APK Change)
1. Wrap `sistem_banka-depo.js`, `sistem_kucuk-sistemler.js`, `sistem_stat-ustalik.js`, and `sistem_borsa.js` multi-step mutations in `sql.Transaction`; add `lockedGold` escrow column to `WebExchangeOrder`.
2. Resolve `_InventoryForAvatar` layout carefully on a staging DB copy first (`B-06`) and stop 1 Hz redundant backup-table churn.
3. Implement `friend.*` + `block.*` (`WebSocialLink`), `trace.*`, `autowalk.*`, `loadout.*`, `devil.*`, `hwan.activate`, `chest.*`, `avatar.bless*`.
4. Bridge `market.*` (`8` msgs) to `WebAuction` / unified auction backend.

### Wave 3 — Flagship Feature Completion & Optimization
1. Build server-side **Job / Caravan / Trader-Hunter-Thief** module matching `job_client.gd` & `trade_client.gd` contracts.
2. Add optional events (`event.*`, `guildboss.join`, plus `ctf`/`sook_ctf`/`survival_colosseum` zones only after mobile performance check).
3. **Optional APK `v9`** (only when worth a rebuild): expand `WORLD_PROBES` across all 5 provinces (`B-09`), fix `_get_blocks()` `HTTP 200` handling & `rename_absolute` return check (`B-15`), enable `en`/`tr`/`de` in `changelog_window.gd` (`B-14`), enable block-gzip `e.gz` downloads to shrink `990 MiB` initial transfer, and profile/reduce GPU draw calls (`497–520` → target `<250`) to eliminate `114 ms` frame spikes (`B-10`) and lower RAM below `1.2 GB` for 4 GB phones!

---

## Explicit Gate Criteria Before Every Wave

- Automated protocol contract test (every client message in `02_PROTOCOL_TRACE_MATRIX.md` asserted against live WS server)
- Automated PCK overlap & missing-ref verifier (zero unintended `replace_files=true` regressions)
- Full SQL backup & staging transaction replay before touching `_InventoryForAvatar` or `WebExchangeOrder`
- Real `SM-A165F` (`BEAT2` / `MEMS` / screenshots) verification before promoting any release
