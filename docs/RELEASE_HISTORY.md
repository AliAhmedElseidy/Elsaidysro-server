# Release History

Full authoritative ledger & SHA-256 checksums live in `Elsaidysro-releases` (`manifests/manifest.json`, `checksums/SHA256SUMS.txt`, `releases/catalog.json`, `COMPATIBILITY_MATRIX.md`).

| Artifact | Size (B) | SHA-256 | Live URL | GitHub Releases Upload | Device Test |
|---|---:|---|---|---|---|
| `JOBSRO_ELSAIDY_TEST_v7.apk` | `35,613,815` | `b008ddc8fd82966a68e7cdb3c9192fccb31825c0bfd0cc1ebe0b68a99c8d290c` | `https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v7.apk` | **Pending** (no `gh`/API token on VPS) | Prior test build (`inGameCrash` pause bug) |
| `JOBSRO_ELSAIDY_TEST_v8.apk` | `35,617,911` | `e4fb7ef806fd045ca132b81ca90714a3682b1d6ba42dd78b1b2becea70cc0153` | `https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v8.apk` | **Pending** (no `gh`/API token on VPS) | Pending `SM-A165F` acceptance |
| `elsaidy_s6_base_imported.pck` | `470,776,164` | `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_base_imported.pck` | External CDN (too large for Git) | Verified HTTP `200` |
| `elsaidy_s6_jangan_world.pck` | `42,655,652` | `d99345469beaa82b0e9d7241285cfc8e0dccd760a8630994485611bc85b6c6ed` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_jangan_world.pck` | External CDN | Verified HTTP `200` |
| `elsaidy_s6_visual_recovery.pck` | `181,714,420` | `04114d83b131fff45610b517cf8d8a3098335dd1f4bc27acd89584bc09762289` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_visual_recovery.pck` | External CDN | Verified HTTP `200` |
| `elsaidy_s6_phase8_integration.pck` | `151,617,736` | `e30288bb81a572381db7d193642c7a6aee567abc74224f02073009885b572ba1` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_phase8_integration.pck` | External CDN | Verified HTTP `200` |
| `elsaidy_s6_phase9_core_assets.pck` | `7,999,716` | `fcd52c62eef755a4bdc030e5b2f932324490d7242a55ee90f485cf65ffd2bcb7` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_phase9_core_assets.pck` | External CDN | Verified HTTP `200` |
| `elsaidy_s6_phase9_provinces.pck` | `183,640,580` | `de4d469071a01b3d33932a229ef99b8cfc2f800448e9e6eb9b4224bc50b6c3a4` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_phase9_provinces.pck` | External CDN | Verified HTTP `200` |
| `elsaidy_s6_phase16_stabilization.pck` | `20,612` | `7408af6a35ae08a6f6365cfbe7ef49e7bccd33fc4e578889b9de1d8ede19cde5` | `https://hag.elsaidy.org/godot/production/elsaidy_s6_phase16_stabilization.pck` | External CDN (`Range 206` verified) | Pending `SM-A165F` |
| `manifest.json` | `2,266` | `066f5e453c8dc7d757d1c5491eafe3669a86cfe164304877238ad678f21c5ef2` | `https://hag.elsaidy.org/godot/production/manifest.json` | Tracked in `Elsaidysro-releases` | `no-store` verified |

- **Next decision:** Authenticate `gh` CLI (or upload via GitHub web UI) to attach `v7.apk`, `v8.apk`, and `elsaidy_s6_phase16_stabilization.pck` to GitHub Releases and verify SHA-256 post-upload.
