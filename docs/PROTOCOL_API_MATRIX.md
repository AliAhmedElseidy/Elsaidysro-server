# JOBSRO — `PROTO=10` WebSocket & REST API Matrix

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


**Transport:** HTTPS REST (`/api/v1/*`) + WSS JSON (`wss://hag.elsaidy.org/ws`, `PROTO=10`, envelope `{"t","d","q"}`, `maxPayload=256 KiB` + `ws.on('error')` hardened).

| Domain | Endpoints / Frames | Server Module | Auth / Guards | Status |
| --- | --- | --- | --- | --- |
| Health / Public | `GET /api/v1/public/{health,status,server-info,mall}`, `GET /api/v1/channels` | `server.js` | Public read-only | **Implemented** |
| Auth / Sessions | `POST /api/v1/auth/{login,register,logout}`, WS `auth` (`ticket`/`resumeToken`) | `routes_auth.js` | Rate-limited, bcrypt/scrypt | **Implemented** |
| Email / Captcha | `POST /api/v1/auth/{captcha,forgot/email,password/request}` | `routes_auth.js` | Honest `503 err.account.smtp_unconfigured` | **Partial** (needs SMTP) |
| World & Movement | `zone.init`, `zone.transfer`, `state.delta`, `move.to`, `autowalk.start/stop` | `server.js`, `bolge.js`, `gameloop.js` | Walkability + murderer autowalk block | **Implemented** |
| Combat & Skills | `combat.attack`, `skill.cast`, `combat.event`, `combat.death` | `combat.js`, `sistem_beceri.js`, `sistem_pvp.js` | Real `BECERI`/`GRUP`, CD & range before MP burn | **Implemented** |
| Return & Teleport | `return.start`, **`return.confirm`**, `return.cancel`, `taction.teleport`, `teleport.use` | `sistem_donus-isinlanma.js` | One-shot `nonce` (30s TTL) + murderer block | **Implemented** (`v11`) |
| PvP Cape & Duel (P30) | `pvp.cape.{on,off,state,snapshot,bar,revive}`, `duel.{request,respond,cancel}` | `sistem_pvp.js` | `switchLocked`, `10s` combat lock, `5s` CD, atomic revive | **Implemented** |
| Open-World PK (P31–32) | `pvp.pk.{on,off,state,snapshot,update}` | `sistem_pvp.js`, `pk_store.js` | `lv>=20` policy, safe zone, self-defense, priority compat | **Implemented** (`v10+`) |
| Events / Arenas | `event.{list,register,leave,enter,queue,match,flag,key,revive}`, `guildboss.join` | `sistem_arena.js`, `sistem_opensro_parity.js` | UTC scheduler, `registration` state, honest refusal on `guildboss` | **Implemented** |
| Job & Caravan | `job.{register,activate,cancel,leave,info}`, `caravan.{state,deposit}` | `sistem_job.js` | `24h` leave CD (`trade.*` goods pending) | **Partial** |
| Inventory / Shop / Mall | `inv.*`, `shop.info/buy`, `mall.buy`, `bank.*`, `stall.*` | `sistem_envanter/magaza/banka-depo/tezgah.js` | SQL tx + murderer stall block | **Implemented** |
| Social / Market | `party.*`, `guild.*`, `trade.*`, `friend.*`, `block.*`, `market.*`, `rank.list` | `sistem_parti/lonca/ticaret/market.js` | Dup-slot/neg-gold/escrow tx | **Implemented** |
| APK Release API | `GET /downloads/{releases.json,latest.apk,JOBSRO_ELSAIDY_TEST_v*.apk}` | Nginx + `/opt/jobsro-release/` | `no-store` on `releases.json` & `latest.apk`, `Range 206` | **Implemented** |
