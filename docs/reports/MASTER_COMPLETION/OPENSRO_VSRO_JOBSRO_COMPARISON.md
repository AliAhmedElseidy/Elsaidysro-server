# OpenSRO vs vSRO 1.188 vs JOBSRO — Master Subsystem Comparison & License Audit

**Date:** 2026-12-30  
**OpenSRO Reference Checked:** `https://github.com/opensro-dev/opensro.git` (`main`, commit `621bf13bf54ab1a61212de8d35eb6431d28eaa37`, Go `1.27.5` server in `apps/server/internal/*` + TypeScript web client `apps/client-next/src/engine/*`, `package.json` version `0.1.0`)  
**JOBSRO Baseline:** `Elsaidysro-server` (`Node.js v20.20.2`, `PROTO=10` JSON/WSS, SQL Server 2022) + `Elsaidysro-android` (`Godot 4.7.2 ARM64`, `217` `.gd` scripts, `v0.9.0+9`, `9` live CDN PCKs)

---

## 1. License Compliance Decision (MANDATORY)

- **OpenSRO License (verified from `/opt/opensro/repo/LICENSE` & `NOTICE.md`):** **`GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later)`**.
- **Network copyleft obligation:** Modifying or running AGPL-3.0 code over a network (e.g., a game server) obligates distributing the complete corresponding source code of that server under AGPL-3.0.
- **Compliance decision for JOBSRO:** **CLEAN-ROOM ARCHITECTURAL REFERENCE ONLY.** Zero AGPL-3.0 code from `opensro-dev/opensro` has been copied into `Elsaidysro-server`, `Elsaidysro-android`, or `Elsaidysro-releases`. Every JOBSRO module (`sistem_opensro_parity.js`, `sistem_market.js`, `sistem_pvp.js`, etc.) is implemented independently in Node.js / GDScript to preserve `PROTO=10`.
- **Joymax vSRO 1.188 assets:** Copyrighted third-party assets are **NEVER** committed to GitHub. Only indexes, hashes, conversion tools, and documentation are committed; live delivery serves authorized storage at `https://hag.elsaidy.org/godot/production/`.

### Architectural Comparison
| Dimension | OpenSRO (`621bf13`) | vSRO 1.188 Original | JOBSRO (Current) |
|---|---|---|---|
| Server Language | Go `1.27.5` (`apps/server/internal/{agent,cluster,game,gamedata,security,transport}`) | Win32 C++ (`GlobalManager`, `GatewayServer`, `AgentServer`, `SR_GameServer`, `SR_ShardManager`) | Node.js `v20.20.2` (`server.js` + `24` `sistem_*.js`, `10 Hz` loop) |
| Transport / Protocol | WebSocket / WebTransport (QUIC) | Joymax Binary TCP (`0x5000`/`0x9000`, Blowfish) | JSON/WSS `PROTO=10` (`/ws`) + HTTPS REST (`/api/v1/*`) |
| Client Engine | TypeScript Web (`apps/client-next/src/engine/*`) | DirectX 9 Win32 (`SRO_Client.exe`) | Godot `4.7.2` ARM64 (`org.elsaidy.sro.jobsro.test`) |
| Asset Delivery | Local/chunked web pipeline | Local `.pk2` archives | `Shell 6` (`content6.gd`) + `GDPC v4` `.pck.gz` (`e.gz` `L6 / 1 MiB`) |
| Database | Cluster/app store | SQL Server (`ACCOUNT`/`SHARD`/`LOG`) | SQL Server 2022 (`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`; `SRO_VT_LOG` absent) |
| License | `AGPL-3.0-or-later` | Proprietary | Private JOBSRO baseline (zero AGPL code) |

---

## 2. Classification Legend
1. **IMPLEMENTED AND VERIFIED** — Verified by actual automated unit/DB/HTTP/WS/headless tests or live check (note physical Android device testing is flagged separately).
2. **IMPLEMENTED BUT NOT VERIFIED** — Code exists & is deployed/wired, awaiting real-device or multi-client live E2E verification.
3. **PARTIALLY IMPLEMENTED** — Core path works, specific sub-features remain incomplete.
4. **MISSING** — Not yet implemented.
5. **NOT APPLICABLE** — Not relevant to JOBSRO's architecture/target.
6. **BLOCKED BY MISSING SOURCE OR ASSETS** — Absent from available vSRO/recovered PC source or requires offline conversion/external decision.

---

## 3. Subsystem Matrix

