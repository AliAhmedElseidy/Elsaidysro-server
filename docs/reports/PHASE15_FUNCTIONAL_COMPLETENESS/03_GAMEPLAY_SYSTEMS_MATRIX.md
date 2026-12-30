# Phase 15 — Report 03: Gameplay Systems Completeness Matrix

**Audit Mode:** STRICT READ-ONLY  
**Date:** 2026-12-30  
**Scope:** Detailed end-to-end breakdown of all **16 required gameplay systems** plus sub-systems, distinguishing UI existence, backend existence, SQL persistence, and real `SM-A165F` Android proof.

---

## Master Matrix (16 Required Systems + Key Sub-Systems)

| # | System / Sub-System | Classification | Client Code (`client_p12/scripts/`) | Server Code (`app/server/`) | DB Proof (Live SQL Count) | Android Device Proof | Confidence |
|---:|---|---|---|---|---|---|---|
| **1** | **Login, Character Select & Creation** | **`PARTIALLY_WORKING`** | `ui/login/login_flow.gd`, `login_scene.gd`, `char_select.gd`, `char_create.gd` | `routes_auth.js`, `charcreate.js`, `server.js:1212–1377` | `WebAuth:1`, `WebLoginLog:77`, `WebSession:33`, `_Char:4`, `WebCharStyle:16` | **Yes** (`v7` & `v8` boot/login/charsel; `v8` UI fixes not yet screenshot-confirmed) | HIGH |
| 1a | Captcha / Forgot Email / Secret Code Password Req | `UI_ONLY` | `login_flow.gd:872,893`, `secret_code_dialog.gd:35` | Missing | — | No | HIGH |
| **2** | **Movement & World Transitions** | **`PARTIALLY_WORKING`** | `main.gd:260–308,2612,3240`, `nav.gd:147–1287` | `server.js:3144–3265`, `bolge.js`, `nav.js` | `WebCharZone:2`, `WebCharMarks:1` | **Partial** (`JG`, `SM`, `HT` visited; `DW`/`EU` untested) | HIGH |
| 2a | Water & Slope Collision Parity (`move.json`) | `NOT_IMPLEMENTED` *(on mobile)* | `nav.gd:148,164–189` (returns early when absent!) | `world.json` HAS `water=140/70/124/139/68`, `slopeOverrides=2/1` | Static JSON | Client/server desync possible | HIGH |
| 2b | `nav_p8.bin` upgraded nav mesh | `NOT_IMPLEMENTED` *(on mobile)* | `main.gd:285` sets `p24f_dev=true`, `nav.gd:1285` falls back to `nav.bin` | Uses `nav.bin` | Static `.bin` | Falls back silently | HIGH |
| **3** | **Monsters, Targeting, Attacks & Damage** | **`VERIFIED_WORKING`** | `main.gd:2531–2733`, `macro.gd:969,1202` | `gameloop.js:386–391`, `combat.js`, `gezinme.js` | `7,350` spawns, `158` mobs (`sunucu` log) | **Yes** (`BEAT2` active `monster:22` in `JG`, `SM`, `HT`) | HIGH |
| **4** | **Skills, Mastery, Buffs & Imbues** | **`VERIFIED_WORKING`** | `ui/skills_window.gd`, `ui/skill_window_orig.gd:587,783`, `ui/buff_cancel.gd:21`, `main.gd:2792` | `sistem_stat-ustalik.js:647–649`, `sistem_beceri.js:3320–3321` | `_CharSkill:336`, `_CharSkillMastery:20` | **Partial** (combat loops ran; individual skill parity unlogged) | MEDIUM-HIGH |
| 4a | Berserk (`hwan.activate`) & Devil Spirit (`devil.*`) | `UI_ONLY` | `berserk.gd:164`, `devil.gd:156,471` | Missing | — | No | HIGH |
| **5** | **Inventory, Equipment & Storage** | **`PARTIALLY_WORKING`** | `ui/inventory_window.gd`, `ui/storage_window.gd:858`, `ui/alchemy_window.gd` | `sistem_envanter.js:769–772`, `sistem_banka-depo.js:734–738`, `kalicilik.js` | `_Inventory:720`, `_Items:179`, `WebBank:7`, `WebCharInventory:6`, `WebCharInventoryEk:10` | **Partial** (`bag` saves visible every ~1s in `1942459.log`) | HIGH |
| 5a | Quick-Sell (`inv.sell`), Drop (`inv.drop`), Auto-Stack (`inv.autostack`) | `UI_ONLY` | `ui/inventory_window.gd:1185,1489,1492` | Missing (`shop.sell` exists for NPC only) | — | No (silently dropped) | HIGH |
| 5b | Avatar Slot SQL Mapping (`_InventoryForAvatar`) | `NOT_IMPLEMENTED` | — | `kalicilik.js:342` (`BELIRSIZ` fallback) | `_InventoryForAvatar:15` untouched by node saves | **Yes** (`5–6` items backed up in logs!) | HIGH |
| 5c | Bag Expansion (`item.expand`), `item.spscroll` | `BACKEND_ONLY` | `0` refs in `client_p12` | `sistem_kucuk-sistemler.js:2377`, `protocol.js:34` | `WebBankInfo:0` | No | HIGH |
| **6** | **NPC Interactions, Shops & Teleport** | **`PARTIALLY_WORKING`** | `ui/shop_window.gd:91,142,790`, `ui/actions_window.gd:213`, `ui/teleport_bar.gd:166`, `main.gd:2663` | `sistem_dukkan.js:663–666` (`33` NPCs), `sistem_donus-isinlanma.js:886–889` (`35` TPs) | `WebCharMarks:1` (tx=1!) | **Partial** (`JG`/`SM`/`HT` transitions) | MEDIUM-HIGH |
| 6a | `shop.info` dynamic shop lookup | `UI_ONLY` | `ui/shop_window.gd:91` | Missing | — | No | HIGH |
| **7** | **Quests & Rewards** | **`VERIFIED_WORKING`** | `ui/quests_window.gd:172–180` | `sistem_gorev.js:900–902` (`81` defs) | `_CharQuest:23` | **Not directly logged** (`NOT_TESTED` in Android UI) | MEDIUM-HIGH |
| **8** | **Pets & Mounts** | **`PARTIALLY_WORKING`** | `ui/pet_window.gd:255–847`, `ui/actions_window.gd:224`, `main.gd:2848` | `sistem_binek-pet.js:2370–2377` | `WebCharPet:1`, `WebCharGrowthPet:1` | **Yes** (`CRUMB win pet`, `growth_pet:1` in Report `#8`!) | HIGH |
| **9** | **Party, Friends & Chat** | **`PARTIALLY_WORKING`** | `ui/party_window.gd`, `ui/party_match_window.gd`, `ui/chat_window.gd`, `ui/social_window.gd` | `sistem_parti.js:1262–1268`, `server.js:3269`, `sistem_kucuk-sistemler.js:2355` | `WebPartyMatch:2`, `WebPartyMatchApplication:0` | **Partial** (`party_last.cfg` on `SM-A165F`) | HIGH |
| 9a | Friends & Block (`friend.*`, `block.*`) | `UI_ONLY` | `ui/social_window.gd:131–291`, `ui/ui_root.gd:1984–1987` | Missing | `WebSocialLink:0` | No (silently dropped) | HIGH |
| 9b | `party.assist`, `party.resync`, `trace.{start,stop}` | `UI_ONLY` | `main.gd:5906`, `ui/party_window.gd:866`, `follow.gd:68,214` | Missing | — | No | HIGH |
| **10** | **Guild & Guild Storage** | **`PARTIALLY_WORKING`** | `ui/guild_window.gd:297–324`, `ui/storage_window.gd:743` | `sistem_lonca.js` (auto-schema + FIFO write queue) | `WebGuild:1`, `WebGuildMember:1`, `WebGuildLog:2`, `WebGuildChest:0`, `WebGuildPenalty:0` | No | MEDIUM |
| 10a | Guild Boss Join (`guildboss.join`) | `UI_ONLY` | `ui/event_window.gd:1025` | Missing | — | No | HIGH |
| **11** | **PvP & Capes** | **`PARTIALLY_WORKING`** *(broken in APK)* | `pvp_cape.gd:87–175` | `sistem_pvp.js:194–294` | **0 SQL tables** (in-memory only!) | No | HIGH |
| 11a | PvP Cape Toggle (`pvp.cape.{on,off,revive,state}`) | `BLOCKED_BY_DEPENDENCY` | `pvp_cape.gd:87,160,163,175` | `sistem_pvp.js:197` listens for `'pvp.cape'` ONLY & sends `'pvp.capeUpdate'` | RAM only | Broken protocol contract! | HIGH |
| 11b | 1v1 Duels, `pvp.attack`, `char.inspect` | `BACKEND_ONLY` | `0` refs in `client_p12` | `sistem_pvp.js:205–291` | RAM only | No | HIGH |
| **12** | **Trade (P2P) & Stalls** | **`PARTIALLY_WORKING`** | `ui/trade_window.gd:131–729`, `ui/stall_window.gd:49–50` | `sistem_ticaret.js` (9 msgs), `sistem_tezgah.js:838–849` (7 msgs) | **0 SQL tx** (RAM → `kalicilik`; stalls close on disconnect!) | No (`NOT_TESTED`) | MEDIUM |
| **13** | **Job / Trader / Hunter / Thief** | **`UI_ONLY`** | `jobs/job_client.gd:148–479`, `trade/trade_client.gd:135–763`, `ui/trade_cart_window.gd:235` | **0 handlers** (`15` msgs dropped at `server.js:3395`) | — | No | HIGH |
| **14** | **Unique Monsters & Drops** | **`PARTIALLY_WORKING`** | `ui/rankings_window.gd:162`, `ui/unique_marks.gd:27,44`, `ui/event_window.gd:575` | `sistem_dirilis-unique.js:1861–1863` (`6` uniques, `64` spawns, `changelog 0023` drops) | `WebUniqueKill:0` | No (`NOT_TESTED`) | MEDIUM-HIGH |
| 14a | `unique.status.open`, `unique.goActivity` | `UI_ONLY` | `ui/unique_marks.gd:27,44`, `ui/event_window.gd:575` | Missing | — | No | HIGH |
| **15** | **Auto-Hunt & Macros** | **`PARTIALLY_WORKING`** | `macro.gd:436,438,960–5222`, `ui/macro_orig.gd`, `ui/autowalk.gd` | `sistem_arayuz-durumu.js` (`macro.save`, `autopotion.save`, `hotbar.save`) | `WebCharUi:1` + local JSONs | **Yes** (`hotbar_2`, `macro_full_2`, `macro_p20p_2`) | HIGH |
| 15a | Loadouts (`loadout.*`, `inv.loadout`), Auto-Walk (`autowalk.*`) | `UI_ONLY` | `macro.gd:505,2413,2753`, `ui/autowalk.gd:88,94` | Missing | — | No | HIGH |
| **16** | **Mall & Premium Systems** | **`PARTIALLY_WORKING`** | `ui/mall_window.gd:55,153,170,621`, `ui/silk_confirm.gd:25`, `ui/market_window.gd` | `client_endpoints.js:578`, `sistem_kucuk-sistemler.js:2379–2380`, `sistem_borsa.js` | `WebWallet:1`, `WebPremium:12`, `WebExchange*:0`, `WebAuction*:0` | **Partial** (`mall_live.json` cached `HTTP 200` on `SM-A165F`!) | HIGH |
| 16a | `silk.redeem`, `chest.*`, `avatar.bless*`, `market.*` (8 msgs) | `UI_ONLY` | `ui/silk_confirm.gd:25`, `ui/chest_window.gd`, `ui/avatar_bless_window.gd`, `ui/market_window.gd` | Missing | — | No | HIGH |
| 16b | `exch.{place,cancel,stake,claimStake,withdrawGold,mock*}`, `auction.op` | `BACKEND_ONLY` | `0` refs in `client_p12` | `sistem_borsa.js:1273–1279`, `sistem_kucuk-sistemler.js:2378` | `WebExchange*:0`, `WebStake:0`, `WebAuction*:0` | No | HIGH |
| **X** | *Extra Backend-Only:* Professions / Gathering / Stone Craft / Carrier | `BACKEND_ONLY` | `0` refs in `client_p12` | `sistem_meslek.js`, `sistem_gelistirme.js`, `sistem_kucuk-sistemler.js:2369` | `WebCharProfession:0`, `WebCharCarrier:0` | No | HIGH |
| **Y** | *Extra UI-Only:* Events / CTF / Solo Unique / Rankings `rank.list` / `view.players` / `settings.save` / `client.diag` | `UI_ONLY` | `event_ctf.gd`, `events/solo_unique.gd`, `ui/rankings_window.gd:485`, `settings_store.gd:543`, `net.gd:1696,2048` | Missing | `WebAchievement:0` | No | HIGH |
