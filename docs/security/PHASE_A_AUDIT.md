# ELSAIDY GUARD — Phase A Read-Only Security Audit & Implementation Plan

**Date:** `2026-12-30`  
**Mode:** `100% READ-ONLY` — Zero production files, DB rows, APKs, PCKs, Nginx configs, or Git repos modified.  
**Reference Scope:** STFilter 2.6.5 used strictly as a feature-research reference (zero code, binaries, algorithms, offsets, hooks, or Joymax opcodes copied).  
**Preserved Architecture:** `Godot 4.7.2 ARM64` → `JSON over WSS (PROTO=10)` → `Node.js 1.0.0-son (10 Hz world loop)` → `SQL Server 2022`.  
**Live Sync Check:** `diff -rq server server` (excluding `node_modules`, `config.json`, `accounts.json`, `*.bak*`, `loglar`) returned **0 differences** (byte-identical to `Elsaidysro-server@55ae81c`).

---

## 1. Existing Security Baseline (Verified in Source)

### 1.1 Existing P17 Security Guard (Staged — NOT deployed to production)
- Files:
  - `staging/phase17/p17_security_guard.mjs` (`170L`, mirrored in `Elsaidysro-server/staging/phase17/`)
  - `staging/phase17/test_p17_security_guard.mjs` (`69L`, passes in CI)
- Existing functions in `createP17SecurityGuard()`:
  - `checkCooldown(charId, action)` — action cooldown map (`stallOpen`, `exchangeReq`, `globalChat`, `guildReq`, `unionReq`, `zerk`, `reverseScroll`, `logoutCancel`, `attackMinMs`, `skillMinMs`)
  - `checkFlood(sessionKey)` — sliding window (`windowMs=5000`, `softMax=45`, `hardMax=120`)
  - `grantTeleportGrace(charId, x, z, durationMs)` + `validateMoveDelta(charId, x, z, maxSpeedU, tolerance, slackU)`
  - `validateEconomyState(ch, action, { inTown, allowTownDrop })` — checks `dead`, `inTown`, `ticaretAktif`, `tezgahAcik`
  - `registerSession(sessionId, accountKey, ip)` / `releaseSession(...)` — account/IP caps (`maxSessionsPerAccount=1`, `maxSessionsPerIp=4`)
  - `sanitizeText(s, maxLen)` — strips ASCII control characters
- **CRITICAL AUDIT FINDING ON P17:**
  1. **Movement mismatch:** `validateMoveDelta(charId, x, z)` assumes the client sends its *current* `(x, z)` coordinates. In `server.js:3150-3260`, `move.click` actually sends a **destination** `(x, z)` and the server moves `ws.char` step-by-step via `bacakKur()` / `bacakIlerlet()` (`bacak.js`). Therefore, P17's `validateMoveDelta` **must be refactored** into `MovementGuard` to validate server-owned `bacak` invariants + click destination bounds/spam rather than treating destination clicks as teleport deltas!
  2. **Unwired:** P17 is isolated in staging; zero runtime calls exist in `server.js` or `sistem_*.js`.
  3. **Missing capabilities:** No structured event logger / correlation IDs / risk scoring, no replay/duplicate protection, no incoming `schemas.json` field validation, no admin inspection API, no monitoring-only vs active mode toggle, no `ws`-bound cleanup, and `pruneOld()` uses insertion-order eviction instead of TTL cleanup.
- **Decision:** **Extend & refactor P17 into `ELSAIDY GUARD`** inside `server/guard/` (retaining P17 compatibility export/tests until migrated) — do **not** create a duplicate competing security layer.

### 1.2 WebSocket Server, Protocol & Message Handlers
- **Server instantiation (`server.js:2097`):** `new WebSocketServer({ server, path: '/ws' })`
  - **Gap (HIGH):** No `maxPayload` set (defaults to `100 MiB` in `ws`!).
  - **Gap (MEDIUM):** No `verifyClient`/Origin check, no per-IP concurrent WS connection cap, no pre-auth idle timeout, and `wss.on('connection', (ws) => ...)` (`server.js:3035`) does **not** capture `req` (so client IP via `extractClientIp(req)` is lost on WS!).
