# Arena / CTF Real Scheduler & Protocol Fix Report

**Date:** 2026-12-30  
**Scope:** `AliAhmedElseidy/Elsaidysro-server` (live production backend), `AliAhmedElseidy/Elsaidysro-android` (docs only — **zero APK rebuild**), `AliAhmedElseidy/Elsaidysro-releases` (docs only)  
**Clean-room policy:** `opensro-dev/opensro` (`621bf13`, `AGPL-3.0-or-later`) consulted for behavioral/protocol understanding only — **zero AGPL code copied**, `/opt/opensro/repo/` untouched (`0` dirty files).

---

## 1. Root Causes Confirmed & Fixed (vs. APK v9 `scripts/event_ctf.gd` & `scripts/ui/event_window.gd`)

1. **`event.list` registration state mismatch:** Server emitted `"registering"`, while `event_window.gd:398` gates the Register button strictly on `state == "registration" and enabled and _level_ok(e)`. Fixed to emit exact APK states: `scheduled`, `registration`, `running`, `closed`, with `enabled`, `startsAt`, `nextAt`, `endsAt`, `registered`, `registeredMe`, and `entry: { minLevel, maxLevel, maxPlayers }`.
2. **`event.queue` missing required fields:** `event_ctf.gd:451-474` requires `id` and `state: "registered" | "unregistered" | "refused"` (+ `count`, `startsAt`, optional `key`). Fixed in `sistem_arena.js` and non-arena branch of `sistem_opensro_parity.js`, while retaining legacy `registered` / `registeredMe` fields for backward compatibility.
3. **`event.match` payload shape mismatch:** `event_ctf.gd:525` requires `teams` as an **Array** of `{ team, name, score, hasKey, helmet, members }` (Dictionary items were silently dropped), and `event_ctf.gd:577` requires `players` as an **Array** for Survival Colosseum. Fixed.
4. **Arena zone transfer semantics:** On APK v9 (`event_ctf.gd:713`), `event.transfer` is channel-switch only, NOT zone-switch. Added `arenaZoneTransfer(ws, targetZoneId, pos, opts)` in `server/server.js` implementing same-socket `zone.transfer { zoneId }` → `zone.init { ... }` matching `bolge.js`:
   - Includes **self entity** (`[entityPayload(ch, ws.entityId), ...peers]`) so APK spawns the player avatar (`bolge.js:191`).
   - Clears `ws.savas`, `ws.hedefId`, `bacakDurdur`, `WORLDSIM.oyuncuCik`, updates `ch.zone = zid`, and re-sends `girisKareleriYolla(ws, 'arena gecisi')`.
   - Uses `zoneId: "ctf_arena"` for `ctf_jangan` (matching `event_ctf.gd:481`).
   - Returns players cleanly home via existing `bolgeGecisi()`.
5. **Under-`minPlayers` cancellation:** When registration closes with `< minPlayers`, server cancels cleanly, emits `event.queue { id, state: "unregistered", count: 0, startsAt: nextAt }` (clearing `e.me = false`), and emits `event.error { id, key: "err.event.min_players" }`.

---

## 2. Configurable UTC Scheduler & Separate Arena Rules

- **Server OS timezone:** `CET (+0100)` (e.g., `21:28:39 CET` = `20:28:39 UTC`).
- **Scheduler timezone:** Strictly **UTC epoch ms** (`Date.UTC` / `Date.now()`), independent of host OS TZ.

