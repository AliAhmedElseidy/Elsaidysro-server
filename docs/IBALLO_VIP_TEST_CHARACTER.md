# `iBallo` VIP Test Character Loadout (Phase 21)

**Date:** `2026-12-30`  
**Target Account:** `AliElsaidy` (`JID=3`)  
**Target Character:** `iBallo` (`CharID=3`, `europewoman_amazoness`, `Lv 80`, `STR=20`, `INT=257`)  
**Execution Scope (Owner-Approved A1 + A2):** Character rows only (`_Char`, `_Items`, `_Inventory`, `WebCharInventory`, `WebCharInventoryEk`) with `LIVE_POP=0` gate, `0600` JSON backup, and rollback script.

> **Shared Account Tables Intentionally Untouched (A2):**  
> `WebBank` (`Storage`, 7 existing rows), `WebWallet` (`Silk`/`Jade`: `499,998,000`), and `WebPremium` (`VIP`: `null`) are account-wide (`JID=3`) and shared with `Elsaidy` (`CharID=2`). None of them were modified. `CharID=1` (`[GM] Admin`), `CharID=2` (`Elsaidy`), and `TB_User` verified byte-identical via SHA-256 before and after commit.

---

## 1. Resources Updated on `iBallo` (`CharID=3`)

| Field | Before | After | Notes |
| :--- | ---: | ---: | :--- |
| `RemainGold` | `0` | **`100,000,000,000`** | Matches `[GM] Admin`; leaves `899.9B` headroom below `999,999,999,999` cap |
| `RemainSkillPoint` | `39,362` | **`10,000,000`** | Matches `[GM] Admin` |
| `HP` / `MP` (base stored) | `573` / `12,284` | `955` / `12,284` | Live gear boosts `maxHp` to **`4,784`** and `maxMp` to **`16,113`** |
| `WebWallet` (`jadeUnits`) | `499,998,000` | `499,998,000` | Untouched (already ~500M, shared with `JID=3`) |
| `WebBank` (`Storage`) | `7` rows | `7` rows | Untouched (shared with `JID=3`) |
| `WebPremium` (`VIP`) | `null` | `null` | Untouched (shared with `JID=3`) |

---

## 2. Equipped Gear (14 Pieces — Degree 8 Seal of Sun `_gold`, `+10`, Max Variance, 9/9 Legal Full Blue)

- **Weapon (`eu_tstaff08_gold`):** `ITEM_EU_TSTAFF_08_C_RARE`, `+10`, `variance=34359738367` (`31/31` across 7 groups), `dur=226/226`, 9/9 blues (`STR +5`, `INT +5`, `DUR +120%`, `HR +40%`, `Crit +2`, `Evade Block +100`, `Luck +6`, `Astral +6`, `Immortal +6`).
- **Armor (`eu_clothes08_{head,shoulder,chest,gloves,pants,boots}_gold`):** 6/6 EU Robe SoS, `+10`, `variance=1073741823` (`31/31` across 6 groups), 9/9 legal blues (`head`/`chest`/`pants`: `STR +5`, `INT +5`, `HP +400`, `MP +400`, `DUR +120%`, `ER +40%`, `Luck +6`, `Astral +6`, `Immortal +6`; `shoulder`/`gloves`/`boots`: `STR +5`, `INT +5`, `DUR +120%`, `ER +40%`, `Solid +6`, `Repair +6`, `Luck +6`, `Astral +6`, `Immortal +6`).
- **Accessories (`eu_earring08_gold`, `eu_necklace08_gold`, 2× `eu_ring08_gold`):** `+10`, `variance=1023` (`31/31` across 2 groups), 9/9 legal blues (`STR +5`, `INT +5`, `FB/ES/BU/PS/ZB Resist +20%`, `Luck +6`, `Immortal +6`).
- **Avatars (stored in `WebCharInventory` `Kap='equip'`):** `avatar_angel_wing_dress_dress`, `avatar_pirate_hat`, `avatar_pirate_attach`.

