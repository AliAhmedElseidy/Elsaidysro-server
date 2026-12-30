# Phase 18 — 02. Current Backend Baseline

**Date:** 2026-12-30  
**Scope:** Read-only snapshot of `/opt/sro-mobile/app/server/` and live `sro-mobile` runtime.

---

## 1. Entry Points & Runtime Process `[VERIFIED]`

- **PM2 Process:** `sro-mobile` (id `0`, fork mode, PID `2510009`, `online`, `787.3 MiB` RSS, `15` restarts, Node.js `v20.20.2`).
- **Primary Entry Point:** `/opt/sro-mobile/app/server/server.js` (`3,643` lines, `186,772 B`, `sha256:57d713e84eb1...`).
- **HTTP/WS Listeners:** `http://127.0.0.1:3000` and `ws://127.0.0.1:3000/ws` (`PROTO=10`), fronted by Cloudflare + Nginx TLS on `hag.elsaidy.org`.
- **Production Manifest & PCKs:** `/var/www/godot/production/` (`7` PCKs + `manifest.json`, `1,038,424,880 B` total, pre-Phase17 SHA-256 baseline **10/10 OK**).
- **Android APKs:** `JOBSRO_ELSAIDY_TEST_v8.apk` (`e4fb7ef8...`) & `v7.apk` (`b008ddc8...`), unchanged.

---

## 2. File & Module Inventory (`47` `.js` Files) `[VERIFIED]`

### Core & Infrastructure (`19` files)
| File | Lines | Size (B) | Role |
|---|---:|---:|---|
| `server.js` | 3,643 | 186,772 | Main HTTP/WS server, dispatch chain, `SISTEM_ADLARI` loader, `hizSiniri`, `100ms` tick & save heartbeat |
| `routes_auth.js` | 1,674 | 80,589 | REST auth/session/character CRUD, trusted-proxy IP extraction, auth rate limiting, `saveCharProgress` |
| `client_endpoints.js` | 675 | 23,646 | `GET /api/v1/public/health`, `/channels`, `/public/mall`, `POST /api/v1/client/crash` (redaction + rotation) |
| `protocol.js` | 131 | 7,544 | `C2S` / `S2C` / `SYS` opcodes, `EQUIP_SLOTS`, `derivedStats` |
| `db.js` | 291 | 13,555 | Coord conversion (`toOyun`/`toVsro`), scrypt & legacy vSRO MD5 password helpers |
| `kalicilik.js` | 969 | 48,205 | Bag/equip persistence (`_Inventory`/`_Items` + `WebCharInventory` + `WebCharInventoryEk`) |
| `world.js` | 919 | 40,753 | World state & entity tracking |
| `terrain.js` | 317 | 12,885 | `heights.bin`, `groundY`, `suTabaniKur` (`SU_BATMA=1.5`, `SU_DERINLIK=4.5`, filters `kind==='ice'`) |
| `nav.js` | 1,050 | 48,249 | `nav.bin` blocker queries & `daireHareket` circle movement |
| `gezinme.js` | 184 | 8,738 | Monster roaming AI path checks |
| `bolge.js` | 283 | 13,052 | Zone transfer manager (`zone.transfer`) |
| `bacak.js` | 254 | 11,023 | Movement leg interpolation (`bacakKur`/`bacakIlerlet`) |
| `giris.js` | 329 | 13,770 | Login/zone-ready sequencing |
| `gameloop.js` | 2,949 | 146,158 | `10 Hz` combat/AI/threat/loot/respawn loop |
| `combat.js` | 1,542 | 75,875 | Stat/HP/MP/damage/XP/SP formulas (`xpEkle` grants `+3 statPoints/lvl`, no auto `+1/+1`) |
| `durumlar.js` | 832 | 40,427 | Status effects/buffs/debuffs engine |
| `esya.js` | 292 | 14,049 | Item definitions & instance builders (`yeniYigin`) |
| `charcreate.js` | 159 | 7,148 | Character creation presets & `SLOT_ORDER` |
| `gm.js` | 633 | 30,460 | `isGm()` & in-game `/gm` commands |

