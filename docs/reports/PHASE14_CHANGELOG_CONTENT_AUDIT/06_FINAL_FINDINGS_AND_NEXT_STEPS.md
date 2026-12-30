# Phase 14 — Report 06: Final Findings & Next Steps

**Audit Mode:** STRICT READ-ONLY (zero modifications made to production, APKs, PCKs, `manifest.json`, server code, Nginx, or database)  
**Date of Audit:** 2026-12-30  
**Output Directory:** `/opt/JOBSRO_REVERSE_ENGINEERING/PHASE14_CHANGELOG_CONTENT_AUDIT/`

---

## A. Historical JOBSRO Additions (from Embedded Changelog `0001`–`0026`)

- **Snapshot window:** `2026-08-04` to `2026-09-03` (`26` entries, identical across original APK, PC `1.1.4`, `v8` APK, and local server).
- **What JOBSRO focused heavily on:** Systematic **vSRO combat/skill formula parity** (`0007`–`0026`), **growth & grab pet persistence** (`0003`, `0008`, `0015`), **storage/stack/gold-cap safety** (`0001`, `0008`, `0021`, `0022`, `0025`), **river/bridge/ferry collision fixes** (`0007`, `0016`, `0022`), **unique boss loot bursts with 50% Seal chance** (`0023`), **long-session leak cleanup** (`0005`, `0022`, `0025`), and **in-game bug/feature reporting with memory stats** (`0024`, `0025`).
- **What is NOT in the changelog:** **Zero mobile/Android/iOS notes** and **zero Job/Caravan feature entries**. Any JOBSRO changes after `2026-09-03` are absent locally and not publicly documented in a GitHub repo.
- **Confidence:** **HIGH**

---

## B. Current ELSAIDY State (Verified Live)

- **Real download size:** **`1,074,022,179 B` (`1,024.27 MiB` ≈ `1.00 GiB`)** total — `v8` APK (`33.97 MiB`) + 6 live PCKs (`990.30 MiB`, `6/6` SHA-256 verified against `manifest.json`). **NOT 2–2.5 GB.**
- **Download reliability:** **6/6** live PCKs downloaded cleanly (`HTTP 200`, 0 errors, 0 retries) on the real `SM-A165F`; `v8` reused all cached PCKs cleanly on Dec 30.
- **Live runtime stability:** **8 reports** in `client-crashes.jsonl`, **0 confirmed native/GPU/OOM/script crashes**. `SM-A165F` (`Mali-G57 MC2`, `7,662 MB` RAM) runs at `~30.7–36.2 FPS` (`rgpu 22–28 ms`, peak RSS `1,849 MB`, `orphans=0`). Report `#8` was uploaded right after installing `v8`, reporting the prior `v7` background-paused session (`inGameCrash: false`).
- **Live backend parity:** `sro-mobile` already cites `changelog 0023`, `0025`, and `0026` in its combat/unique/gold-cap modules, and serves `health`, `channels`, `crash`, and `mall` live.
- **Exact defects discovered in Phase 14 (NOT yet fixed — awaiting approval):**
  1. **Nginx 1-year `immutable` header on `/assets/changelog/index.json`** (`L194–207`) overrides `server.js` `max-age=0` and client `no-cache`, freezing future changelog updates behind Cloudflare/caches. (**HIGH**)
  2. **`data/hd_icons.json` PCK overwrite (`visual_recovery.pck`, `3,260 B` vs APK `170,203 B`):** Masks **exactly `13` mastery `@2x` icons** that exist in merged PCKs (downgrading them to `1x`); NOT a total wipeout because `1,479/1,753` APK-only keys fall back to `1x` PNGs and `1,740` `@2x` PNGs don't exist in mobile PCKs anyway. (**HIGH**)
  3. **`data/hd_ui.json` PCK overwrite (`phase8_integration.pck`, `394` keys all `scale: 1.0` vs APK `395` keys mostly `scale: 0.5`):** Drops 1 key (`qpt/slot`). (**HIGH** — keep `scale: 1.0` unless visual testing shows otherwise!)
  4. **`ranking.png` PCK overwrite (`visual_recovery` `4,662 B` vs `phase8` `512 B`):** Different icon asset replaces the original. (**HIGH**)
  5. **`changelog_window.gd` hardcodes `"en"`** (`L204`, `L210`) despite server shipping `en`, `tr`, and `de` markdown files. (**HIGH**)
  6. **`WORLD_PROBES` in `boot.gd` checks only Jangan files** — does not probe Donwhang/Hotan/Samarkand/Europe or `phase9_core_assets.pck`. (**HIGH**)
