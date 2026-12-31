# JOBSRO vs OpenSRO v1.150 vs vSRO 1.188 — Deep Parity Matrix

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


**License Policy:** `opensro-dev/opensro` (`621bf13`) is licensed under **`AGPL-3.0-or-later`**. It is inspected **read-only** strictly as an engineering and behavioral reference. **Zero AGPL code is copied into JOBSRO.** Every JOBSRO implementation is clean-room Node.js / GDScript.

**OpenSRO Scale (verified):** `14` Go `internal/*` packages (`agent, catalogue, cluster, config, data, domain, game, gamedata, gates, platform, releaseprotocol, security, testsupport, transport`), `1624` `internal/game/action/*.go` files, `3,104` Go `*_test.go` files (prior audit).

| System | OpenSRO v1.150 (`621bf13`) | vSRO 1.188 Expected | JOBSRO Current (`3a78227` / `v11`) | Exact Missing Gap | Safe Adapt? | License Impact | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Login & Char Select | Separate `agent` + WebGPU SPA | `roc` / char stage + camera + BGM | `login_roc` pack live + `login_flow.gd` continuity (`v11`) | `charsel_select` / `charsel_create_*` raw zones absent in PCKs; `roc_smoke.json` missing | Clean-room convert | None | **Partial** |
| Char Create & Appearance | Full race/body/hair/starter gear | Same (CH + EU) | CH + EU create + `+plus`/Devil preview (`v11`) | Full equipment/face mesh coverage pending PK2 batch | Clean-room | None | **Implemented** |
| Spawn & World Rendering | WebGPU streaming terrain/props | Seamless zones + env/water/lightmaps | `11` PCKs (`5` provinces, `3` arenas, `login_roc`) | `12` metadata-only special zones; `981` static lightmaps partial | Clean-room PCK | None | **Partial** |
| Gold / Silk / EXP / SP / Stats | Server-authoritative progression | Same + Cap 80/110 tables | `combat.js`, `kalicilik.js`, `WebWallet`, `_Char` | Full durability repair penalties & real Silk payment webhook | Clean-room | None | **Implemented** |
| Inventory / Storage / Equip | Slot/durability/stat authority | Same + `_InventoryForAvatar` | `WebCharInventory`, `WebCharInventoryEk`, `WebBank` | Avatar table migration; `char 3` `MaxStack=1` cleanup | Clean-room | None | **Partial** |
| Skills / Masteries / Buffs / Combat | `internal/game` (`2,472` tests) | Same + v1.188 EU/CH trees | `sistem_beceri.js` (`3,256` skills) + Phase 33 Return Buff confirm | `26` missing FX JSONs; hostile debuff return rules audit (`Unknown`) | Clean-room | None | **Implemented** |
| Monsters / NPCs / Drops / Quests | Full spawn, AI, drops, quests | Same | `world.js`, `sistem_gorev.js`, `887` prof nodes | Turkish quest strings inside EN UI; `0` full-game AR translation | Clean-room | None | **Partial** |
| Shops / Repair / Teleport | Full NPC shop, repair, portal | Same + Return Scroll buff cancel | `sistem_magaza.js`, `sistem_donus-isinlanma.js` + `return.confirm` | Ordinary `return_scroll` item missing from `items.json` | Clean-room | None | **Implemented** |
| Party / Guild / Union / Trade | Full Guild/Union/War/Tax | Same | `sistem_parti/lonca/ticaret.js` (hardened P0) | Union / Alliance / Guild War / Tax / Guild Boss room | Clean-room | None | **Partial** |
| Job / Caravan / Trading | Native Trader/Hunter/Thief/Cargo | Same (v1.188 job suits) | `sistem_job.js` (`WebCharJob`) core LIVE | **`trade.buy/sell/pick/deliver/cargo.unload` goods delivery loop** | Clean-room | None | **Partial** |
| PvP / PK / Duel / Arena / CTF | `pvpduel.go`, `pkdeath.go`, `pk/death.go` | Cape (5 colours), PK/Karma, CTF, Survival | Phase 30 Cape + Phase 31–32 PK/Karma + `sistem_arena.js` | Exact vSRO 1.188 Karma/drop/drain formulas **`UNKNOWN`** (drop/drain disabled) | Clean-room | None | **Partial** |
| Alchemy / Pets / Mounts / Devil / Mall | Full alchemy + growth pets + Mall | Same + Magic Pop, steady/immortal | `sistem_gelistirme.js`, `sistem_binek-pet.js`, Mall | Magic Pop (`0` files), `steady`/`immortal`, `devil.activate`, `avatar.bless` | Clean-room | None | **Partial** |
| Maps / Terrain / Buildings / World | Built WebGPU world packs | All regions + dungeons | `5` provinces + `3` arenas + `login_roc` | `12` special zones / dungeons + `ainavdata_*.dat` | Clean-room | None | **Partial** |
| UI / Anim / Particles / Music / Sound | WebGPU UI + VAT/EFP + audio | Full `.ban` + `.efp` + `45` OGGs | `APK v11`, `38/45` OGGs, `2,616` FX stems | `3,534` `.ban` animations, native ARM64 EFP, `7` remaining OGGs, full AR UI | Clean-room | None | **Partial** |
