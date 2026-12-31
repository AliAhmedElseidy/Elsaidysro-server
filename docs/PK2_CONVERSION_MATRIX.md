# JOBSRO — vSRO 1.188 PK2 Conversion & Runtime Matrix

> **Updated:** 2026-12-31 · **Decision:** Phase 39 asset pipeline COMPLETE for gameplay-required baseline · **Production baseline:** 11 live PCKs · **Staging QA:** 16/16 combined PCK mount.

## 1. Pipeline Status by Layer

| Layer | Current result | Evidence / residual |
|---|---|---|
| PK2 inventory | 86,657 entries / 3.67 GiB across Data, Media, Map, Particles, Music | Five source archives catalogued in Phase 34. |
| Extraction | Existing extracted PK2 corpus reused | No new extraction required for Phases 35–39. |
| DDJ textures | 32,663/32,663 converted to PNG | 27 BMT texture refs genuinely absent from source (11,321/11,348 resolved). |
| Music | 45/45 OGG converted | Staging conversion; device playback acceptance pending. |
| SFX | 2,159/2,159 WAV converted to PCM | Staging conversion; device playback acceptance pending. |
| BMS meshes | 17,086/17,086 converted | Includes recovered BMS 0109 skin layouts. |
| BSK skeletons | 807/811 converted | Remaining 4 are empty/pre-JMX legacy; not required by active BSR set. |
| BAN animations | 3,665/3,666 converted | Includes recovered BAN 0101; one pre-JMX legacy file remains. |
| CPD compounds | 70/70 parsed | Metadata/dependency output. |
| EFP particles | 2,086/2,086 raw files already present in 11 live PCK baseline; 2,079 modern formats parse in FX2 | Seven obsolete JMXVEFF 0000 files fail parsing; no parallel particle engine created. |
| BSR entity activation | 305/305 mobs, 250/251 NPCs, 61/61 pets/mounts | One empty NPC BSR has no BMS; P38/P39 additive modelmap overlays are staging-only. |
| Equipment | 2,472/2,477 M/F item visuals | Five custom avatar models absent from vSRO 1.188 PK2. |
| Dependency graph | 11,321/11,348 BMT refs; 21,936/21,984 BMS refs resolved | 27 texture refs + 48 BMS refs absent from source corpus. |

## 2. Runtime and Pack Boundaries

- **Production CDN:** 11 immutable PCK packs, as last reported. Phases 35–39 did not replace or add production packs.
- **Staging:** Phase 35 audio/UI PCK; Phase 36 JMXV PCK; Phase 37 integration PCK; Phase 38 runtime activation PCK; Phase 39 remaining entities PCK.
- **Combined staging smoke:** Phase 39 reports 16/16 PCKs mounted, 826 merged modelmap keys, zero overwrites, zero fallback capsules in the tested entity set, and zero node delta after cleanup.
- **Client code:** Phase 38 `entity.gd` runtime patch is isolated in staging; Android `main` remains unchanged.
- **No APK v12:** no client release was built by Phases 35–39.
- **No production promotion:** staging outputs require patch review, device acceptance, backup, manifest validation, and explicit approval.

## 3. Visual / Runtime Evidence

- Phase 37: eight real OpenGL 4.5 screenshots inspected; seven full PASS and one partial map sub-mesh/environment test.
- Phase 38: four real OpenGL screenshots inspected through EntityScript, CharacterScript, mount/equipment, animation, and FX2 paths.
- Phase 39: three real OpenGL screenshots inspected; male/female armor and avatar sets passed, showcase mobs/NPC/mounts passed, live FX2 effects passed. The specific P39 Jangan test used a ground fallback because the test script did not locate the live metadata path; this is not a full P39 terrain pass.
- Samsung SM-A165F: Phase 39 USB disconnected; all new P35–P39 content remains NOT TESTED physically.

## 4. Residual Source Gaps — Non-Blocking for Gameplay Start

- 27 BMT texture references absent from vSRO 1.188 source.
- 48 BSR BMS references absent from source.
- 5 custom avatar assets absent.
- One empty NPC BSR, 12 obsolete/empty/pre-JMX files.
- Remaining special-zone work is conditional on complete source data and gameplay need.

## 5. Operating Rule

Freeze broad asset conversion. Do not reconvert completed formats or build a duplicate FX engine. Resolve an asset gap only when a gameplay feature has a concrete dependency. Keep all new assets additive, preserve hashes/manifests, and separate staging evidence from production and physical-device evidence.

- **Phase 40 (`LIVE`, 2026-12-31):** Promoted all 5 additive packs (`P35`–`P39`) into `/var/www/godot/production/` (`11 → 16` live packs, `manifest.json` `30b22a7f...`, `826` merged `modelmap` keys via `APK v12`).
