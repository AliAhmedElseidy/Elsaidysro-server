# Phase 15 — Report 05: Database & Persistence Audit

**Audit Mode:** STRICT READ-ONLY (zero SQL writes, schema changes, or data modifications; only `sys.tables` / `INFORMATION_SCHEMA` / `SUM(p.rows)` queried!)  
**Date:** 2026-12-30  
**SQL Engine:** SQL Server (`SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME`)  
**Confidence Level:** HIGH

---

## 1. Live Table Counts (Proof of Actually Exercised Persistence)

### `SRO_WEB_GAME` (`39` Tables Inspected)

| Table | Rows | System | Persistence Status |
|---|---:|---|---|
| `WebLoginLog` / `WebSession` / `WebAuth` / `WebSecurity` / `WebSecurityQuestion` | `77` / `33` / `1` / `1` / `6` | Auth & Sessions | **LIVE & USED** |
| `WebCharStyle` | `16` | Character Creation | **LIVE & USED** |
| `WebCharZone` | `2` | Last Zone / Coords | **LIVE & USED** |
| `WebCharInventory` / `WebCharInventoryEk` | `6` / `10` | Fallback Item Storage | **LIVE & USED (heavy churn — see §3!)** |
| `WebBank` / `WebBankInfo` | `7` / `0` | Account Storage | `WebBank` **USED**; `WebBankInfo` unused |
| `WebCharPet` / `WebCharGrowthPet` | `1` / `1` | Grab & Growth Pets | **LIVE & USED** |
| `WebCharMarks` | `1` | Death / Return / TP Cooldown | **LIVE & USED** |
| `WebCharUi` | `1` | Hotbar / Macro / Auto-Potion | **LIVE & USED** |
| `WebGuild` / `WebGuildMember` / `WebGuildLog` | `1` / `1` / `2` | Guilds *(auto-created schema!)* | **LIVE & USED** *(stale comment in `sistem_lonca.js:411` claimed missing!)* |
| `WebGuildApplication` / `WebGuildChest` / `WebGuildPenalty` | `0` / `0` / `0` | Guild Apps / Vault / Penalty | Schema live, **untested** |
| `WebPartyMatch` / `WebPartyMatchApplication` | `2` / `0` | Party Match Board | `WebPartyMatch` **USED** |
| `WebWallet` / `WebPremium` / `WebReferral` | `1` / `12` / `12` | Silk / Premium / Referrals | **LIVE & USED** |
| `WebAchievement`, `WebAuction`, `WebAuctionBid`, `WebBugReport`, `WebCharCarrier`, `WebCharProfession`, `WebExchangeOrder`, `WebExchangeTrade`, `WebFeatureRequest`, `WebGmLog`, `WebSocialLink`, `WebStake`, `WebUniqueKill` | **`0`** each | Misc / Unused / Backend-Only | **Schema exists, 0 rows (never verified live!)** |

### `SRO_VT_SHARD` (Key Tables)

| Table | Rows | Note |
|---|---:|---|
| `_AccountJID` / `_User` / `_Char` | `13` / `3` / `4` | Active accounts & characters |
| `_Inventory` / `_Items` | `720` / `179` | Primary vSRO inventory (`kalicilik.js`) |
| **`_InventoryForAvatar`** | **`15`** | **EXISTS, but `kalicilik.js:342` refuses to map avatar slots to it!** |
| `_CharSkill` / `_CharSkillMastery` | `336` / `20` | Skill & Mastery persistence (`sistem_stat-ustalik.js`) |
| `_CharQuest` | `23` | Active/completed quests (`sistem_gorev.js`) |
| `_Guild` / `_GuildMember` | `1` / `0` | Unused by `sistem_lonca.js` (uses `WebGuild*` in `SRO_WEB_GAME`!) |

---

## 2. Transaction & Atomicity Audit Across All Server Modules

*(Static scan of `tx = sql.Transaction / BEGIN TRAN / COMMIT / ROLLBACK`, `req = .request()`, and `emptyCatch` across active `.js` files.)*

