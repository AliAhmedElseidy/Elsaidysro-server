# Phase 15 — Report 09: Missing Features & Gaps

**Audit Mode:** STRICT READ-ONLY  
**Date:** 2026-12-30  
**Scope:** Complete inventory of missing gameplay features, `UI_ONLY` islands, `BACKEND_ONLY` islands, and unported PC/vSRO 1.188 content — keeping clear what can be fixed **without** replacing the JOBSRO APK!

---

## 1. Major `UI_ONLY` Features (Client Sends Messages, Server Has 0 Handlers)

| Feature | Unmatched Messages | Client Files | Fixable Without Replacing APK? | Priority |
|---|---|---|---|---|
| **Job / Trader / Hunter / Thief / Caravan** | `15`: `job.{register,activate,info,leave,cancel}`, `caravan.{deposit,state}`, `cargo.unload`, `trade.{buy,deliver,pick,sell,shop,transport,walk}` | `jobs/job_client.gd`, `trade/trade_client.gd`, `ui/trade_cart_window.gd`, `ui/trade_deal_window.gd` | **YES** (server-side module + DB schema matching exact client contract!) | HIGH (core Silkroad identity!) |
| **Friends & Block Lists** | `6`: `friend.{add,list,remove}`, `block.{add,list,remove}` | `ui/social_window.gd`, `ui/ui_root.gd` | **YES** (server handler backed by existing `WebSocialLink` table!) | HIGH |
| **Market v2 (`market.*`)** | `8`: `market.{balance,box,buy,cancel,claim,list,mine,sell}` | `ui/market_window.gd` | **YES** (server adapter bridging `market.*` to existing `WebAuction` / `sistem_kucuk-sistemler.js`!) | MEDIUM-HIGH |
| **PvP Cape Protocol (`pvp.cape.*`)** | `4`: `pvp.cape.{on,off,revive,state}` *(server has `pvp.cape`)* | `pvp_cape.gd` | **YES** (server-side compatibility shim in `sistem_pvp.js` emitting `pvp.cape.{state,revive,bar}` & `pvp.cape`!) | HIGH |
| **Events / CTF / Solo Unique / Guild Boss** | `5`: `event.{enter,key,register,revive}`, `guildboss.join` | `ui/event_window.gd`, `event_ctf.gd`, `events/solo_unique.gd` | **Partial** (server event logic + **needs** `ctf`/`sook_ctf`/`survival_colosseum` zones in PCK if arenas enabled!) | MEDIUM |
| **Inventory Extras** | `4`: `inv.{autostack,drop,loadout,sell}` | `ui/inventory_window.gd`, `macro.gd` | **YES** (server handlers in `sistem_envanter.js` + `shop.sell` alias!) | HIGH |
| **Loadouts (`loadout.*`) & Auto-Walk (`autowalk.*`) & Trace (`trace.*`)** | `6`: `loadout.{get,save}`, `autowalk.{start,stop}`, `trace.{start,stop}` | `macro.gd`, `ui/autowalk.gd`, `follow.gd` | **YES** (server-side handlers!) | MEDIUM |
| **Devil Spirit / Berserk (`hwan`) / Avatar Bless / Chest** | `7`: `devil.{activate,ignore}`, `hwan.activate`, `avatar.{bless,blessInfo}`, `chest.{list,claim}` | `devil.gd`, `berserk.gd`, `ui/avatar_bless_window.gd`, `ui/chest_window.gd` | **YES** (server-side handlers!) | MEDIUM |
| **Rankings / Silk Redeem / Shop Info / Unique Status / Party Extras / Logout Cancel / View / Settings / Diag** | `12`: `rank.list`, `silk.redeem`, `shop.info`, `unique.{goActivity,status.open}`, `party.{assist,resync}`, `world.logout.cancel`, `view.players`, `settings.save`, `client.diag`, `world.ready` | Multiple UI scripts | **YES** (server-side handlers / telemetry sink!) | LOW-MEDIUM |
| **Auth Extras (REST)** | `3`: `/api/v1/auth/captcha`, `/forgot/email`, `/password/request` | `ui/login/login_flow.gd`, `ui/secret_code_dialog.gd` | **YES** (server REST endpoints) | LOW |

