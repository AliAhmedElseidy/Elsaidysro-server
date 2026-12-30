# 01 — Public Source Discovery (`Phase 4`)

> **Date:** `2026-12-29` | **Mode:** `READ-ONLY` | **No leaked/stolen code searched or downloaded.**  
> **Classification legend:** `CONFIRMED_PUBLIC_SOURCE` | `AUTHORIZED_LOCAL_SOURCE` | `OFFICIAL_DOCUMENTATION` | `CLIENT_EVIDENCE` | `BEHAVIORAL_EVIDENCE` | `INFERRED` | `UNKNOWN`

---

## 1. Search Matrix Across Public Platforms

| Platform / Source | Queries / URL | Author / Owner | Date / Version | Files / Contents | License | Classification | What It Actually Proves |
|---|---|---|---|---|---|---|---|
| **Elitepvpers — `[RELEASE] Silkroad Online in your Browser`** | `elitepvpers.com` (`"testbundle" "Silkroad Online in your Browser"`) | `testbundle` (forum release) | Publish date: `UNKNOWN` *(local `.rar` mtimes `Sep 2026` ≠ publish date)* | Full Babylon.js client + Node.js `son-server v1.0.0` (~40 modules) + SQL Server schema (`FORUM-SHARE.rar`, `1.07 GB`) | **`UNKNOWN` (no `LICENSE`/`COPYING` outside `node_modules`)** | `CONFIRMED_PUBLIC_SOURCE` | Confirms existence of the exact public upstream package matching `/opt/sro-mobile/downloads/FORUM-SHARE.rar`. |
| **Elitepvpers — `Silkroad Online [BROWSER PORT]`** | `elitepvpers.com` (`"reptilee" "browser"`) | `reptilee` | `UNKNOWN` | Hobby dev thread showcasing JS/TS Babylon.js browser port | `UNKNOWN` | `OFFICIAL_DOCUMENTATION` *(community dev thread)* | **Do NOT equate `reptilee` with `testbundle` or `JOBSRO`** — no repo/commit link proves they share identical server code. |
| **GitHub — `mohamedtahaelgabbas-spec/jobsro-download`** | `https://github.com/mohamedtahaelgabbas-spec/jobsro-download` | `mohamedtahaelgabbas-spec` | Releases: `v1.3.0`, `v1.1.0`, `ios-xcode-p9h188-b5` | Binary downloads (`JOBSRO.apk`, `JOBSROMOBILEV2.apk`), `forum/README.md`, `epvp` — **0 server source files** | `None` | `OFFICIAL_DOCUMENTATION` | Official binary distributor only; zero server source published. |
| **GitHub — `mohamedtahaelgabbas-spec/godot`** | `https://github.com/mohamedtahaelgabbas-spec/godot` | Fork of `godotengine/godot` | Branch `4.7` updated `2026-09-20` | Godot 4.7 engine fork — **0 server code** | `MIT` | `CONFIRMED_PUBLIC_SOURCE` *(engine only)* | Relevant to client rendering/GLES only. |
| **Official Portal & Store Pages** | `https://game.job-sro.com/`, `apps.apple.com` (*"JOB SRO Global"*, dev `Thanh Tuan Vu`), `itch.io` (*"JOB SRO MOBILE"*), `taptap.io` | JOB SRO team | `JOBSRO-PC-1.1.4.zip` `Last-Modified: 2026-11-02`; live `manifest`: `2026.10.29-p9h440` | Official client downloads (Android 10+, iOS TestFlight/App Store, Win 10/11); **0 API/server docs** | Proprietary | `OFFICIAL_DOCUMENTATION` | Confirms cross-play platforms and marketed features (Cap 80, Caravan, CTF, Fortress Wars — note Fortress Wars absent in `v1.3.0` APK scripts!). |
| **GitHub / GitLab / Codeberg Search** | `"son-server"`, `"FORUM-SHARE"`, `"JOBSRO"`, `"JOBSRO backend"`, `"JOBSRO Node.js"`, `"JOBSRO modules"` | — | Checked `2026-12-29` | **0** matching JOBSRO server repos; **0** newer `son-server` forks/releases *(unrelated `json-server` / job-portal noise only)* | — | `UNKNOWN` *(negative search; not absolute proof none exist privately)* | No newer public `son-server` version or JOBSRO server repo was found. |
| **OpenSRO (`opensro-dev/opensro`)** | `https://github.com/opensro-dev/opensro` | OpenSRO contributors | Separate v1.150 Go/WebGPU project | Full Go server + WebGPU client | `AGPL-3.0` | `CONFIRMED_PUBLIC_SOURCE` *(UNRELATED)* | **Completely independent lineage** — not `son-server`, not `JOBSRO`. |

## 2. Key Negative Conclusions
1. **Original closed-source `JOBSRO` server source:** **NOT FOUND** in any public, legitimate, or authorized repository.
2. **Newer `son-server` / `FORUM-SHARE` version beyond `1.0.0-son`:** **NOT FOUND**.
3. **Additional public `JOBSRO` Node.js modules (`market`, `job/caravan`, `event/arena`, `chest`, `friend/block`):** **NOT FOUND**.
4. **Honesty note:** Absence in public search results does not prove zero private forks exist; it proves none are publicly discoverable through authorized search paths.
