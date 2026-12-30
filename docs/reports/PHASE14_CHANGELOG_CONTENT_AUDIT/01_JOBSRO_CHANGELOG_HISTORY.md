# Phase 14 — Report 01: JOBSRO Changelog History (0001–0026)

**Audit Mode:** STRICT READ-ONLY  
**Date of Audit:** 2026-12-30  
**Scope:** Complete inventory of all 26 embedded changelog entries (`2026-08-04` to `2026-09-03`), categorized across the 9 required domains, separating **announced changes** from **provable facts in our current client/server**.

---

## 1. Executive Summary & Snapshot Nature

- **Total entries found:** **26** (`id: 1` through `id: 26`), covering **31 calendar days** (`2026-08-04` → `2026-09-03`).
- **Identical across all 4 local copies** (`index.json` SHA-256 `da6b9e81b07cf211f833b34849931c4bf12963234e90b8efa0bf877891767704`):
  - `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk` (`26` `.en.md`)
  - `/opt/JOBSRO_REVERSE_ENGINEERING/extracted_windows_client/JOBSRO-PC-1.1.4/JOBSRO.pck` (`26` `.en.md`)
  - `/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v8.apk` (`26` `.en.md`)
  - `/opt/sro-mobile/app/client/assets/changelog/` (`26` `.en.md` + `26` `.tr.md` + `26` `.de.md` = `78` markdown files, plus `.br`/`.gz`/`.meta` precompressed variants totaling `347` files)
- **Critical temporal & platform finding (Confidence: HIGH):**
  - **Zero entries mention Android, iOS, touch controls, or mobile builds.** Every UI/input note references desktop/browser behavior (`Ctrl+click`, `Shift+click`, `right-click`, `mouse wheel`, `browser's own menu`, `background tab`, `crashed the tab`, `3440x1440` ultrawide).
  - The changelog is **frozen at `2026-09-03`** (entry `0026`). Any later JOBSRO updates (if released publicly on live `game.job-sro.com` servers or Elitepvpers) are **NOT present** in our local archives and were NOT fabricated.

---

## 2. Complete Chronological Table (All 26 Entries)