- **Confidence:** **HIGH**

---

## C. Recovered vSRO 1.188 & PC Assets Not Yet in Mobile

- **`extracted_pk2/` (`106,433` files, `4.21 GiB`)** gives us clean ground truth, **but raw PK2 files must NOT be dumped blindly into mobile PCKs**.
- **PC `JOBSRO-PC-1.1.4/JOBSRO.pck` (`1.30 GB`) has items missing in mobile:**
  - `10` files inside our 5 provinces: **`move.json` + `nav_p8.bin`** (`34.69 MiB` across all 5 provinces).
  - `3` event/arena zones: `ctf`, `sook_ctf`, `survival_colosseum` (`2.29 MiB`).
  - `assets/ui/hd` (`1,421` PC-only entries), `assets/audio/vsro` (`687`), `assets/map/detail` (`390`), `assets/event/sook` (`83`), `assets/town_life/anim` (`82`), `assets/items/avatars` (`49`), `assets/anims/{loco,mobs}` (`36`), `assets/characters/presets` (`108`), `hwan_hair_{man,woman}` (`6`).
- **vSRO 1.188 raw assets only partially represented:** `3,432` baked terrain lightmaps (`Map/*/*.t`, only `1` converted for Jangan South Gate and `0%` in Godot PCKs), `30+` unused `Music/*.ogg` tracks, `735` unintegrated `app/client/assets/sounds/` files, `1,716` unintegrated `app/client/assets/map/` detail tiles, and `15` special/dungeon zones (intentionally deferred outside Cap 80 core).
- **Confidence:** **HIGH** (file counts/sizes); **MEDIUM** (runtime effect of missing `nav_p8.bin`/`move.json` — verify scripts before porting).

---

## D. Systems Needing Completion (Prioritized, Preservation-First)

*(Reusing verified Phase 12 protocol/server audit findings alongside Phase 14 discoveries; no redesigns.)*

1. **Wait for real `v8` device feedback** on `SM-A165F` (`char_select`, `char_create`, `pvp_cape`, and verifying `p20zf_crash_report.gd` on an actual background stall).
2. **Protocol parity gap (`20/40` client `.send()` opcodes missing verbatim in server `protocol.js`):** `pvp.cape.on/off/revive/state` vs `pvp.cape`, `party.assist`, `trace.*`, `friend.add`, `block.add`, `autowalk.*`, `event.*`, `guildboss.join`, `job.cancel`, `loadout.get`, `unique.goActivity`, `unique.status.open`, `view.players`, `world.ready`.
3. **Persistence warning:** Resolve `_InventoryForAvatar` backup caveat (`5` avatar/scroll items on `CharID=2`).
4. **Asset hygiene / small surgical fixes (when approved):**
   - Nginx cache exception for `/assets/changelog/index.json` (`no-cache, must-revalidate`) + ELSAIDY-authored mobile changelog entries (`0027+`) + optional `en`/`tr`/`de` toggle in `changelog_window.gd`.
   - Restore the `13` masked mastery `@2x` icons in `hd_icons.json`, restore `qpt/slot` in `hd_ui.json` (preserving `scale: 1.0`), and fix the `ranking.png` overwrite in a clean future patch PCK (`replace_files=true` disciplined order).
   - Expand `WORLD_PROBES` in `boot.gd` to cover all 5 provinces + `phase9_core_assets.pck`.
   - Inspect whether mobile `world/movement` code reads `nav_p8.bin` / `move.json` from PC before deciding whether to port them.
