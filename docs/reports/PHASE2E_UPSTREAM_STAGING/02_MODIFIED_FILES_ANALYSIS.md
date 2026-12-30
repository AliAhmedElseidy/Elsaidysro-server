# 02 — Modified Files Analysis (All 9 Unified Diffs + `sistem_pvp.js`)

> Every claim below is verified line-by-line against the actual `.diff` files saved in [diffs/](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/). Zero files were modified.

---

## 1. Classification Matrix

| File | Diff File | Category | Essential? | Risk / Caveat Found |
|---|---|---|---|---|
| `routes_auth.js` | [routes_auth.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/routes_auth.js.diff) | **SECURITY + Gameplay** | **CRITICAL (KEEP)** | Also forces European chars to spawn in Jangan + Starter Pack |
| `server.js` | [server.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/server.js.diff) | **SECURITY + PvP + Linux Fix** | **CRITICAL (KEEP)** | Wires `sistem_pvp.js`, `Retry-After`, path-traversal tightening |
| `sistem_envanter.js` | [sistem_envanter.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/sistem_envanter.js.diff) | **Bug Fix / UX** | **YES (KEEP)** | Caps potion cooldown at `800ms`, adds `maxHp`/`maxMp` |
| `world.js` | [world.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/world.js.diff) | **PvP Visual Sync** | **YES (KEEP)** | Emits `p.cape` in entity snapshots for other players |
| `sistem_pvp.js` | *(new file, `302 L`)* | **Elsaidy Extension** | **YES (KEEP)** | Uses `pvp.cape` (needs adapter or rewrite for JOBSRO `pvp.cape.*`) |
| `db.js` | [db.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/db.js.diff) | **Infra + Dead Code** | **PARTIAL (`port` line only)** | `Db.register()` is **dead code** with 2 serious bugs! |
| `gameloop.js` | [gameloop.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/gameloop.js.diff) | **Gameplay Balance** | **REVIEW** | Removes `savasta` (out-of-combat check) — regens **in combat**! |
| `sistem_donus-isinlanma.js` | [sistem_donus-isinlanma.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/sistem_donus-isinlanma.js.diff) | **Gameplay Feature** | **OPTIONAL** | Hardcodes `reverse_return_scroll` (missing from APK `items.json`) |
| `sistem_dirilis-unique.js` | [sistem_dirilis-unique.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/sistem_dirilis-unique.js.diff) | **Open Beta Reward** | **OPTIONAL** | Grants Gold + Silk (`WebWallet.jadeUnits += silk * 10000`) |
| `sistem_beceri.js` | [sistem_beceri.js.diff](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/sistem_beceri.js.diff) | **Balance / Guard** | **OPTIONAL** | Allows both `sword` and `blade` on all `bicheon` skills |

---

## 2. Detailed Line-by-Line Findings

### 1) `routes_auth.js` (`+289 / -9`) — **CRITICAL SECURITY UPGRADE**
- **Anti-spoof Trusted Proxy IP (`extractClientIp`, L100-112):**
  - Ignores all forwarding headers unless `req.socket.remoteAddress` is loopback.
  - Never reads `X-Forwarded-For` (upstream blindly trusted `X-Forwarded-For` at old L242!).
  - Reads `X-Real-IP`, and accepts `CF-Connecting-IP` **only** if `X-Real-IP` matches official Cloudflare IPv4 (`15` CIDRs) or IPv6 (`7` CIDRs) ranges.
- **Sliding-window Rate Limiter (`createAuthRateLimiter`, L118-233):**
  - `login`: `60/15m` per-IP, `8/15m` per-(IP+account).
  - `register`: `5/1h` per-IP, `3/1h` per-(IP+account).
  - `forgotQuestion`: `15/15m` per-IP, `5/15m` per-(IP+account).
  - `forgotReset`: `10/15m` per-IP, `5/15m` per-(IP+account), **`5/1h` per-account across all IPs**.
  - Memory-capped (`maxBuckets = 20_000`) with GC; returns HTTP `429` + `Retry-After` header.
- **Minimum Password Length (`MIN_PASSWORD_LEN = 8`):** Enforced on `register` and `forgotReset` (existing legacy logins remain unaffected).
- **Audit fix:** `forgotReset` now writes real `ip` to `WebLoginLog` instead of `''`.
- **Gameplay change (Open Beta v1.0, L313-350):** Overrides `IRK_BOLGESI` so **all** new characters (including European) spawn in `jangan_province`, sets `RemainGold = 50000`, and inserts Starter Pack (`200` HP pots, `200` MP pots, `10` `reverse_return_scroll`) directly into `WebCharInventory`. *Note: verify `reverse_return_scroll` compatibility if using JOBSRO APK.*

