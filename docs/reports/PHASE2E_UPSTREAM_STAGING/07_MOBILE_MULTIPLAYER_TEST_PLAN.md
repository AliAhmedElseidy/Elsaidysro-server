# 07 — Two-Device Mobile Multiplayer Acceptance Plan

> **Target environment:** Isolated Staging only (`127.0.0.1:3010` adapter → `127.0.0.1:3011` staging Node → `SRO_STG_ACCOUNT`/`SRO_STG_SHARD`/`SRO_STG_WEB`).  
> **Devices:** Device A (Android ARM64 test APK #1) & Device B (Android ARM64 test APK #2, or second emulator/account).  
> **Note:** Execute only after Stage DB creation + the 3 critical `adapter.mjs` fixes are approved and verified.

---

## 1. Verified Pre-Test Code Findings (`resumeToken` & Duplicate Requests)

### Does `resumeToken` survive a server restart?
- **NO (`CONFIRMED`).** In `/opt/sro-mobile/app/server/server.js:2125`:
  ```js
  const resumeJetonlari = new Map(); // token -> { JID, sec_primary, sec_content, char, exp }
  ```
  - Stored **strictly in Node.js process RAM**.
  - **Single-use:** deleted immediately upon read (`server.js:3048`).
  - **TTL:** `GCFG.linkdeadGraceMs = 15_000 ms` (`15 seconds`, `data/game-config.json:31`).
  - **Cleared on `kick`:** (`server.js:2297`).
  - **After a server restart:** `resume` returns `err: ERR_AUTH` + `close(4001)`. Client must fall back to its persistent **`sessionToken`** (`POST /api/v1/auth/session`, stored in `SRO_STG_WEB.dbo.WebSession`) and re-enter character.

### How are duplicate requests & sequence numbers (`q`) handled?
- **NO server-level `q` deduplication / idempotency cache exists** in `server.js` (confirmed by grep).
- `q` is echoed back inside `err` (`server.js:2211`, `3030-3035`) and select responses so the client can cancel optimistic casts/cooldowns (`cancelByQ`).
- **Rate limiting** (`server.js:3033-3035`) mitigates flooding (`ERR_RATE` / `kick rate_limit`) via `13` `rateClass` buckets derived from `data/schemas.json`.
- **Module-level guards only:** `sistem_beceri.js` queue dedupe, `KAYIT_UCUSTA` autosave overlap guard, and SQL `NOT EXISTS` slot inserts.
- **Implication:** Duplicate `inv.use` / `trade.confirm` / `loot.pickup` sent over a flaky mobile network must be tested explicitly!

---

## 2. Ten-Scenario Two-Device Acceptance Matrix

| # | Scenario | Device A & B Steps | Expected REST / WS Frames | DB Check (`SRO_STG_*`) | Pass Criteria |
|---:|---|---|---|---|---|
| **1** | **Register & Login** | Register `stg_p1` (≥8-char pwd) on A and `stg_p2` on B; attempt 1 short pwd (`<8` chars); login on both; test bad login rate limit (>8/15m). | `POST /auth/register` (`200`), short pwd (`400 password_too_short`), `POST /auth/login` (`200 {token, sessionToken}`), flood (`429 + Retry-After`). | `TB_User.password` is **32-hex MD5**, `sec_primary=3, sec_content=3`; `WebAuth` has `scrypt`; `WebSession` rows created. | Both accounts created cleanly; zero GM auto-grant; rate limit returns `429`. |
| **2** | **Character Create & Select** | Create 1 Chinese char on A (`HeroA`) and 1 European or Chinese char on B (`HeroB`); relist & verify starter pack. | `POST /characters` (`201`), `GET /characters` (`200`), `POST /characters/:id/enter?ch=1` (`200 {ticket, wsUrl}`). | `_Char` rows (`InventorySize=397`), `_Inventory` (`240` rows, `MAX(Slot)=239`), `WebCharInventory` has starter pots/gold (`50,000`). | Both appear in list; `wsUrl` points strictly to staging adapter (`:3010` / staging host). |
| **3** | **Enter Jangan** | Both tap Enter; verify loading completes and `world_active` rises (no infinite spinner). | `hello` (`caps:["worldActivate"]`) → `auth` → `auth.ok` → `zone.init` → `world.ready` → `world.ready` ack + `world.activate` + `env.clock`. | `WebCharZone` / `_Char.LatestRegion` matches Jangan. | Both land inside Jangan plaza within `10s`; zero `ERR_UNKNOWN_MSG` during boot. |
| **4** | **See Other Player** | Stand near Jangan South Gate/Plaza on A and B. | `state.delta.add` delivers `HeroB` to A and `HeroA` to B; verify name, style, gear, and PvP cape (`p.cape`). | Read-only. | Both devices render the other player at matching coordinates (`< 1m` drift). |
| **5** | **Movement Sync** | Walk A in a square (`move.click` + `move.stop`), watch on B; reverse roles; trigger obstacle collision. | `move.click {x,z}` → broadcast `entity.move` / `entity.stop` within `100ms` tick. | Wait `2s`, verify `_Char.PosX/PosZ` updated in `SRO_STG_SHARD`. | Smooth sync on peer device, no teleport snapping, final DB position within `2m`. |
| **6** | **Combat & Damage** | Both exit safe zone; kill 1 mob each (auto + skill); optionally test PvP `pvp.cape.on red` vs `blue` + `pvp.cape.revive` (town respawn). | `combat.attack`/`skill.cast` → `cast.start`/`skill.fire`/`combat.event`/`vitals.update`/`combat.death`. | `_Char.RemainGold`/EXP/`HP`/`MP` updated after combat; check whether in-combat regen (`gameloop.js` `2.5s`) affects duel feel. | Zero desync, peer sees attack/HP drop, `pvp.cape.revive` respawns cleanly (after adapter fix!). |
| **7** | **Loot & Inventory Persistence** | Kill mob, pick up ground drop (`loot.pickup`), move item (`inv.move`), drink potion (`inv.use`), logout (`world.logout`), re-login. | `state.delta` (drop) → `loot.pickup` → `entity.pickup` + `inv.update`. | Inspect `_Items`/`_Inventory` (slots `0..239`) + `WebCharInventory` (overflow/pages `6–12`). | Item quantity/slot/gold match **exactly** before & after logout/login. |
| **8** | **Disconnect & Reconnect** | Disable Wi-Fi on A for `5s` (< `15s` `linkdeadGraceMs`), re-enable; repeat with `25s` outage (> `15s`). | `<15s`: `auth {resumeToken}` → `auth.ok` + `zone.init` (resumed state). `>15s`: `ERR_AUTH`/`4001` → auto-reauth via `sessionToken`. | Character dead/HP state preserved (verify dead char does NOT come back full HP!). | Both short & long disconnects recover cleanly with zero duplicate entity ghost left on B. |
| **9** | **Server Restart Recovery** | Record A & B positions/gold/bag; restart **only staging Node process** (`:3011`); reconnect both clients. | Expected: old `resumeToken` fails (`ERR_AUTH`/`4001`); clients fall back to `POST /api/v1/auth/session` + `enter`. | Verify `_Char` pos/gold/HP/MP and `WebCharInventory` match pre-restart snapshot. | Zero rollback loss beyond `< 1s` autosave window; clean re-entry; **no ghost entities**. |
| **10** | **Duplicate Requests & `q` Handling** | Send duplicate `inv.use` (same `bagSlot`, qty `1`), duplicate `loot.pickup`, and rapid `skill.cast` burst with reused/sequential `q` values (via automated Node test harness against `:3010`). | Server responds once for valid action, rejects second with `err` (carrying matching `q`) or `ERR_RATE` (`rateClass`). | Check item qty / gold did **NOT** double-grant or go negative! | Zero item/gold duplication; client clears optimistic state using echoed `err.q`. |

## 3. Exit Criteria (Go / No-Go)
- **PASS** = All 10 scenarios pass with **0** item/gold duplications, **0** crashes, **0** unbridged `ERR_UNKNOWN_MSG` during normal play, and **0** reads/writes touching production `SRO_VT_*` / `SRO_WEB_GAME` / `:3000`.
- **Log capture:** Keep `/_adapter/metrics` snapshot (`unhandledEvents` map) to drive the next small backlog (`P1`).
