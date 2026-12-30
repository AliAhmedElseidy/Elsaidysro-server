# Phase 17 — `iBallo` Character Report (Level 80 + European Wizard/Cleric)

**Date:** 2026-12-30  
**Mode:** Transactional SQL update on `iBallo` (`CharID=3`) ONLY (`LIVE_POP=0` verified prior to write).  
**Backup:** `/opt/JOBSRO_STAGING/phase17/backups/iballo_pre_2026-12-30T09-35-42-627Z.json` (`chmod 600`)  
**Rollback Script:** `/opt/JOBSRO_STAGING/phase17/backups/iballo_rollback.mjs`  
**Apply Script:** `/opt/JOBSRO_STAGING/phase17/apply_iballo_lv80_wiz_cleric.mjs`

---

## 1. Identity & Pre-Change DB State (Important Discrepancy Resolved)

The previous game observation mentioned `"Lv 80 - Bogy"`. Direct database inspection proved that **`Elsaidy` (`CharID=2`, `chinaman_bogy`, Lv 80)** sits on the same account (`JID=3`, `StrUserID='AliElsaidy'`) right next to `iBallo`, whereas **`iBallo` (`CharID=3`, `europewoman_amazoness`) was actually Level 1**:

| Field | Pre-Change (`iBallo`) | Post-Change (`iBallo`) | `Elsaidy` (`CharID=2`, UNCHANGED) |
|---|---:|---:|---:|
| `CharID` | 3 | 3 | 2 |
| `UserJID` / `StrUserID` | 3 (`AliElsaidy`) | 3 (`AliElsaidy`) | 3 (`AliElsaidy`) |
| `RefObjID` / Style | `14894` (`europewoman_amazoness`) | `14894` (`europewoman_amazoness`) | `1908` (`chinaman_bogy`) |
| `CurLevel` / `MaxLevel` | `1` / `1` | **`80` / `80`** | `80` / `80` |
| `ExpOffset` / `SExpOffset` | `0` / `0` | `0` / `0` | `13325` / `320` |
| `Strength` / `Intellect` | `20` / `20` | **`20` / `257`** | `292` / `140` |
| `RemainStatPoint` | `0` | `0` (`20 + 79×3 = 257`) | `18` |
| `RemainSkillPoint` | `0` | **`50,000`** | `338,085` |
| `RemainGold` | `0` | `0` (UNCHANGED) | `4,945,000` |
| `HP` / `MP` | `200` / `200` | **`955` / `12,284`** | `13,957` / `6,691` |
| Zone (`WebCharZone`) | `europe_province` | `europe_province` | *(unchanged)* |
| Inventory (`_Inventory`) | 10 starter items (incl. `ITEM_EU_TSTAFF_01_A`) | **10 starter items (UNCHANGED)** | *(unchanged)* |

- **Exact Authoritative Formulas Used:**
  - `progress.json`: `maxLevel = 80`, `startingStats = { str: 20, int: 20 }`, `statPointsPerLevel = 3` (`combat.js:1295-1302` grants `+3 statPoints/level`, NO automatic `+1 STR/+1 INT`).
  - `ExpOffset = 0`: `xpToNext['80']` is `null` at cap 80; cumulative EXP 1→80 from `SRO_VT_SHARD._RefLevel.Exp_C` / `progress.json` is **`1,750,591,552`** (`xpToNext['79'] = 138,374,168`).
  - `HP = floor(20 × 10 × 1.02^79) = 955`, `MP = floor(257 × 10 × 1.02^79) = 12,284` (`combat.js:498-501`).
  - Pure-INT allocation puts all `79 × 3 = 237` earned stat points into INT (`20 + 237 = 257`).

---

## 2. European Masteries (`masteryTotalCapPerLevel.european = 2` → Max `160`)

| MasteryID | Code | Pre-Level | Post-Level | SP Cost (0→80) |
|---:|---|---:|---:|---:|
| `513` | `eu_warrior_mastery` | 0 | 0 | 0 |
| **`514`** | **`eu_wizard_mastery`** | 0 | **`80`** | `47,320` |
| `515` | `eu_rog_mastery` | 0 | 0 | 0 |
| `516` | `eu_warlock_mastery` | 0 | 0 | 0 |
| `517` | `eu_bard_mastery` | 0 | 0 | 0 |
| **`518`** | **`eu_cleric_mastery`** | 0 | **`80`** | `47,320` |

- **Total Mastery Levels:** `80 + 80 = 160` (**exact legal cap `80 × 2`**).
- **Total Mastery SP:** `94,640`.

---

## 3. Coherent Level 80 Wizard / Cleric Skill Configuration

All selected skills come strictly from `/opt/sro-mobile/app/server/data/skills.json`, verified `disabled !== true`, `experimentGated !== true`, `requiredMasteryLevel <= 80`, **every `requiredSkills` prerequisite satisfied**, and **100% mapped to `SRO_VT_SHARD._RefSkill`** via the exact `sistem_stat-ustalik.js` `haritaKur()` rule (`0` unmapped).

