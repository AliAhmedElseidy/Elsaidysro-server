# Phase 15 — Report 06: Android Runtime Audit (`SM-A165F`)

**Audit Mode:** STRICT READ-ONLY  
**Date:** 2026-12-30  
**Device Verified:** Samsung `SM-A165F`, Android `37.A165FXXSCEZL2`, `7,662 MB` RAM, ARM `Mali-G57 MC2`, Vulkan `1.3.303` (`2340×1080` landscape)  
**Sources:** `/opt/sro-mobile/app/loglar/client-crashes.jsonl` (`8` reports), `client_p12/scripts/` Android lifecycle / touch / safe-area code, Phase 11–13 verification artifacts.  
**Confidence Level:** HIGH (measured telemetry) / MEDIUM (hypotheses explicitly labeled)

---

## 1. Real-Device Telemetry Across All 8 Reports (`SM-A165F`)

| Report | Received (UTC) | Scene / Zones Seen | Exit Kind / `inGameCrash` | Pauses | Peak / RSS / Avail MB | `p50` Frame Time (ms) & FPS | `rgpu` (ms) | `rcpu` (ms) | Draws |
|---:|---|---|---|---|---|---|---|---|---|
| **#1** | `12-29 22:09:24` | `world` / `jangan` | `foreground` / `true` *(FALSE POS — last crumb `CRUMB PAUSED`)* | 2 | `1367 / 1347 / 2078` | `23.6–40.9` (`24.5–42.4`) | `26.1–37.0` | `1.7–4.7` | `156–497` |
| **#2** | `12-29 22:09:24` | `login` / `charsel`, `jangan` | `background` / `false` | 1 | `1516 / 1489 / 2413` | `25.0–29.1` (`34.3–40.0`) | `8.9–25.6` | `0.4–3.3` | `44–323` |
| **#3** | `12-29 22:09:25` | `world` / `charsel`, `jangan` | `background` / `false` | 6 | `1777 / 993 / 2148` | `12.5–30.5` (`32.7–80.0`) | `10.6–34.6` | `0.9–6.4` | `31–460` |
| **#4** | `12-29 22:09:26` | `world` / `samarkand` | `foreground` / `true` *(FALSE POS — `CRUMB PAUSED`)* | 4 | `1705 / 1301 / 2382` | `23.6–31.2` (`32.0–42.4`) | `21.0–31.1` | `1.7–3.6` | `336–491` |
| **#5** | `12-29 22:09:26` | `world` / `hotan` | `foreground` / `true` *(FALSE POS — `CRUMB PAUSED`)* | 2 | `1849 / 1787 / 2148` | `25.1–33.3` (`30.0–39.9`) | `24.5–30.2` | `1.8–5.4` | `364–442` |
| **#6** | `12-29 22:10:44` | `login` / `charsel`, `hotan`, `jangan` | `background` / `false` | 1 | `1654 / 1631 / 1667` | **`13.7–114.0` (`8.8–73.2`)** | `12.2–23.9` | `0.5–3.9` | `27–520` |
| **#7** | `12-29 22:27:53` | `login` / `charsel`, `jangan` | `background` / `false` | 1 | `1648 / 1283 / 2401` | `29.2–32.8` (`30.5–34.3`) | `9.1–30.6` | `1.0–2.5` | `39–377` |
| **#8** | `12-29 23:23:13` | `login` / `charsel`, `jangan` | `background` / `false` | 1 | `1750 / 1740 / 2383` | `22.2–33.3` (`30.0–45.0`) | `22.1–32.5` | `1.8–4.7` | `213–409` |

- **Confirmed native / GPU / OOM / script crashes:** **`0 / 8`** (`lowMemory: false` on all 8; `orphans=0` in `MEMS`).
- **Confirmed `Report #8` origin:** Uploaded immediately after `v8` installed (`00:23:13 CET`), **but** its `startedAt` (`22:27:28Z`) and `lastSeenAt` (`22:33:39Z`) belong to the prior `v7` session.

---

## 2. Confirmed Defects vs Hypotheses

