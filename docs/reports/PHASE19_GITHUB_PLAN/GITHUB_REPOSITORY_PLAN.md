# GitHub Repository Structure & Source Control Plan

**Date:** 2026-12-30  
**Visibility:** **100% PRIVATE** across every repository. Do not create or push until explicit approval.

---

## 1. Recommended Repository Layout

| Repository | Visibility | Contents | Estimated Git Size |
|---|---|---|---|
| **`jobsro-server`** | **PRIVATE** | Node.js authoritative backend (`app/server/*.js`, `*.mjs`, `package*.json`, `config.example.json`, `data/*.json` excl. `accounts.json`), `sql/` (additive schema + numbered migrations), `tests/`, `infra/` (sanitized Nginx/PM2 templates), `docs/` (Phase 10–19 architecture/audit reports, scrubbed of private IPs/account names), `tools/` (sanitized converters) | `~35–40 MB` |
| **`jobsro-android`** | **PRIVATE** | Latest Godot 4.7.2 client source (`phase12/client_p12`), `build/build_android_apk_v8_candidate.py`, `tools/build_phase16_pck.py`, release-prep scripts, compatibility notes (NO `.apk`, NO `.pck`, NO `.keystore`, NO `android/` cache) | `~30–35 MB` |
| **`jobsro-releases`** | **PRIVATE** | `manifests/manifest.json` history, `checksums/SHA256SUMS.txt`, `COMPATIBILITY_MATRIX.md`, `release-notes/v*.md`, automated release verification workflow. Binaries hosted as **GitHub Releases** (APKs & small `<100 MB` PCKs) + **External Object Storage / CDN** (large PCKs like `449 MiB` base pack) | `< 5 MB` Git history |
| **`stfilter-audit-restricted`** *(OPTIONAL)* | **RESTRICTED PRIVATE** *(owner-only)* | Text-only STFilter 2.6.5 source study archive **ONLY IF** licensing terms permit private backup — **NO `.exe`, NO `.dll`, NO `.rar`, NO `.pdb`**. Otherwise keep offline on encrypted disk and store **only** our clean-room analysis markdowns in `jobsro-server/docs/` | `~15 MB` *(recommended: keep local/offline instead!)* |

*(Legacy `/opt/sro-mobile/unity-app/` stays in its existing separate Git repo untouched.)*

---

## 2. Branching Model & Protection Rules

```text
feature/<scope>-<slug>  ──PR (CI green + 1 review)──►  staging  ──PR (staging soak + manual approval)──►  main
hotfix/<slug>           ──PR (CI green + 1 review)───────────────────────────────────────────────────►  main (back-merge to staging)
```

| Branch | Purpose | Protection Rules |
|---|---|---|
| **`main`** | Authoritative production source (mirrors live VPS) | Require PR; block force-push & deletion; require CI status checks (`syntax`, `unit`, `protocol`, `sql-lint`, `secret-scan`); require `1` approval; linear history / squash merge; signed tags for releases (`v1.x.y`, `rollback/*`) |
| **`staging`** | Integration & pre-production soak branch | Require PR; CI required; block force-push; auto-deploy allowed to **isolated staging only** (never production!) |
| **`feature/*`**, **`fix/*`**, **`docs/*`** | Short-lived task branches (e.g., `feature/m1-security-guard`, `feature/m4-chest-rewards`) | Delete automatically after merge |
| **Rollback Tags** | `rollback/prod-YYYYMMDD-<milestone>` created immediately **before** every production deploy | Immutable protected tag pattern `rollback/*` |

---

## 3. Commit Conventions

Use **Conventional Commits** for clean release notes & rollback clarity:
- `feat(chest): add chest.list and chest.claim handlers`
- `fix(pvp): normalize black cape to gray for Godot client`
- `sec(auth): add per-account forgot-reset rate limit`
- `chore(sql): add migration 001_web_char_chest`
- `docs(arch): add phase 18 module ownership matrix`
- `release(v0.1.9): publish stabilization pck manifest`

---

## 4. Initial Hygiene Before First Commit

1. Scrub private player identifiers, real account names, and origin IPs from `docs/` markdown reports before copying into `jobsro-server/docs/`.
2. Run `gitleaks detect --source .` on each staged repository clone; verify **`0` findings**.
3. Exclude `*.bak*`, `node_modules/`, `config.json`, `.env`, `accounts.json`, `*.keystore`, `*.log`, `*.jsonl`, `*.pck`, `*.apk`, and Joymax PK2 files via `.gitignore` (`GITIGNORE_SECURITY_POLICY.md`).
4. Never commit directly from `/opt/sro-mobile/app/server/` in place — initialize in a clean staging clone and compare SHA-256 against production.