### A. Core Game
| Subsystem | OpenSRO | vSRO 1.188 | JOBSRO Status | Exact Evidence / Files |
|---|---|---|---|---|
| Login & Authentication | OIDC / session | Gateway auth + MD5 | **IMPLEMENTED AND VERIFIED** (unit/HTTP/DB); captcha/forgot-email missing | `routes_auth.js`, `test_auth_security.mjs` (`15/15 PASS`), `SRO_VT_ACCOUNT.TB_User` (`2`), `SRO_WEB_GAME.WebSession` (`35`) |
| Account & Character Creation | Full | EU/CH create | **IMPLEMENTED BUT NOT VERIFIED** (full E2E live) | `charcreate.js`, `routes_auth.js`, `SRO_VT_SHARD._Char` (`4`) |
| Character Selection | Full | Select screen | **IMPLEMENTED BUT NOT VERIFIED** | `routes_auth.js`, `server.js`, `zones.json` (`charsel_*` metadata only) |
| World Entry & Spawn | Full | `0x3012`/`0x34A5` | **IMPLEMENTED AND VERIFIED** (live WS log: `iBallo` entered `samarkand_province`) | `server.js`, `world.json`, `sro-mobile-out.log` |
| Character Movement | Server-auth | Client+Server | **IMPLEMENTED AND VERIFIED** (unit/server) | `bacak.js`, `nav.js`, `terrain.js`, `server.js:2588` (`oyuncuHizi`) |
| Physics & Collision | Server-auth | `nvm` + `m` | **IMPLEMENTED AND VERIFIED** (5 provinces `nav.bin` triangles) | `nav.js`, `zones/*/move.json` (Phase 16), `server` boot logs (`124,835` nav tris across 5 provinces) |
| Camera | Orbit/3D web | Win32 camera | **IMPLEMENTED BUT NOT VERIFIED** (on device) | `Elsaidysro-android/scripts/orbit_cam.gd`, `cam_collide.gd` |
| Character Animation | Full | `.ban` + `.bsk` | **PARTIALLY IMPLEMENTED** | `scripts/anim.gd`, `anim_native.gd`; external `.ban` (`3,666` in `Data.pk2`) partial retarget |
| NPC Interaction | Full | Shops/Quests/TP | **IMPLEMENTED AND VERIFIED** (`shop.info` unit test + `33` NPCs loaded) | `sistem_dukkan.js`, `test_p16_compat.mjs` (`PASS`) |
| Monsters & Spawning | Full | Nest spawner | **IMPLEMENTED AND VERIFIED** (live boot: `6/6` uniques, `64` unique nests separated) | `gameloop.js`, `gezinme.js`, `sistem_dirilis-unique.js` |
| AI & Aggression | Full | Leash + aggro | **IMPLEMENTED AND VERIFIED** (live server active) | `gameloop.js` (`#hasarUygula`, `#kovalamaKur`, leash return) |
| Combat & Targeting | Full | Auto + Skills | **IMPLEMENTED AND VERIFIED** (core unit + live) | `combat.js`, `gameloop.js`, `sistem_beceri.js` |
| Skills & Skill Trees | Full | `33,787` `_RefSkill` | **IMPLEMENTED AND VERIFIED** (`3,256` skills / `437` groups loaded) | `sistem_stat-ustalik.js`, `sistem_beceri.js`, `SRO_VT_SHARD._RefSkill` (`33,787`) |
| Buffs, Debuffs & Status | Full | Duration/timers | **IMPLEMENTED AND VERIFIED** (unit + Hwan fix live) | `sistem_beceri.js`, `sistem_opensro_parity.js`, `test_hwan_gameplay.mjs` (**`PASS`, LIVE**) |
| **Berserk / Hwan** | Full | `2×` speed/dmg | **IMPLEMENTED AND VERIFIED** (`1.5×` speed + auto + skill dmg **FIXED & LIVE**) | `server.js:2588`, `sistem_binek-pet.js:759`, `sistem_opensro_parity.js`, `gameloop.js`, `sistem_beceri.js` |
| Party & Guild | Full | Party + Guild + Bank | **IMPLEMENTED AND VERIFIED** (DB loaded: `1` guild; `party.assist` unit test) | `sistem_parti.js`, `sistem_lonca.js`, `sistem_p16_compat.js` |
| PvP & PK | Duel/Cape/PK | Cape/PK/Murderer | **PARTIALLY IMPLEMENTED** (Cape + 1v1 Duel verified; open-world PK/Murderer **MISSING**) | `sistem_pvp.js`, `test_pvp_parity.mjs` (`PASS`), `test_p16_compat.mjs` (`5s` CD verified) |
| Death, Resurrection & Recovery | Full | Town/Here/Reverse | **IMPLEMENTED AND VERIFIED** (`yerinde-dirilis` + `pvp.cape.revive`) | `sistem_yerinde-dirilis.js`, `sistem_pvp.js`, `sistem_dirilis-unique.js` |
| Experience & Leveling | Full | EXP/SP curve | **IMPLEMENTED AND VERIFIED** (core loop + DB save) | `gameloop.js`, `sistem_beceri.js`, `kalicilik.js` |