### Wizard Primary DPS (`28` groups, Two-Handed Staff `eu_tstaff` / passives)
- **Passives:** `Earth Spirit` (20), `Cold Spirit` (20), `Fire Spirit` (20), `Lightning Spirit` (20), `Intelligence` (5), `Magic Bound` (3)
- **Buffs:** `Life Control` (8), `Life Turnover` (2), `Earth Barrier` (3), `Earth Fence` (1)
- **Earth Nukes:** `Ground Charge` (13), `Ground Rave` (6), `Earth Shock` (14), `Earth Quake` (1)
- **Cold Nukes:** `Ice Bolt` (13), `Frozen Spear` (6), `Snow Wind` (14), `Blizzard` (1)
- **Fire Nukes:** `Fire Bolt` (20), `Meteor` (6), `Fire Blow` (14), `Salamander Blow` (1)
- **Lightning Nukes & Mobility:** `Lightning Bolt` (13), `Chain Lightning` (6), `Charged Wind` (14), `Charged Squall` (1), `Teleport` (3), `Aerial Teleport` (1)
- **Intentionally Excluded:** All `6` disabled Wizard groups (`Invisible`, `Crystal Invisible`, `Detect`, `Sprawl Detect`, `Fire Trap`, `Lava Trap`) and situational PvP debuffs (`Root`/`Mesh Root`, `Mana Drain`/`Mana Drought`, `Lightning Shock`/`Lightning Impact`).

### Cleric Support Sub-Class (`23` groups, Cleric Rod `eu_staff` / passives)
- **Passives (`reqWeapons = None`, active immediately):** `Heavenly Rage` (20), `Faith` (12), `Charity` (12), `Glory Armor` (11), `Favor Armor` (9)
- **Core Support / Healing / Revive:** `Bless Spell` (10), `Healing` (9), `Healing Breath` (4), `Healing Cycle` (9), `Healing Orbit` (1), `Recovery Division` (7), `Group Recovery` (7), `Holy Word` (7), `Holy Spell` (1), `Innocent` (7), `Integrity` (2), `Reverse` (5), `Grad Reverse` (3), `Reverse Oblation` (5), `Force Blessing` (8), `Mental Blessing` (8), `Body Blessing` (8), `Soul Blessing` (7)
- **Intentionally Excluded:** Cleric battle nukes (`Trial Cross`/`Justice Cross`/`Offering`/`Pure Offering`), `Over Healing`/`Glut Healing`, `Heaven Flash`/`Heaven Glare`, `Group Reverse`, and `Deity` overflow buffs.

### SP Accounting & Skill Row Verification

| Metric | Value |
|---|---:|
| Pre-existing starter `_CharSkill` rows (preserved) | `10` |
| New `_CharSkill` rows inserted | `532` |
| Total `_CharSkill` rows for `CharID=3` | **`542`** |
| Distinct JOBSRO skills loaded by `yukle()` logic | **`421`** |
| Mastery SP (`514` + `518`, 0→80) | `94,640` |
| Skill SP (all `421` ranks) | `302,005` |
| Total Spent SP | `396,645` |
| Remaining Unspent SP (`RemainSkillPoint`) | `50,000` |
| Total Equivalent SP | `446,645` |

---

## 4. Server Support & In-Game Activation Notes

- **Server skill kinds supported:** `sistem_beceri.js:175` handles `attack`, `nuke`, `buff`, `imbue`, `heal`, `debuff`, `cure`, `dance`, `teleport`; `sistem_dirilis-unique.js` handles `revive`. **Every selected skill kind is supported server-side.**
- **Weapon requirement note (important):** Because we did **NOT** grant arbitrary items/equipment, `iBallo` still holds only her starter `ITEM_EU_TSTAFF_01_A` (2H Staff, `eu_tstaff`):
  - **All Wizard skills** + **all 5 Cleric passives** (`reqWeapons = None`) activate immediately.
  - **Active Cleric skills** (`Bless Spell`, `Healing`, `Recovery Division`, `Reverse`, etc.) display in the Skills window and require equipping a Cleric Rod (`eu_staff`) in-game to cast.

---

## 5. Verification Performed (Honest Distinction)

- **Verified live on VPS:**
  - Single SQL transaction committed cleanly; post-commit re-read confirmed exact `CurLevel=80`, `STR=20`, `INT=257`, `HP=955`, `MP=12284`, `MasteryID 514=80 & 518=80`, `542` `_CharSkill` rows, `421` reloaded JOBSRO skill IDs, `10/10` starter skills preserved.
  - `WebListCharacters(JID=3)` returned both `Elsaidy` (Lv 80 `chinaman_bogy`) and `iBallo` (Lv 80 `europewoman_amazoness`) cleanly.
  - SHA-256 snapshot of `CharID=1` (`[GM] Admin`) and `CharID=2` (`Elsaidy`) verified **100% identical** before and after commit; `iBallo` gold and inventory verified unchanged.
- **Pending real-device Android verification (`SM-A165F`):**
  - Entering the world as `iBallo`, visually checking the Skills window display, casting Wizard nukes/buffs/Teleport with `ITEM_EU_TSTAFF_01_A`, and equipping a Cleric Rod to test Cleric casts.

### Rollback Command
```bash
node /opt/JOBSRO_STAGING/phase17/backups/iballo_rollback.mjs
```
