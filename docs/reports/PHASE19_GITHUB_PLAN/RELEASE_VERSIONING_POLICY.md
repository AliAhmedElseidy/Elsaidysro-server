# Release Versioning & Storage Policy

**Date:** 2026-12-30  
**Current Live Baseline:** `JOBSRO_ELSAIDY_TEST_v8.apk` (`35.6 MB`) + `7` PCKs (`990.30 MiB` total, largest single pack `449 MiB`) + `manifest.json` (`2.3 KB`).

---

## 1. Storage Option Evaluation (Based on Real File Sizes!)

| Storage Option | Real File Fit | Quotas / Cost Consideration | Verdict |
|---|---|---|---|
| **Normal Git History** | Max `100 MiB`/file (hard limit), bloats clone permanently | Unsuitable for `34 MB` APKs & `449 MiB` base PCK | **REJECT** for binaries (`TRACK` only `manifest.json`, checksums, notes) |
| **GitHub Releases** | `2 GiB`/asset hard limit (`34 MB` APKs & `21 KB`–`176 MB` PCKs all fit!) | Free for public; private repos count toward org/user **GitHub Releases/Packages** storage & bandwidth (`~500 MB–1 GB` free tier typical depending on plan) | **RECOMMEND** for versioned APKs (`34 MB`), small additive patches (`21 KB`–`50 MB`), `SHA256SUMS.txt`, and `manifest.json` snapshots |
| **Git LFS** | Handles large files outside git objects | GitHub Free LFS quota is tiny (`1 GB` storage / `1 GB`/month bandwidth — **exceeded immediately by 1 download of our `990 MB` PCK set!**) | **REJECT** for PCKs/APKs (poor quota fit vs object storage/CDN) |
| **External Object Storage / CDN** (e.g., Cloudflare R2 / S3 / existing Nginx `hag.elsaidy.org`) | Zero repo bloat; HTTP `Range 206` native; supports `449 MiB` base PCK + `1,024 MiB` total smoothly | Cloudflare R2 gives `10 GB` free storage + zero egress fees; current VPS Nginx works today (`12G` free is tight — offload large PCKs soon!) | **RECOMMEND (PRIMARY)** for all immutable PCKs (especially `449 MiB` base + `145–176 MiB` packs) |

---

## 2. Version Scheme (Independent Tracks + Compatibility Matrix)

- **Server (`jobsro-server`):** SemVer `srv-vMAJOR.MINOR.PATCH` (e.g., `srv-v1.16.0` for Phase 16 stabilization, `srv-v1.17.0` for M1 Security Guard).
- **Android APK (`jobsro-android`):** `apk-vMAJOR.MINOR.PATCH+code` (map test tags cleanly, e.g., `apk-v0.8.0+8` = `JOBSRO_ELSAIDY_TEST_v8.apk`).
- **PCK Packs (Immutable Filenames!):** Never overwrite an existing `.pck` URL — always publish a fresh versioned name (`elsaidy_s6_<scope>_v<N>.pck`), preserving `Cache-Control: public, max-age=31536000, immutable`.
- **Protocol:** `PROTO=10` tracked explicitly in every release's `COMPATIBILITY_MATRIX.md`.

---

## 3. Required Release Bundle Layout (`jobsro-releases`)

Each release tag (`rel-YYYYMMDD-<label>`) includes:
1. `manifests/manifest.json` — exact production manifest snapshot (`no-store` header on CDN)
2. `checksums/SHA256SUMS.txt` — SHA-256 of every APK + every PCK + `manifest.json`
3. `release-notes/rel-*.md` — changes, known issues, Android test status (`VERIFIED` vs `PENDING SM-A165F`), rollback tag
4. `COMPATIBILITY_MATRIX.md` row:

| Release | Server Tag | APK | `PROTO` | Required PCKs | Min Shell | Android Tested? |
|---|---|---|---|---|---:|---|
| Phase 16 Baseline | `srv-v1.16.0` | `v8` (`e4fb7ef8...`) | `10` | `6` original + `phase16_stabilization` (`7408af6a...`) | `6` | `PENDING SM-A165F` |

---

## 4. Retention Policy
- Keep **latest 2 APKs** (`v7` rollback + `v8` active) on live VPS `/var/www/jobsro-downloads/` (`68 MB`).
- Keep **all currently referenced PCKs** in `/var/www/godot/production/` (mirror immutably to off-VPS object storage).
- Archive superseded staging APKs/PCKs (`v5`, `v6`, `phase5–11` ~4 GB) off-VPS to free VPS disk (currently `95%` full!).
