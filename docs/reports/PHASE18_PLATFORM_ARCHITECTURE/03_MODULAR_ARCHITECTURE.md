# Phase 18 — 03. Modular Monolith Architecture

**Date:** 2026-12-30  
**Pattern:** Modular Monolith inside the existing single Node.js process (`sro-mobile`). Zero microservices, zero distributed RPC overhead, zero change to `PROTO=10`.

---

## 1. CORE Layer (`10` Subsystems) `[DESIGN — built on VERIFIED existing files]`

| Subsystem | Responsibility | Public API (Target) | Dependencies | DB Ownership | Protocol Ownership | Failure Handling | Test Requirements |
|---|---|---|---|---|---|---|---|
| **Protocol Gateway** | Parse JSON, validate `schemas.json`, enforce `hizSiniri` rate limits, route to single handler, log unmapped frames | `registerHandler(t, fn, opts)`, `send(ws, t, d)`, `broadcast(zoneId, t, d)` | Config, Logger, EventBus | None | Wire framing, `err`, `kick`, `ping` | Reject invalid JSON/schema with `ERR_VALIDATION`; never throw into loop | Fuzz/schema unit tests, duplicate-route error test |
| **Authentication** | Register, login, session resume, password reset, security questions, GM flag check | `verifyToken(tok)`, `createSession()`, `revokeAccount(JID)` | Repo (`account`/`web`), Security | `TB_User`, `WebAuth`, `WebSession`, `WebSecurity*`, `WebLoginLog` | `/api/v1/auth/*`, WS `auth` | Fail-closed (`401`/`ERR_AUTH`); rate-limit `429` | `test_auth_security.mjs` (15/15) |
| **Session Manager** | Track online `ws` sockets, account/IP session caps, reconnect grace, view culling | `attach(ws)`, `detach(ws)`, `byCharId(id)`, `byAccount(jid)`, `listOnline()` | Auth, Security, EventBus | None (RAM authority) | `world.logout`, `world.logout.cancel` | Idempotent detach + cleanup timers/subs | Multi-session cap + disconnect cleanup tests |
| **Character State** | Authoritative RAM character model, derived stats, progression, dirty-flag persistence | `load(charId)`, `saveProgress(ch)`, `derived(ch)`, `addXp()`, `addSp()` | Repo (`shard`/`web`), Combat, EventBus | `_Char`, `_CharSkill`, `_CharSkillMastery`, `WebCharZone`, `WebCharUi`, `WebCharSettings` | `stats.allocate`, `mastery.raise`, `skill.learn`, `settings.save` | Rollback RAM on SQL error; immediate flush on sensitive ops | `test_p16_db_tx.mjs`, Lv80 stat/SP invariants |
| **World & Movement** | Zone lifecycle, `nav.bin`/`heights.bin`/`move.json` parity, leg interpolation, zone transfers | `sampleGroundY()`, `validatePath()`, `transferZone(ws, dst)`, `isSafeArea(z,x,z)` | Terrain, Nav, Scheduler, Security | `world.json`, `safe-areas.json` (read-only) | `move.click`, `move.stop`, `zone.ready`, `zone.transfer`, `teleport.*`, `return.*` | Snap to last valid coord on anomaly; grant grace on server TP | Water/ice/slope parity test (`move.json` vs `terrain.js`) |
| **Combat Engine** | `10 Hz` simulation tick, melee/skill damage, aggro/threat tables, statuses, death/loot | `stepTick(dt)`, `applyDamage()`, `registerKillHook()`, `getThreatMap(mobId)` | World, Character, EventBus, Inventory | `combat.json`, `mobs.json`, `drops.json`, `skills.json` (read-only) | `target.*`, `combat.*`, `skill.cast`, `buff.cancel`, `loot.pickup`, `respawn.*` | Per-entity try/catch so one mob error cannot stall `10 Hz` loop | Skill kind + cooldown + threat unit tests |
| **Inventory & Economy** | Bag/equip mutations, stack/split/sell/drop, gold cap (`999,999,999,999`), Silk wallet bridge | `applyBagPlan()`, `transferGoldTx()`, `debitSilkAtomic()`, `flushInventory(ch)` | Repo, Tx, EventBus, Security | `_Inventory`, `_Items`, `_AccountJID.Gold`, `WebCharInventory*`, `WebWallet` | `inv.*`, `shop.*`, `item.*`, `stone.*`, `mall.buy`, `premium.buy`, `bank.*` | Explicit `sql.Transaction` or atomic `WHERE balance >= @amt` + immediate flush | Gold-cap, dupe-race, rollback & crash-window tests |
| **Event Bus** | Decoupled in-process pub/sub for cross-module reactions (`player.killed`, `unique.died`, `item.sold`, `char.login`, `char.logout`) | `on(evt, fn, {owner})`, `offOwner(owner)`, `emit(evt, payload)` | Logger | None | None | Isolate subscriber errors (`try/catch` + log) so emitter succeeds | Error-isolation + unsubscribe-on-shutdown tests |
| **Scheduler** | Centralized named interval/cron registry replacing ad-hoc `setInterval` calls | `every(name, ms, fn, {owner})`, `at(name, ts, fn)`, `cancelOwner(owner)` | Logger | Optional persistent job state (`WebJobSchedule` later) | None | Overlap guard (skip/queue if prior run still executing) | Cancel-on-shutdown + overlap-guard tests |
| **Permission System** | Role/capability checks (`player`, `gm`, `supergm`), IP + user + command allowlists | `isGm(user)`, `canRun(user, ip, cmd)`, `assertGm(ws, cmd)` | Auth, Config | `TB_User.sec_*`, `WebGmLog` | `/gm` commands, `/api/v1/admin/*` | Deny-by-default; audit every GM/admin command | Non-GM `403` + IP allowlist tests |

