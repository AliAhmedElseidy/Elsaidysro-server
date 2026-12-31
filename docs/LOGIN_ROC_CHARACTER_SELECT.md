# Login Roc Character Select Fix (Phase 33 — P0)

**Date:** 2026-12-31  
**Status:** Fixed in GitHub source (`Elsaidysro-android`); verified via Godot 4.7.2 headless lifecycle test. **Pending physical Samsung A16 (`SM-A165F`) USB test.** *(No APK published yet.)*

---

## 1. Root Cause Analysis

Inspecting all 11 live PCKs under `/var/www/godot/production/*.pck` with a binary Godot PCK v4 parser revealed **two compounding root causes**:

1. **`zones/charsel_select/heights.bin` (and `charsel_create_ch` / `charsel_create_eu`) do NOT exist in ANY live PCK**, whereas `elsaidy_s6_login_roc.pck` (`zones/login_roc/heights.bin`, `env.bin`, `splat.bin`, `statics.json`, `water.json`) **IS live**.
2. **`login_flow.gd:231-236`** unconditionally called `p213_leave()` (stopping `login_roc`) and started `char_stage_orig.gd` (switching `main._zone_begin("charsel_select")`) on transition to Character Select.
3. **Secondary bugs uncovered during full lifecycle audit:**
   - `char_select.gd:_sel_changed()` only passed `(style, equip)` to `preview.set_look(...)`, dropping **`plus` weapon glow** (incl. advanced elixir) and **`devil` spirit look**.
   - `char_select.gd:_draw_bg()` painted an opaque black rect + wallpaper over `login_roc` whenever `not _stage_on()`.
   - `char_select.gd:348` checked `stage == null` instead of `not _stage_on()`, hiding the character info card whenever `char_stage_orig` existed but wasn't active.
   - `login_scene.gd:_process()` did not hide `main.load_layer` once `login_roc` finished loading, and `login_scene.gd:stop()` accessed `main.cam.fov` without null-checking `main.cam`.

---

## 2. Full Lifecycle After Fix

| Step | `login_scene` (`login_roc`) | `stage` (`charsel_select`) | Active UI | `preview` (`CharPreview`) | Audio / Camera / FX |
| --- | --- | --- | --- | --- | --- |
| **Login** | Started (`active=true`) | Stopped | `login` (`p213_scene=true`) | `live=false` | `roc_bgm_total` ON, night env `22`, 7-key camera, `roc_smoke.json` |
| **Character Select** | **Stays Active** (starts if session-restored directly!) | Stopped (unless `charsel_select` PCK exists) | `select` (`p213_roc_bg=true`), `login` closed | **`live=true`**, transparent bg, **body + armor + weapon + `+plus` glow + Devil Spirit** | Continuous music, camera, smoke (zero reload flicker!) |
| **Character Preview Switch** | Active | Stopped | `select` | Updates live immediately | Continuous |
| **Character Create** | **Stays Active** (unless `charsel_create_ch` PCK exists) | Stopped | `create` (`p213_roc_bg=true`), `select` closed | `live=true` | Continuous |
| **Back to Select** | **Stays Active** | Stopped | `select` (`p213_roc_bg=true`), `create` closed | `live=true` | Continuous |
| **Logout → Login** | **Stays Active** | Stopped | `login` (`p213_scene=true`), `preview.clear()` | `live=false` | Continuous |
| **Enter World** | **`p213_leave(true)`** stops FX, restores `env_ctl.override_time`, `cam.fov`, `cam.target`, hidden CanvasLayers, `self_ent.visible` | Stopped | All closed, `layer.visible=false` | `live=false`, freed on `_teardown()` | `music(false)` resets `au._zone_at=0`, `au._set_idx=-2` for zone music |

*(If a future PCK ever ships `zones/charsel_select/heights.bin` / `zones/charsel_create_ch/heights.bin`, `_has_charsel_stage()` / `_has_create_stage()` automatically enable the original stage without further code changes.)*

---

## 3. Files Modified (`Elsaidysro-android`)

- `scripts/ui/login/login_flow.gd` — `_has_charsel_stage()`, `_has_create_stage()`, keep `p213_scene` active across `login`/`select`/`create`, clean `p213_roc_bg` & `preview.live` flags on `enter_world()`.
- `scripts/ui/login/char_select.gd` — `p213_roc_bg`, skip opaque background in `_draw_bg()`, pass `plus` + `devil` parts in `_sel_changed()`, fix `_draw_info()` guard (`not _stage_on()`).
- `scripts/ui/login/char_create.gd` — `p213_roc_bg`, skip opaque background in `_draw_bg()`.
- `scripts/ui/login/login_scene.gd` — hide `main.load_layer` once `_zone_ok()`, null-guard `main.cam` in `stop()`.

---

## 4. Verification Results

- **Godot 4.7.2 Headless Import:** `ZERO_IMPORT_ERRORS`
- **Headless Lifecycle Test (`P33_GODOT_LIFECYCLE_PASS`):** Verified `login -> select -> create -> select -> p213_leave(true)` state flags, `login.visible == false` during select, `p213_scene.active` continuity, `preview.live`, and clean stop on world entry.
- **Physical Device (`Samsung SM-A165F`):** **NOT TESTED** (no `adb` device connected to VPS). Must verify live on USB: Login Roc behind characters, `+plus` weapon glow, Devil Spirit, camera motion, music handoff into town, create/back, logout/login, and reconnect.
