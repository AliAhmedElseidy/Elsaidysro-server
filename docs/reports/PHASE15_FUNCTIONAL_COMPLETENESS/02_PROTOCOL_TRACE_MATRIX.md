# Phase 15 — Report 02: Full Protocol Trace Matrix

**Audit Mode:** STRICT READ-ONLY  
**Date:** 2026-12-30  
**Scope:** **ALL** client outgoing WebSocket messages (`138` literal calls + `trade.setGold` via `_send_q` + `stall.*` via `MSG` dictionary + `bank.*` dynamic prefix), **ALL** `19` client REST `/api/v1/` calls, and **ALL** server `C2S` opcodes (`100` in `protocol.js`) + `sistem_pvp.js` custom handlers.

> [!IMPORTANT]
> Earlier Phase 12 audits used a narrow `.send(` regex and only found `40` client messages. Scanning all `216` `.gd` scripts in `client_p12/scripts/` for `send(`, `_send(`, `_send_q(`, and `MSG` dictionaries uncovered **`146` distinct client WS message types** (`138` literal + `trade.setGold` + `7` `stall.*` via `MSG` dict) plus `19` REST endpoints!

**Dispatch chain on server (`/opt/sro-mobile/app/server/server.js`):**
1. `L3059–3060`: Rate limiter (`ERR_RATE` / `kick`).
2. `L3062`: `if (t === 'auth')` → token / `resumeToken` → enters world & sends `zone.init`.
3. `L3101`: `PVP.handleMessage(ws, t, d)` (`sistem_pvp.js:194–295`).
4. `L3106`: `LOOP.mesaj(ws, t, d, q)` (`gameloop.js:386–391`).
5. `L3109`: `sistemlereDagit(ws, t, d, q)` (19 `sistem_*.js` modules).
6. `L3112–3398`: `switch (t)` (`ping`, `zone.ready`, `move.click`, `move.stop`, `chat.send`, `world.logout`, default: **silently returns if `!Object.values(C2S).includes(t)` at `L3395`!**).

---

## 1. Matched Client WS → Server Handlers (End-to-End Wired)

*(Note: "Android Tested" distinguishes real `SM-A165F` log/crash/file evidence vs source-only verification.)*

