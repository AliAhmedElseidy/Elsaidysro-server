# `.gitignore` & Secret Prevention Policy

**Date:** 2026-12-30  
**Core Rule:** **Zero secrets, zero DB backups, zero keystores, zero player PII, zero production logs, zero third-party copyrighted binaries in Git — ever.**

---

## 1. Template `.gitignore` — `jobsro-server`

```gitignore
# Dependencies & caches
node_modules/
npm-debug.log*
.npm/

# Secrets & live configuration (NEVER UPLOAD)
.env
.env.*
config.json
*.local.json
*.secret*
*.pem
*.key
*.p12
*.pfx
*.jks
*.keystore

# Live player/runtime state & database backups
data/accounts.json
*.bak
*.bak_*
*.mdf
*.ldf
*.trn
*.sqlite
*.db
DATABASE/*.bak

# Logs & crash telemetry
loglar/
logs/
*.log
*.jsonl
dump.pm2
*.pid

# Pre-compressed/generated web bundles
*.br
*.gz
*.meta

# Large/proprietary external assets
extracted_pk2/
pc-client/
downloads/
*.pk2
*.pck
*.apk
*.rar
*.zip
*.7z
*.exe
*.dll
*.pdb

# OS / editor noise
.DS_Store
Thumbs.db
.vscode/
.idea/
```

---

## 2. Template `.gitignore` — `jobsro-android`

```gitignore
# Godot build caches & exports
.godot/
.import/
export/
builds/
pck_out/
*.apk
*.aab
*.pck
*.tmp

# Signing credentials (CRITICAL)
*.keystore
*.jks
*.key
*.pem
export_presets.cfg
android/build/
.env
.env.*

# Logs, screenshots, temp
logs/
screenshots/
*.log
*.bak*
*.zip
*.rar
```

---

## 3. Mandatory Secret-Protection Controls

| Control | Implementation |
|---|---|
| **Pre-commit secret scan** | Install `gitleaks` hook locally + mandatory CI job (`gitleaks/gitleaks-action`) blocking merges on any secret match |
| **GitHub Push Protection** | Enable Secret Scanning + Push Protection in all private repos (if plan allows) |
| **Zero inline credentials** | All DB/API/signing secrets injected via VPS `config.json` (`chmod 600`) or protected GitHub Actions Secrets |
| **If a secret is EVER committed** | **Treat as compromised immediately**: rotate password/key/token first, revoke active sessions, then rewrite Git history with `git filter-repo` |
| **Database backups** | Stored strictly outside Git in encrypted off-VPS storage (AES-256 / `age` / `rclone crypt`), never inside repo working tree |
| **No real player data in tests** | Automated tests use synthetic IDs (`999998`, `999999`) or mocked repositories — never real emails, passwords, tokens, or `TB_User` rows |