### Computed Live Derived Stats (`combat.turetilmis()`, verified via `kalicilik.yukle()`)
- `maxHp`: **`4,784`** | `maxMp`: **`16,113`**
- `magAtk`: **`3,309 – 3,916`** | `physAtk`: `24 – 26`
- `physDef`: **`764`** | `magDef`: **`1,563`**
- `physAbsorb`: **`91.7%`** | `magAbsorb`: **`91.7%`**
- `hitRatio`: **`114`** | `parryRatio`: **`409`** | `critRating`: **`4`**
- `statusResists`: **`{ fb: 80, es: 80, bu: 80, ps: 80, zb: 80 }`**

---

## 3. Inventory Loadout (`124 / 384` Slots Filled — `260` Slots Left Free for Testing)

- **All remaining EU Degree 8 Seal of Sun (`_gold`) Weapons & Shield (`+10`, maxVar, 9/9 blues):** `eu_staff08_gold` (Cleric Rod), `eu_harp08_gold`, `eu_darkstaff08_gold`, `eu_sword08_gold`, `eu_tsword08_gold`, `eu_axe08_gold`, `eu_dagger08_gold`, `eu_crossbow08_gold`, `eu_shield08_gold`.
- **Additional EU Degree 8 Seal of Sun (`_gold`) Armor Sets (`+10`, maxVar, 9/9 blues):** full 6-piece Light (`eu_light08_*_gold`) + full 6-piece Heavy (`eu_heavy08_*_gold`).
- **Potions & Mobility (max stacks):** `hp_potion_05` (×3), `mp_potion_05` (×3), `vigor_potion_05` (×3), `pill_universal_05` (×2), `pill_purification_04` (×2), `hp_grain_01` (×2), `mp_grain_01` (×2), `vigor_grain_01` (×2), `speed_potion_01` (×3).
- **Alchemy & Materials:** `elixir_{weapon,armor,shield,accessory}` (×2 stacks of 50 each), `lucky_powder_01..08` (+2 extra stacks of `08`), `wood_01..05` (1000 each), `stone_01..05` (1000 each), `profession_{axe,pickaxe}`, `profession_scroll_{enchanter,handyman}`.
- **Scrolls & Utilities:** `stat_reset_scroll`, `mastery_reset_scroll`, `repair_hammer` (×2), `auctioneer`, `{inventory,storage,carrier}_expansion`, `sp_saver`, `sp_scroll_01/02` + `sp_scroll_03` (×2).
- **Mounts & Pets:** `horse_c1/c2` + `horse_c3` (×2), `pet_wolf_flute`, `pet_wolf_white_flute`, `pet_{rabbit,monkey,cat,goldpig}_scroll`, `pet_revival_grass`, `pet_hgp_potion_01` (×2), `cos_hp_potion_01/02` + `cos_hp_potion_03` (×2).
- **Remaining Avatars:** all other 19 avatars from `itemstats.json`.

Storage routing verified: `100` rows in `SRO_VT_SHARD.dbo._Items`/`_Inventory` (`28` `WebCharInventoryEk` metadata rows), `38` rows in `SRO_WEB_GAME.dbo.WebCharInventory` (3 avatars + 8 elixir stacks + 27 extra-items scrolls/mats/tools).

---

## 4. Verification & Rollback

- **Round-trip verified:** `kalicilik.yukle()` loaded `ok=true`, **`equipCount=14`**, **`bagCount=124`** with exact `+10`, `variance`, `9/9 blues`, and `maxDur`.
- **Untouched check:** `CharID=1`, `CharID=2`, `WebBank`, `WebWallet`, `WebPremium` SHA-256 identical before & after (`4b8f1e5099683fae...`).
- **`WebListCharacters(JID=3)`** returned both `Elsaidy` (unchanged) and `iBallo` (`100B` gold, `10M` SP).
- **Backup & Rollback:** Private `chmod 600` backup JSON and rollback script stored locally on the host (never committed to Git).
- **Pending real-device check (`SM-A165F`):** Enter world as `iBallo`, visually verify `+10` glow, 9/9 blue tooltips, avatar render, Cleric Rod swap, potions/macro, and alchemy/profession items.
