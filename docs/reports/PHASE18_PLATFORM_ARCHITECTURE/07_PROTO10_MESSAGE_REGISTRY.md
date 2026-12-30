# Phase 18 — 07. `PROTO=10` Message Contract Registry

**Date:** 2026-12-30  
**Sources:** `[VERIFIED]` from `data/schemas.json` (`196` entries: `102` `c2s`, `89` `s2c`, `5` other), Phase 15 Report `02`, Phase 16 Report, and direct read of `chest_window.gd` / `event_window.gd`. **Zero Joymax binary opcodes.**

---

## 1. Summary Coverage

| Bucket | Count | Status |
|---|---:|---|
| Matched original client WS messages (`server.js`, `gameloop.js`, `sistem_*.js`) | `83` | `LIVE` |
| Added in Phase 16 (`sistem_pvp.js`, `sistem_envanter.js`, `sistem_dukkan.js`, `sistem_p16_compat.js`) | `23` *(+ `unique.status.close`)* | `LIVE` *(Android `SM-A165F` pending)* |
| Unimplemented client WS messages (logged at `server.js:3395`, zero silent discard) | `44` | `DEFERRED` (Wave 2/3) |
| Server handlers with no Godot `v8` caller (`duel.*`, `auction.op`, `exch.*` trade, `profession.*`, `carrier.op`, `stone.craft`, `item.expand`, `item.spscroll`) | `22+` | `BACKEND_ONLY` |
| Client REST `/api/v1/` endpoints | `16` live / `3` missing | `LIVE` / `404` (no SMTP) |

---

## 2. Live Core & Phase 16 WS Registry (All Require Auth Except `auth` / `ping`)

| Domain | Messages (Dir) | Handler | Rate Class (`schemas.json`) | Response / Error | Godot Script | Status |
|---|---|---|---|---|---|---|
| Auth/Exit | `auth`, `world.logout`, `world.logout.cancel`, `ping` (`C2S`) | `server.js`, `p16_compat` | `auth` / `misc` / `ping` | `zone.init` / `ERR_AUTH` / `pong` | `net.gd`, `logout_window.gd` | `LIVE` |
| Movement | `move.click`, `move.stop` (`C2S`) | `server.js` | `move` (`4`) | `entity.move` / `entity.stop` | `main.gd` | `LIVE` *(Ph16 `move.json` pending Android)* |
| Combat | `target.{set,clear}`, `combat.{attack,stop}`, `loot.pickup`, `respawn.request` (`C2S`) | `gameloop.js`, `sistem_pvp.js` | `combat` (`6`) | `combat.event`, `combat.death`, `entity.hp` | `main.gd`, `macro.gd`, `revive_prompt.gd` | `LIVE` |
| Skills/Stats | `skill.cast`, `buff.cancel`, `stats.allocate`, `mastery.raise`, `skill.learn` (`C2S`) | `sistem_beceri.js`, `stat-ustalik.js`, `dirilis-unique.js` | `combat` / `progression` (`5`) | `stats/progress/mastery/skills.update`, `ERR_NO_SP` | `char_window.gd`, `skill_window_orig.gd` | `LIVE` |
| UI State | `macro.save`, `autopotion.save`, `hotbar.save`, `settings.save`, `view.players` (`C2S`) | `arayuz-durumu.js`, `p16_compat` | `misc` | Echo `view.players` / silent save | `macro.gd`, `ui_root.gd`, `settings_store.gd` | `LIVE` |
| Inventory | `inv.{move,use,split,destroy,autostack,sell,drop}`, `item.reset` (`C2S`) | `sistem_envanter.js`, `gelistirme.js` | `inv` (`15`) | `inv.update`, `sys.economy.{sold,destroyed}`, `ERR_GOLD_CAP` | `inventory_window.gd` | `LIVE` *(Ph16 ops pending Android)* |
| Alchemy | `item.enhance`, `stone.apply` (`C2S`) | `sistem_gelistirme.js` | `inv` | `inv.update`, `sys.notice` | `alchemy_window.gd` | `LIVE` (`NOT_TESTED` Android) |
| Shop/Bank | `shop.{info,buy,sell}`, `item.repair*`, `bank.*` (`5` ops), `exch.{open,close}` (`C2S`) | `dukkan.js`, `banka-depo.js`, `borsa.js` | `shop` (`7`) / `exchange` (`16`) | `shop.info`, `inv.update`, `bank.*`, `err.bank.internal` | `shop_window.gd`, `shop_npc.gd`, `storage_window.gd` | `LIVE` *(tx hardened Ph16)* |
| Teleport | `teleport.use`, `return.{start,cancel}`, `taction.teleport`, `revive.respond` (`C2S`) | `donus-isinlanma.js`, `dirilis-unique.js` | `misc` | `zone.transfer`, `revive.result` | `teleport_bar.gd`, `actions_window.gd` | `LIVE` |
| Chat/Social | `chat.{send,whisper}`, `friend.{list,add,remove}`, `block.{list,add,remove}`, `party.*` (`9` ops), `guild.*` (`4` ops) | `server.js`, `kucuk-sistemler.js`, `p16_compat`, `parti.js`, `lonca.js` | `chat` (`2`) / `misc` | `chat.recv`, `friend/block.*`, `party.update/assist`, `guild.*` | `chat_window.gd`, `social_window.gd`, `party_window.gd`, `guild_window.gd` | `LIVE` *(Ph16 ops pending Android)* |
| Trade/Stall | `trade.{request,respond,offerItem,retract,setGold,approve,unapprove,confirm,cancel}`, `stall.{open,update,modify,close,enter,leave,buy}` | `ticaret.js`, `tezgah.js` | `trade` (`9`) / `stall` (`6`) | Session/stall updates | `trade_window.gd`, `stall_window.gd` | `LIVE` (`PARTIALLY_WORKING`) |
| Pets/Mounts | `pet.{summon,dismiss,settings}`, `gpet.{summon,dismiss,command}`, `mount.{use,dismount}` | `binek-pet.js` | `inv` / `misc` | Pet/mount state | `pet_window.gd` | `LIVE` (`PARTIALLY_WORKING`) |
| Quests/Mall | `quest.{accept,abandon,claim}`, `mall.buy`, `premium.buy` | `gorev.js`, `kucuk-sistemler.js` | `quest` (`3`) / `shop` | `quest.*`, `inv.update`, `sys.mall.bought` | `quests_window.gd`, `mall_window.gd` | `LIVE` *(mall flush Ph16)* |
| PvP Cape | `pvp.cape.{on,off,state,revive}` (`C2S`) | `sistem_pvp.js` | `combat` / `misc` | Dual `pvp.cape` + `pvp.capeUpdate` + `pvp.cape.revive` | `pvp_cape.gd` | `LIVE` *(Android pending)* |
| Unique/Rank/Diag | `unique.{op,status.open,status.close}`, `rank.list`, `client.diag`, `world.ready` (`C2S`) | `dirilis-unique.js`, `p16_compat` | `misc` | `unique.status`, `rank.list` (`30s` cache) | `rankings_window.gd`, `unique_marks.gd`, `net.gd`, `main.gd` | `LIVE` *(Android pending)* |

