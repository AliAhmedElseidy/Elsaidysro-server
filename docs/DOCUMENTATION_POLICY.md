# JOBSRO — Permanent Report & GitHub Documentation Policy

> **Effective:** 2026-12-31 (Phase 34 and all future JOBSRO phases) · **Central Repo:** `AliAhmedElseidy/Elsaidysro-server`

1. Every completed audit, test, implementation, bug fix, APK build, deployment, rollback, and QA operation MUST produce or update a Markdown (`.md`) report.
2. Every report MUST be committed and pushed to the appropriate JOBSRO GitHub repository.
3. Standard directory layout under `docs/`:
   - `docs/phases/phase-XX/` — Phase completion reports
   - `docs/audits/` — Deep system/asset/security audits
   - `docs/testing/` — Test suite & physical device QA reports
   - `docs/releases/` — APK/PCK release & rollback records
4. Update [PROJECT_MASTER_INDEX.md](PROJECT_MASTER_INDEX.md) whenever a new report is added or an existing report changes.
5. Update [PROJECT_STATUS.md](PROJECT_STATUS.md), [KNOWN_ISSUES.md](KNOWN_ISSUES.md), and [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) when relevant.
6. Preserve historical reports. Never overwrite or delete a previous phase report; create a new report or update only the appropriate living document.
7. Every report MUST include:
   - Date and phase
   - Repository and exact commit hash
   - Scope and changes
   - Evidence and test results
   - `PASS` / `FAIL` / `BLOCKED` / `NOT TESTED` status
   - Production impact, if any
   - Rollback reference, when applicable
   - Remaining issues and next actions
8. Push documentation changes to the appropriate repository and record the resulting commit hash.
9. Never claim a report is published unless the GitHub push has been verified.
10. Never upload secrets, credentials, private player data, signing keys, or proprietary Joymax assets.
11. Avoid creating duplicate reports. Update the central index and relevant existing documents instead.
12. End every task with a short summary listing the GitHub report path and commit hash.

> **Mandatory Rule:** No JOBSRO task is considered fully documented until its Markdown report is committed, pushed, and linked from `docs/PROJECT_MASTER_INDEX.md`.