| Event ID | Type | `zoneId` | UTC Registration Window | Match Duration | Min / Max Players | Win / Core Rules | Reward |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ctf_jangan` | `ctf` | `ctf_arena` | Hourly `:00–:10` UTC | `20m` | `2` / `32` | `capturesToWin: 5` | `20` / `5` `arena_coin` |
| `sook_ctf` | `sook_ctf` | `sook_ctf` (`regionId: 32777`) | Hourly `:30–:40` UTC | `20m` | `2` / `32` | `capturesToWin: 3`, neutral flag + master key gates, own-pole re-pick anti-exploit | `5` / `2` `sook_ticket` |
| `survival_colosseum` | `survival` | `survival_colosseum` | Every `30m` UTC (`:00–:08`, `:30–:38`) | `10m` | `2` / `10` | FFA, `10` verified `startPads` | `25` / `8` `arena_coin` |

- **Event NPC audit (`CONFIRMED`):** `0` event/CTF/arena NPCs in `server/world.json`, `0` in `server/data/teleporters.json`, and `server/data/npcs.json` does not exist. Entry in APK v9 is via the Events UI window (`scripts/ui/event_window.gd`).

---

## 3. Production Deployment & Rollback

- **Live files deployed atomically (`chmod 644`):**
  - `sistem_arena.js` — SHA-256 `257c16a3636487e4b9f397876a0838b2436d6ee5feb02b5073d520d55c78e137`
  - `sistem_opensro_parity.js` — SHA-256 `7431fb8728d614e7ee59294db78535b5e21353cdcf095063871ea8ff0384c184`
  - `server.js` — SHA-256 `e40958a45a74cddb515116cd4133e4d18a1cc83a9cdba71ad85d2ffd3ba28d7c`
- **PM2 reload:** `sro-mobile` **PID `155919`** (`online`, `SQL -> bagli`, `22/22` modules wired, `error_log` `0 B` → `0 B`, delta **`0 B`**).
- **Backup & rollback script (`chmod 700`):** `/opt/JOBSRO_STAGING/backups/arena_sched_20261230_202751/rollback.sh`
- **Unchanged assets:** `manifest.json` (`25,196 B`, SHA-256 `5a2a6e7f7104c3057d71318ebd20778a7a5be4ae33f89139f46e756702bcb031`, `10` packs), `APK v9` (`v0.9.0+9`, SHA-256 `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b`), `nginx` (`active`), SQL schemas, `/opt/opensro/repo/`.
- **VPS disk:** `/dev/sda1` `193G` total, `184G` used, **`9.7G` free (`95%`)**.

---

## 4. Verification Matrix (Honest Status)

| Test Category | Evidence | Result |
| --- | --- | --- |
| `UNIT TEST` | `test_auth_security.mjs`, `test_client_endpoints.mjs`, `test_elsaidy_guard_phase_b.mjs`, `test_opensro_parity.mjs`, `test_pvp_parity.mjs`, `test_hwan_gameplay.mjs`, `test_arena_engines.mjs`, `test_borsa_no_mock.mjs` | **PASS (`8/8`)** |
| `LIVE WS CONTRACT TEST` | `test_arena_ws_contract.mjs` (real `WebSocketServer` + 2 `ws` clients + level refusal + UTC scheduler close + `zone.transfer`/`zone.init` + `teams` ARRAY + 5 captures + `event.end` + `chest.list` + return home) | **PASS** |
| `DB TX TEST` | `test_p16_compat.mjs` (`15/15`), `test_p16_db_tx.mjs` | **PASS (`2/2`)** |
| `PRODUCTION HTTP/DISK` | `10/10` live PCKs, `/health`, `/status`, `/api/v1/channels`, `/mall`, `manifest.json` (`200 OK`) | **PASS** |
| `LIVE WS TEST` | `wss://hag.elsaidy.org/ws` `101 UPGRADE OK` (`proto: 10`) | **PASS** |
| `HEADLESS TEST` | Godot `4.7.2` `10/10` mounted, `10/10` probes, `arrays=true` | **PASS** |
| `PHYSICAL DEVICE TEST` | Samsung `SM-A165F` (`adb` not attached on Windows or VPS) | **NOT TESTED** |

Total suite execution (`python3 -u tools/run_jobsro_validation.py`): **`ALL_AUTOMATED_PASS`** in `14.18s`.