| Domain | Client Message | Client Source (`file:line`) | Server Handler (`file:line` / `protocol.js`) | DB / State | Android Tested | Status | Confidence |
|---|---|---|---|---|---|---|---|
| Auth | `auth` | `net.gd:698` | `server.js:3062` | `WebSession`, `_Char`, `kalicilik` | Yes | `VERIFIED_WORKING` | HIGH |
| Logout | `world.logout` | `net.gd:1065`, `ui/logout_window.gd:114` | `server.js:3373` (`C2S:87`) | Saves & closes socket | Yes | `VERIFIED_WORKING` | HIGH |
| World | `move.click`, `move.stop` | `main.gd:2612,3240,3249` | `server.js:3144,3258` (`C2S:16,17`) | `nav.js` + `world.json` + RAM (`WebCharZone`) | Yes (`JG/SM/HT`) | `PARTIALLY_WORKING` | HIGH |
| Combat | `target.set`, `target.clear` | `main.gd:2551,2562` | `gameloop.js:386,387` (`C2S:18,19`) | RAM `ws.hedefId` | Yes | `VERIFIED_WORKING` | HIGH |
| Combat | `combat.attack`, `combat.stop` | `macro.gd:969,1202`, `main.gd:2733` | `gameloop.js:388,389`, `sistem_pvp.js:280` | 10 Hz loop, `combat.event` | Yes | `VERIFIED_WORKING` | HIGH |
| Combat | `loot.pickup` | `main.gd:2531,5839` | `gameloop.js:390` (`C2S:50`) | `kalicilik` queue | Yes (indirect) | `VERIFIED_WORKING` | MEDIUM-HIGH |
| Combat | `respawn.request` | `main.gd:2934`, `ui/revive_prompt.gd:176` | `gameloop.js:391` (`C2S:80`) | RAM + `zone.init` | No | `NOT_TESTED` | HIGH |
| Skills | `skill.cast`, `buff.cancel` | `macro.gd:960`, `main.gd:2792`, `ui/buff_cancel.gd:21` | `sistem_beceri.js:3320,3321`, `sistem_dirilis-unique.js:1861`, `sistem_pvp.js:285` | RAM + combat/VFX broadcast | Partial | `VERIFIED_WORKING` | MEDIUM-HIGH |
| Stats | `stats.allocate`, `mastery.raise`, `skill.learn` | `ui/char_window.gd:210`, `ui/skill_window_orig.gd:587,783` | `sistem_stat-ustalik.js:647–649` (`C2S:32–34`) | `_Char`, `_CharSkillMastery(20)`, `_CharSkill(336)` | Partial | `VERIFIED_WORKING` | HIGH |
| Macro | `macro.save`, `autopotion.save`, `hotbar.save` | `macro.gd:436,438`, `ui/ui_root.gd:1019` | `protocol.js:34`, `sistem_arayuz-durumu.js` (`C2S:24,30,31`) | `WebCharUi(1)` + device JSONs | Yes (`hotbar_2`, `macro_full_2`) | `VERIFIED_WORKING` | HIGH |
| Inv | `inv.move`, `inv.use`, `inv.split`, `inv.destroy` | `ui/inventory_window.gd:1381,1494,1496`, `macro.gd:989` | `sistem_envanter.js:769–772` (`C2S:43,47–49`) | `kalicilik` → `_Inventory`/`_Items` + `WebCharInventory` | Partial (`bag` saves) | `PARTIALLY_WORKING` | HIGH |
| Inv/Shop | `item.reset` | `ui/inventory_window.gd:1500` | `protocol.js:48` (`C2S:94`) | `sistem_gelistirme` / `kalicilik` | No | `NOT_TESTED` | HIGH |
| Alchemy | `item.enhance`, `stone.apply` | `ui/alchemy_window.gd:1043,1066,2053` | `protocol.js:36,39` (`C2S:39,53`) | RAM → `kalicilik` | No | `NOT_TESTED` | MEDIUM-HIGH |
| Shop | `shop.buy`, `shop.sell`, `item.repair`, `item.repairHammer` | `macro.gd:2290`, `ui/shop_window.gd:142,790`, `ui/inventory_window.gd:1630` | `sistem_dukkan.js:663–666` (`C2S:42,51,52,54`) | `_Char.RemainGold` + `kalicilik` | No | `NOT_TESTED` | HIGH |
| Bank | `bank.` + `{depositGold,withdrawGold,depositItem,withdrawItem,moveItem}` | `ui/storage_window.gd:858` (dynamic prefix) | `sistem_banka-depo.js:734–738` (`C2S:95,105–108`) | `WebBank(7)`, `_AccountJID.Gold` (tx=0!) | No (DB has 7 rows) | `PARTIALLY_WORKING` | HIGH |
| Teleport | `teleport.use`, `return.start`, `return.cancel`, `taction.teleport`, `revive.respond` | `main.gd:2663`, `ui/actions_window.gd:213`, `ui/teleport_bar.gd:166`, `ui/revive_prompt.gd:165` | `sistem_donus-isinlanma.js:886–889`, `sistem_dirilis-unique.js:1862` | `WebCharMarks(1)` (tx=1!) | Partial (`JG/SM/HT`) | `PARTIALLY_WORKING` | HIGH |
| Chat | `chat.send`, `chat.whisper` | `main.gd:3303`, `ui/chat_window.gd:444` | `server.js:3269`, `sistem_kucuk-sistemler.js:2355` | RAM broadcast / PM | No | `NOT_TESTED` | HIGH |
| Pets | `pet.summon`, `pet.dismiss`, `pet.settings` | `ui/pet_window.gd:255,533`, `macro.gd:5162` | `sistem_binek-pet.js:2372–2374` | `WebCharPet(1)` | Partial | `PARTIALLY_WORKING` | HIGH |
| GPets | `gpet.summon`, `gpet.dismiss`, `gpet.command` | `ui/pet_window.gd:537,550,847`, `ui/actions_window.gd:224` | `sistem_binek-pet.js:2375–2377` | `WebCharGrowthPet(1)` | Yes (`CRUMB win pet`) | `PARTIALLY_WORKING` | HIGH |
| Mounts | `mount.use`, `mount.dismount` | `main.gd:2848`, `ui/pet_window.gd:443` | `sistem_binek-pet.js:2370,2371` | RAM + `kalicilik` | No | `NOT_TESTED` | HIGH |
| Party | `party.{create,invite,respond,leave,kick,lead,match}` (7) | `ui/party_window.gd:331–389`, `ui/party_match_window.gd:87` | `sistem_parti.js:1262–1268` | RAM + `WebPartyMatch(2)` | Partial (`party_last.cfg`) | `PARTIALLY_WORKING` | HIGH |
| Guild | `guild.{create,manage,bank,query}` (4) | `ui/guild_window.gd:297–324`, `ui/storage_window.gd:743` | `sistem_lonca.js` (`C2S:121–124`) | `WebGuild*(1/1/2)` auto-created FIFO | No | `PARTIALLY_WORKING` | HIGH |
| Trade P2P | `trade.{request,respond,offerItem,retract,setGold,approve,unapprove,confirm,cancel}` (9) | `ui/trade_window.gd:131–729` (`setGold` via `_send_q` at `L342`) | `sistem_ticaret.js` (`C2S:55–63`) | RAM → `kalicilik` (no tx!) | No | `PARTIALLY_WORKING` | HIGH |
| Stall | `stall.{open,update,modify,close,enter,leave,buy}` (7) | `ui/stall_window.gd:49–50` (`MSG` dict) | `sistem_tezgah.js:838–849` (`C2S:109–115`) | RAM only (`owner_left` closes!) | No | `PARTIALLY_WORKING` | HIGH |
| Quest | `quest.{accept,abandon,claim}` (3) | `ui/quests_window.gd:172–180` | `sistem_gorev.js:900–902` (`C2S:116–118`) | `_CharQuest(23)` (tx=0) | No (DB has 23 rows) | `VERIFIED_WORKING` | MEDIUM-HIGH |
| Mall/Prem | `mall.buy`, `premium.buy` (2) | `ui/mall_window.gd:621` | `sistem_kucuk-sistemler.js:2379,2380` | `WebWallet(1)`, `WebPremium(12)` (tx=0!) | Partial (`mall_live.json`) | `PARTIALLY_WORKING` | HIGH |
| Exchange | `exch.open`, `exch.close` (2) | `ui/mall_window.gd:153,170`, `ui/storage_window.gd:161,174` | `sistem_banka-depo.js:732,733`, `sistem_borsa.js:1271,1272` | UI shell open/close only | No | `PARTIALLY_WORKING` | HIGH |
| Unique | `unique.op` (1) | `ui/rankings_window.gd:162` | `sistem_dirilis-unique.js:1863` | `WebUniqueKill(0)` | No | `PARTIALLY_WORKING` | HIGH |