---

## 2. Domain MODULES (`17` Bounded Contexts)

| # | Module | Responsibility | Key API | Dependencies | DB Ownership | Protocol Ownership | Failure / Tests |
|---:|---|---|---|---|---|---|---|
| 1 | **Security** | Cooldowns, flood scoring, move/attack anomaly guards, town-drop/dupe locks, IP/account caps | `checkCooldown`, `checkFlood`, `validateMoveDelta`, `validateEconomyState`, `registerSession` | Config, Logger, EventBus | None (RAM + audit log) | Intercepts gateway/actions | Fail-safe throttle; `test_p17_security_guard.mjs` |
| 2 | **Auto Events** | Trivia, FirstType, ReType, LuckyParty, LuckyStaller text events | `startEvent(type)`, `onChat(ws, text)`, `stopEvent()` | Scheduler, EventBus, Inventory, Bus | `WebEventLog` (new) | Hooks `chat.send`; emits `chat.recv`/`sys.notice` | Idempotent winner lock; reward tx test |
| 3 | **Daily Login** | Streak tracking, claimable daily rewards | `status(charId)`, `claim(charId)` | Character, Chest, Repo | `WebDailyLogin` (new) | Feeds Chest / `sys.notice` | UTC day boundary + double-claim lock test |
| 4 | **Chest Rewards** | Persistent claimable reward mailbox feeding existing `chest_window.gd` | `grantItem(charId, item, src)`, `list()`, `claim()` | Inventory, Tx, Repo | `WebCharChest` (new) | `chest.{list,claim}` → `chest.{claimed,claimedAll}` | Bag-full partial claim + idempotency tx test |
| 5 | **Unique System** | Spawn scheduling, nest reservation, alive timers, kill credit | `timersPayload()`, `forceSpawn(id)` | World, Combat, Scheduler, EventBus | `WebUniqueKill` | `unique.{op,status.open,status.close,goActivity}` | Single-instance nest invariant test |
| 6 | **Unique DPS & History** | Track per-player damage vs uniques, emit top-3 DPS & persist history | `recordHit(mob, src, dmg)`, `history(limit)` | Combat (`EventBus`), Unique, Repo | `WebUniqueDps` / `WebUniqueKill` | Text summary via `sys.notice`; future overlay | Sum-matches-HP + disconnect-safe test |
| 7 | **Market** | Auction / Market v2 listings, search/sort/paging, tax, claim box | `list()`, `sell()`, `buy()`, `cancel()`, `claim()` | Inventory, Tx, Security, Repo | `WebMarketListing`, `WebMarketBox`, `WebAuction*` | `market.*` (`8` ops) + legacy `auction.op` | Atomic escrow rollback + double-buy race test |
| 8 | **Stall** | Player street shops (open/modify/browse/buy/close) | `open()`, `close()`, `buy()` | Inventory, World, Security | RAM (+ optional audit) | `stall.*` (`7` ops) | Concurrent buy mutex + disconnect cleanup |
| 9 | **Trade & Exchange** | P2P item/gold trade + Silk/Gold orderbook | `tradeSession()`, `exchangeOrder()` | Inventory, Tx, Security, Repo | `WebExchangeOrder`, `WebExchangeTrade`, `WebStake` | P2P `trade.*` (`9` ops), `exch.*` (`9` ops) | Gold-cap + double-confirm + restart escrow test |
| 10 | **Job & Caravan** | Trader/Hunter/Thief roles, caravan spawn, cargo buy/deliver/loot | `registerJob()`, `spawnCaravan()`, `deliver()` | World, Inventory, PvP, Repo | `WebCharJob`, `WebCaravan` (new) | `job.*`, `caravan.*`, `cargo.unload`, `trade.*` (run) | Separate route prefix from P2P `trade.*`! |
| 11 | **PvP** | Cape PvP (`red`/`blue`/`yellow`/`gray`), 1v1 duels, PK flags, inspect | `applyCape()`, `startDuel()`, `resolveKill()` | World, Combat, Character, EventBus | RAM (+ optional `WebPvpStats`) | `pvp.cape.*`, `duel.*`, `pvp.attack`, `char.inspect` | `test_p16_compat.mjs` (5/5) + wager escrow |
| 12 | **Arena & CTF** | Scheduled FlagWorld/CTF, Battle Arena, Survival instances | `register()`, `enter()`, `scoreKill()`, `finish()` | Scheduler, World, PvP, Chest | `WebEventReg`, `WebEventScore` (new) | `event.{enter,key,register,revive}` | Single-registration + disconnect cleanup |
| 13 | **Guild & Union** | Guild CRUD, roles, bank, notices, logs, applications, party social | `create()`, `bankTx()`, `invite()`, `assist()` | Inventory, Tx, Character, Repo | `WebGuild*`, `WebFriends`, `WebBlocks`, `WebPartyMatch*` | `guild.*`, `party.*`, `friend.*`, `block.*` | Auto-DDL safe + bank tx + `test_p16_compat.mjs` |
| 14 | **Pets & Loot Filter** | Summon/dismiss/HGP, growth pets, mounts, auto-pickup filter | `summon()`, `hgpTick()`, `filterPickup()` | Inventory, World, Combat | `WebCharPet`, `WebCharGrowthPet` | `pet.*`, `gpet.*`, `mount.*` | 10s save debounce; revive grass & HGP test |
| 15 | **Ranking** | Cached top-50 leaderboards (`player`, `rich`, `guild`, `unique`, `pvp`) | `getBoard(type)` | Repo, Scheduler/Cache | Read-only views over `_Char`/`WebGuild`/`WebUniqueKill` | `rank.list` | Zero-PII + 30s TTL cache test |
| 16 | **Custom Titles** | Unlockable/switchable titles & name colors | `grantTitle()`, `setActive()` | Character, Repo | `WebCharTitle` (new) | Future `title.*` (Godot change) | Ownership check + escape test |
| 17 | **GM & Administration** | Web admin API, `/gm` chat commands, bug/feature panels, audit log | `execGm()`, `handleAdminReq()` | Permission, Repo, EventBus | `WebGmLog`, `WebBugReport`, `WebFeatureRequest` | `/api/v1/admin/*`, `/gm *` | Strict RBAC + audit row per mutation |