### B. World & Content
| Subsystem | OpenSRO | vSRO 1.188 | JOBSRO Status | Exact Evidence / Files |
|---|---|---|---|---|
| Jangan / Donwhang / Hotan / Samarkand / Europe | Full (`EXPORT-WORLD`) | `5` core provinces | **IMPLEMENTED AND VERIFIED** (live server nav + PCK + `move.json` + Godot headless) | `world.json`, `elsaidy_s6_{jangan_world,phase9_provinces,phase16_stabilization}.pck` |
| Terrain & Buildings | Web shaders | `.m` + `.o2` + `.bms` | **IMPLEMENTED AND VERIFIED** (headless `CompressedTexture2DArray` + `45/45` arena models) | `terrain.gd`, `splat.gdshader`, `statics.gd`, `tiles_*.png` |
| Navigation & Collision | Server-auth | `.nvm` | **IMPLEMENTED AND VERIFIED** (`124,835` triangles live) | `nav.js`, `zones/*/nav.bin`, `zones/*/move.json` |
| Portals & Teleportation | Full | `35` teleporters | **IMPLEMENTED AND VERIFIED** (`23` map pts / `35` TPs loaded) | `sistem_donus-isinlanma.js` |
| Dungeons & Special Zones (`12` metadata entries) | `PHARAOH_TEMPLE`, `JUPITER`, `ROC` | Caves/Fortresses | **BLOCKED BY MISSING SOURCE OR ASSETS** (absent from `JOBSRO.pck`) | `zones.json` (`arena_1v1`, `kalia_hideout`, `guild_boss_room`, `styria_clash`, `thief_village`, `zealot_hideout`, etc. = `in_JOBSRO_PC=False`) |
| **CTF / Survival Colosseum / Sook CTF** | `BATTLE_ARENA` | Event arenas | **PARTIALLY IMPLEMENTED** (Android assets **LIVE** in `elsaidy_s6_p25_arenas.pck`; server match engine + `world.json` entry **MISSING**) | `elsaidy_s6_p25_arenas.pck` (`45/45` models, `21/21` zone files), `sistem_opensro_parity.js:580` (`err.event.closed`) |
| Fortress War | `LATER_FORTRESSES` | FW siege | **MISSING** | Not yet implemented on `PROTO=10` |

### C. Economy & Inventory
| Subsystem | OpenSRO | vSRO 1.188 | JOBSRO Status | Exact Evidence / Files |
|---|---|---|---|---|
| Items & Equipment | Full | `_RefObjCommon` (`35,818`) | **IMPLEMENTED AND VERIFIED** (`3,006` items loaded; hybrid `_Items`/`WebCharInventory`) | `esya.js`, `kalicilik.js`, `sistem_envanter.js` |
| Item Upgrades & Alchemy | `GEARS-STONES` | `+` / blues / stones | **IMPLEMENTED AND VERIFIED** (`3,005` catalog, `120` stones, `416` blue lines) | `sistem_gelistirme.js` |
| Inventory & Storage | Full | Bag + Bank + Avatar | **PARTIALLY IMPLEMENTED** (Bag + Bank `sql.Transaction` verified; avatar stored in `WebCharInventory` pending `_InventoryForAvatar` migration) | `sistem_envanter.js`, `sistem_banka-depo.js`, `test_p16_db_tx.mjs` (`PASS`) |
| Gold & Trading / Stalls | Full | P2P Trade + Stall | **IMPLEMENTED BUT NOT VERIFIED** (live loaded, needs multi-client replay test) | `sistem_ticaret.js`, `sistem_tezgah.js` |
| Gold/Silk Exchange (`borsa`) | `GEAR_EXCHANGE` | Web exchange | **PARTIALLY IMPLEMENTED** (RAM escrow; `WebExchangeOrder rows=0`) | `sistem_borsa.js` (uses `mockDeposit`/`mockWithdraw` hooks) |
| NPC Shops & Mall | Full | `33` NPC shops | **IMPLEMENTED AND VERIFIED** (`shop.info` unit test, `40` mall items, `mall.buy` flush fix) | `sistem_dukkan.js`, `sistem_kucuk-sistemler.js`, `test_p16_db_tx.mjs` |
| Drops & Loot / Quests | Full | `_RefQuest` (`1,041`) | **IMPLEMENTED AND VERIFIED** (`81` quests loaded; loot hook live) | `gameloop.js`, `sistem_gorev.js` |
| **Flea Market Escrow** | `MARKET.md` | Consignment | **IMPLEMENTED AND VERIFIED** (unit + SQL schema live, `1` row) | `sistem_market.js`, `test_opensro_parity.mjs` (`PASS`), `WebMarketListing` |
| Job / Caravans | `AI_CARAVANS`, `JOB_WAR` | Trader/Hunter/Thief | **PARTIALLY IMPLEMENTED** (craft/gather live; caravan runs **MISSING**) | `sistem_meslek.js` (`887` nodes, `4` professions) |

