# Phase 14 — Report 02: Changelog Source Trace

**Audit Mode:** STRICT READ-ONLY  
**Date of Audit:** 2026-12-30  
**Confidence Level:** HIGH (all paths, hashes, lines, HTTP headers, and logs directly observed)

---

## 1. Complete Source & Delivery Trace

```text
Godot Client (changelog_window.gd)
  ├─ 1. Primary (remote HTTP, 8 s timeout, Cache-Control: no-cache):
  │      <Net.origin or BASE_URL>/assets/changelog/index.json
  │      <Net.origin or BASE_URL>/assets/changelog/<files.en>
  │      (In v8/client_p12: BASE_URL = "https://hag.elsaidy.org")
  │      (In original JOBSRO.apk: BASE_URL = "https://game.job-sro.com")
  │
  ├─ 2. Fallback (local bundled inside APK assets/):
  │      res://assets/changelog/index.json
  │      res://assets/changelog/0001..0026-*.en.md
  │
  ▼
Nginx (/etc/nginx/sites-available/hag.elsaidy.org, L194–207)
  ├─ Matches regex: location ~* ^/(app|icons|assets|manifests)/|...
  ├─ Proxies to: http://127.0.0.1:3000 (PM2 sro-mobile Node.js)
  └─ ⚠️ OVERRIDES Cache-Control with:
       "public, max-age=31536000, immutable"   (1 YEAR!)
  │
  ▼
Node.js Static Handler (/opt/sro-mobile/app/server/server.js, L1492–1508, L1926–2030)
  ├─ Serves from: /opt/sro-mobile/app/client/assets/changelog/
  ├─ Precompressed siblings: .br / .gz + .meta freshness signatures
  ├─ server.js itself sets Cache-Control: "public, max-age=0, must-revalidate"
  │   (but Nginx proxy_hide_header strips it and injects 1-year immutable!)
  └─ 347 files on disk: 26 × {en,tr,de}.md + index.json + .br/.gz/.meta
```

---

## 2. File-by-File Verification

| Location | File Count | Languages | `index.json` SHA-256 | Cutoff Date | Status |
|---|---:|---|---|---|---|
| `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk` (`assets/assets/changelog/`) | 27 (+2 scripts) | `en` only | `da6b9e81b07cf211f833b34849931c4bf12963234e90b8efa0bf877891767704` | `2026-09-03` (`id=26`) | Frozen upstream snapshot |
| `/opt/JOBSRO_REVERSE_ENGINEERING/extracted_windows_client/JOBSRO-PC-1.1.4/JOBSRO.pck` (`assets/changelog/`) | 27 (+2 scripts) | `en` only | `da6b9e81b07cf211f833b34849931c4bf12963234e90b8efa0bf877891767704` | `2026-09-03` (`id=26`) | Identical to APK |
| `/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v8.apk` (`assets/assets/changelog/`) | 27 (+2 scripts) | `en` only | `da6b9e81b07cf211f833b34849931c4bf12963234e90b8efa0bf877891767704` | `2026-09-03` (`id=26`) | Identical to original |
| `/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/assets/changelog/` | 27 | `en` only | `da6b9e81b07cf211f833b34849931c4bf12963234e90b8efa0bf877891767704` | `2026-09-03` (`id=26`) | Identical (`0` `.en.md` diffs) |
| `/opt/sro-mobile/app/client/assets/changelog/` | 347 | `en`, `tr`, `de` (26 each) | `da6b9e81b07cf211f833b34849931c4bf12963234e90b8efa0bf877891767704` | `2026-09-03` (`id=26`) | Byte-identical `.en.md` (`[]` diffs) + `.br`/`.gz`/`.meta` |

---

## 3. Script Inspection (`changelog_window.gd`)

- **Diff (`recovered_godot` → `phase12/client_p12`):** Exactly **1 line changed** (line 39):
  ```diff
  -const BASE_URL: = "https://game.job-sro.com"
  +const BASE_URL: = "https://hag.elsaidy.org"
  ```