- **Message loop (`server.js:3042-3407`):**
  - Parses JSON safely (`try/catch`), rejects non-object / array envelopes (`server.js:3051`), requires `typeof t === 'string'` (`server.js:3053`).
  - **Gap (MEDIUM):** `server.js:3054` sets `d = (msg.d !== null && typeof msg.d === 'object') ? msg.d : {}` — accepts **Arrays** (`Array.isArray(msg.d)` not rejected!) and does **not** validate `q` type/range or `d` field types/ranges/lengths against `data/schemas.json`.
  - **Gap (HIGH):** `data/schemas.json` (`196` messages, `102` C2S messages with `rateClass` across `13` classes) is loaded **only** for `ERR_KODLARI`/`ERR_ANAHTARLARI`/`BILDIRIM_ANAHTARLARI`/`KICK_SEBEPLERI`/`RATE_CLASS` — zero runtime incoming C2S schema validation!
  - **Gap (HIGH):** `30` custom/additive live message types are **not** in `schemas.json` or `RATE_CLASS`, so `hizKapisi()` returns `'gec'` immediately for all of them:
    - `sistem_pvp.js`: `pvp.cape`, `pvp.cape.state`, `pvp.cape.on`, `pvp.cape.off`, `pvp.cape.revive`, `duel.request`, `duel.respond`, `duel.cancel`, `char.inspect`, `pvp.attack`
    - `sistem_p16_compat.js`: `friend.list`, `friend.add`, `friend.remove`, `block.list`, `block.add`, `block.remove`, `party.resync`, `party.assist`, `unique.status.open`, `unique.status.close`, `rank.list`, `settings.save`, `view.players`, `world.logout.cancel`, `client.diag`, `world.ready`
    - `sistem_envanter.js`: `inv.autostack`, `inv.sell`, `inv.drop`
    - `sistem_dukkan.js`: `shop.info`
  - **Gap (MEDIUM):** Pre-auth sockets sending non-`auth` messages hit `if (!ws.isAuthed) return;` (`server.js:3104`) silently forever without idle timeout or max invalid-frame close.
  - **Dispatch order (`server.js:3107-3406`):**
    1. `PVP.handleMessage(ws, t, d)` (`sistem_pvp.js`) — intercepts PvP attacks/skills **before** `LOOP` & `sistem_beceri`!
    2. `LOOP.mesaj(ws, t, d, q)` (`gameloop.js`) — `target.set`, `target.clear`, `combat.attack`, `combat.stop`, `loot.pickup`, `respawn.request`.
    3. `sistemlereDagit(ws, t, d, q)` (`20` `sistem_*.js` modules in `SISTEM_ADLARI`, `server.js:2463-2493`).
    4. `server.js` `switch (t)` — `ping`, `zone.ready`, `move.click`, `move.stop`, `chat.send` (incl. `/gm`), `world.logout`.

### 1.3 Authentication & Session Lifecycle
- **REST Auth (`routes_auth.js`, `1674L`):**
  - Strong existing controls: `extractClientIp(httpReq)` trusting `cf-connecting-ip`/`x-real-ip` only from loopback/Cloudflare (`L127`); sliding-window `createAuthRateLimiter` (`login`: 60/15m IP, 8/15m IP+acct; `register`: 5/1h IP, 3/1h IP+acct; `forgotQuestion`: 15/15m IP, 5/15m IP+acct; `forgotReset`: 10/15m IP, 5/15m IP+acct, 5/1h acct cross-IP); `MIN_PASSWORD_LEN = 8`; `scrypt` + vSRO MD5 migration; `authOfTaze()` checks `TB_User.Status` and refreshes `isGm`; `WebLoginLog` audit rows; `adminHesapGuncelle()` revokes WS + REST tokens + `WebSession` on lock/password reset.
  - **Gap (MEDIUM):** `POST /api/v1/auth/session` (`server.js:1219`) does **not** pass `req` or apply rate limiting.
  - **Gap (LOW-MED):** `POST /api/v1/characters/:id/enter` (`server.js:1383`) has no rate limit and `tickets` map has no hard max-entry cap (only expired sweep on `/enter`).
  - **Gap (MEDIUM):** `readBody(req)` is called **without `res`** across `server.js:1213-1378` (oversized `>4MB` requests destroy the socket without returning HTTP 413).
  - **Gap (LOW-MED):** `deviceKey` and `device` sent by Godot (`net.gd:133, 144`) are ignored on the server today (useful solely as soft diagnostic/correlation metadata).
- **WS Auth & Resume (`server.js:2928-2965, 3068-3102`):**
  - `tickets`: 60s TTL, single-use deleted on WS auth (`L3094`).
  - `resumeJetonlari`: `linkdeadGraceMs` (`15_000ms`), single-use deleted on resume (`L3079`), invalidated on `kickAt()` (`L2322`).
  - **Gap (MEDIUM):** `resumeJetonlari` has no periodic expired-entry sweep, no max-size cap, and no soft IP-change telemetry.
  - **Gap (LOW-MED):** `d.proto !== undefined && d.proto !== CFG.world.proto` (`L3088`) permits omitting `d.proto`. Confirmed in `net.gd:694` that Godot **always** sends `a["proto"] = PROTO` (`10`) on both ticket and resume auth, so we can safely log/flag missing `proto` in monitoring mode before enforcing!
  - **Kick reason contract:** Valid `KICK_SEBEPLERI` (`schemas.json`): `login_elsewhere`, `slow_link`, `rate_limit`, `shutdown`, `gm`, `char_deleted`, `save_failed`. Note Godot `net.gd:1824` references `"device_limit"` which is **not** in `schemas.json` — **ELSAIDY GUARD must only emit valid `KICK_SEBEPLERI`**.

### 1.4 Movement, Combat, Skills, Inventory & Economy
- **Movement (`server.js:3150-3273`, `bacak.js`, `nav.js`, `terrain.js`):**
  - **Strong baseline:** Client never dictates its current `(x, z, y)`. Server checks `dead`, `Number.isFinite(hamX/hamZ)`, `mesguliyetKilidi` (`tezgahAcik`), `beceri.hareketKilidi` (CC/wall/knockdown), clamps to `boundsU` (`+0.5`), resolves nav/colliders via `bacakKur()`, uses `oyuncuHizi(ws)` (mount + speed buff).
  - **Gaps:** No active `move` rate limit (`hizSiniri` observe-only), no coordinate magnitude/range sanity check before clamping, `move.stop` lacks spam throttling / `mesguliyetKilidi` check, no server-side movement invariant monitor (`bacak` displacement vs `oyuncuHizi(ws)` + `teleport` grace marker), no `world.logout` vs `move` race guard.
