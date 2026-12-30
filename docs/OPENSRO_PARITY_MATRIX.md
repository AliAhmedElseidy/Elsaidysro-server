# OpenSRO 1:1 Gameplay Parity Matrix (JOBSRO Reference)

**Date:** `2026-12-30`  
**Reference:** `opensro-dev/opensro` (`fd767c0`, AGPL-3.0 — **behavioral reference ONLY, zero AGPL code copied**).  
**Preserved Architecture:** `Godot 4.7.2 ARM64` → `JSON/WSS PROTO=10` → `Node.js` → `SQL Server 2022`.

Status legend:
- `LIVE` — Verified end-to-end on live server & DB.
- `REPO_READY` — Implemented + automated unit tests passing in `Elsaidysro-server` (pending production deploy approval).
- `PARTIAL` — Core works, specific parity sub-features remain.
- `GAP` — Not yet implemented on server.

| Area | Feature / System | JOBSRO Module(s) | Status | Parity Notes & Remaining Gaps |
| :--- | :--- | :--- | :--- | :--- |
| **Character & Skills** | Creation, stats, mastery, skill learning, resets | `charcreate.js`, `routes_auth.js`, `sistem_stat-ustalik.js`, `sistem_gelistirme.js` | `LIVE` | EU (`2×Lv` cap) + CH (`3×Lv` cap), vSRO `_CharSkill`/`_CharSkillMastery` persistence. |
| **Character & Skills** | Berserk / Hwan (`hwan.activate`) | `sistem_opensro_parity.js`, `berserk.gd` | `REPO_READY` | 5-pip kill gauge, `60s` active timer, `1.5×` multiplier hook, `hwan.update` + `entity.hwan`. Pending wire into `gameloop.js`/`combat.js` speed+dmg boost on deploy. |
| **Character & Skills** | Weapon/Skill Loadouts (`loadout.get/save`) | `sistem_opensro_parity.js`, `macro_orig.gd`, `weapon_pick.gd` | `REPO_READY` | Additive `WebCharLoadout` + `16 KB` guard; eliminates login `unmapped` spam. |
| **Movement & Nav** | Server-owned `bacak` movement, colliders, water, slopes | `bacak.js`, `nav.js`, `terrain.js`, `server.js` | `LIVE` | Authoritative pathing, `boundsU` clamp, CC/stall locks. |
| **Movement & Nav** | `trace.start/stop` & `autowalk.start/stop` | `sistem_opensro_parity.js`, `follow.gd`, `autowalk.gd` | `REPO_READY` | Server-validated target & clamped `bacakKur` autowalk. |
| **Combat & PvP** | PVE auto-attack, skills, buffs, imbues, death, respawn | `gameloop.js`, `combat.js`, `sistem_beceri.js`, `sistem_yerinde-dirilis.js` | `LIVE` | Shared `combat.hasarCekirdegi()`. |
| **Combat & PvP** | PvP Cape & 1v1 Duel | `sistem_pvp.js` | `PARTIAL` | Works; Phase C security/parity task planned to route through `combat.hesaplaPvpHasari()` with real skill/MP/CD/`safeUntil`/cape-CD checks (see `docs/security/PVP_DAMAGE_DECISION.md`). |
| **Combat & PvP** | Open-world PK / Murderer state | — | `GAP` | Needs karma/murderer penalty design + Godot client UI review. |
| **Monsters & Quests** | Spawning, AI roaming, aggro, drops, EXP, uniques | `gameloop.js`, `gezinme.js`, `sistem_dirilis-unique.js` | `LIVE` | 64 unique nest separation + live timers; DPS meter overlay future batch. |
| **Monsters & Quests** | Quests (accept/progress/abandon/claim) | `sistem_gorev.js` | `LIVE` | Persisted in `SRO_WEB_GAME` + live kill hook. |
| **Inventory & Gear** | Equip/unequip, `+10`, variance, 9/9 blues, repair, alchemy | `kalicilik.js`, `esya.js`, `sistem_envanter.js`, `sistem_gelistirme.js` | `LIVE` | Hybrid `SRO_VT_SHARD._Items`/`_Inventory` + `WebCharInventory` (384 slots). |
| **Inventory & Gear** | Reward Chest / Mailbox (`chest.list/claim`) | `sistem_opensro_parity.js`, `ui/chest_window.gd` | `REPO_READY` | Additive `WebCharChest` + atomic bag-full check + single/all claim. |
| **Storage & Trading** | Storage/bank (`bank.*`), P2P trade (`trade.*`), Stalls (`stall.*`) | `sistem_banka-depo.js`, `sistem_ticaret.js`, `sistem_tezgah.js` | `LIVE` | Hardening plan (SQL tx + replay guard) tracked in ELSAIDY GUARD Phase C. |
| **Economy & Market** | NPC Shops, Mall, Premium, Gold/Silk Exchange | `sistem_dukkan.js`, `sistem_borsa.js`, `sistem_kucuk-sistemler.js` | `LIVE` | `WebWallet` atomic Jade/Silk debit + `999.99B` gold cap. |
| **Economy & Market** | Escrow Flea Market (`market.*` Gold & Silk) | `sistem_market.js`, `ui/market_window.gd` | `REPO_READY` | 5% tax, 48h TTL, 10m cancel hold, anti-self-buy, bait-and-switch check, mutex, `WebMarketListing` + `WebMarketBox`. |
| **Social & Guilds** | Guilds, guild bank, parties, party match, friends, block, rankings | `sistem_lonca.js`, `sistem_parti.js`, `sistem_p16_compat.js` | `LIVE` | Full persistence + live chat channels. |
| **Job & Caravans** | Profession tools/crafting/gather | `sistem_meslek.js` | `PARTIAL` | Crafting/gather live; full Job Trader/Hunter/Thief caravan runs (`job.*`, `caravan.*`, `trade.shop/buy/sell/deliver`) remain `GAP`. |
| **Fortress War** | Registration, structures, gates, capture, taxation | — | `GAP` | Major multi-week subsystem requiring dedicated map/UI/state design (beyond current `v8` APK contracts). |
| **Events** | Event schedule & registration (`event.list/register/leave`) | `sistem_opensro_parity.js`, `event_window.gd`, `event_ctf.gd` | `REPO_READY` | Serves live CTF/Zealot/GuildBoss schedule & queue; full arena match engines (`event.enter`, `CTF` flags, `Survival Arena`) remain `GAP`. |
| **Anti-Cheat** | ELSAIDY GUARD (Phase B foundation) | `server/guard/*.js`, `docs/security/` | `REPO_READY` | Monitor-only default, zero auto-permanent-bans, optional SQL sink. |