5. **Bandwidth optimization (optional):** Enable block-gzip (`e.gz`) in `manifest.json` using the *already implemented* `_get_blocks()` downloader in `content6.gd` to shrink the `990.30 MiB` first-time download (remembering to fix the `code == 200` retry handling in `_get_blocks()` first!).
6. **GPU frame-time optimization (measured):** `SM-A165F` is GPU-bound (`rgpu 22–28 ms` vs `rcpu 2–4.4 ms`), so future heavy additions (lightmaps, `map/detail`, `fx2` density) must be benchmarked against `BEAT2` before shipping.

---

## E. Key Lessons from JOBSRO History to Leverage

1. **Data-driven skill tables beat hardcoded formulas:** Entries `0011`, `0012`, `0018`, `0025`, and `0026` show repeated rebalance churn whenever formulas diverged from original vSRO server tables — always document deliberate balance overrides (like `0026`'s 1.5× imbue rule).
2. **State atomicity prevents player-facing trust bugs:** Stack transfers (`0001`, `0021`), pet metadata across trades (`0015`), magic stone assimilation risk (`0008`), accessory stats in storage (`0007`), and phantom stalls (`0020`) are recurring MMORPG pitfalls.
3. **Explicit error messages cut perceived bugs dramatically:** Replacing vague "Busy" / "That isn't possible right now" (`0004`, `0007`, `0022`) eliminates false bug reports.
4. **Long-session memory & background-lifecycle hygiene pay off:** Tracking `rssMb`/`availMb`/`orphans` inside crash reports (`0025`) directly gave us `SM-A165F` proof of zero native crashes and pinpointed `rgpu` as the real bottleneck.
5. **Keep combo/feel changes testable:** Notice `0021` → `0022` → `0023` iterated rapidly on combo interruption feel; never lock combat timing without real-player testing.
6. **Never dump unverified overrides:** Phase 7/8/9 iterative PCKs show why a single deduplicated overlap check (`hd_icons.json`, `hd_ui.json`, `ranking.png`) should be a mandatory release gate before publishing any future PCK.

---

## F. Confidence Matrix Across All 6 Reports

| Claim Area | Confidence | Evidence Basis |
|---|---|---|
| All 26 changelog entries & `2026-09-03` cutoff | **HIGH** | Full read of all 26 `.en.md` + SHA-256 across 4 archives |
| Nginx `immutable` 1-year bug on `index.json` | **HIGH** | Live `curl -sSI` header output + Nginx config lines 194–207 |
| Exact `1,024.27 MiB` client size (`v8` + 6 PCKs) | **HIGH** | `stat` + 6/6 live SHA-256 match against `manifest.json` |
| `hd_icons.json` = 13 masked mastery `@2x` icons | **HIGH** | Parsed APK vs `visual_recovery` JSON + checked merged PCKs + read `hd_ui.gd` |
| `hd_ui.json` = `scale: 1.0` + missing `qpt/slot` | **HIGH** | Parsed APK vs `phase8_integration` JSON |
| 6/6 clean `HTTP 200` Android PCK downloads | **HIGH** | Full scan of `hag-access.log*` (UA + bytes + codes) |
| Report #8 belongs to prior `v7` session | **HIGH** | Exact `startedAt`/`lastSeenAt` vs `v8` download timestamp |
| PC vs Mobile missing `nav_p8.bin`/`move.json` & 3 zones | **HIGH** (presence) / **MEDIUM** (runtime impact) | Direct `GDPC` v4 directory table diff |
| `20/40` opcodes & `27` missing `res://` refs | **HIGH** (reused from Phase 12 audit) | Cross-referenced, not re-run in Phase 14 |