- **PVE Combat (`gameloop.js`, `combat.js`):**
  - Server-authoritative damage (`combat.hasarCekirdegi`), `safeUntil` spawn protection, `ws.binek` mount block, profession tool block, `dead` check, `target.kind === 'monster'` check, `donusteMi` (returning mob) block, `pickupRangeU = 3`, `lootOwnerLockMs = 15000`, gold cap check (`999,999,999,999`).
  - **Gaps:** No active `combat` rate limit; verify per-swing abuse / repeated `combat.attack` + `loot.pickup` flooding under monitoring; `mesguliyetKilidi` covers `tezgahAcik` but not `ticaretAktif`.
- **Skills (`sistem_beceri.js`, `3324L`):**
  - Server checks `knownSkills`, weapon/mastery, `rangeU + rangeAddU`, target validity, damage via `combat.hasarCekirdegi`.
  - **Gaps:** `skill.cast` relies on observe-only rate limiter; need unified `SkillGuard` telemetry/auditing for cooldown bypass attempts, unknown skill spam, invalid `targetId`/`stage`, and duplicate `q` bursts.
- **PvP (`sistem_pvp.js`, `398L`) — HIGH PRIORITY GAPS:**
  - `executePvpHit()` (`L126-201`) **bypasses `combat.js` and `sistem_beceri.js` completely**:
    - Uses hardcoded formula (`aAtk`, `dDef`, `skillMult = 1.45` even for an arbitrary fabricated `skillId`!).
    - Does **not** verify that attacker owns the skill, has mana, or that the skill's real cooldown has elapsed (`lastSwingMs` uses flat `450ms` skill / `750ms` melee).
    - Does **not** check `safeUntil` spawn protection or `tezgahAcik` / `ticaretAktif` busy locks.
  - `pvp.cape.on/off` (`L255-272`) has **no cooldown** (instant cape toggle mid-fight!) and `pvp.cape.revive` (`L273-300`) grants free `'here'` revive at 30% HP/MP with zero scroll/cost/cooldown validation.
  - `duel.request` (`L301-319`) has no request cooldown or stale `pendingDuels` sweep.
  - `char.inspect` (`L352-370`) has no rate limit and leaks full `equip` of any player in the zone regardless of distance.
- **Inventory & Economy:**
  - Static capability scan of live modules:
    - `sistem_banka-depo.js`: `tx=1, lock=1, int=1, neg=1, range=1, cd=1, dead=0`
    - `sistem_stat-ustalik.js`: `tx=1, lock=1, int=1, neg=1, range=0, cd=1, dead=0`
    - `sistem_ticaret.js`: `tx=0, lock=1, int=1, neg=1, range=1, cd=1, dead=1`
    - `sistem_tezgah.js`: `tx=0, lock=1, int=1, neg=1, range=1, cd=1, dead=1`
    - `sistem_borsa.js`: `tx=0, lock=1, int=1, neg=1, range=1, cd=0, dead=0`
    - `sistem_dukkan.js`: `tx=0, lock=1, int=1, neg=1, range=1, cd=0, dead=1`
    - `sistem_envanter.js`: `tx=0, lock=1, int=1, neg=1, range=0, cd=1, dead=1`
    - `sistem_donus-isinlanma.js`: `tx=0, lock=1, int=1, neg=1, range=1, cd=1, dead=1`
  - **Specific verified gaps:**
    - `sistem_envanter.js` `hizliSat()` (`inv.sell`) checks `ws.tezgahAcik`, **not** active trade state (`ticaretAktif`)! Same check needed across `inv.drop`, `inv.move`, `inv.destroy`, `inv.split`, `inv.autostack`.
    - `sistem_ticaret.js`, `sistem_tezgah.js`, `sistem_borsa.js`, `sistem_dukkan.js`, `sistem_envanter.js` lack unified idempotency/replay guards on critical transactions (`stall.buy`, `trade.confirm`, `shop.buy`, `shop.sell`, `exch.place`, `exch.withdrawGold`, `bank.depositGold`/`withdrawGold`, `inv.sell`, `inv.drop`, `inv.destroy`, `mall.buy`).
    - `sistem_p16_compat.js` **DoS / memory leak gaps:**
      - `rank.list` (`L214, L262`): caches arbitrary `d?.type` values in `rankCache` Map with **no whitelist or cap** (memory exhaustion via random `type` strings!).
      - `settings.save` (`L266-280`): writes up to `65 KB` JSON directly to SQL `WebCharSettings` on every packet with **no rate limit or cooldown**.
      - `client.diag` (`L354-356`): logs on every packet with **no rate limit**.
    - Town-drop policy (`safe-areas.json`) not enforced on `inv.drop`.

