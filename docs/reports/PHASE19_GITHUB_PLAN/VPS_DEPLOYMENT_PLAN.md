# Safe VPS Deployment Plan

**Date:** 2026-12-30  
**Pipeline:** `feature/*` → PR + CI → `staging` → isolated staging tests → **manual approval** → `main` tag → **production**.  
**Rule:** **NEVER** deploy automatically to production. **NEVER** store SSH private keys or VPS root credentials in Git.

---

## 1. Two Recommended Secure Deployment Mechanisms (Pick One)

### Option A (RECOMMENDED — Safest): Pull-Based Deploy on VPS
- No inbound SSH key stored in GitHub at all!
- VPS has a **read-only GitHub Deploy Key** (scoped strictly to `jobsro-server`, read-only) or fine-grained PAT (`Contents: read`).
- Operator approves the release in GitHub (`production` Environment), then runs a single local VPS script `/opt/deploy/deploy_sro.sh <tag>`:
  1. Verifies tag signature/commit is on `main` & CI passed.
  2. Verifies `LIVE_POP` (warns/aborts if players online unless maintenance flag set).
  3. Backs up live `/opt/sro-mobile/app/server/` + `config.json` checksum + affected SQL tables to `/root/server-backups/sro-mobile-<tag>-<ts>/`.
  4. Fetches `<tag>` into `/opt/sro-mobile/releases/<tag>/` (preserving live `config.json`, `data/accounts.json`, `loglar/` via symlinks — never overwriting secrets!).
  5. Runs `npm ci --omit=dev` + `node --check` + local unit tests in the new release dir.
  6. Switches atomic symlink `/opt/sro-mobile/current` (or atomic file copy during transition) + `pm2 restart sro-mobile`.
  7. Waits for startup (`0` errors, `health` `200 {ws:true, db:true}`, `channels` `200`, `mall` `200`, WSS `hello proto:10`).
  8. **Automatic rollback** if step 7 fails within `60s`.

### Option B (Alternative): Restricted Push via GitHub Actions `production` Environment
- Create a **dedicated non-root deploy user** (`srodeploy`) on the VPS — **never `root`**!
- Restrict its SSH `authorized_keys` entry with `command="/opt/deploy/deploy_wrapper.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty`.
- Store its dedicated Ed25519 key ONLY in GitHub Environment `production` secret (`DEPLOY_SSH_KEY`), with **Required Reviewers** enabled and branch policy restricted to `main` tags.
- `deploy_wrapper.sh` accepts ONLY a validated `srv-vMAJOR.MINOR.PATCH` tag argument (rejects arbitrary shell commands!).

---

## 2. Keeping Secrets & Live State Strictly Outside Git Deploys

| Path | Handling Across Deploys |
|---|---|
| `/opt/sro-mobile/.env` & `app/server/config.json` (`0600`) | Stored in `/etc/sro-mobile/` or `/opt/sro-mobile/shared/` and symlinked into every release dir |
| `/opt/sro-mobile/app/server/data/accounts.json` | Symlinked from `shared/data/accounts.json` |
| `/opt/sro-mobile/app/loglar/` | Symlinked from `shared/loglar/` (`0600` crash logs preserved across deploys) |
| `/opt/sro-mobile/app/server/node_modules/` | Installed cleanly per release via `npm ci --omit=dev` |
| `/var/www/godot/production/*.pck` | Immutable fresh filenames uploaded & SHA-256 verified **before** atomic `manifest.json` swap |
| `/var/www/jobsro-downloads/*.apk` | Uploaded as new versioned filename; never overwrite `v7`/`v8` |

---

## 3. Staging Isolation Requirements (Before Any Live Deploy)
- Run staging on a separate localhost port (e.g. `127.0.0.1:3100`), separate PM2 name (`sro-mobile-staging`), and separate SQL database (`SRO_WEB_GAME_STAGING` / restored test copy) — **never** point staging at production `SRO_VT_SHARD` or `SRO_WEB_GAME`!
- Staging uses its own `config.json` and synthetic test accounts only.
