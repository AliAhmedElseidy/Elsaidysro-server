# Return Scroll / Return to City Buff Validation (Phase 33 — P0)

**Date:** 2026-12-31  
**Status:** Implemented in GitHub source (`Elsaidysro-server` + `Elsaidysro-android`). **10/10 Node.js unit tests + Godot headless dialog test PASSED.**  
**Rollout Gate:** **NOT yet deployed to Production!** Server `return.confirm` MUST ship together with (or after) the updated APK containing `scripts/ui/return_confirm.gd`, so v10 clients are never stuck receiving an unhandled `return.confirm` frame.

---

## 1. All Return / Teleport Paths Audited

| Path | Protocol / Handler | Channel / Item | Notes |
| --- | --- | --- | --- |
| **Return to Town (Action)** | `return.start` (83) → `sistem_donus-isinlanma.js:donusBasla` | `returnChannelMs: 0` (instant) | Sets `ret` mark at departure point |
| **Return Cancel** | `return.cancel` (84) → `donusIptal` | Clears active channel & pending confirm nonce | Leaves position, buffs, scrolls untouched |
| **Reverse Return / Recall** | `taction.teleport` (86) → `tactionBasla` | `reverse_return_scroll` (2500ms) or Premium (`5000ms`) | Scroll deducted ONLY inside `kanalTamamla()` (never before confirm, never twice) |
| **NPC / Gate Teleporter** | `teleport.use` (82) → `isinlayiciKullan` | Instant, gold fee | Blocked for murderers (`err.pvp.murderer_portal`) |
| **Ordinary `return_scroll` item** | Not present in `data/items.json` | — | Only `reverse_return_scroll` exists in current `items.json` |

---

## 2. vSRO 1.188 Buff Classification (OpenSRO Reference)

Sources reviewed (read-only architectural reference, zero AGPL code copied):
- `/opt/opensro/repo/apps/server/internal/game/action/returnscroll.go` (lines 751–755)
- `/opt/opensro/repo/apps/server/internal/game/action/berserk.go` (`endBerserkForLoadingVia`)
- `/opt/opensro/repo/apps/server/internal/game/action/transform.go` (`endTransformForLoadingVia`)
- `/opt/opensro/repo/apps/server/internal/game/action/berserk_teleport_test.go`
- `/opt/opensro/repo/apps/server/internal/game/action/lifecontrol_teleport_test.go`
- `/opt/opensro/repo/apps/server/internal/game/action/towneffects.go`

| Effect Category | Behavior on Return / Teleport | Warns Player? | Implemented In |
| --- | --- | --- | --- |
| **Berserk / Hwan (`hwanOn`)** | **ENDS** (unless mode-3 in-place reload) | **YES** | `sistem_opensro_parity.js` (`hwanDurum`, `hwanBitir`) |
| **Maintained Bard Dances / Songs / Party Auras** (`kind === 'dance' \|\| payload.maintained`) | **ENDS** | **YES** | `sistem_beceri.js` (`donusIptalBufflari`, `donusBuffTemizle`) |
| **Stationary Absorb Walls** (`havuzMax > 0 && havuz > 0`) | **ENDS** (requires standing still) | **YES** | `sistem_beceri.js` (`donusIptalBufflari`, `donusBuffTemizle`) |
| **Ordinary Timed Stat Buffs** (Life Control, attack-up, defense-up, speed, protection) | **SURVIVES** | No | Untouched |
| **Weapon Imbues (`category === 'imbue'`)** | **SURVIVES** | No | Untouched |
| **Hawk Buffs (`category === 'hawk'`)** | **SURVIVES** | No | Untouched |
| **Mall / Item Buffs & Skill Cooldowns** | **SURVIVES** | No | Untouched |
| **Hostile Debuffs / Abnormal Statuses** | **NEEDS DECISION** (not blindly wiped) | No | Left untouched pending full vSRO status audit |

---

## 3. Server-Authoritative Confirmation Protocol (`PROTO=10` Compatible)

1. Player triggers `return.start {}` or `taction.teleport { presetId }`.
2. Server validates preconditions first (alive, not busy, not murderer, valid mark/destination).
3. Server calls `donusBuffListesi(ws)`:
   - If **`0`** conflicting effects → proceeds immediately (**no popup**).
   - If **`>= 1`** conflicting effects → stores one-shot `PENDING_CONFIRM` (`nonce = 12 random bytes hex`, `TTL = 30s`, `ids`, `kind`, `presetId`), sends **`return.confirm`** `{ nonce, kind, presetId, effects, expiresInMs }`, **no teleport, no buff change, no scroll deduction**.
4. Client (`scripts/ui/return_confirm.gd`) displays each buff's **name**, **live remaining time**, warning text, **`Confirm Return`**, and **`Cancel`**.
5. On **Cancel** → client sends `return.cancel {}`, server deletes `PENDING_CONFIRM`; nothing changes.
6. On **Confirm** → client sends original command with `confirmNonce`. Server:
   - Verifies nonce matches, not expired, same `kind`/`presetId`.
   - Deletes `PENDING_CONFIRM` immediately (**one-shot — prevents replay & double-submit**).
   - Re-checks `dead` / `busy` / current buffs:
     - If a **new** conflicting buff was added since check → sends a fresh `return.confirm` instead of silently cancelling it!
     - If buffs are identical or some expired naturally → starts channel with `cancelIds`, clears **only** conflicting effects inside `kanalTamamla()`, and deducts `reverse_return_scroll` only inside `kanalTamamla()`.
7. Disconnect (`ayril(ws)`) or death clears `PENDING_CONFIRM` cleanly.

---

## 4. Verification Results (`ALL_10_RETURN_BUFF_VALIDATION_TESTS_PASS`)

| # | Scenario | Result |
| ---: | --- | --- |
| 1 | No buffs → immediate return, zero popup, scroll untouched | **PASS** |
| 2 | Surviving buff only (`fire_gongup`) → immediate return, buff kept | **PASS** |
| 3 | Single conflicting buff (Hwan) → `return.confirm`, cancel keeps state & invalidates nonce | **PASS** |
| 4 | Mixed buffs (stat + Hwan + dance + wall) → warns & clears only conflicting, keeps stat buff | **PASS** |
| 5 | Conflicting buff expires during dialog → confirm succeeds cleanly | **PASS** |
| 6 | New conflicting buff added before confirm → re-prompts instead of silent wipe | **PASS** |
| 7 | Disconnect during confirm → old nonce invalidated | **PASS** |
| 8 | Replayed / double-submitted nonce → rejected | **PASS** |
| 9 | Death during confirm → blocked with `ERR_DEAD` | **PASS** |
| 10 | `taction.teleport` (`reverse_return_scroll`) → zero deduction before confirm or on cancel | **PASS** |

Godot 4.7.2 headless check also verified `return_confirm.gd` opens, formats remaining times (`25s`, `Active`), cancels cleanly, and is registered in `ui_root.gd:WINDOWS`.

---

## 5. Safe Rollout Sequence
1. Build & smoke-test the next verified signed APK (containing **both** Login Roc fix and `return_confirm.gd`) on **Samsung SM-A165F** against Staging.
2. Back up `/opt/sro-mobile/app/server/` (`sistem_donus-isinlanma.js`, `sistem_beceri.js`, `sistem_opensro_parity.js`).
3. Deploy server files + restart PM2 `sro-mobile` **together** with publishing the verified APK.
4. Roll back immediately by restoring the backup files + previous APK pointer (`latest.apk`) if any regression appears.
