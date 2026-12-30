# GitHub Actions CI/CD Plan

**Date:** 2026-12-30  
**Golden Rule:** CI verifies and builds **only**. **NEVER** auto-deploy to production on push or merge, and **never** expose SSH keys, DB credentials, or signing keystores in workflow logs or PRs from untrusted branches.

---

## 1. `jobsro-server` Workflows

| Workflow File | Trigger | Jobs & Exact Checks | Secrets Needed |
|---|---|---|---|
| `.github/workflows/ci.yml` | PR + push to `staging`/`main` | 1. **`secret-scan`**: `gitleaks/gitleaks-action` (`0` findings)<br>2. **`syntax`**: `node --check` on every `*.js` and `*.mjs`<br>3. **`unit-tests`**: `npm ci`, `test_client_endpoints.mjs`, `test_auth_security.mjs`, `p17_security_guard` unit tests (no prod DB!)<br>4. **`protocol-contract`**: verify `data/schemas.json` valid JSON, `protocol.js` unique opcodes, no Joymax binary opcodes (`0x70xx`/`0xB0xx`), no duplicate declarative handlers<br>5. **`sql-lint`**: validate numbered migrations under `sql/migrations/` are additive-only (flag `DROP TABLE`, `TRUNCATE`, unguarded `DELETE`), paired with rollback notes | **None** |
| `.github/workflows/sql-integration.yml` | Manual (`workflow_dispatch`) or `staging` push | Ephemeral SQL Server 2022 Docker service container → apply baseline schema + numbered migrations → run `test_p16_db_tx.mjs` & `test_p16_compat.mjs` against synthetic `CharID=999998/999999` → tear down | **None** (ephemeral container SA password generated per run) |
| `.github/workflows/deploy-staging.yml` | Push to `staging` | Run CI first → deploy ONLY to isolated staging service/dir (`ENVIRONMENT: staging`) | Protected `staging` env secrets only |
| `.github/workflows/deploy-production.yml` | **`workflow_dispatch` ONLY** (manual trigger with exact Git tag) | Requires **GitHub Environment `production`** manual reviewer approval → verify tag exists on `main` & CI passed → invoke hardened VPS deploy script (pull-based or restricted deploy key) → smoke test `health`/`channels`/`mall` → record SHA-256 ledger | Protected `production` env secrets (required reviewer gate!) |

---

## 2. `jobsro-android` Workflows

| Workflow File | Trigger | Jobs & Exact Checks | Secrets Needed |
|---|---|---|---|
| `.github/workflows/android-check.yml` | PR + push | `secret-scan` (`gitleaks`) + GDScript static hygiene check + JSON validation on `data/*.json` + `build_phase16_pck.py` dry-run schema check | **None** |
| `.github/workflows/build-release.yml` | Tag `apk-v*` or manual dispatch | Headless Godot `4.7.2` export (pinned hash!) → sign APK using base64 keystore secret decoded to temp runner file & shredded in `always()` step → compute `SHA256SUMS.txt` → upload build artifact (never commit `.apk` to Git!) | `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASS`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASS` (protected `release` env) |

---

## 3. `jobsro-releases` Workflows

| Workflow File | Trigger | Jobs & Exact Checks |
|---|---|---|
| `.github/workflows/verify-release.yml` | PR + push to `main` + tag `rel-*` | Parse `manifests/manifest.json` (valid JSON, exact byte sizes, 64-hex SHA-256 strings, unique immutable `.pck` filenames) + cross-check `checksums/SHA256SUMS.txt` + optional `HEAD`/range check against CDN URLs (`HTTP 200` + `Content-Length` match + `manifest.json` `no-store`) |

---

## 4. Runner & Secret Hardening Checklist
- Pin all third-party GitHub Actions to **full commit SHA** (not mutable `@v4` tags).
- Set `permissions: contents: read` at workflow top level; elevate only on release-upload jobs.
- Configure `production` Environment with **Required Reviewers** + **Deployment Branch Policy (`main` / tags only)**.
- Never run `pull_request_target` with checkout of PR code.
- Disable verbose shell tracing (`set -x`) whenever secrets are in scope.
