# 04 — Node.js End-to-End Script Call Graph (`/opt/sro-mobile/app/server/`)

> Every arrow below traces an actual code path verified statically with exact `file:line` anchors (`CONFIRMED_PUBLIC_SOURCE` / `AUTHORIZED_LOCAL_SOURCE`).

---

## 1. Master Request Dispatch Diagram

```mermaid
flowchart TD
    G["Godot Client (net.gd:581-698)"] -->|"JSON {t,d,q}"| S["server.js:3018 ws.on('message')"]
    S --> RL["server.js:3033 hizKapisi(ws,t) [gozlem:true]"]
    RL -->|"t==='auth'"| A["server.js:3037 ticket / resumeJetonlari"]
    A --> DA["server.js:2810 dunyayaAl -> modulleriYukle + KALICI.yukle"]
    DA --> GI["giris.js girisAkisi -> zone.init + env.clock + batch"]
    RL -->|"isAuthed"| PVP["server.js:3076 PVP.handleMessage (sistem_pvp.js:194)"]
    PVP -->|"false"| LP["server.js:3081 LOOP.mesaj (gameloop.js:385)"]
    LP -->|"false"| SD["server.js:3084 sistemlereDagit (21 modules, server.js:2438)"]
    SD -->|"false"| SW["server.js:3086 switch(t): ping/zone.ready/move.*/chat.send/world.logout"]

    SD --> M1["sistem_envanter.js -> kalicilik.js -> _Items/_Inventory + WebCharInventory"]
    SD --> M2["sistem_beceri.js -> combat.js / durumlar.js -> buffs/cast/skill.fire"]
    SD --> M3["sistem_gorev.js -> _CharQuest (15s flush + close hook)"]
    SD --> M4["sistem_lonca.js -> WebLoadGuilds / WebSaveGuild* / WebSetGuildChestSlot"]
    SD --> M5["sistem_parti.js -> RAM + WebPartyMatch"]
    LP --> DB1["server.js:3475 100ms dirty -> AUTH.saveCharProgress (routes_auth.js:1063)"]
```

---

## 2. Exact Per-System Call Trace Table (`WS/REST → Dispatcher → Handler → System → DB/SP → Response → Client`)