### Confirmed Runtime / Android Code Facts
1. **GPU-Bound Rendering (`Mali-G57 MC2`) — CONFIRMED (HIGH):**
   - `rgpu` consistently ranges **`21.0–37.0 ms`** in world scenes (`jangan`, `samarkand`, `hotan`), while `rcpu` is only **`1.7–6.4 ms`** (≈ `6–10×` smaller!).
   - Draw calls spike up to **`497–520`** (`p50` hit **`114.0 ms` / `8.8 FPS`** during a `charsel`/`hotan`/`jangan` transition window in Report `#6`!).
   - Consequence: The device naturally settles around **`30–36 FPS`** — NOT 60 FPS — and any heavier visual additions (extra lightmaps, un-batched VFX, higher resolution textures) will push it under 30 FPS.
2. **Memory Headroom & Peak (`1,849 MB` RSS) — CONFIRMED (HIGH):**
   - On `7.6 GB` `SM-A165F`, peak RSS reached **`1,849 MB`** (leaving `1,667–2,413 MB` available).
   - **Hypothesis (MEDIUM):** On **4 GB budget Android phones**, `1,849 MB` RSS risks OS `LMK` (Low Memory Killer) termination — **not yet tested on a ≤4 GB device!**
3. **Background-Exit Crash Misclassification (`v7`) — CONFIRMED (HIGH):**
   - Reports `#1`, `#4`, `#5` were marked `inGameCrash: true` solely because `p20zf_crash_report.gd:338` (`p80_background`) did not skip `CRUMB STALL ... (last crumb 'CRUMB PAUSED')`.
   - Fixed in `v8` (`client_p12`, `12/12` Lavapipe unit tests passed), **but NOT YET verified on a live `v8` background-stall event on `SM-A165F`.**
4. **Safe Areas & Cutouts (`ui_theme.gd:65–110`) — CONFIRMED IN CODE & EMULATED (HIGH):**
   - Uses `DisplayServer.get_display_safe_area()` and `DisplayServer.get_display_cutouts()` divided by `dpi / 160.0` (`dpr`).
   - `v8` patched `char_select.gd` and `char_create.gd` safe-area bands (verified offline `7/7` and `3/3` `issues=[]`), **awaiting real `SM-A165F` screenshot confirmation**.
   - **Known minor touch target warning (Phase 12):** `login_screen.gd` `main/alt` control has `h=30.0` logical (`60 px` physical on `2340×1080`) — kept intact per visual preservation rule.
5. **Touch Input Coverage — CONFIRMED (HIGH):**
   - `InputEventScreenTouch` / `InputEventScreenDrag` are wired across `main.gd:2476–2485`, `chat_window`, `weapon_pick`, `skill_window_orig`, `teleport_bar`, `party_match_window`, `revive_prompt`, `arena_hud`, `macro_main`, `minimap`, `rankings_window`, `char_window_orig`, `actions_window`, `settings_window`, `macro_window`, `short_bar_pick`, `trade_cart_window`, `party_kit`, `stall_window`, `event_hud`, `char_window`, `macro_orig`, `pet_window`.
   - **Not tested on device:** Multi-touch edge cases, soft keyboard overlap on Android (`cloud_keyboard.gd` checks `OS.has_feature("cloud")`), drag-to-store/trade/stall flows.
6. **Android Native Dependencies — CONFIRMED (HIGH):**
   - `early_tree.gd:87–110` extracts `res://native/efpnative.android.arm64.so.bin` → `user://native/apk_efpnative_<sha12>.so` (ARM64 only; x86_64/Windows `.dll.bin` absent by design).
   - `SroDisplay` Android singleton invoked for refresh-rate control (`boot.gd:103–111`) and app relaunch (`cache_repair.gd:45–47`, `update_guard.gd:148–150`, `settings_window.gd:782–784`).
7. **Unverified Provinces & Features on Real Android:**
   - **`donwhang_province` and `europe_province`** have **ZERO** visits recorded across Reports `#1`–`#8`!
   - `pvp_cape.gd`, `trade_window`, `stall_window`, `guild_window`, `alchemy_window`, `quests_window` turn-ins, `shop_window`, `storage_window`, and `v8` `char_select`/`char_create` UI fixes all remain **`NOT_TESTED` on real Android hardware**.
   - **Note on `p20zf_crash_report.gd:33`:** Crashes occurring *during* `v8` testing will only upload on the *next* cold launch (`blackbox_prev.log`).