### D. Online Systems
| Subsystem | OpenSRO | vSRO 1.188 | JOBSRO Status | Exact Evidence / Files |
|---|---|---|---|---|
| WebSocket Protocol | WS/WebTransport | Joymax TCP | **IMPLEMENTED AND VERIFIED** (live `101 UPGRADE`, `proto:10`) | `protocol.js`, `server.js`, `run_jobsro_validation.py` |
| Session & Reconnection | Full | Token/Agent | **IMPLEMENTED AND VERIFIED** (`WebSession=35`, auth security `15/15`) | `routes_auth.js`, `test_auth_security.mjs` |
| Server Authority & Anti-Cheat | Full | Server checks | **PARTIALLY IMPLEMENTED** (`hizSiniri` observe-only; `server/guard/*` tested `gh_only=7`, NOT deployed) | `server.js:2355`, `server/guard/*`, `test_elsaidy_guard_phase_b.mjs` (`PASS`) |
| DB Consistency & Tx | Transactional | Stored procs | **IMPLEMENTED AND VERIFIED** (rollback test on `SRO_WEB_GAME` + `SRO_VT_SHARD`) | `test_p16_db_tx.mjs` (`PASS`), `pm2-root.service` enabled |
| Concurrent Players / Chat | Cluster-ready | Multi-player | **IMPLEMENTED BUT NOT VERIFIED** (needs multi-client load test) | `server.js`, `sistem_parti.js`, `sistem_lonca.js` |

### E. Client Engineering
| Subsystem | OpenSRO | vSRO 1.188 | JOBSRO Status | Exact Evidence / Files |
|---|---|---|---|---|
| Resource Loading & PCK | Web chunked | Direct `.pk2` | **IMPLEMENTED AND VERIFIED** (`0` PK2 readers; `9/9` `GDPC v4` mounted headless) | `boot.gd`, `content6.gd`, `early_tree.gd` |
| Download / Resume / GZIP / SHA-256 | Chunked HTTP | Patcher | **IMPLEMENTED AND VERIFIED** (live `200`/`206`/no `Content-Encoding` + Godot `content6.gd`) | `content6.gd:267`, Phase 24 & Phase 27 reports |
| Restart & Cache Persistence | Browser cache | Disk | **IMPLEMENTED AND VERIFIED** (headless: `0` HTTP calls on restart) | Phase 26 `p26_restart.gd` |
| Mobile Rendering (`ETC2/ASTC`) | WebGPU/WebGL | DirectX 9 | **IMPLEMENTED AND VERIFIED** (headless; `0` `.s3tc` in new PCKs) | `tiles_*.png` (`CompressedTexture2DArray`), `p25_arenas.pck` (`260` `.etc2.*`) |
| Input / Touch / UI / HUD / Audio | Web UI | Win32 UI | **IMPLEMENTED BUT NOT VERIFIED** on physical `SM-A165F` (`38/45` `Music.pk2` live; `1,430` `@2x` HD icons staged in Batch D) | `Elsaidysro-android/scripts/{joystick,hud,ui/*,audio/*}.gd` |
| Real-Device Validation (`SM-A165F`) | N/A | N/A | **NOT TESTED** (`no ADB/device attached`) | Phase 28 check |