- **Exact behavior (`changelog_window.gd`):**
  - `L40`: `const LOCAL_DIR: = "res://assets/changelog/"`
  - `L41`: `const CFG: = "user://settings.cfg"` (tracks `ui/changelog_seen`)
  - `L126–158`: On `zone.init`, calls `auto_check()` once; waits for `p_still_covered()` + `P_AUTO_AFTER_S`, fetches `index.json`, and auto-opens if `newest > changelog_seen`. *(On first launch without `settings.cfg`, it silently marks `newest` as seen instead of popping up.)*
  - `L173–188`: `load_index()` fetches remote `index.json` first; only falls back to `LOCAL_DIR + "index.json"` if network fails or returns invalid JSON.
  - `L201–211`: **`file_of()` and `title_of()` hardcode `"en"`!** Even though `index.json` lists `en`, `tr`, and `de` and the server hosts all three languages, the Godot client never reads `tr` or `de`.
  - `L228–243`: `_get_text()` rejects `/` and `..` (path-traversal safe), uses `HTTPRequest` (`timeout = 8.0`), sends `Cache-Control: no-cache`, and expects HTTP `200`.
  - `L234–235`: Uses `Net.origin` if present, else `BASE_URL` (`https://hag.elsaidy.org`).

---

## 4. Confirmed Live Server Headers & Bug Found

Verified read-only against local Nginx (`curl -sSI --resolve hag.elsaidy.org:443:127.0.0.1 -k`):

| URL | Status | `content-type` | `content-length` | `vary` | `cache-control` | Verdict |
|---|---:|---|---:|---|---|---|
| `/assets/changelog/index.json` | `200` | `application/json` | `14936` | `accept-encoding` | **`public, max-age=31536000, immutable`** | **BUG — 1-year freeze** |
| `/assets/changelog/0026-...en.md` | `200` | `text/markdown; charset=utf-8` | `1142` | `accept-encoding` | **`public, max-age=31536000, immutable`** | **Acceptable for versioned/numbered `.md`, risky if edited in place** |

- **Root cause:** `/etc/nginx/sites-available/hag.elsaidy.org` lines 194–207 match `^/(app|icons|assets|manifests)/` and apply `proxy_hide_header Cache-Control; add_header Cache-Control "public, max-age=31536000, immutable" always;`.
- **Consequence:** Although `server.js` (L1936–1938) intentionally returns `public, max-age=0, must-revalidate` for changelog files and `changelog_window.gd` sends `Cache-Control: no-cache`, **Nginx strips that header and instructs Cloudflare / intermediate caches to cache `index.json` for 1 full year**. If ELSAIDY ever publishes `0027-...`, clients behind Cloudflare/HTTP caches may not see it until cache purge or an Nginx exception (similar to the existing exception at L181 for `/assets/packs/packs.json`!).

---

## 5. External / GitHub References

- **Local script grep (`recovered_godot/scripts/`):** Zero references to `github.com`, `gitlab.com`, `raw.githubusercontent`, `patchnotes`, or `patch_notes`. The only remote origins are `https://game.job-sro.com` (and `https://dev.job-sro.com:8443` in `net.gd`).
- **Public web check (`search_web`):** Public sources (Elitepvpers JOB SRO thread & `job-sro.com`) confirm JOB SRO is a proprietary project with **no public open-source GitHub repository or web changelog wiki**; updates are distributed through its in-game changelog and Elitepvpers thread.
- **No external changelog URL invented or scraped.**

---

## 6. Real Device Verification (`hag-access.log`)

Observed live from `SM-A165F` after installing `JOBSRO_ELSAIDY_TEST_v8.apk` (`2026-12-30 00:22:03 CET`):
- `00:23:58 CET` `GET 200 3,023 B /assets/changelog/index.json` (compressed over wire vs `14,936 B` raw)
- `00:25:49 CET` `GET 200 486 B /assets/changelog/0026-imbue-damage-checked-against-the-origina.en.md`
- `00:25:50 CET` `GET 200 1,255 B /assets/changelog/0025-smoother-skills-fairer-imbues-friendlier.en.md`
- `00:25:50 CET` `GET 200 676 B /assets/changelog/0023-combos-land-every-hit-unique-bosses-drop.en.md`
- `00:25:51 CET` `GET 200 930 B /assets/changelog/0022-combos-feel-right-again-safer-ferry-land.en.md`

*(Earlier `2026-12-24` and `2026-12-29` hits also requested `.de.md` and `.tr.md`, consistent with the web client or curl checks.)*

---

## 7. Verdict on Changelog Source Health

- **Outdated?** **YES** — frozen at `2026-09-03` (`id=26`), predates the ELSAIDY Android project and contains zero mobile-specific entries.
- **Incomplete?** **YES** — no entries for ELSAIDY changes (v1–v8) or any JOBSRO changes after `2026-09-03`; client ignores `de`/`tr` translations.
- **Broken?** **PARTIALLY** — live serving works (`HTTP 200`), **but Nginx forces `immutable` 1-year caching on `/assets/changelog/index.json`**, which breaks future live updates unless excluded (not modified during Phase 14 read-only audit).
