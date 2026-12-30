# PvP Damage Formula Comparison & Shared Interface Decision

**Date:** `2026-12-30`  
**Status:** Design & Empirical Analysis Complete (Phase B) — **No runtime edit to `sistem_pvp.js` until Phase C tests are approved.**

---

## 1. Formula Comparison (`combat.hasarCekirdegi()` vs `sistem_pvp.js:146-156`)

### Current Legacy PvP (`sistem_pvp.js:146-156`)
- `aAtk = max(25, str*1.4 + int*0.9 + aLv*5)`
- `dDef = max(15, str*0.45 + int*0.45 + dLv*2.5)`
- `dmg = max(12, round((aAtk - dDef*0.38) * (skillId ? 1.45 : 1.0) * variance(0.88..1.12)))`
- Crit (`14%`): `x1.85`; Block (`12%`): `x0.45`.
- **Verified Problems:**
  1. Ignores equipped weapon, armor, `+plus`, `mastery`, `blockRatio`, `parryRatio`, `critRating`, and `physAbsorb`/`magAbsorb`.
  2. Accepts any fabricated `skillId` string for `1.45x` multiplier every `450ms` (no `knownSkills`, mana, weapon, or cooldown check).
  3. Does not check `safeUntil`, `tezgahAcik`, or `ticaretAktif`.

### Shared Server Core (`combat.js:826-857` `hasarCekirdegi()`)
- Uses `turetilmis()` (real gear, `+plus`, armor, `MAAT` mastery, `physBalancePct`/`magBalancePct`, `critRating`, `blockRatio`, `hitRatio`/`parryRatio`, `physDef`/`magDef`).
- `combat.json` already exposes `damageScale.playerVsPlayer` (currently `100` — **identity/no-op!**).

---

## 2. Empirical Measurements (Real Server Data: `combat.json` + `itemstats.json`)

| Matchup | Target HP (bare) | Legacy Melee | Legacy Skill (`1.45x`) | Core `playerVsPlayer=100` (`100%` / `145%`) | Core `playerVsPlayer=50` (`100%`) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `Lv1` bare -> `Lv1` bare | `200` | `43` | `63` | `2` / `4` (`Crit 5`) | `1` |
| `Lv1 sword01` -> `Lv1` | `200` | `43` | `63` | `18` / `26` (`Crit 36`) | `9` |
| `Lv80 STR sword08` -> `Lv80 STR` | `12,284` | `654` | `949` | `812` / `1,178` (`Crit 1,625`) | **`406`** |
| `Lv80 STR sword08` -> `Lv80 INT` | `955` | `654` | `949` | `857` (`Crit 1,715` — **1-shot bare!**) | **`428`** |
| `Lv80 INT eu_tstaff08` -> `Lv80 INT` | `955` | `536` | `777` | `1,192` / `1,729` (**1-shot bare!**) | **`596`** |
| `Lv80 INT eu_tstaff08` -> `Lv80 STR` | `12,284` | `536` | `777` | `1,264` / `1,833` | **`632`** |
| `Lv80 INT eu_tstaff08+5` -> `Lv80 STR` | `12,284` | `536` | `777` | `1,405` / `2,038` | **`703`** |

**Conclusion:** Blindly swapping `sistem_pvp.js` to `combat.hasarCekirdegi()` at `playerVsPlayer: 100` causes **1-shot bursts** against bare/under-geared INT characters (`1,192` vs `955` HP) and roughly `1.5x–2.3x` higher hits than current duels. Conversely, keeping legacy PvP ignores gear completely and leaves skill/balance broken.

---

## 3. Recommended Shared Server-Authoritative Interface (Phase C Design)

Add `combat.hesaplaPvpHasari(srcCh, dstCh, { skillDef, buyusel, katsayiPct, kritik, blok })` wrapping `hasarCekirdegi()` with:

1. **Authoritative inputs only** (never client-reported damage or unverified `skillId`):
   - Validate `skillDef` exists in `skills.json` AND `srcCh.knownSkills` contains it.
   - Enforce weapon/mastery requirements, MP deduction, and real `reuseMs`/`cooldownMs` via `SkillGuard` (rejecting fake `skillId` strings).
   - Enforce `safeUntil`, `dead`, `tezgahAcik`, `ticaretAktif`, zone & range checks (`skillDef.rangeU` or weapon range) via `CombatGuard`.
2. **Balanced PvP scaling seam (`combat.json -> damageScale.playerVsPlayer`):**
   - Start Phase C comparison tests with `playerVsPlayer` tested at `45%`, `50%`, and `60%` **with real armored Lv 80 sets** (note: bare numbers above have `physDef=49`, `magDef=6` on STR80!).
   - Keep `duel` KO protection (`dstHp >= 1`, full restore on KO) and zero item loss.
   - Add `pvp.cape` switch cooldown (`5000ms`), `duel.request` cooldown (`3000ms`), and explicit policy for `pvp.cape.revive` `'here'`.

---

## 4. Required Phase C Verification Tests (Before Enabling)

- Fabricated `skillId` rejected (no `1.45x` bonus, recorded by `SkillGuard`).
- Unknown skill / insufficient MP / on-cooldown skill rejected.
- `safeUntil` active attacker/target blocked; `tezgahAcik` / `ticaretAktif` attacker blocked.
- Armored Lv 40 & Lv 80 STR-vs-STR, INT-vs-INT, STR-vs-INT TTK matrix passes balance target (`no unintentional 1-shots` for non-crit auto-attacks).
- Normal legitimate Duel & PvP Cape flow remains compatible with `PROTO=10` Godot/web clients.