### 1.5 Rate Limits, Logs, DB Tables & Admin Endpoints
- **WS Rate Limiter (`server.js:2327-2397`):**
  - **Currently observe-only:** `data/sunucu-ayarlari.json` contains NO `hizSiniri` block, so `HIZ_VARSAYILAN` (`gozlem: true, pencereMs: 10000, siniflar: {}`) applies.
  - **Real observed production peak traffic (`sunucu-*.log`):**
    - `move`: `12 / 10s`
    - `ping`: `6 / 10s`
    - `combat`: `3 / 10s`
    - `progression`: `2 / 10s`
    - `misc`: `1 / 10s`
    - `exchange`: `1 / 10s`
    - `auth`: `1 / 10s`
  - Real unmapped client frames observed in live logs: `loadout.get`, `event.list`, `market.mine`, `market.list`, `market.balance` (must NOT be punished as attacks — log at `INFO`/debug only!).
- **Nginx (`<nginx-site-config>`):** `location /ws` has `proxy_read_timeout 3600s`, **no** `limit_req` / `limit_conn`, `client_max_body_size 50m`.
- **Logs & Storage:**
  - Server logs: `loglar/sunucu-*.log` (text, per-PID)
  - Crash reports: `loglar/client-crashes.jsonl` (`0600`, sanitized, bounded 10 MB x 4 via `client_endpoints.js`)
  - SQL Audit tables (`SRO_WEB_GAME`): `dbo.WebLoginLog`, `dbo.WebGmLog` (written via `admin_kutuk.js`), `dbo.WebAuth`, `dbo.WebSecurity`, `dbo.WebSession`, `dbo.WebWallet`, `dbo.WebExchangeOrder/Trade`, `dbo.WebStake`, `dbo.WebCharSettings`, `dbo.WebFriends`, `dbo.WebBlocks`, `dbo.WebBugReport`, `dbo.WebFeatureRequest`, etc.
  - **No dedicated security event / risk history / sanction table exists yet** (e.g., `dbo.WebSecurityEvent`, `dbo.WebSecuritySanction` — additive only, never altering `SRO_VT_ACCOUNT`/`SRO_VT_SHARD` schemas!).
- **Admin API (`server.js:1240-1370`, `admin.js`, `admin_kutuk.js`, `gm.js`):**
  - Protected by `AUTH.authOfTaze(req)` + live `AUTH.gmTazele(acc.JID)` (`TB_User.sec_primary=1 && sec_content=1`).
  - Writes logged to `WebGmLog` via `KUTUK.panel(acc, uc, govde, r?.code)` (masks passwords).
  - Existing routes: `ayarlar`, `durum`, `hesaplar`, `karakterler`, `hesap` (GM/lock/pw reset + kicks live WS & drops tokens/`WebSession`), `duyuru`, `duyuru-secenekleri`, `karakter`, `esya`, `mall`, `bildirimler*`, `sifirla`, `gm-komutlari`, `kutuk`.
  - **Gaps:** No admin endpoint rate limit, no optional IP/JID allowlist (defense-in-depth), no `security/*` endpoints yet for viewing events, risk scores, rejected packets, rate-limit hits, sanction history, false-positive review/reversal, or guard module toggles.

### 1.6 Existing Tests & Deployment / Rollback Baseline
- **Existing tests (all passing in CI & local):**
  - `server/test_client_endpoints.mjs` (health, channels, crash validation/redaction/rate-limit, mall)
  - `server/test_auth_security.mjs` (15/15: IP spoofing, login/register/forgot rate limits, cross-IP reset limit, password length)
  - `staging/phase17/test_p17_security_guard.mjs` (cooldowns, flood, move delta, economy locks, session caps, sanitizeText)
  - `server/test_p16_compat.mjs`, `server/test_p16_db_tx.mjs` (require live staging SQL)
- **Existing backups & rollback:** `<backup-dir>/sro-mobile-p{11,12,16}-*` (manual directory backups before PM2 restart), PM2 service `sro-mobile`.

### 1.7 Godot 4.7.2 Android Client Findings (Phase E Preview)
- `Elsaidysro-android/scripts/net.gd`:
  - Sends `proto: 10`, `version`, `client: "godot"`, `build`, `caps` on WS `auth` (`L694`, including resume!).
  - Sends `deviceKey` (`SHA-256("jobsro|" + raw)` via `p333_device_key()`, `L1799`) and `device` (`{id, kind, emu, model, os}` via `p_device()`, `L1990`) on `/api/v1/auth/login` and `/api/v1/auth/session`.
  - Already emits `client.diag` on reconnect (`p_diag_snap`/`p_diag_send`, `L2032-2049`) with `closeCode`, `sinceRxMs`, `maxFrameMs`, `framesOver500`, `foreground`, `bb`.
  - **Compatibility note:** `p_dev_emu` checks Android `getprop` (`ro.kernel.qemu`, `goldfish`, etc.) and `p335_limit` checks `"device_limit"` kick reason (absent from server `KICK_SEBEPLERI`). **Per Phase E rules:** never block or punish Samsung A16 or any device solely on `emu`, `root`, `model`, network drops, or a single client-side diagnostic!

---

## 2. STFilter 2.6.5 Feature Compatibility Matrix

*(Research reference only — zero code, binaries, offsets, hooks, or Joymax opcodes copied.)*

