# JOBSRO — End-to-End Player Journey Audit

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


Traces every step from launching `APK v11` through playing and re-logging. **Strict rule:** server/headless test pass does NOT prove real-device UI rendering — physical `SM-A165F` status is noted honestly.

| # | Stage / Action | UI Exists | Button Wired | Client Msg | Server Handler | DB Persistence | UI Refresh | Re-Login State | Status | Device (`SM-A165F`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Launch & PCK Download (`11` packs) | Yes | Yes | HTTPS `manifest.json` + `Range 206` | Nginx CDN (`e.gz`) | Android `user://packs` | Yes | Cached locally | **Implemented** | `v9` verified (`10/10`); **`v11` (`11/11`) NOT TESTED** |
| 2 | Login (`login_roc` + Auth) | Yes | Yes | `POST /api/v1/auth/login` + WS `auth` | `routes_auth.js` + `server.js` | `WebAuth` / `WebSession` | Yes | `resumeToken` | **Implemented** | `v9` verified; **`v11` `login_roc` NOT TESTED** |
| 3 | Password Reset / Captcha | Partial | Partial | `POST /api/v1/auth/forgot/*` | Honest `503 err.account.smtp_unconfigured` | N/A | Shows error | N/A | **Partial** | Blocked on SMTP config |
| 4 | Character Select & Preview (`+plus`, Devil Spirit) | Yes | Yes | `char.list` | `routes_auth.js` | `SRO_VT_SHARD._Char` + `WebCharStyle` | Yes (`login_roc` kept active) | Preserved | **Implemented** | Headless `3/3 PASS`; **`v11` device NOT TESTED** |
| 5 | Character Create & Return to Select | Yes | Yes | `char.create` | `routes_auth.js` | `SRO_VT_SHARD._Char` | Yes (`login_roc` kept active) | Preserved | **Implemented** | Headless `3/3 PASS`; **`v11` device NOT TESTED** |
| 6 | Enter World & Spawn (`jangan_province`) | Yes | Yes | `zone.init` + `girisKareleriniYolla` | `server.js` + `world.js` | `WebCharZone` + `_Char` | Yes | Last pos/HP/MP | **Implemented** | `v9` verified (`31–34 FPS`, `1.70 GB` PSS) |
| 7 | Movement / Camera / Collision | Yes | Yes | `move.to` / `move.stop` | `gameloop.js` + `gezinme.js` | Throttled save | Yes | Saved pos | **Implemented** | `v9` verified |
| 8 | Gold, EXP, SP, Level & Stats | Yes | Yes | `stat.add` / `combat.event` | `combat.js` + `kalicilik.js` | `SRO_VT_SHARD._Char` | `progress.update` | Preserved | **Implemented** | `v9` verified |
| 9 | Silk / Item Mall | Yes | Yes | `mall.buy` | `sistem_magaza.js` | SQL tx + `WebWallet` | `inv.update` | Preserved | **Implemented** | `v9` verified (`4,999,230 Silk`) |
| 10 | Inventory, Equipment & Storage | Yes | Yes | `inv.*` / `bank.*` | `sistem_envanter.js` / `sistem_banka-depo.js` | `WebCharInventory` / `WebBank` | Yes | Preserved | **Implemented** | `v9` verified (`char 3` `MaxStack` log issue noted) |
| 11 | Skills, Masteries, Buffs & Combat | Yes | Yes | `skill.cast` / `combat.attack` | `sistem_beceri.js` + `combat.js` | `WebCharProfession` | Yes | Cooldowns/levels | **Implemented** | `v9` verified (missing `26` FX JSONs) |
| 12 | Monsters, Drops & NPCs/Shops | Yes | Yes | `npc.talk` / `shop.buy` / `inv.sell` | `sistem_magaza.js` + `world.js` | `WebCharInventory` | Yes | Preserved | **Implemented** | `v9` verified |
| 13 | Quests | Yes | Yes | `quest.*` | `sistem_gorev.js` | `SRO_VT_SHARD._CharQuest` | Yes | Preserved | **Implemented** | `v9` verified (TR text inside EN UI) |
| 14 | Return / Reverse Return + Buff Confirm | Yes (`v11`) | Yes (`v11`) | `return.start` / `return.confirm` / `return.cancel` | `sistem_donus-isinlanma.js` + `sistem_beceri.js` | `WebCharMarks` + scroll tx | Yes (`return_confirm.gd`) | Pending cleared on DC | **Implemented** | `12/12` WS + headless; **`v11` device NOT TESTED** |
| 15 | PvP Cape & Duel (Phase 30) | Yes | Yes | `pvp.cape.*` / `duel.*` | `sistem_pvp.js` | In-memory (session) | Yes (`switchLocked`) | Cape sync on join | **Implemented** | `15/15` WS; **`v10/v11` device NOT TESTED** |
| 16 | Open-World PK & Karma (Phase 31–32) | Yes (`v10+`) | Yes (`v10+`) | `pvp.pk.*` | `sistem_pvp.js` + `pk_store.js` | `SRO_WEB_GAME.dbo.WebCharPK` | `PK_PURPLE #FF58FE` + EN/AR UI | `murderer` kept; `pkMode` reset | **Implemented** | `16/16` WS+DB; **`v10/v11` device NOT TESTED** |
| 17 | Arena / CTF / Sook / Survival | Yes | Yes | `event.*` | `sistem_arena.js` | Session + rewards | Yes | Reconnect handled | **Implemented** | `v9` scheduler verified; match E2E on phone **NOT TESTED** |
| 18 | Job Register / Activate / Cancel | Yes | Yes | `job.*` / `caravan.*` | `sistem_job.js` | `SRO_WEB_GAME.dbo.WebCharJob` | Yes | Preserved | **Implemented** | `v9` UI verified |
| 19 | Job Goods Delivery (`trade.*`) | Missing | Missing | `trade.buy/deliver` | Missing | Missing | Missing | Missing | **Missing** | N/A |
| 20 | Party, Guild & Trade | Yes | Yes | `party.*` / `guild.*` / `trade.*` | `sistem_parti/lonca/ticaret.js` | `WebGuild*` + SQL tx | Yes | Preserved | **Partial** (no Union/War/Guild Boss) | Not tested 2-phone |
| 21 | Reconnect / App Resume | Yes | Auto | `auth { resumeToken }` | `server.js` (`15s` grace) | SQL | Re-sends `zone.init` + PK/Cape | Preserved | **Implemented** | `v9` verified (`pid=15285`, 0 crashes) |

**Next Action:** Physically validate stages 1, 2, 4, 5, 14, 15, 16 on `SM-A165F` using `APK v11`.