### Admin Suite (`6` files)
`admin.js` (476L), `admin_bildirim.js` (882L), `admin_gm.js` (321L), `admin_karakter.js` (764L), `admin_kutuk.js` (139L), `admin_mall.js` (527L).

### Gameplay `sistem_*.js` Modules (`22` files)
| Module | Lines | Loaded Via | Notes |
|---|---:|---|---|
| `sistem_envanter.js` | 932 | `SISTEM_ADLARI` | `inv.{move,use,split,destroy,autostack,sell,drop}` |
| `sistem_stat-ustalik.js` | 759 | `SISTEM_ADLARI` | `stats.allocate`, `mastery.raise`, `skill.learn`; Phase 16 SQL tx |
| `sistem_dukkan.js` | 754 | `SISTEM_ADLARI` | `shop.{info,buy,sell}`, `item.repair*` |
| `sistem_beceri.js` | 3,774 | `SISTEM_ADLARI` | `skill.cast` (`9` active kinds), `buff.cancel` |
| `sistem_gorev.js` | 1,044 | `SISTEM_ADLARI` | `quest.{accept,abandon,claim}`, `_CharQuest` |
| `sistem_donus-isinlanma.js` | 1,019 | `SISTEM_ADLARI` | `teleport.use`, `return.*`, `taction.teleport` |
| `sistem_banka-depo.js` | 1,231 | `SISTEM_ADLARI` | `bank.*`, `exch.{open,close}`; Phase 16 `dbAltinTransferTx` |
| `sistem_arayuz-durumu.js` | 518 | `SISTEM_ADLARI` | `macro.save`, `autopotion.save`, `hotbar.save` |
| `sistem_binek-pet.js` | 2,599 | `SISTEM_ADLARI` | `pet.*`, `gpet.*`, `mount.*` |
| `sistem_parti.js` | 1,377 | `SISTEM_ADLARI` | `party.{create,invite,respond,leave,kick,lead,match}` |
| `sistem_ticaret.js` | 985 | `SISTEM_ADLARI` | P2P `trade.*` (`9` ops, RAM→`kalicilik`, no multi-party SQL tx) |
| `sistem_tezgah.js` | 930 | `SISTEM_ADLARI` | Player `stall.*` (`7` ops, RAM-only) |
| `sistem_borsa.js` | 1,307 | `SISTEM_ADLARI` | `exch.*` (`9` ops, RAM escrow, `WebExchangeOrder rows=0`) |
| `sistem_lonca.js` | 1,887 | `SISTEM_ADLARI` | `guild.{create,manage,bank,query}`, auto-DDL tables |
| `sistem_gelistirme.js` | 1,068 | `SISTEM_ADLARI` | `item.enhance`, `stone.{apply,craft}`, `item.reset` |
| `sistem_meslek.js` | 1,188 | `SISTEM_ADLARI` | Gathering/professions (`887` cached nodes; no Godot caller) |
| `sistem_yerinde-dirilis.js` | 290 | `SISTEM_ADLARI` | Resurrect-in-place offer (`offerId >= 900000000`) |
| `sistem_kucuk-sistemler.js` | 2,589 | `SISTEM_ADLARI` | `chat.whisper`, `carrier.op`, `auction.op`, `mall.buy` (flushed!), `premium.buy` |
| `sistem_p16_compat.js` | 372 | `SISTEM_ADLARI` (`p16_compat`) | Phase 16: `friend.*`, `block.*`, `party.{resync,assist}`, `unique.status.*`, `rank.list`, `settings.save`, `view.players`, `world.logout.cancel`, `client.diag`, `world.ready` |
| `sistem_dirilis-unique.js` | 1,981 | `SISTEM_ADLARI` (last) | `revive` skill, `revive.respond`, `unique.op`, `6` live unique spawns |
| `sistem_pvp.js` | 398 | Direct import (`PVP`) | `pvp.cape.{,state,on,off,revive}`, `duel.*`, `pvp.attack`, `char.inspect` |
| `sistem_npc-yasam.js` | 1,161 | `[UNKNOWN — confirm usage]` | Not in `SISTEM_ADLARI` snippet printed at boot; exports `kur` (`[UNKNOWN]` whether imported directly elsewhere — verify before migration) |