---

## 3. INFRASTRUCTURE Layer (`8` Subsystems)

1. **SQL Repositories:** Domain-scoped parameterized query modules wrapping `shard`/`account`/`web` pools (ban raw SQL outside repositories).
2. **Database Transactions:** Single `withTransaction(pool, fn)` helper enforcing `begin`/`commit`/`rollback` + retry on deadlock `1205`.
3. **Configuration:** Schema-validated loader for `config.json`, `game-config.json`, `sunucu-ayarlari.json` (never logs secrets; hot-reload safe for allowlisted keys).
4. **Logging:** Structured JSON/text logger with automatic secret/token/email redaction (reusing `client_endpoints.js` `redactSensitiveText`).
5. **Monitoring:** Live metrics snapshot (online players, tick duration p50/p95, DB pool latency, WS frame rate per `rateClass`, unmapped count, error count) + `/api/v1/public/health`.
6. **Backups:** Automated pre-migration JSON/SQL row export helper + SHA-256 ledger writer.
7. **Health Checks:** Aggregator calling every registered module's `healthCheck()` (`ok` / `degraded` / `down`).
8. **Migrations:** Forward-only numbered additive SQL scripts (`migrations/001_*.sql`) recorded in `dbo.WebSchemaVersion` with paired rollback notes (never broad destructive DDL).