| Module | SQL `request()` | `sql.Transaction` | Risk Rating | Exact Finding |
|---|---:|---:|---|---|
| `kalicilik.js` (`969L`) | `6` | **`8`** | LOW-MEDIUM | Strong transactional save/load + `yukle()` guard before `kaydet()` (`L97`) prevents silent wipes. **Defect:** `L342` dumps avatar & non-mapped items into `WebCharInventory` on every save! |
| `db.js` (`291L`) | `19` | **`3`** | LOW | Transactional account creation / session operations. |
| `sistem_donus-isinlanma.js` (`1,019L`) | `3` | **`1`** | LOW | Uses tx + idempotent `ALTER TABLE` for `tpReadyAt` (`L421–423`). |
| **`sistem_banka-depo.js` (`1,185L`)** | **`11`** | **`0`** | **HIGH** | Deposits/withdrawals modify `WebBank` + `_AccountJID.Gold` + in-memory `ch.bag` **without a DB transaction**; notes race condition with `sistem_borsa.js` (`L369–371`). |
| **`sistem_stat-ustalik.js` (`737L`)** | **`15`** | **`0`** | **MEDIUM-HIGH** | Uses FIFO queue `kuyrukla()` (`L453`) to serialize `_CharSkillMastery` / `_CharSkill` / `_Char.RemainSP`, **but no SQL tx** — mid-sequence crash can desync SP vs learned skills. |
| **`sistem_kucuk-sistemler.js` (`2,583L`)** | `2` (+ helper) | **`0`** | **HIGH** | Updates `_Char.RemainGold` (`L646`) and `WebWallet.jadeUnits` (`L764,771`) separately from inventory grants (`mall.buy`, `premium.buy`, `auction.op`) with **no SQL tx**! |
| **`sistem_borsa.js` (`1,307L`)** | `1` (+ pool) | **`0`** | **HIGH** | Documented at `L106–110`: **`WebExchangeOrder` has NO locked-gold column** — escrow lives in RAM and would diverge on server restart! |
| **`sistem_binek-pet.js` (`2,599L`)** | `8` | **`0`** | **MEDIUM** | Writes `WebCharPet`/`WebCharGrowthPet` without tx across item/scroll state changes. |
| **`sistem_gorev.js` (`1,044L`)** | `3` | **`0`** | **MEDIUM** | Debounced `15s` write window (`ILERLEME_YAZ_MS`); crash before flush loses recent kill progress. |
| **`sistem_lonca.js` (`1,887L`)** | `3` (+ FIFO) | **`0`** | **MEDIUM** | Auto-runs `sistem_lonca_sema.sql` safely (`CREATE OR ALTER`, no `DROP`, `L430–455`) + module-level FIFO `YAZIM_ZINCIRI` (`L464`). Good fix for prior race condition, still lacks cross-table SQL tx. |
| **`sistem_parti.js` (`1,377L`)** | `5` | **`0`** | LOW | Only `WebPartyMatch` board persisted; live parties are intentionally ephemeral RAM. |
| **`sistem_tezgah.js` (`930L`)** | `0` | **`0`** | **MEDIUM** | Active stalls are **100% RAM-only** (`L134,928`); crash/restart drops stall view; item/gold mutations depend on `kalicilik` flush. |
| **`sistem_ticaret.js` (`985L`)** | `0` | **`0`** | **MEDIUM** | P2P trade does zero direct SQL (`L156`); delegates entirely to `kalicilik` save loop after swap. Crash between trade swap and periodic save risks rollback. |
| **`sistem_pvp.js` (`302L`)** | `0` | **`0`** | LOW | Cape & duels are 100% RAM-only (no PvP history or penalty persistence). |
| **`sistem_beceri.js` / `sistem_gelistirme.js` / `sistem_dukkan.js`** | `0`–`1` | **`0`** | **MEDIUM** | Gold/item mutations rely on async `kalicilik` saves; `sistem_dukkan.js` modifies `_Char` directly without tx wrapping item addition. |

---

## 3. Confirmed Data-Integrity Issues (Read-Only Evidence)

1. **`_InventoryForAvatar` & Backup-Table Churn (`kalicilik.js:342`, `sunucu-2026-12-29T22-23-24-pid1942459.log`):**
   - `CharID=2` logs `kalicilik: char 2 - 23 esya vSRO'ya, 5 esya yedege` (jumping to **`6 esya yedege`** at `22:32:08Z` once `bag[1] pet_wolf_flute` was added!).
   - Firing **every ~1 second** during active play (`22:32:18..32Z` = 14 saves in 14 seconds!), putting extra write load on SQL Server and leaving `reverse_return_scroll`, `avatar_angel_wing_dress_dress`, `pet_wolf_flute`, etc. outside `_Inventory`/`_InventoryForAvatar` (invisible to native vSRO tools).
2. **In-Memory Exchange Escrow (`sistem_borsa.js:106–110`):** Missing locked-gold column in `WebExchangeOrder` means restarting `sro-mobile` while open buy orders exist loses escrow tracking.
3. **Dual-Pool Gold Races (`sistem_banka-depo.js:369–371` vs `sistem_borsa.js`):** Both touch `_AccountJID.Gold` without distributed locking or transactions.
4. **No `emptyCatch` abuse:** Good news — `0` empty `catch {}` blocks found across all `28` server files scanned!
5. **Dual Guild Stores (`WebGuild` vs `_Guild`):** `sistem_lonca.js` writes to `SRO_WEB_GAME.dbo.WebGuild*` (`1` guild), leaving `SRO_VT_SHARD.dbo._Guild` (`1` guild, `0` members) decoupled.