*(Note: Live startup log confirmed `kalicilik: 4 modul webBagla ile, 16 modul yeniden kurularak baglandi` = `20` `SISTEM_ADLARI` modules.)*

---

## 3. Dispatch, State, SQL, Timers, Logging & Backups

- **WS Dispatch Order `[VERIFIED]`:** `server.js`: rate limiter (`GOZLEM` observe-only — `sunucu-ayarlari.json` has no `hizSiniri`) → `auth` → `PVP.handleMessage` → `LOOP.mesaj` → `sistemlereDagit` (sequential `for` over `SISTEMLER`, first returning `true` wins) → `switch (t)` → `default:` logs unsupported `(C2S)` / `(unmapped)` once per session.
- **SQL Access Patterns `[VERIFIED]`:** Two pools (`pool` on `SRO_VT_SHARD`, `WEBPOOL` on `SRO_WEB_GAME`), parameterized `mssql` queries. **`42` `SRO_WEB_GAME` base tables** and **`42` stored procedures**. SQL transactions added in Phase 16 for `sistem_banka-depo.js` (`dbAltinTransferTx`) and `sistem_stat-ustalik.js` (`ustalik`, `beceri`); other multi-step modules (`ticaret`, `tezgah`, `borsa`, `binek-pet`, `gorev`) still lack full multi-row `sql.Transaction`.
- **Session & Character State `[VERIFIED]`:** RAM access tokens (`routes_auth.js` `tokens` Map) + DB `WebSession` (`33` rows) + `resumeJetonlari`; active players stored in `zones` `Map<zoneId, Set<ws>>` with `ws.char` mutated in RAM and persisted via `100ms` heartbeat (`saveCharProgress` on signature change, `envanterKaydet` debounced to `ENVANTER_PER_MS = 10_000`, immediate on `mall.buy` & `konumuKaydet`).
- **Scheduler & Timers `[VERIFIED]`:** Ad-hoc `setInterval` / `setTimeout` scattered inside `server.js` (`100ms` tick, `100ms` save heartbeat), `sistem_dirilis-unique.js` (60s unique timers), `sistem_kucuk-sistemler.js` (auction expiry), `sistem_ticaret.js` (1s watchdog). No centralized scheduler registry or named job shutdown hook.
- **Notifications / Events `[VERIFIED]`:** Direct `frame(ws, ...)` and `broadcast(zoneId, ...)`; `LOOP.olumKancasiEkle(fn, ad)` is the only formal hook bus.
- **Logging & Monitoring `[VERIFIED]`:** File log `/opt/sro-mobile/app/loglar/sunucu-<ts>-pid<pid>.log`, PM2 stdout/err logs (`0 B` error log), `client-crashes.jsonl` (`0600`, rotated, redacted), `GET /api/v1/public/health` (`{status, checks:{ws,db}}`). No Prometheus/metrics endpoint `[INFERRED from absence in server/*.js]`.
- **Staging & Backups `[VERIFIED]`:**
  - `/root/server-backups/sro-mobile-p16-20261230_050322/` (Phase 16 files + Nginx + `manifest.json` + SHA-256 baseline)
  - `/opt/JOBSRO_STAGING/phase17/backups/` (`pre_phase17_sha256.txt`, `iballo_pre_*.json`, `iballo_rollback.mjs`)
  - `/opt/JOBSRO_STAGING/phase17/staging/p17_security_guard.mjs` + tests (not deployed)