| ID | Date | Slug | English Title (`index.json`) | Key Announced Highlights | Lines (EN) | Primary Categories |
|---:|---|---|---|---|---:|---|
| 0001 | 2026-08-04 | `changelog-introduced` | Elixir stacking, storage page tabs & the in-game changelog | In-game changelog auto-open; Profession rankings (Lumberjack/Miner); Pets/horses on hotbar (`M` slot); numbered Storage/Guild/Bag tabs; Elixirs stack to 50; Macro HoT buffs; 6 EU Warrior skill fixes; bonus dmg vs downed; deposit atomicity; stack swap/withdraw fixes | 43 | UI, Pets, Inventory, Skills |
| 0002 | 2026-08-05 | `durability-and-repair` | Slower equipment wear & authentic repair prices | 6× slower durability drain; per-item vSRO repair pricing; broken gear restoration surcharge; auto-grouped gold input digits (`1,500,000`) | 20 | Inventory, UI |
| 0003 | 2026-08-06 | `growth-pets` | Growth pets — raise a wolf that fights beside you | Grey Wolf (2M gold, Stable Keeper) & White Wolf (Mall); evolves Lv.40 / Strong Wolf Lv.80; Pet window + mini bar; Offensive/Defensive stance; Attack/Follow hotbar commands; recovery kits, HGP potions, Grass of life; horse heal; companion card selection; pace/spacing/quiet growl | 47 | Pets, UI, Inventory |
| 0004 | 2026-08-07 | `smoother-connections-no-more-endless-ent` | Smoother connections, no more endless 'Entered town' loops | Macro Speed item slot (Scroll of Movement); clearer busy/CC messages; knockdown pauses potions/attacks honestly; fix endless "Entered Hotan" reconnect loop; cancel stuck queued short-range skill | 13 | Server/Net, Macro, Combat |
| 0005 | 2026-08-07 | `faster-city-loading-smoother-long-sessio` | Faster city loading & smoother long sessions | Progressive streaming around player beyond fog; compressed region downloads pre-started on teleport pick; skip waiting for field monsters in safe towns; memory leak cleanup across zone transitions | 9 | Maps/World, Performance |
| 0006 | 2026-08-07 | `quick-fix-no-more-t-pose-on-arrival` | Quick fix — no more T-pose on arrival | Fix brief T-pose stiffness after fast loading went live | 3 | Characters, Performance |
| 0007 | 2026-08-07 | `footsteps-you-can-hear` | Faithful combat, footsteps you can hear & safer arrivals | Material-based stride-synced footsteps + volume slider; Auto-Potion pet kits/HGP + Vigor HP/MP bars; Ctrl+click full-stack buy / Shift+click split; click sky to run; camera zoom speed & max pullback; 20s spawn safety buff; 25× EXP (down from 30×); horse stride hoofbeats; deep water barrier; Universal vs Purification pill rules + split CDs (1s/20s); Fire Shield shield-req & mitigation; Cure/Knockback/Knockdown/HP-cost/hit-timing/EU caster wind-up/Panic/Combustion/Short-sight/Dull/Cleric set passive/Bard performance/Link caps/Reverse Oblation matched to original; distinct ground pouches; accessory storage stat wipe fix; ~25 avatar hollow fixes; Jangan/DW/Const/Hotan bridge & pit fixes; T-pose + background-tab + buff aura + DE/TR EU skill names + trace messages + stun-potion/disease/cure fixes | 63 | Audio, Combat, Skills, Maps, UI |
| 0008 | 2026-08-10 | `email-verification-that-just-works` | Wizard skills matched to the original, pets that stay out & stackable stones | Persistent pets across logout; Teleport menu (map / "Where you died" / "Where you returned from"); 3440×1440 ultrawide; Magic Stones stack to 50 with risk % in name; purple dot strictly uniques; block browser right-click & text highlight; buff bar layout; teleport CD msg; stone risk preserved in trade/stall; spawn animation/sliding fix; mount reconnect fix; email verification link fixes (multi-send, double-click, DE/TR); Wizard staff charge-up, Fire Blow cone, Meteor/Ice Rain/Flame Wave drop, Teleport staff anim, tooltip readability; World map remembers zoom/pan; multi-hit full dmg, AoE falloff, Teleport distances (10/12.5/15m, Aerial 18m), INT MP discount, affliction resistance, Earth Barrier/Fence, Spirit passives (+4%/rank) | 41 | Skills, Pets, Inventory, UI, Maps, Server/Net |
| 0009 | 2026-08-11 | `spirit-passives-now-empower-the-whole-sp` | Spirit passives now empower the whole spell | Earth/Cold/Fire/Lightning Spirit multiply full spell strength (base + skill dmg), ~+25% at high ranks | 3 | Skills |
| 0010 | 2026-08-12 | `warrior-skills-sharpened-to-the-original` | Warrior skills sharpened to the original | Down attacks stacked bonuses (~2×); instant dmg on Slash/Shield Trash/Turn Rising/Maddening; Phys/Mag Fence transfer dmg to caster; Pain Quota math; Howling Shout 5 targets; level-gap stuns; Vital Increase multiplicative penalty; weak-hit rescue band; weapon-swap/death/logout cancels linked buffs; stolen link slot fix; clean transferred dmg numbers | 17 | Skills, Party, Combat |
| 0011 | 2026-08-12 | `european-skills-follow-the-original-mast` | European skills follow the original mastery rule | Mastery level no longer multiplies EU skills (removes ~44% excess at Lv.80); CH untouched; harp normal loses mastery boost; Sprint Assault keeps mastery scaling | 6 | Skills, Characters |
| 0012 | 2026-08-13 | `physical-attacks-match-the-original` | Physical attacks now match the original exactly | Decouple char-window displayed ATK vs combat ATK; CH phys +1%/mastery level; Sprint Assault preserved; live mastery applied at hit landing | 7 | Combat, Skills, UI |
| 0013 | 2026-08-14 | `warlock-skills-sharpened-to-the-original` | Warlock skills sharpened to the original | Strap passive added (extends DoTs up to 3 hits, no Dark Staff req); instant curse landing; Vampire Touch/Kiss formula; Shadow/Dusk Armor 2s ticks up to 5 targets (PvP too); affliction resistance parity; life-drain tooltip fix | 14 | Skills, PvP |
| 0014 | 2026-08-14 | `rogue-skills-sharpened-to-the-original` | Rogue skills sharpened to the original | Scorn & Gross Scorn PvP taunts added; Crossbow/Dagger Power Up & Warrior Arms passives up to +80% (+normal attacks); Hawk Eye/Accuracy/Wide Sight/Venom Extension fixed; step-by-step chained attacks; full dual-swing dagger dmg; Fast/Rapid/Long/Distance Shot range restored; body-to-body melee; Screw instant hit; Screw/Prick stuns; down-attack ×1.5 vs Warrior CC bonus split; Avoid/attack-buff-after-def/Scud/Poison Field; KD/KB exclusive; **Tag Point, stealth & mask lines disabled** | 23 | Skills, PvP, Combat |
| 0015 | 2026-08-16 | `traded-pets-keep-their-level` | Traded pets keep their level | Preserve wolf level/XP/HP/HGP/dead state across trade & stall; block storing summoned wolf scroll in Guild Vault | 13 | Pets, Inventory, Guild |
| 0016 | 2026-08-16 | `rivers-can-be-crossed-again` | Rivers can be crossed again | Samarkand river/canal wadeable again (deep sea/Const canal stay blocked); Speed Scroll persists across logout; clear system log/whisper tabs on char switch; grab pets fetch behind walls; solid God's Field ruin statues | 26 | Maps/World, Pets, UI |
| 0017 | 2026-08-16 | `new-mining-grounds-and-deposits-that-com` | New mining grounds, and deposits that come back faster | 2 new mining grounds in Constantinople (Golden Plain, NE plain) + 2 in Jangan (Bandit Stronghold, Southern Plains); stone/tree deposits respawn 2× faster | 20 | Maps/World, Professions |
| 0018 | 2026-08-17 | `chinese-skills-sharpened-to-the-original` | Chinese skills sharpened to the original | Step-by-step CH combos; 7 CH trees loaded from original server tables; self-buffs expire (5.5–12 min); faster Force heal/cure CDs (2–3s, Cure Therapy 30s, Grass Walk 2s, Arrow Combos 4s); Vital Spot 80%; AoE sweep order; Snow Shield 1.5 MP/dmg; Ice/Fire Walls persistent; Rez rounding; opening skills require Mastery 5; Fire Combustion/Vision remain inactive (no stealth); Fire Shield & cure random pick parity | 18 | Skills, Server Data |
| 0019 | 2026-08-18 | `knockbacks-hit-timing-and-hawk-fixes` | Knockbacks, hit timing and hawk fixes | Separate pure KB vs true KD; damage numbers wait for animation connect; ally vs party-member vs self-exclusion tooltip clarity; Bard dance requires song tooltip; Blue/Lightning Hawk flapping + distinct plumage; Snow Storm vertical rain; Poison/imbue hand glow position; Blessing/Deity shared link pool tooltip | 10 | Skills, VFX, UI |
| 0020 | 2026-08-23 | `combo-damage-auto-hunt-fixes-and-monster` | Combo damage, auto-hunt fixes and monsters back behind Jangan | One-click Return when stuck; Ctrl+click sell at merchant; +40% monster spawn density; auto-hunt circle = roaming area (up to 150); imbue mid-combo no longer cancels hits; KB vs KD msg fix; cone VFX direction fix; auto-hunt blip/aggro/weapon-swap fixes; Bandit/Tomb Stone quest counting + monster level in quest log; EU portrait fix; ~500 Water Ghosts restored north of Jangan; phantom stall on char-switch fix | 24 | Quests, Monsters, Macro, VFX, UI |
| 0021 | 2026-08-27 | `combos-keep-their-damage-party-loot-real` | Combos keep their damage, party loot really shares, and a fix for the blank screen | Right-click to store in Storage/Guild Vault; WebGL/3D-context-lost Reload warning + auto-hunt stop; Party Item Share round-robin; auto-hunt runs in background tab; combos always finish when queueing next skill (*later reversed in 0022*); 1,000 stack leaves 1 fix; 2H over 1H+shield auto-unequip; duplicate tooltip fix; tall boss dmg number clamping; returning monster invulnerable msg; stuck skill pose fix; stuck auto-hunt return prompt | 20 | Party, Inventory, Macro, UI, Performance |
| 0022 | 2026-08-28 | `combos-feel-right-again-safer-ferry-land` | Combos feel right again, safer ferry landings & clearer storage | Re-enabled interrupting combos (started strikes keep dmg); Const/Asia Minor ferry deck landing fix; Samarkand teleport square click box fix; Storage/Guild Vault respects active page & target slot; CH/EU race-restriction equip msg + red tooltip; memory/audio/monster/camera leak fixes for long sessions | 11 | Maps/World, Inventory, Combat, Performance |
| 0023 | 2026-08-29 | `combos-land-every-hit-unique-bosses-drop` | Combos land every hit, unique bosses drop real loot | Unique boss kill burst (Tiger Girl, Cerberos, Captain Ivy, Uruchi, Isyutaru, Lord Yarkan: gold + level gear + **50% Seal chance** bronze/silver/gold); Hunt quest gold rewards ×3; repeat-press combo protection; remove low-level no-loot block on uniques; Heuksal/Bicheon spin/shield cast anims; newly learned skill first-cast anim | 29 | Monsters/Uniques, Quests, Skills |
| 0024 | 2026-08-29 | `feature-requests-join-the-bug-reporter` | Feature requests join the bug reporter | Bug report window gains Feature Request tab; attaches recent chat context; sanity prompt separating bugs vs suggestions | 17 | UI, Community/Support |
| 0025 | 2026-09-02 | `smoother-skills-fairer-imbues-friendlier` | Smoother skills, fairer imbues, friendlier parties | Imbue damage scaled through skill multiplier (later adjusted in 0026); **Gold cap raised to 999,999,999,999**; strongest speed buff wins; Esc closes topmost window first; **client memory figures added to bug reports**; camera stuck-rotate fix; Party Invite auto-creates party + clock-skew fix; Trade cancelled-gold & 1-click Approve fix; Macro inside Fire/Ice Wall fix; Whole Therapy ground circle; Giant hit VFX scaling; skill-spam disconnect fix; Ishade/Hashade debuff wipe fix; Life Turnover HP bar fix; KB outside wall fix; Flying Dragon reverse fix; background tab VFX leak fix | 52 | Skills, Party, Trade, Inventory, Macro, VFX, Performance |
| 0026 | 2026-09-03 | `imbue-damage-checked-against-the-origina` | Imbue damage checked against the original game | After community feedback on 0025, CH imbue bonus raised to **1.5× original game share** (balance choice); imbue mastery bonus reads weapon mastery (Bicheon/Heuksal/Pacheon) instead of elemental mastery | 17 | Skills, Balance |