---

## 3. Existing Godot `v8` UI Needing Server Implementation (`44` Deferred Messages)

| Group | Count | Exact `C2S` Messages | Godot Caller | Target Server Module & Expected Contract |
|---|---:|---|---|---|
| **Chest Rewards** | 2 | `chest.list`, `chest.claim` | `ui/chest_window.gd:40,56,145` | `chest_rewards` → `chest.list {items}`, `chest.claimed {id}`, `chest.claimedAll {left}` (`[VERIFIED]`!) |
| **Market v2** | 8 | `market.{list,mine,box,balance,sell,buy,cancel,claim}` | `ui/market_window.gd:147–1219` | `market` → `market.{meta,balance,list,mine,box,result}` (verify `query_body()` before coding!) |
| **Job / Caravan** | 15 | `job.{register,activate,info,leave,cancel}`, `caravan.{deposit,state}`, `cargo.unload`, `trade.{buy,deliver,pick,sell,shop,transport,walk}` | `jobs/job_client.gd`, `trade/trade_client.gd` | `job_caravan` (**keep caravan `trade.*` cleanly disambiguated from P2P `trade.*`!**) |
| **Events / CTF** | 4 | `event.{enter,key,register,revive}` | `event_window.gd:845`, `event_ctf.gd`, `solo_unique.gd` | `arena_ctf` (`[INFERRED]` payload — audit `event_ctf.gd` before coding!) |
| **Auto-Walk / Trace** | 4 | `autowalk.{start,stop}`, `trace.{start,stop}` | `ui/autowalk.gd:88,94`, `follow.gd:68,214` | `world` / `party` (`[UNKNOWN]` full route contract — inspect `autowalk.gd`) |
| **Loadouts** | 3 | `inv.loadout`, `loadout.{get,save}` | `inventory_window.gd`, `macro.gd:505,2753` | `character_state` (gear/skill loadout JSON) |
| **Avatar/Devil/Hwan** | 5 | `avatar.{bless,blessInfo}`, `devil.{activate,ignore}`, `hwan.activate` | `avatar_bless_window.gd`, `devil.gd`, `berserk.gd` | `inventory` / `combat` (audit exact formulas before coding!) |
| **Misc** | 3 | `unique.goActivity`, `guildboss.join`, `silk.redeem` | `event_window.gd:575,1025`, `silk_confirm.gd:25` | `unique` / `guild` / `economy` |

*(Plus `3` missing REST routes: `/api/v1/auth/captcha`, `/api/v1/auth/forgot/email`, `/api/v1/auth/password/request` — `404` pending SMTP/CAPTCHA integration.)*
