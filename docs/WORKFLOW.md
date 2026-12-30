# Development and Source Import Workflow

## One project, three linked repositories
- `Elsaidysro-server`: backend, SQL migrations, tests, server documentation.
- `Elsaidysro-android`: Godot project/source, protocol client, export configuration.
- `Elsaidysro-releases`: release metadata, checksums, release notes and artifact references.

## Required change flow
1. Create `feature/<short-name>` from `staging`.
2. Make one focused change; preserve unrelated files.
3. Run syntax, unit, protocol-contract, SQL and secret-scanning checks.
4. Open a pull request to `staging`; record purpose, changed files, tests and rollback.
5. Validate in staging.
6. Merge to `main) only after review.
7. Production deployment is a separate manual approval; CI must never auto-deploy production.

## Source import from VPS
The GitHub connector cannot read the VPS filesystem. Run the import on the authorized VPS/working machine with Git installed and authenticated to GitHub.

Before staging:
- Generate exact file count, byte size and SHA-256 manifest.
- Run secret scanning (for example Gitleaks) and inspect all findings.
- Exclude secrets, `.env`, production config, database backups, private keys/keystores, raw player logs, dumps, dependency folders, build caches and unlicensed third-party materials.
- Keep encrypted backups outside GitHub.
- Preserve original directory structure and file timestamps where practical.
- Commit the sanitized source as a single traceable baseline commit.

Large game assets belong in immutable object storage/CDN; keep URLs, hashes, sizes and compatibility metadata in the releases repository.

## Release build
A source commit may trigger CI. Build artifacts are test outputs until manually reviewed and promoted to a GitHub Release. Signing credentials must be stored as GitHub Actions secrets, never in the repository. Production publishing/deployment requires a separate manual approval.
