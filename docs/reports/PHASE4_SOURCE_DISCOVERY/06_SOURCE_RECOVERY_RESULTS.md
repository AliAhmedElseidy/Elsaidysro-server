# 06 — Source Recovery Results & Evidence Classification (`Phase 4`)

> Strict separation of discovery classes as required. Zero mixing between client evidence, upstream public source, local code, and unknowns.

| Discovery / Artifact | Location / URL | SHA-256 (prefix) | Classification | Legal / Permission Note |
|---|---|---|---|---|
| `FORUM-SHARE.rar` (`son-server v1.0.0`, `50` server files + `QUERY/01..08*.sql` + `config.example.json` + `package.json`) | `/opt/sro-mobile/downloads/FORUM-SHARE.rar` (`PHASE2D/` verified `67/67 OK`) | Verified in `PHASE2D/SHA256SUMS.txt` | **`CONFIRMED_PUBLIC_SOURCE`** | **No `LICENSE`/`COPYING` file** outside `node_modules` — verify redistribution rights before public launch. |
| `mohamedtahaelgabbas-spec/godot` (`4.7` fork) | `https://github.com/mohamedtahaelgabbas-spec/godot` | Public GitHub | **`CONFIRMED_PUBLIC_SOURCE`** | `MIT` license (engine only; zero server source). |
| `opensro-dev/opensro` (unrelated Go/WebGPU v1.150) | `https://github.com/opensro-dev/opensro` | Public GitHub | **`CONFIRMED_PUBLIC_SOURCE`** | `AGPL-3.0` — unrelated lineage; reference only. |
| Elsaidy modifications (`9` modified files + `sistem_pvp.js` + `test_auth_security.mjs` + `adapter.mjs` + `mock_sro_upstream.mjs`) | `/opt/sro-mobile/app/server/` & `/opt/JOBSRO_STAGING/adapter/adapter.mjs` | `server.js`: `696511d7...`, `routes_auth.js`: `874c571d...`, `adapter.mjs`: `aa6bd277...` | **`AUTHORIZED_LOCAL_SOURCE`** | Owned/created within Elsaidy project. |
| `game.job-sro.com`, `jobsro-download`, App Store, `itch.io`, `taptap.io`, Elitepvpers threads | Public URLs cited in `01_PUBLIC_SOURCE_DISCOVERY.md` | — | **`OFFICIAL_DOCUMENTATION`** | Confirm platforms, branding, marketed features; zero server source. |
| `JOBSRO.apk` (`216` `.gd` scripts, `124,960 L`) & `JOBSRO-PC-1.1.4.zip` (`35,212` PCK entries) | `/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/`, `extracted_windows_client/` | APK `07b505a2...`, PC ZIP `4c35c3e1...` | **`CLIENT_EVIDENCE`** | Static inspection only; proves message contracts & client state transitions, **not** server implementation. |
| Live passive probes (`GET /health`, `/status`, `/channels`, `/public/mall`, `/manifest.json`, `wss hello`, TLS/DNS/OVH) | `PHASE2B_PC_INFRASTRUCTURE/03_*.md` | — | **`BEHAVIORAL_EVIDENCE`** | Proves `hello.caps:["worldActivate"]`, `16` channels, Caddy, Nginx asset host `151.80.142.191`, OVH AS16276. |
| Live backend language (`Node.js` derived from `FORUM-SHARE`) & Brevo email | Cross-correlating `26` `.en.md` changelogs, `D:/FORUM-SHARE/`, Turkish keys, `brevo-code` TXT | — | **`INFERRED`** | Very strong lineage match, NOT direct server source confirmation. |
| Original closed-source `JOBSRO` server code (`market.*`, `job.*`/`caravan.*`, `event.*`/`arena.*`, `chest.*`, `friend.*`/`block.*`, 16-channel router, DB engine/OS, Redis, newer `son-server` forks) | Not found anywhere public | — | **`UNKNOWN`** | Requires direct developer authorization / code handoff. |

---

## What Can Be Reconstructed Safely vs What Requires Developer Permission
1. **Can be reconstructed cleanly from available evidence (`CLIENT_EVIDENCE` + `CONFIRMED_PUBLIC_SOURCE` + `BEHAVIORAL_EVIDENCE`):**
   - Full core MMORPG backend (`sro-mobile` already covers ~`80–85%` of `PROTO=10`!).
   - Clean-room handlers for `health`, `channels`, `public/mall`, `crash`, `hello.caps`, `world.ready/activate`, `pvp.cape.*`, `inv.autostack/drop/sell`, `party.resync/assist`, `friend/block`, `chest`, and later clean-room `market` / `caravan` / `events` implementing the documented client JSON contract.
2. **Requires direct developer permission (or official written handoff):**
   - Obtaining the actual closed-source `JOBSRO` server repository, operator configs, balancing formulas (caravan profits, market fees, event schedules/rewards), DB migrations, and any **redistribution/public hosting license** for `JOBSRO` APK/PCK assets or `FORUM-SHARE` code (which currently ships with NO license file).