---

## 3. Categorized Synthesis (9 Requested Topics)

### 1. Mobile Development
- **Announced:** **0 entries.** No mention of Android APK, touch joystick, safe-area layout, Vulkan, Mali GPUs, or mobile PCK downloading.
- **Note:** Only `0025` ("Memory figures in bug reports") indirectly supports our current mobile telemetry (`rssMb`, `availMb`, `totalMb`, `peakMb`).

### 2. Maps and World
- **Announced:** Faster progressive city streaming & compressed region downloads (`0005`); deep water barriers & bridge/pit fixes across Jangan, Donwhang, Hotan, Constantinople (`0007`); Samarkand river crossing wadeable again (`0016`); God's Field ruin solid statues (`0016`); 4 new mining grounds (`0017`); World map remembers zoom/pan (`0008`); Teleport menu with "Where you died" / "Where you returned from" (`0008`); ~500 Water Ghosts restored north of Jangan (`0020`); Const/Asia Minor ferry landings & Samarkand gate click box (`0022`).
- **Provable in our client/server:**
  - All 5 provinces (`jangan`, `donwhang`, `hotan`, `samarkand`, `europe`) exist in live `manifest.json` (`elsaidy_s6_phase9_provinces.pck`, `zoneReady`).
  - **Gap:** PC `JOBSRO.pck` has **3 extra zones** (`ctf`, `sook_ctf`, `survival_colosseum`) plus `move.json` and `nav_p8.bin` per province — absent from our mobile PCKs (see Report `04`).
  - **Gap:** Asia Minor / ferry harbor maps are not separate `zones/` folders in either PC or mobile PCK.

