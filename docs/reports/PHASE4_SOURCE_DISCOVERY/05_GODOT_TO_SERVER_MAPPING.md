# 05 — Godot Android Client to Server Mapping (`Phase 4`)

> **Complete extracted send map (`65` calls across `19` scripts):** [godot_client_send_map.csv](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE4_SOURCE_DISCOVERY/godot_client_send_map.csv).  
> **Classification:** Client expectations are `CLIENT_EVIDENCE` (recovered from `JOBSRO.apk` `v1.3.0`); server readiness is `AUTHORIZED_LOCAL_SOURCE` / `CONFIRMED_PUBLIC_SOURCE`.

---

## 1. System-by-System Parity Matrix (Focusing on the 11 Priority Areas)

| System | Client Readiness (`JOBSRO.apk`) | Key Client Operations (`CLIENT_EVIDENCE`) | Server Readiness (`sro-mobile`) | Gap Type |
|---|---|---|---|---|
| **Market** | **COMPLETE** (`market_window.gd`, `1,866 L`) | `market.{balance,box,list,mine,sell,buy,cancel,claim}` | **0% name match** (`exch.*`/`auction.*` only) | **Server missing new contract** |
| **Caravan / Job** | **COMPLETE** (`job_client.gd`, `trade_client.gd`, `trade_cart_window.gd`) | `job.*` (`7` sends), `caravan.*` (`2`), `trade.*` (`7` caravan sends), `cargo.unload` | **0%** (`sistem_ticaret.js` is P2P only!) | **Server completely missing** |
| **Chest** | **COMPLETE** (`chest_window.gd`, `170 L`) | `chest.list {}`, `chest.claim {}` | **0%** | **Server completely missing** |
| **Friends / Block** | **COMPLETE** (`social_window.gd`, `299 L`) | `friend.{list,add,remove}`, `block.{list,add,remove}` | **0%** | **Server completely missing** |
| **Guild** | **COMPLETE** (`guild_window.gd`, `1,333 L`) | `guild.create`, `guild.manage {op:"invite",...}`, `guild.query {op:"log",...}`, bank, `guild.applications` | **~90%** (`sistem_lonca.js`, `6` tables, `10` procs) | Missing `guild.applications` parity *(0 fortress/guildwar in `v1.3.0`)* |
| **Events** | **COMPLETE** (`event_ctf.gd`, `styria_clash.gd`, `solo_unique.gd`, `guild_boss.gd`, `event_window.gd`) | `event.{key,revive,register,enter}`, `guildboss.join` | **~10%** (6 classic uniques only) | **Server missing event engine & channel 10** |
| **Arena** | **COMPLETE** (`arena_window.gd`, `arena_bases.gd`) | Match queue, base capture, `arena.coin/result` | **0%** | **Server completely missing** |
| **Party** | **COMPLETE** (`party_window.gd`, `party_match_window.gd`) | `party.{create,invite,respond,leave,kick,lead,match,resync}` | **~85%** (`sistem_parti.js` incl. `party.match`!) | Missing `party.resync`, `party.assist`, `party.buffs`, `party.delta` |
| **Inventory** | **COMPLETE** (`inventory_window.gd`, `2,132 L`) | `inv.{move,use,split,destroy,autostack,drop,sell}`, `item.reset`, `pet/gpet/mount` | **~85%** (`sistem_envanter.js`, `kalicilik.js`) | Missing `inv.autostack`, `inv.drop`, `inv.sell`, `inv.loadout`, `+64` APK items |
| **Skills** | **COMPLETE** (`skills_window.gd`, `1,576 L`) | `skill.learn`, `skill.cast`, `mastery.raise`, `loadout.get` | **~95%** (`3,256/3,256` skills in `sistem_beceri.js`) | Missing `loadout.get`, `skill.timing`, `buff.ended` |
| **Combat** | **COMPLETE** (`main.gd`, `macro.gd`, `pvp_cape.gd`) | `target.*`, `combat.attack/stop`, `respawn.request`, `pvp.cape.{state,on,off,revive}` | **~90%** (`combat.js`, `gameloop.js`, `sistem_pvp.js`) | `pvp.cape.*` mismatch (`adapter.mjs` `revive` broken!); `hwan`/`devil` missing |

---

## 2. Complete Client-Side vs Incomplete Server-Side Summary
- **Ready end-to-end on Node today (needs real Staging E2E test only):** Core Auth, Characters, Movement, Combat, Skills (`3,256`), Inventory core, Storage, Quests, Party core + Party Match, Guild core, P2P Trade, Stalls, Pets/Mounts, Teleport, Chat, Uniques core.
- **Complete client-side, small server work (`P0`/`P1`):** `world.ready`/`world.activate`, `hello.caps`, `health`/`channels`/`public/mall`/`crash`, `pvp.cape.*` alignment, `inv.autostack/drop/sell`, `party.resync/assist/delta`, `autowalk.*`, `trace.*`, `loadout.get`.
- **Complete client-side, medium server work (`P2`):** `friend.*`/`block.*`, `chest.*`, `market.*`, `giftsilk`/`silk.*`, `captcha`/`forgot/email`.
- **Complete client-side, large standalone server projects (`P3`):** `job.*`/`caravan.*`/`trade.*` (30 msgs), `event.*`/`arena.*`/`styria.*`/`guildboss.*`/`solo.*`/`tdefend.*` (22+ msgs), `devil.*`, multi-channel routing.
