# Phase 14 — Report 05: Mobile Download & Mount Pipeline Audit

**Audit Mode:** STRICT READ-ONLY  
**Date of Audit:** 2026-12-30  
**Scope:** End-to-end trace of `manifest.json` → `boot.gd` → `content6.gd` → `early_tree.gd` → `cache_repair.gd` → Nginx → Real `SM-A165F` access logs.  
**Confidence Level:** HIGH

---

## 1. Pipeline Architecture (`LITE_SHELL = 6`)

```text
Android App Launch (JOBSRO_ELSAIDY_TEST_v8.apk)
  │
  ├─ 1. early_tree.gd (_init, before autoloads):
  │     Reads user://packs/mount6.json (validates file exists + exact byte size)
  │     Calls ProjectSettings.load_resource_packs(glob, true) [batch, replace_files=true]
  │     Fallback: per-pack ProjectSettings.load_resource_pack(path, true)
  │     Extracts native lib: res://native/efpnative.android.arm64.so.bin -> user://native/apk_efpnative_<sha12>.so
  │
  ├─ 2. boot.gd (_ready -> p6_run() since p67_shell() >= 6):
  │     Calls _fetch_manifest(2)  [2 attempts: HTTPClient, then HTTPRequest; 6 s connect / 8 s body timeout]
  │       URL: https://hag.elsaidy.org/godot/production/manifest.json?t=<unix_ts>
  │     Fallback if offline: user://packs/current.json
  │     Enforces minShell <= 6 (else stops: "A new version of the app is required")
  │     Parses view via content6.gd:view(full) -> [shell6.base] + shell5.packs[] (6 PCKs total)
  │
  ├─ 3. Validation (content6.gd:is_ok):
  │     Checks exact byte size AND user://packs/<file>.ok == lowercase sha256
  │     (NOTE: Does NOT re-hash the full PCK on every boot once .ok matches — fast startup!)
  │
  ├─ 4. Space Check (content6.gd:space_short):
  │     Requires sum(remaining uncompressed sizes) + 64 MiB SPACE_MARGIN
  │     (Max free space needed on clean install: ~990.30 + 64 ≈ 1,054 MiB ≈ 1.03 GiB)
  │
  ├─ 5. Download (boot.gd:p6_fetch -> worker Thread -> content6.gd:fetch_blocking):
  │     Sequential (1 PCK at a time) using HTTPClient + Accept-Encoding: identity
  │     Writes to user://packs/<file>.part
  │     Supports HTTP Range: bytes=<have>- resume (handles 206 append & 200 restart)
  │     Also implements block-gzip (_get_blocks) if manifest provides e.gz (currently UNUSED!)
  │     Computes incremental SHA-256 over existing .part prefix + incoming stream
  │     On exact SHA-256 match: removes old .pck, renames .part -> .pck, writes <file>.ok
  │     On SHA mismatch: deletes .part; after 3 consecutive fails waits for user Retry
  │     Stall timeout: STALL_MS = 20,000 ms (20 s)
  │
  ├─ 6. Cleanup & Mount (_p6_mount_and_launch):
  │     p6_cleanup() deletes any stale files in user://packs/ not in {current.json, mount6.json, restart.txt, active *.pck/.ok/.part}
  │     Writes mount6.json with {file, size}
  │     If newly downloaded packs != early_packs: mounts live with replace_files=true
  │     Checks 7 WORLD_PROBES (main.tscn, jangan heights/nav, tiles_grid, portal glb, chinaman warrior glb, ca_golem_walk.wav)
  │     Launches res://scenes/main.tscn
  │
  └─ 7. GPU Repair Escape Hatch (cache_repair.gd):
        Clears user://vulkan & user://shader_cache, drops blocker file, writes repair_done.txt, relaunches via SroDisplay
```

---

## 2. Live Server & Nginx Audit (`/godot/production/`)

| Endpoint / File | Nginx Cache-Control | `Accept-Ranges` | Live Status | Notes |
|---|---|---|---|---|
| `/godot/production/manifest.json` | `no-store, no-cache, must-revalidate, max-age=0` | `bytes` (emitted twice — harmless) | `200`, `2,166 B`, SHA-256 `26969d40...` | Correct — always fresh! |
| `/godot/production/*.pck` (6 files) | `public, max-age=31536000, immutable` | `bytes` (emitted twice — harmless) | `200` & `206` verified | Correct — immutable packs |
| `/downloads/JOBSRO_ELSAIDY_TEST_v8.apk` | `public, max-age=3600` | `bytes` | `200`, `35,617,911 B` | Correct |
| `/assets/changelog/index.json` | **`public, max-age=31536000, immutable`** | — | `200`, `14,936 B` | **BUG** (see Report `02`) |

- **Manifest integrity:** All **6/6** live PCKs on disk match `manifest.json` byte size and SHA-256 exactly (`100% OK`).
- **Missing compression optimization:** `content6.gd` already supports block-gzip resumable downloads (`e.gz` via `_get_blocks()`), **but our live `manifest.json` serves raw uncompressed `.pck` files (`e.gz` absent).** Total transfer is `990.30 MiB` (`1.038 GB`). *Do not change live manifest during read-only audit; note as a future bandwidth win.*

---

## 3. Real Android Download Evidence (`hag-access.log*`)

**Zero IP addresses printed.** Complete scan across all 6 Nginx log files (`hag-access.log` through `.5.gz`):

### Real `GodotEngine/4.7.2.stable.official (Android)` Downloads (Dec 29, 2026)