**Total matched client WS message families:** `70` literal + `5` `bank.*` (`"bank." + op`) + `7` `stall.*` (`MSG` dict) + `1` `trade.setGold` (`_send_q`) = **`83` matched individual message types** *(note: exact `bank.*` sub-ops verified in `sistem_banka-depo.js:734–738`)*.

---

## 2. ALL 67 Unmatched Client WS Messages (Silently Dropped at `server.js:3395`!)

| System Group | Count | Exact Unmatched Messages | Client Source | Verdict |
|---|---:|---|---|---|
| **Job / Caravan / Trade Run** | 15 | `job.{register,activate,info,leave,cancel}`, `caravan.{deposit,state}`, `cargo.unload`, `trade.{buy,deliver,pick,sell,shop,transport,walk}` | `jobs/job_client.gd:148–479`, `trade/trade_client.gd:135–763`, `ui/trade_cart_window.gd:235`, `ui/trade_deal_window.gd:182` | `UI_ONLY` (not implemented on server) |
| **Market v2** | 8 | `market.{balance,box,buy,cancel,claim,list,mine,sell}` | `ui/market_window.gd:147–1219` | `UI_ONLY` (server has `auction.op` instead — schema mismatch) |
| **Friends & Block** | 6 | `friend.{add,list,remove}`, `block.{add,list,remove}` | `ui/social_window.gd:131–291`, `ui/ui_root.gd:1984–1987` | `UI_ONLY` (`WebSocialLink:0`) |
| **PvP Cape (Mismatch!)** | 4 | `pvp.cape.{on,off,revive,state}` | `pvp_cape.gd:87,160,163,170,172,175` | **BROKEN MISMATCH** — server handles `pvp.cape` only (`sistem_pvp.js:197`) and emits `pvp.capeUpdate` |
| **Events / CTF / Solo Unique** | 4 | `event.{enter,key,register,revive}` | `ui/event_window.gd:845`, `event_ctf.gd:317,1090,1190`, `events/solo_unique.gd:90` | `UI_ONLY` |
| **Inventory Extras** | 4 | `inv.{autostack,drop,loadout,sell}` | `ui/inventory_window.gd:1185,1489,1492`, `macro.gd:2413` | `UI_ONLY` (merchant uses `shop.sell`, NOT `inv.sell`!) |
| **Auto-Walk & Trace** | 4 | `autowalk.{start,stop}`, `trace.{start,stop}` | `ui/autowalk.gd:88,94`, `follow.gd:68,214` | `UI_ONLY` |
| **Avatar Bless / Chest / Devil / Hwan** | 7 | `avatar.{bless,blessInfo}`, `chest.{claim,list}`, `devil.{activate,ignore}`, `hwan.activate` | `ui/avatar_bless_window.gd:55,239`, `ui/chest_window.gd:40,56`, `devil.gd:156,471`, `berserk.gd:164` | `UI_ONLY` |
| **Loadouts** | 2 | `loadout.{get,save}` | `macro.gd:505,2753`, `ui/macro_orig.gd:91` | `UI_ONLY` |
| **Party Extras** | 2 | `party.{assist,resync}` | `main.gd:5906`, `ui/party_window.gd:866` | `UI_ONLY` |
| **Unique Extras** | 2 | `unique.{goActivity,status.open}` | `ui/event_window.gd:575`, `ui/unique_marks.gd:27,44` | `UI_ONLY` |
| **Misc (1 each)** | 9 | `client.diag`, `guildboss.join`, `rank.list`, `settings.save`, `shop.info`, `silk.redeem`, `view.players`, `world.logout.cancel`, `world.ready` | `net.gd:1696,2048`, `ui/event_window.gd:1025`, `ui/rankings_window.gd:485`, `ui/shop_window.gd:91`, `ui/silk_confirm.gd:25`, `settings_store.gd:543`, `ui/logout_window.gd:200`, `main.gd:676` | `UI_ONLY` *(note: `world.ready` is telemetry only; server emits `zone.ready` itself at `server.js:3116`!)* |