> [!TIP]
> **Notice how huge this preservation insight is:** Almost **EVERY** single `UI_ONLY` gap (`67` WS messages + `3` REST endpoints) can be implemented **100% server-side in Node.js + SQL Server**, matching the exact packet contracts already baked into the original JOBSRO `v8` APK — **without touching or replacing the APK!**

---

## 2. Major `BACKEND_ONLY` Features (Server Ready, Zero Godot Client Callers)

| Feature | Server Location | Notes |
|---|---|---|
| **1v1 Duels & `pvp.attack` & `char.inspect`** | `sistem_pvp.js:205–291` | Built for Unity client; Godot `client_p12` has zero callers |
| **Auction (`auction.op`)** | `sistem_kucuk-sistemler.js:2378` | Godot sends `market.*` instead |
| **Silk/Gold Exchange Orderbook & Staking (`exch.*`)** | `sistem_borsa.js:1273–1279` | Godot only sends `exch.open`/`exch.close`; missing escrow column in `WebExchangeOrder` |
| **Professions & Gathering (`profession.*`, `gather.*`)** | `sistem_meslek.js` | `887` resource nodes loaded at boot (`WebCharProfession:0`), 0 Godot callers |
| **Carrier (`carrier.op`), `stone.craft`, `item.expand`, `item.spscroll`** | `sistem_kucuk-sistemler.js`, `sistem_gelistirme.js` | 0 Godot callers |

---

## 3. World, Zone & Asset Parity Gaps (from Phase 14 Cross-Check)

1. **`move.json` (`0/5` provinces)** — highest-value small asset fix (`~160 KB` total; fixes client/server water & slope desync without touching the APK via a tiny patch PCK!).
2. **`nav_p8.bin` (`0/5` provinces, `34.5 MiB`)** — only import if server `nav.js` is verified to match exact same blocker geometry!
3. **3 Missing Event Zones (`2.29 MiB`):** `ctf`, `sook_ctf`, `survival_colosseum` (plus `12` other arena/hideout zones in `data/zones.json` not in `server/world.json`).
4. **PC-only visual/audio extras:** `assets/ui/hd` (`1,421` PC-only entries), `assets/audio/vsro` (`687`), `assets/map/detail` (`390`), `assets/town_life/anim` (`82`), `assets/event/sook` (`83`), `assets/items/avatars` (`49`), `assets/anims/{loco,mobs}` (`36`), `hwan_hair_{man,woman}` (`6`).
5. **vSRO 1.188 raw assets (`extracted_pk2/`):** `3,432` baked terrain lightmaps (`Map/*/*.t`, `0%` in Godot PCKs), `30+` unused `Music/*.ogg` tracks, `15` special/Cap-120 zones (intentionally deferred outside Cap 80 core).
6. **Known upstream exclusions (intentionally disabled in JOBSRO changelog `0014`/`0018`):** `Tag Point`, stealth/mask lines, `Fire Combustion`/`Vision Fire Combustion`.

---

## 4. Real-Device Verification Gaps (All `NOT_TESTED` on `SM-A165F`)

- `donwhang_province` and `europe_province` (0 visits in crash logs)
- `v8` `char_select.gd` / `char_create.gd` safe-area visual fixes
- `v8` `p20zf_crash_report.gd` background-stall fix (`CRUMB PAUSED`)
- Full end-to-end UI flows: Quest accept/claim, NPC buy/sell/repair, Alchemy enhance/stone, Storage deposit/withdraw, Guild create/bank, P2P Trade, Player Stall, Unique kill/drop, Mount ride/dismount, ≤4 GB RAM budget-device behavior