| Timestamp (CET) | PCK File | HTTP Code | Bytes Transferred | Result |
|---|---|---:|---:|---|
| `14:44:22` | `elsaidy_s6_base_imported.pck` | `200` | `470,776,164` | Single clean full download |
| `14:44:34` | `elsaidy_s6_jangan_world.pck` | `200` | `42,655,652` | Single clean full download |
| `15:36:39` | `elsaidy_s6_visual_recovery.pck` | `200` | `181,714,420` | Single clean full download |
| `16:41:30` | `elsaidy_s6_phase8_integration.pck` | `200` | `151,617,736` | Single clean full download |
| `17:47:46` | `elsaidy_s6_phase9_core_assets.pck` | `200` | `7,999,716` | Single clean full download |
| `17:50:31` | `elsaidy_s6_phase9_provinces.pck` | `200` | `183,640,580` | Single clean full download |

- **Download reliability:** **6/6 PCKs downloaded cleanly on the first attempt (`HTTP 200`), 0 stalls, 0 retries, 0 SHA failures, 0 `206` resumptions needed by the phone.**
- **Probe traffic (NOT Android failures):**
  - `6×` `GET 200` from `curl/8.23.0` (verification downloads)
  - `14×` `GET 206` (`4 B`, `100 B`, `1,024 B` range probes during deployment verification)
  - `HEAD 200` deployment checks
- **Historical `404` hits (Dec 29 `13:50–14:58 CET`):** `19×` `GET 404` on `/godot/production/manifest.json` and `25×` `GET 404` on `/godot/staging/manifest.json` occurred **before** the production manifest & Nginx route were published (`14:41–14:44`). Zero `404`s after deployment.
- **Post-v8 launch (`Dec 30 00:22:50` & `00:27:51 CET`):** Only `2×` `GET 200 2,166 B /godot/production/manifest.json` — confirming `v8` correctly reused the already-cached 6 PCKs without re-downloading a single byte!

---

## 4. Pipeline Edge Cases & Potential Failure Modes Found (Code Audit)

| # | Location | Finding / Edge Case | Severity | Confidence |
|---:|---|---|---|---|
| 1 | `early_tree.gd:46–58` | On subsequent boots, `mount6.json` verifies **only file existence + byte size** (not `.ok` SHA-256). `boot.gd` later checks `.ok` SHA string, not raw file bytes. A silently bit-rotted PCK of identical length would pass both checks until mount/read fails. | LOW | HIGH |
| 2 | `content6.gd:235–240` | In `_get_to()`, if the server returns `200` when `have > 0` (`Range` ignored), the code safely restarts from 0 and resets `hctx`. Good! **However**, in `_get_blocks()` (L300–301), a `200` response returns `"net: range ignored"` and stalls retry until the `.part` file is cleared. *(Dormant while `e.gz` is unused.)* | LOW | HIGH |
| 3 | `boot.gd:569–577` | `WORLD_PROBES` checks only **7 Jangan-centric files** — it does **NOT** probe Donwhang, Hotan, Samarkand, or Europe files from `phase9_provinces.pck`, nor `phase9_core_assets.pck`! | MEDIUM | HIGH |
| 4 | `boot.gd:595` | **Mount-order overwrite risk:** Live mounting uses `replace_files = true` with no conflict warning. This silently caused `visual_recovery`'s `data/hd_icons.json` (`3,260 B`) to mask 13 `@2x` mastery icons, and `phase8_integration` to overwrite `ranking.png` and `hd_ui.json` (dropping `qpt/slot`). | MEDIUM | HIGH |
| 5 | `content6.gd:142` | `DirAccess.rename_absolute(pck + ".part", pck)` does not check its return code (`OK`). If rename fails on low-space/locked FD, `.ok` is still written. | LOW | HIGH |
| 6 | `boot.gd:688–712` | Sequential single-threaded download (1 TCP stream at a time) works cleanly over good Wi-Fi/4G, though raw uncompressed PCKs transfer `990.30 MiB` instead of potentially compressed `gz` blocks (`content6.gd` already supports `_get_blocks`). | LOW | HIGH |
| 7 | `Nginx L57/L65` | Duplicate `Accept-Ranges: bytes` header emitted on `/godot/production/*` (cosmetic only; HTTP clients accept it cleanly). | INFO | HIGH |
| 8 | `boot.gd:748` | `p6_cleanup` runs cleanly on launch and preserves `current.json`, `mount6.json`, `restart.txt`, and active `*.pck/.ok/.part`. No orphan bloat observed. | OK | HIGH |

---

## 5. Crash Report #8 Check (`client-crashes.jsonl`, Read-Only)

Total lines: **`8`**. Report `#8` arrived right after `v8` launched (`2026-12-29T23:23:13Z` = `2026-12-30 00:23:13 CET`), **but its timestamps prove it reports the prior `v7` session** (`started=22:27:28Z`, `lastSeen=22:33:39Z`, `scene=login`, `zone=charsel_select`, `lastCrumb=PAUSED`, `exitKind=background`, `inGameCrash=false`, `peak=1750 MB`, `rss=1740 MB`, `avail=2383 MB`, `lowMemory=false`, `orphans=0`).
- **0 confirmed crashes across all 8 reports.**
- **Note:** `v8`'s own `p20zf_crash_report.gd` fix for `CRUMB STALL ... (last crumb 'CRUMB PAUSED')` (Reports `#1`, `#4`, `#5`) has **not yet been triggered by a real `v8` background-stall event** — await real `v8` gameplay testing on `SM-A165F` before declaring it closed in the wild.