| STFilter Concept | STFilter Source (Reference Only) | Actual ELSAIDY Files / Functions | Category | Implementation Note |
| :--- | :--- | :--- | :--- | :--- |
| **Packet Flood Limiter (PP/S, BP/S)** | `AgentModule.cs`, `GatewayModule.cs` (`FLOOD_LIST_*`) | `server.js:2327` `hizKapisi`, `data/sunucu-ayarlari.json`, `p17_security_guard.mjs` `checkFlood` | **Compatible & implementable** | Upgrade `hizKapisi` via `RateLimitGuard` (monitoring → soft `ERR_RATE` → hard `kick(rate_limit)`) + add byte/frame cap `maxPayload` + cover all 30 custom message types. |
| **Opcode / Packet Whitelist** | `AgentModule.cs` (malicious opcode / AI whitelist) | `protocol.js`, `data/schemas.json`, `server.js:3042-3066, 3400` | **Compatible & implementable** | Build `PacketValidator` using `data/schemas.json` + explicit schemas for 30 live custom messages (non-blocking log for known unmapped `v8` UI calls like `market.*`, `event.list`, `loadout.get`). |
| **Action Cooldown Delays** | `AgentModule.cs`, `Settings.cs` (`STALL_DELAY`, `EXCHANGE_REQ_DELAY`, `GLOBAL_CHAT_DELAY`, `ZERK_DELAY`, `REVERSE_SCROLL_DELAY`, `EXIT_DELAY`) | `p17_security_guard.mjs` `checkCooldown`, `sistem_tezgah.js`, `sistem_ticaret.js`, `sistem_pvp.js`, `sistem_donus-isinlanma.js` | **Compatible & implementable** | Centralize cooldowns in `RateLimitGuard` + add missing `pvp.cape` switch, `duel.request`, `settings.save`, `client.diag`, `rank.list`, `char.inspect` cooldowns. |
| **Town Drop Disable & Trade/Stall Mutex** | `AgentModule.cs`, `Settings.cs` (`DISABLE_ITEM_OR_GOLD_DROP_INTOWN`) | `data/safe-areas.json`, `sistem_envanter.js` (`hizliSat`, `yereBirak`), `sistem_ticaret.js`, `sistem_tezgah.js`, `p17_security_guard.mjs` `validateEconomyState` | **Compatible & implementable** | Enforce configurable town-drop rule and cross-module busy locks (`ticaretAktif` + `tezgahAcik` + `dead`) across `InventoryGuard` and `EconomyGuard`. |
| **GM Command Privilege Whitelist** | `GMPrivileges.cs`, `Privileged_GMs.ini` | `gm.js` `isGm`, `routes_auth.js` `gmTazele`, `server.js:1240`, `admin_kutuk.js` | **Compatible & implementable** | Add optional per-JID / per-IP / per-endpoint policy in `SessionGuard` / `AdminSecurityAPI` + keep `WebGmLog` audit trail. |
| **SQL Injection Sanitizer (`INJECTION_PREFIX`)** | `AgentModule.cs`, `Queries.cs` | `routes_auth.js`, `sistem_*.js` (`mssql` `.input()`), `p17_security_guard.mjs` `sanitizeText` | **Compatible & implementable (already superseded)** | Keep parameterized SQL everywhere (never copy blacklist-only SQLi defense); reuse `sanitizeText` strictly for control-char stripping & log safety. |
| **Authoritative Movement / Speed Check** | *Absent in STFilter* (`AgentModule.cs:5718` only blocks FW pet; delegated to `SR_GameServer.exe`) | `server.js:3150-3273`, `bacak.js`, `nav.js`, `terrain.js`, `p17_security_guard.mjs` `validateMoveDelta` | **Requires redesign for Android/Godot/Node.js** | Redesign `MovementGuard` for server-owned `bacak` movement (destination sanity, click-spam, per-tick displacement invariant vs `oyuncuHizi(ws)`, teleport grace). |
| **Authoritative Combat / Skill / PvP Checks** | *Absent in STFilter* (`AgentModule.cs:1494` only Drunk block) | `gameloop.js`, `combat.js`, `sistem_beceri.js`, `sistem_pvp.js:126-201` | **Requires redesign for Android/Godot/Node.js** | Build `CombatGuard` & `SkillGuard`: monitor PVE cadence/range/target and **close `sistem_pvp.js` bypass** (skill ownership, mana, real CD, `safeUntil`, busy locks, cape CD). |
| **HWID Multi-Client Limit** | `HardwareID.cs`, `hwidmgr.cpp` (Windows WMI MD5) | `p17_security_guard.mjs` `registerSession`, `net.gd:1799` `p333_device_key` | **Requires redesign for Android/Godot/Node.js** | WMI is impossible on Android 10+. Use `SessionGuard` account/IP soft caps + optional `deviceKey` correlation (CGNAT/mobile-safe thresholds; never auto-ban!). |
| **AntiPhBot Challenge (`0x5117`)** | `AgentModule.cs:8218` + `sro_devkit` | `scripts/net.gd` (no responder yet) | **Requires redesign for Android/Godot/Node.js** | Needs clean `PROTO=10` challenge/response design in Godot (deferred until server-side guards are soak-tested). |
| **Character Lock / PIN (`LOCK_SYSTEM`)** | `AgentModule.cs:1305` (`0x70B4`) | None yet | **Requires redesign for Android/Godot/Node.js** | Needs additive `WebCharLock` table + Godot PIN modal (future phase, separate from core anti-cheat). |
| **Replay / Idempotency Protection** | Partial ad-hoc state flags in `SR_GameServer` | `server.js` `q` seq field, `tickets`/`resumeJetonlari`, `sistem_ticaret/tezgah/borsa/envanter` | **Requires redesign for Android/Godot/Node.js** | Build `ReplayProtection` keyed by `(sessionId, charId, action, q/nonce/payloadHash)` with short TTL window for critical mutations while tolerating normal mobile retries. |
| **Risk Scoring & Behavior Anomaly Monitor** | *Absent in STFilter* | `client_endpoints.js`, `sistem_p16_compat.js` `client.diag`, `server.js` logs | **Requires redesign for Android/Godot/Node.js** | Build `BehaviorMonitor` + `SecurityEventLogger` (`INFO`/`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`, correlation IDs, decay, false-positive override, admin review before permanent ban). |
| **Windows Firewall IP Blocking (`INetFwPolicy2`)** | `FIREWALL LIBRARY/*.cs` | Linux VPS + Cloudflare + Nginx (`<nginx-site-config>`) | **Not applicable** | Windows COM API cannot run on Ubuntu; handle edge throttling via Cloudflare/Nginx/app-level guards. |
| **x86 Static Patches / Detours / Minidumps** | `GameServer/StaticPatches.cpp`, `detours.lib`, `Debug.ini` | Node.js server (no `SR_GameServer.exe`) | **Not applicable** | Memory offsets and crash dumps for Windows `SR_GameServer.exe` do not apply. |
| **`sro_devkit` MinHook / DX9 / Discord SDK** | `DevKit_DLL.dll`, `sro_client.exe` | Godot `4.7.2` ARM64 Android | **Not applicable** | Desktop DX9/Win32 hooks do not apply to Godot Android. |
| **vSRO 1.188 Binary Packet Exploit Signatures** (`0x70A7`, Shard#12, Avatar blue, etc.) | `AgentModule.cs:564,644,1096,1367,5998` | `PROTO=10` JSON server (`protocol.js`, `sistem_stat-ustalik.js`, `sistem_envanter.js`) | **Not applicable** | Joymax binary struct bugs do not exist on JSON `PROTO=10` (equivalent invariants enforced semantically). |
| **Root/Emulator/Client Attestation** | `HardwareID.cs` / `sro_devkit` | `net.gd:1950-2007` `p_device()` | **Requires further research or licensing approval** | Hardware-backed Play Integrity API requires Google Cloud setup/TOS review; never treat `emu`/root/model alone as cheating. |
| **STFilter Source Code / Binaries / DB Scripts** | `<local-stfilter-audit-archive>` | N/A | **Requires further research or licensing approval** | No formal OSS license on `SR_Proxy`/informal license on `sro_devkit`; **strictly prohibited from copying**. |

---

## 3. ELSAIDY GUARD Architecture Blueprint (14 Modules — Extending P17)

Directory convention: `server/guard/` (mirrored in `Elsaidysro-server/server/guard/`), zero duplicate layers — `staging/phase17/p17_security_guard.mjs` concepts fold directly into `GuardCore` + `RateLimitGuard` + `SessionGuard` + `MovementGuard` + `EconomyGuard`.

| Module | File | Responsibility | Key Exports / Hooks |
| :--- | :--- | :--- | :--- |
| 1. `GuardCore` | `server/guard/guard_core.js` | Central facade, config loader (`guard-config.json` / `sunucu-ayarlari.json`), mode (`monitor` \| `soft` \| `enforce`), correlation ID generator, severity enums (`INFO`..`CRITICAL`), safe fail-open wrapper, kill-switch | `createElsaidyGuard(opts)`, `getStatus()`, `setMode()`, `evaluate()` |
| 2. `NetworkGuard` | `server/guard/network_guard.js` | WS handshake IP extraction (`extractClientIp(req)`), Origin check (optional soft log), `maxPayload` policy (`64 KB`), per-IP WS connection cap, pre-auth idle timer & unauth-frame cap, WSS/TLS enforcement check | `onUpgradeCheck(req)`, `onConnect(ws, req)`, `onDisconnect(ws)` |
| 3. `PacketValidator` | `server/guard/packet_validator.js` | Validates incoming `{ t, d, q }` envelope (rejects array `d`, validates `q`), validates the `102` `schemas.json` C2S definitions + explicit schemas for the `30` live custom messages, separates known-unmapped `v8` UI calls from unknown fuzzing, enforces payload byte/depth/string limits | `validateFrame(ws, rawBytes, msg)` |
| 4. `RateLimitGuard` | `server/guard/rate_limit_guard.js` | Unifies `hizKapisi()` (`server.js:2362`), P17 `checkFlood`/`checkCooldown`, and the `30` unclassed custom handlers (`pvp`, `duel`, `social`, `rank`, `settings`, `diag`, `inv`, `shop`) + per-IP REST limit helper for `/auth/session`, `/enter`, and `/admin/*` | `checkWsRate(ws, t)`, `checkCooldown(charId, action)`, `checkHttpRate(key, rule)` |
| 5. `ReplayProtection` | `server/guard/replay_protection.js` | Bounded TTL dedupe cache for critical mutations (`trade.confirm`, `stall.buy`, `shop.buy/sell`, `inv.sell/drop/destroy`, `exch.place/withdrawGold`, `bank.*`, `mall.buy`, `pvp.cape.revive`, `auth` ticket/resume reuse telemetry) using `(charId, t, qOrFingerprint)` | `checkAndMark(ws, t, d, q)`, `clearSession(sid)` |
| 6. `SessionGuard` | `server/guard/session_guard.js` | Replaces WMI HWID with Android/CGNAT-safe account/IP caps, ticket/resume map pruning + max caps, soft `deviceKey` correlation, missing-`proto` tracking, admin IP/JID allowlist (optional), kick/temp-restriction state manager (valid `KICK_SEBEPLERI` only; permanent ban requires admin review!) | `registerWsSession()`, `releaseWsSession()`, `checkAdminPolicy()`, `checkSanction()` |
| 7. `MovementGuard` | `server/guard/movement_guard.js` | Server-owned `bacak` movement guard: destination sanity (`Number.isFinite`, max coord magnitude), click-spam guard, `move.stop` throttle, `bacak` velocity invariant audit vs `oyuncuHizi(ws)`, teleport grace registration for `bolgeGecisi`/`teleport`/`return`/`respawn` | `validateMoveClick()`, `validateMoveStop()`, `auditTickDisplacement()`, `grantTeleportGrace()` |
| 8. `CombatGuard` | `server/guard/combat_guard.js` | PVE & PvP attack cadence, target validity, range checks, `safeUntil` enforcement, busy-lock enforcement, kill/damage anomaly monitoring; closes `sistem_pvp.js` gaps (real `safeUntil`, busy lock, cape-switch cooldown, duel request cooldown, `char.inspect` distance/rate) | `validateAttack()`, `validateLootPickup()`, `validatePvpAction()`, `recordDamage()` |
| 9. `SkillGuard` | `server/guard/skill_guard.js` | Validates skill ownership (`knownSkills`), mana, weapon/mastery, real cooldown & stage bounds on both PVE (`sistem_beceri.js`) and PvP (`sistem_pvp.js`, closing fake `skillId` / 450ms bypass) | `validateSkillCast(ws, d, mode)` |
| 10. `InventoryGuard` | `server/guard/inventory_guard.js` | Slot bounds, integer/qty/itemId consistency, `dead` + cross-module busy locks (`ticaretAktif` + `tezgahAcik`) on `inv.{move,use,split,destroy,autostack,sell,drop}`, configurable town-drop rule using `data/safe-areas.json` | `validateInvAction(ws, action, d, ctx)` |
| 11. `EconomyGuard` | `server/guard/economy_guard.js` | Validates gold/qty integer bounds (`0 <= g <= 999_999_999_999`), active trade/stall/bank/exchange/shop mutual exclusion, in-flight mutex per char for async SQL ops, unusual gold velocity / zero-cost transfer anomaly alerts, optional SQL tx hardening plan | `acquireTxLock(charId, kind)`, `validateGoldDelta()`, `validateEconomyAction()` |
| 12. `BehaviorMonitor` | `server/guard/behavior_monitor.js` | Sliding-window weighted risk score per account/char/session with time decay, thresholds mapped to `INFO`/`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`, multi-signal requirement (never bans on a single signal!), false-positive whitelist/exemptions, automatic action recommendation (`log` → `reject` → `throttle` → `kick` → `temp_restrict` → `admin_review`) | `recordSignal(evt)`, `getRiskSnapshot(key)`, `decay()` |
| 13. `SecurityEventLogger` | `server/guard/security_event_logger.js` | Bounded async JSONL writer (`loglar/security-events.jsonl`, `0600`, rotation 10 MB x 4, secret/password/token/email redaction reusing `redactSensitiveText`), in-memory ring buffer for live Admin API, optional additive SQL sink (`dbo.WebSecurityEvent` + `dbo.WebSecuritySanction` in `SRO_WEB_GAME`) | `emit(event)`, `queryRecent()`, `flush()` |
| 14. `AdminSecurityAPI` | `server/guard/admin_security_api.js` | Mounts read/review routes under `/api/v1/admin/security/*` behind existing `AUTH.authOfTaze` + `AUTH.gmTazele` + `KUTUK.panel`: `status`, `events`, `risk`, `sessions`, `sanctions`, `false-positive` review/reversal, `config` toggle (monitor/soft/enforce) | `handleAdminSecurity(req, res, p, url, acc, ctx)` |

---

## 4. Phased Implementation Plan (Safe, Reversible, Monitoring-First)

1. **Phase B — Guard Foundation & Observability (`monitor` mode default):**
   - Build `GuardCore`, `SecurityEventLogger`, `BehaviorMonitor`, `AdminSecurityAPI` (read-only + mode toggle + false-positive review) + additive SQL migration script (`09_elsaidy_guard_semasi.sql` — optional, works in-memory/JSONL when SQL disabled!).
   - Zero packet rejection or player kicks in Phase B.
2. **Phase C1 — Edge, Protocol & Session Guards (`monitor` → `soft`):**
   - Add `NetworkGuard` (`maxPayload: 65536`, `req` IP capture, pre-auth idle timeout, per-IP WS cap), `PacketValidator` (`schemas.json` + 30 custom handlers, fixing `rank.list` cache leak & Array `d`), `RateLimitGuard` (replacing observe-only `hizKapisi`, covering all 30 custom handlers + `/auth/session`, `/enter`, `/admin/*`), `ReplayProtection`, `SessionGuard`.
   - Fix `readBody(req, res)` across REST routes in `server.js`.
3. **Phase C2 — Gameplay, PvP & Economy Guards (`monitor` → `soft`):**
   - Add `MovementGuard` (server-owned `bacak` invariants + teleport grace), `CombatGuard`, `SkillGuard` (closing `sistem_pvp.js` fake-skill/CD/safeUntil/cape-toggle bypasses!), `InventoryGuard` (adding `ticaretAktif` lock + `safe-areas.json` town-drop check), `EconomyGuard` (tx mutex + gold anomaly monitoring).
4. **Phase D — Thresholds, Sanctions & False-Positive Workflow:**
   - Start strictly in `mode: "monitor"` during live soak test on Samsung `SM-A165F` + normal gameplay.
   - Promote to `mode: "soft"` (reject malformed/invalid, throttle abusive, emit `ERR_RATE` with `q` preserved), then selective `mode: "enforce"` for hard floods / repeated critical violations (`kick` via valid `KICK_SEBEPLERI` + temp restriction requiring multi-signal evidence; **permanent ban = admin review only** with auditable reason stored in `WebSecuritySanction` + `WebGmLog`).
5. **Phase E — Android Client Compatibility (Minimal, Safe):**
   - Audit `net.gd` diagnostics: keep `p333_device_key()` / `p_device()` / `client.diag` strictly advisory & rate-limited; never punish root/emulator/Samsung A16/network drops; align `device_limit` note in docs (zero breaking `PROTO=10` changes).
6. **Phase F — Admin Security Endpoints & Smoke Verification:**
   - Wire `/api/v1/admin/security/{status,events,risk,sessions,rejected,rate-limits,sanctions,review,config}` behind existing GM auth + `KUTUK.panel`.
7. **Phase G — Automated Test Suite & Load Benchmark:**
   - Create `server/test_elsaidy_guard.mjs` covering malformed/oversized frames, invalid types/fields, floods, replay/duplicates, invalid movement, combat/skill/PvP bypass attempts, unauthorized inventory/economy ops, session abuse, legitimate `PROTO=10` gameplay, false-positive reversal, and micro-benchmark latency/CPU impact at 10 Hz (`< 0.5 ms` avg overhead per tick target).
8. **Phase H — Documentation & GitHub Sync:**
   - Add `docs/security/` (architecture, protections, config/thresholds, sanitized event samples, test results, limitations, deploy & rollback) + `docs/learning/` (simple Egyptian Arabic + English technical terms) across `Elsaidysro-server`, `Elsaidysro-android`, and `Elsaidysro-releases`, commit & fast-forward push cleanly.

---

## 5. Deployment & Rollback Plan (Zero-Risk Guarantee)

1. **Pre-Deploy Snapshot:** Create timestamped backup `<backup-dir>/sro-mobile-guard-YYYYMMDD_HHMMSS/` (exact copies of every modified `.js` + `data/sunucu-ayarlari.json` + SHA-256 manifest). Never modify `SRO_VT_ACCOUNT` or `SRO_VT_SHARD` schemas.
2. **Feature Flag / Instant Kill-Switch:** `data/sunucu-ayarlari.json` -> `elsaidyGuard.enabled = false` or `mode = "monitor"` (hot-reloadable via Admin API without restarting PM2!).
3. **Database Safety:** Any new SQL tables (`dbo.WebSecurityEvent`, `dbo.WebSecuritySanction`) live strictly in `SRO_WEB_GAME` with `IF OBJECT_ID(...) IS NULL CREATE TABLE` — fully additive and non-breaking; app continues gracefully with JSONL-only fallback if SQL is unreachable.
4. **Full Code Rollback (< 30s):** Restore backed-up files from `<backup-dir>/sro-mobile-guard-*`, verify `node --check`, restart `pm2 restart sro-mobile`, verify `GET /api/v1/public/health` (`200`), `GET /api/v1/channels` (`200`), and `sha256sum` match.
5. **No Automatic Bans:** Default config ships with `autoPermanentBan: false` (hard-coded guard invariant: permanent bans can only be executed by an authenticated GM via admin review).
6. **Zero Secret Exposure:** Reuses `redactSensitiveText()` (`client_endpoints.js`) on every event log entry; zero tokens/passwords/emails/raw IPs committed to GitHub.

---

## 6. Remaining Risks & Open Decisions Before Phase B

1. **GitHub Visibility Risk (carried from Phase 20):** All 3 GitHub repos remain `visibility=public`; recommend switching them to `Private` before pushing any security implementation (`Elsaidysro-server`, `Elsaidysro-android`, `Elsaidysro-releases`).
2. **Nginx Layer:** `<nginx-site-config>` currently has `client_max_body_size 50m` and no `limit_conn` on `/ws`; optional edge tightening should be approved separately since Nginx is outside Node.js.
3. **PvP Formula Alignment:** Confirm whether `sistem_pvp.js` should keep simplified PvP scaling (after adding skill-ownership, mana, CD, `safeUntil`, and busy-lock checks) OR switch PvP damage directly into `combat.hasarCekirdegi()`.
4. **Approval Gate:** Ready to begin **Phase B** (build `GuardCore`, `SecurityEventLogger`, `BehaviorMonitor`, `AdminSecurityAPI` in **staging/repo first** with `mode: "monitor"`, keeping production untouched until tests pass and approved).