### 2) `server.js` (`+69 / -12`) — **CRITICAL SECURITY & LINUX FIX**
- Imports & initializes `createPvpSystem` (`sistem_pvp.js`), routes `PVP.handleMessage(ws, t, d)` before `LOOP.mesaj(...)`, and calls `PVP.onDisconnect(ws)` on socket close.
- Updates `send()` to forward `r.headers` (`Retry-After`) and passes `req` to `forgotQuestion` / `forgotReset`.
- Rebrands `/api/v1/public/server-info` `name` from `'SON'` to `'Elsaidy'`.
- **Linux case-sensitivity fix (`resolveCaseInsensitive`, L68-99):** Resolves Windows-authored mixed-case asset paths on Linux filesystem with caching (`CASE_DIR_CACHE`).
- **Path traversal hardening (L106-108):** Fixes prefix bug `file.startsWith(CLIENT)` → `file !== clientRoot && !file.startsWith(clientRoot + path.sep)` (blocks sibling-prefix bypass like `/client-secret/`).
- **Not changed in `server.js`:** Still lacks `world.ready`, `world.activate`, `/api/v1/public/health`, `/api/v1/channels`, `/api/v1/public/mall`, `/api/v1/client/crash`, and server-level `q` deduplication.

### 3) `db.js` (`+3 / -3`) — **IMPORTANT CORRECTION TO PHASE 2D**
- Change 1 (L73): adds `port: c.port ?? 1433` — **KEEP**.
- Change 2 (L111-114): drops `Play123Time` from `Db.register()` `INSERT INTO TB_User`.
- **Critical verification (`grep` across `server/*.js`):** **`Db.register()` has ZERO callers in production!** Only `routes_auth.js:504` (`AUTH.register`) runs, and it calls SQL stored procedure `dbo.WebRegisterAccount` with `md5vsro(password)` and `sec_primary = 3, sec_content = 3`.
- **Two latent bugs inside dead `Db.register()` (`db.js:101-134`):**
  1. Writes `pw.hash.slice(0, 50)` (scrypt, NOT MD5!) into `TB_User.password`.
  2. Writes `questionId` into `TB_User.sec_primary` (choosing security question #1 would grant **GM privileges** `sec_primary = 1`!).
- **Action (later, when approved):** Mark or remove unused `Db.register()` so nobody accidentally calls it.

### 4) `gameloop.js` (`+8 / -6`) — **Subtle Balance Regression Flag**
- Replaces `1000ms` out-of-combat regen (`r.hpPctPerSec`/`r.mpPctPerSec`) with unconditional **`2500ms`** regen (`2.5%` standing / `6.0%` sitting) and adds `maxHp`, `maxMp` to `vitals.update`.
- **Risk:** Because `if (savasta) continue;` was deleted, players now regenerate `2.5%` HP/MP **every 2.5 seconds even mid-combat** (potentially skewing PvP duels and monster balancing). Adding `maxHp`/`maxMp` is good; removing `savasta` should be explicitly confirmed.

### 5) `sistem_envanter.js` (`+4 / -2`)
- Caps cooldown to `800ms` for `hp`, `mp`, `vigor`, `pill` (avoids `ERR_BUSY` in fast combat) and adds `maxHp`/`maxMp` to `vitals.update`. **Safe & beneficial.**

### 6) `world.js` (`+1 / -0`)
- Adds `if (e.pvpCape && e.pvpCape !== 'none') p.cape = e.pvpCape;` in entity serialization so nearby players see PvP capes on `zone.init` / `state.delta`. **Required by `sistem_pvp.js`.**

### 7) `sistem_donus-isinlanma.js` (`+35 / -13`)
- Allows consuming `reverse_return_scroll` from bag for a `2500ms` teleport channel that bypasses the premium gate and 1-minute cooldown.
- **Note:** `reverse_return_scroll` is NOT in JOBSRO APK's `items.json` (exists only in Elsaidy server).

### 8) `sistem_dirilis-unique.js` (`+35 / -1`)
- Grants killer Gold (`100k` Tiger Girl, `250k` Uruchi, else `lv * 5000`) and Silk (`10`/`20`/else `max(10, round(lv/2))`, converted at `1 Silk = 10,000 jadeUnits`) into `dbo.WebWallet`.
- Verified `server.js:810-811` rebuilds modules lacking `webBagla()` via `sistemleriKur(true)` after `WEBPOOL` connects, so `ctx.web` gets populated on startup.

### 9) `sistem_beceri.js` (`+2 / -1`)
- Bypass guard: allows both `sword` and `blade` for all `skill.mastery === 'bicheon'` skills regardless of `reqWeapons`.

### 10) New Elsaidy-Only Code: `sistem_pvp.js` (`302 L`) & `test_auth_security.mjs` (`17K`)
- `sistem_pvp.js`: handles `pvp.cape`, `duel.request/respond/cancel`, `char.inspect`, `pvp.attack`, and intercepts `combat.attack`/`skill.cast` targeting players inside active duels or outside town safe zones with differing capes (`red`/`blue`/`yellow`/`black`).
- **JOBSRO mismatch:** Does NOT accept `pvp.cape.{state,on,off,revive}` or `'white'` cape, does NOT echo `q`, and does NOT handle `revive` (only `gameloop.js` handles `respawn.request` and `sistem_dirilis-unique.js` handles `revive.respond`).
- `test_auth_security.mjs`: offline security unit tests for `routes_auth.js` (zero DB dependency).