### 3. Characters and Skills
- **Announced:** Massive systematic skill-parity wave from `0007` through `0026`: EU Warrior (`0001`, `0010`), Spirit passives (`0008`, `0009`), EU mastery rule (`0011`), Physical ATK decoupling (`0012`), Warlock (`0013`), Rogue (`0014`), CH tables & combos (`0018`, `0020`, `0021`, `0022`, `0023`), Imbues (`0025`, `0026`). Explicitly disabled: **Tag Point / stealth / mask (`0014`), Fire Combustion / Vision (`0018`)**.
- **Provable in our server:** Direct code comments in `/opt/sro-mobile/app/server/sistem_beceri.js` reference `changelog 0025` and `changelog 0026` (`imbue.riderBonusPct`, `BR-0209`). *Individual formula parity of all 0007–0024 bullets was not re-tested inside this read-only audit.*

### 4. Inventory and Equipment
- **Announced:** Elixirs stack to 50 (`0001`), Magic Stones stack to 50 with risk % (`0008`), numbered storage/vault/bag tabs (`0001`), 6× slower durability & per-item vSRO repair prices (`0002`), accessory storage stat preservation (`0007`), stone risk preserved in trade/stall (`0008`), 1,000-stack transfer fix (`0021`), 2H over 1H+shield (`0021`), right-click store / active-page targeting (`0021`, `0022`), race restriction msg (`0022`), gold cap `999,999,999,999` (`0025`), trade gold box fix (`0025`).
- **Provable in our server:** Direct code comments referencing `changelog 0025` gold cap exist in `sistem_banka-depo.js`, `sistem_ticaret.js`, `sistem_dukkan.js`, and `sistem_borsa.js`.
- **Known caveat in our live backend (from Phase 12 logs):** `kalicilik` warns that 5 avatar/scroll items on `CharID=2` remain in backup due to `_InventoryForAvatar duzeni BELIRSIZ`.