| System | Entry / Dispatcher | Handler (`file:line`) | System Logic | DB Function / Table / SP | Server Response (`s2c` / HTTP) | Godot Client Handler (`CLIENT_EVIDENCE`) |
|---|---|---|---|---|---|---|
| **Auth Register** | `server.js:1190` | `routes_auth.js:504` | Rate limit `429`, `MIN_PASSWORD_LEN=8`, `md5vsro` | `execute('WebRegisterAccount')` (`:552`) → `TB_User`, `WebAuth`, `WebSecurity` | `200 {token, sessionToken}` | `login_flow.gd` |
| **Auth Login** | `server.js:1193` | `routes_auth.js:569` | Rate limit `429`, `verifyPassword` (`scrypt`) | `WebGetAuth` (`:578`) + `WebCreateSession` (`:620`) + `WebLoginLog` | `200 {token, sessionToken, account}` | `net.gd:132` |
| **Session Refresh** | `server.js:1196` | `routes_auth.js:627` | Token renewal | `WebResolveSession` (`:630`) → `WebSession` | `200 {token}` | `net.gd:144` |
| **Char Create** | `server.js:1355` | `routes_auth.js:1330` | Forced `jangan_province`, Starter Pack (`50k` gold + pots + reverse) | `WebCreateCharacter` (`:1367`), `UPDATE _Char (397)`, `WebCharInventory` | `201 {character}` | `char_create.gd` |
| **Char Delete** | `server.js` (`/characters/:id`) | `routes_auth.js:1544` | Soft/perm delete | `WebDeleteCharacter` (`:1570`) → `_DeleteCharPermanently_NoTX` | `200` | `char_select.gd` |
| **Char Save (Auto/Close)** | `server.js:3475` / `:3403` | `routes_auth.js:1063` | `ilerlemeImzasi` + `KAYIT_UCUSTA` *(close skips both!)* | `UPDATE _Char` (`:1086`, **`HP>=1`!**) + `bolgeyiKaydet` + `KALICI.kaydet` | *(none)* | — |
| **Move Click / Stop** | `server.js:3119` / `:3233` | `server.js` `switch(t)` | `bacakKur` / `nav.js` / `dead` gate | Periodic `saveCharProgress` (`_Char.PosX/Z`) | `entity.move`, `entity.stop` | `net.gd:678`, `follow.gd:70` |
| **Combat & Respawn** | `server.js:3081` | `gameloop.js:388,391` | `combat.js` damage/crit/block, `aid` timing | `_Char` (XP/Gold/HP) on dirty tick | `combat.event`, `combat.death`, `entity.hp`, `vitals.update` | `main.gd:2730,2931` |
| **Loot Pickup** | `server.js:3081` | `gameloop.js:390` | `15s` owner lock, `3u` range | `KALICI.kaydet` → `_Items`/`_Inventory` + `WebCharInventory` | `entity.pickup`, `inv.update` | `main.gd:2528` |
| **Inventory Ops** | `server.js:3084` | `sistem_envanter.js:769-772` | `inv.move/use/split/destroy` (`800ms` pot CD) | `envanterYayinla` (`:220`) → `kalicilik.js:829` (2 DB txs) | `inv.update`, `vitals.update`, `fx.itemUsed` | `inventory_window.gd` |
| **Skills & Buffs** | `server.js:3084` | `sistem_beceri.js:3320` | `bicheon` sword/blade guard (`:663`), queue, `durumlar.js` | RAM buffs; learned skills in `_CharSkill` | `cast.start/ok/cancel`, `skill.fire`, `buffs.update` | `main.gd:2789`, `skills_window.gd` |
| **Stats / Mastery / Learn** | `server.js:3084` | `sistem_stat-ustalik.js:647-649` | Point checks & caps | `_CharSkill` (`:348`), `_CharSkillMastery`, `_Char` | `stats.update`, `mastery.update`, `skills.update` | `skills_window.gd:1369,1380` |
| **Quests** | `server.js:3084` | `sistem_gorev.js:900-902` | FNV-1a QuestID mapping | `_CharQuest` (`:47`), `15s` flush + `cikis()` | `quest.catalog/state/progress` | `ui_root.gd` |
| **Party & Party Match** | `server.js:3084` | `sistem_parti.js:1262-1268` | In-memory party + match board | `WebPartyMatch` (`:96`) / `Application` | `party.update/invited/left/matchBoard` | `party_window.gd`, `party_match_window.gd` |
| **Guild** | `server.js:3084` | `sistem_lonca.js` | Ranks, bank, applications, logs | `WebLoadGuilds`/`WebSaveGuild` (`:412`), `WebSetGuildChestSlot` (`:548`) | `guild.state/bankState/log/directory` | `guild_window.gd:297-324` |
| **Trade (P2P)** | `server.js:3084` | `sistem_ticaret.js` | Two-party lock & confirm | Atomic swap via `kalicilik` | `trade.incoming/update/close`, `inv.update` | `trade_window.gd` |
| **Stalls** | `server.js:3084` | `sistem_tezgah.js:838,849` | Owner/viewer lock, buy tx | `kalicilik` + `_Char.RemainGold` | `stall.own/view/board`, `inv.update` | `stall_window.gd` |
| **Storage / Bank** | `server.js:3084` | `sistem_banka-depo.js:734-736` | NPC range check | `_Chest` (`:63`) + `WebBank` (`:61`) / `WebBankInfo` | `bank.items`, `inv.update` | `storage_window.gd` |
| **Exchange (Borsa)** | `server.js:3084` | `sistem_borsa.js:1273-1274` | Order book & stakes | `WebPlaceOrder`, `WebGetWallet` (`:95`), `WebExchange*` | `exch.book/wallet/orders/trades/stakes` | `mall_window.gd:153,170` |
| **Mall / Auction** | `server.js:3084` | `sistem_kucuk-sistemler.js:2378-2379` | Purchase & bid logic | `WebWallet` (`:190`), `WebAuction` (`:191`) | `inv.update`, `auction.list/mine/notice` | `mall_window.gd` |
| **Teleport / Return** | `server.js:3084` | `sistem_donus-isinlanma.js:886-889` | `reverse_return_scroll` (`2.5s`) / premium | `WebCharMarks` (`:169`) + `bolgeGecisi` | `return.begin/end`, `zone.transfer` | `teleport_bar.gd` |
| **Pets & Mounts** | `server.js:3084` | `sistem_binek-pet.js:2370-2375` | HGP, summon, speed hooks | `WebCharGrowthPet` (`:864`), `WebCharPet` (`:872`) | `pet.state`, `gpet.state`, `mount.update` | `pet_window.gd` |
| **Unique & Revive** | `server.js:3084` | `sistem_dirilis-unique.js:1862-1863` | 6 uniques + Elsaidy Gold/Silk reward | `WebWallet` (`:725`), `WebUniqueKill` | `unique.timers/board`, `revive.offer/result` | `revive_prompt.gd` |
| **PvP / Duel / Inspect** | `server.js:3076` | `sistem_pvp.js:197,205,256` | Safe-zone check, cape mismatch, 1v1 duel | RAM only (`activeDuels`, `ch.pvpCape`) | `pvp.capeUpdate`, `duel.*`, `char.inspectData` | *(Incompatible w/ `pvp_cape.gd` without adapter!)* |