---

## 3. Server-Side Handlers with ZERO Godot Client Callers (`BACKEND_ONLY`)

| Message(s) | Server Handler | Evidence / Impact |
|---|---|---|
| `duel.request`, `duel.respond`, `duel.cancel`, `pvp.attack`, `char.inspect` | `sistem_pvp.js:205–291` | 0 refs in `client_p12/scripts/` (built for Unity / future client) |
| `auction.op` | `sistem_kucuk-sistemler.js:2378` | Client uses `market.*` instead (`0` `auction.op` refs!) |
| `exch.{place,cancel,withdrawGold,stake,claimStake,mockDeposit,mockWithdraw}` | `sistem_borsa.js:1273–1279` | Client only sends `exch.open` / `exch.close` |
| `carrier.op` | `sistem_kucuk-sistemler.js:2369` | `WebCharCarrier:0`, 0 client refs |
| `profession.learn`, `profession.scroll`, `gather.start`, `gather.cancel` | `sistem_meslek.js` (`C2S:35–37,41`) | `WebCharProfession:0`, 0 client refs |
| `stone.craft`, `item.expand`, `item.spscroll` | `sistem_gelistirme` / `sistem_kucuk-sistemler.js:2377` | 0 client refs |
| `zone.ready` | `server.js:3115` | Intentional — server self-invokes (`L3116`) |

---

## 4. Client REST `/api/v1/` Audit (`16 HIT`, `3 MISS`)

| Endpoint | Client Caller | Server Handler | Status |
|---|---|---|---|
| `/api/v1/auth/login`, `/register`, `/session`, `/logout`, `/me`, `/forgot/question`, `/forgot/reset` | `net.gd`, `ui/login/login_flow.gd` | `server.js:1212–1230` (`routes_auth.js`) | `VERIFIED_WORKING` (rate-limited) |
| `/api/v1/characters`, `/api/v1/characters/` | `net.gd:167,190`, `login_flow.gd:174,386` | `server.js:1203,1372,1377` | `VERIFIED_WORKING` |
| `/api/v1/public/security-questions` | `login_flow.gd:329` | `server.js:1469` | `VERIFIED_WORKING` |
| `/api/v1/public/health`, `/channels`, `/public/mall?client=godot`, `/client/crash` | `net.gd`, `mall_window.gd`, `p20zf_crash_report.gd` | `client_endpoints.js:564–617` | `VERIFIED_WORKING` (live `200`/`202` on `SM-A165F`!) |
| `/api/v1/bug-reports`, `/api/v1/feature-requests` | `ui/bug_report_window.gd:179,181` | `server.js:1417,1452` (`admin_bildirim.js`) | `NOT_TESTED` (`0` rows in SQL) |
| **`/api/v1/auth/captcha`** | `ui/login/login_flow.gd:872` | **NONE** | **`UI_ONLY` (404)** |
| **`/api/v1/auth/forgot/email`** | `ui/login/login_flow.gd:893` | **NONE** | **`UI_ONLY` (404)** |
| **`/api/v1/auth/password/request`** | `ui/secret_code_dialog.gd:35` | **NONE** | **`UI_ONLY` (404)** |