### 5. NPCs and Quests
- **Announced:** Bandit quest variants & Restless Stones / Tomb Stone Ghosts counting (`0020`), monster levels shown in quest log (`0020`), **Hunt quest gold rewards ×3** (`0023`), Unique boss loot burst with 50% Seal chance for 6 bosses (`0023`).
- **Provable in our server:** `sistem_dirilis-unique.js` explicitly cites `changelog 0023` (50% Seal drop chance, bronze/silver/gold tier weighting note).

### 6. Job System
- **Announced:** **0 direct Job/Caravan/Trader-Hunter-Thief feature entries** in `0001`–`0026`. Only indirect mentions: "long trade run" (`0005`), profession rankings Lumberjack/Miner (`0001`), mining grounds (`0017`).
- **Provable in our client:** `job.png` / `tw_job_trader_hd.png` icons exist in live PCKs; client sends `job.cancel` which is among the `20` client `.send()` opcodes lacking a verbatim server handler (from Phase 12 protocol audit).

### 7. PvP and Party
- **Announced:** Rogue `Scorn`/`Gross Scorn` PvP taunts (`0014`), Shadow/Dusk Armor hitting hostile players in PvP zones (`0013`), Party Item Share round-robin (`0021`), Party Invite auto-creates party & clock-skew fix (`0025`), Life Turnover party card maxHP fix (`0025`), Fence/Pain Quota/Protect party link behavior (`0007`, `0010`).
- **Provable gaps in our client/server (from Phase 12 audit):** Client sends `pvp.cape.on/off/revive/state` vs server `pvp.cape`, plus `party.assist` lacking verbatim server handler; `pvp_cape.gd` had missing `shortsword_*@2x.png` refs (guarded in `v8`).

### 8. UI and Performance
- **Announced:** In-game changelog window (`0001`), DE/TR skill translations (`0007`), buff bar repositioned (`0008`), ultrawide 3440×1440 (`0008`), WebGL context-lost warning (`0021`), long-session audio/monster/camera leak fixes (`0005`, `0022`, `0025`), Esc window-close priority (`0025`), bug report Feature Request tab + memory stats (`0024`, `0025`), EU portraits (`0020`), tall boss dmg clamping (`0021`).
- **Provable in our client:**
  - `changelog_window.gd` exists and works live from `SM-A165F` (`HTTP 200` on `index.json`, `0022`, `0023`, `0025`, `0026`).
  - **Gap:** `changelog_window.gd` hardcodes `"en"` even though `de`/`tr` files exist on server!
  - **Real mobile telemetry (SM-A165F, Reports #1–#8):** `30.7–36.2 FPS`, `rss` peak `1,849 MB`, `orphans=0` (confirming leak hygiene holds up reasonably well, though `rgpu` `22–28 ms` is the real GPU frame-time bottleneck on `Mali-G57 MC2`).

### 9. Server and Networking
- **Announced:** Endless "Entered town" reconnect loop fix (`0004`), 20s arrival protection (`0007`), email verification multi-link & DE/TR fixes (`0008`), skill-spam disconnect absorption (`0025`), clock-skew tolerant party invites (`0025`), memory stats in bug reports (`0025`).
- **Provable in our server/client:** Our backend (`sro-mobile`) implements `changelog 0023/0025/0026` references in comments, and `POST /api/v1/client/crash` (added Phase 10) receives live memory stats cleanly (`202 Accepted`). *Email verification web flow was not tested in this audit.*

---

## 4. Announced vs Provable Matrix (High-Signal Summary)

| Feature Claim (Changelog) | Source Entry | Status in Our Current Stack | Confidence |
|---|---|---|---|
| Unique 6-boss loot burst + 50% Seal chance | `0023` | Server code explicitly implements & comments `changelog 0023` (`sistem_dirilis-unique.js`) | HIGH |
| Gold cap `999,999,999,999` across bank/trade/shop/auction | `0025` | Server code explicitly cites `changelog 0025` in 4 modules | HIGH |
| CH imbue 1.5× original share + weapon mastery | `0026` | Server code explicitly cites `changelog 0026` / `BR-0209` (`sistem_beceri.js`) | HIGH |
| Client sends memory stats on bug/crash reports | `0025` | Proven live in `client-crashes.jsonl` Reports `#1`–`#8` from `SM-A165F` | HIGH |
| 5 main provinces loaded + water/bridge streaming | `0005`, `0007`, `0016` | Proven in live `manifest.json` (`zoneReady`: 5 provinces), missing `nav_p8.bin`/`move.json` | HIGH |
| DE/TR localized changelog & skills | `0007`, `index.json` | Server stores `en`/`tr`/`de` `.md` files, **but Godot `changelog_window.gd` hardcodes `"en"`** | HIGH |
| Mobile/Android updates in changelog | *(none)* | **Absent** — snapshot ends `2026-09-03` (desktop/browser era only) | HIGH |
| Live JOBSRO updates after `2026-09-03` | *(unknown)* | **Unverifiable** — not present in APK, PC PCK, or local server; no public GitHub/web changelog | HIGH |
| Tag Point / Stealth / Mask / Fire Combustion | `0014`, `0018` | Explicitly disabled by JOBSRO upstream | HIGH |
| Individual combat formulas from `0007`–`0022` | `0007`–`0022` | Not runtime-tested in read-only Phase 14; requires targeted QA if needed | MEDIUM |
