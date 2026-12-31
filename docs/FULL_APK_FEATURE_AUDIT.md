# JOBSRO — Full APK v10 Feature Audit (Phase 33)

**Date:** 2026-12-31  
**Audited Binary:** `/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v10.apk`  
**SHA-256:** `c63520c7d40748c24f43e89c1c4e4fdaabbdf5d68290c9156445a89e9003a85b`  
**Tools Used:** `aapt2` (build-tools `35.0.0`), `apksigner`, Python `zipfile` binary inventory, Godot PCK v4 header parser (`GDPC`), source diff vs `Elsaidysro-android` (`4aad138`) & `Elsaidysro-server` (`889e8ca`).  
*(Note: `apktool`, `jadx`, and `adb` are not installed on this VPS; `gdre_tools.x86_64` is present at `/opt/JOBSRO_REVERSE_ENGINEERING/gdre_tool/v2.7.4/gdre_tools.x86_64`.)*

---

## 1. Binary, Manifest, Signature & Resource Summary

| Field | Verified Value |
| --- | --- |
| Package ID | `org.elsaidy.sro.jobsro.test` |
| Version | `versionCode='10'` / `versionName='0.10.0'` |
| SDK | `minSdkVersion='24'` / `targetSdkVersion='36'` / `compileSdkVersion='36'` |
| Application Label | `Elsaidy JOBSRO Test` |
| ABI | `arm64-v8a` only |
| Permissions | `android.permission.INTERNET`, `android.permission.ACCESS_NETWORK_STATE` |
| Signing | APK Signature Scheme **v2 = true**, **v3 = true**, **v1 = false** |
| Signer Cert DN | `CN=Elsaidy JOBSRO Test, OU=Staging, O=Elsaidy, L=Local, ST=Local, C=EG` |
| Signer SHA-256 | `4950f922e6d5babde377612d5b6d721d56d7abea622dfa4b9cf48b625471b0d6` |
| ZIP Entries / CRC | `736` entries, `BAD_CRC = None` |
| Compiled Scripts (`.gdc`) | `217` (matches GitHub `4aad138` 1:1; `IN_APK_NOT_SRC = []`) |
| Scenes | `2` (`boot.scn`, `main.scn`) |
| Shaders | `12` (`town_sway`, `town_sway_opaque`, 6 `sky_*`, `hpbar`, `pvp_mark`, `splat`, `water`) |
| Native Extra Lib | `assets/native/efpnative.android.arm64.so.bin` (`402,632` B) |
| Data Files / Assets | `122` under `assets/data/`, `31` under `assets/assets/` |
| `assets/project.binary` | `2,040` B, `has_hag = True`, `has_jobsro = False` |
| `aapt2` Warning | `warn: resource com.godot.game:mipmap/themed_icon for config 'anydpi-v26' ... no such path exists` |

### Live Server PCK Zones (`/var/www/godot/production/*.pck`)

| PCK File | Format | Entries | Zones Present |
| --- | --- | ---: | --- |
| `elsaidy_s6_jangan_world.pck` | v4 | 491 | `jangan` |
| `elsaidy_s6_login_roc.pck` | v4 | 50 | `login_roc` |
| `elsaidy_s6_p25_arenas.pck` | v4 | 624 | `ctf`, `sook_ctf`, `survival_colosseum` |
| `elsaidy_s6_phase16_stabilization.pck` | v4 | 6 | `donwhang`, `europe`, `hotan`, `jangan`, `samarkand` (`move.json`) |
| `elsaidy_s6_phase9_provinces.pck` | v4 | 1368 | `donwhang`, `europe`, `hotan`, `samarkand` |
| `elsaidy_s6_phase8_integration.pck` | v4 | 4279 | Audio (`roc_bgm_total.ogg`, `roc_battle.ogg`, `roc_entrance.ogg`), FX |
| `elsaidy_s6_visual_recovery.pck` | v4 | 11951 | `assets/charsel/*.glb` (box, idols, lizard), UI icons, `frpvp_*.png` |

**Critical Missing PCK Zones:** `zones/charsel_select/heights.bin`, `zones/charsel_create_ch/heights.bin`, and `zones/charsel_create_eu/heights.bin` do **NOT** exist in any live PCK!

---

## 2. APK v10 vs GitHub Source Diff

- **Pre-Phase 33:** `217` `.gdc` in APK v10 vs `217` `.gd` in `Elsaidysro-android` (`4aad138`) — **zero drift**.
- **Post-Phase 33 (source only, NOT yet rebuilt/published as APK):** `218` `.gd` (added `scripts/ui/return_confirm.gd`).
- **UI Windows Registry (`ui_root.gd`):** `50` registered keys, `21` Main Menu items (`ITEMS`).
  - **Defect found:** `"whispers": "res://scripts/ui/whispers_window.gd"` points to a **missing file** (though `ui_root.gd:850` redirects menu click `"whispers"` to `open_window("chat", {"whisper": ""})`).
- **Hardcoded "not in the native client yet" stubs found:**
  - `scripts/ui/actions_window.gd:242` (`stall` / `teleport_pick` fallback toast helper)
  - `scripts/ui/settings_window.gd:331` (unique timer bar, skill tray, and window position notes)
  - `scripts/ui/inventory_window.gd:1618` (fallback toast helper)
  - `scripts/ui/ui_root.gd:868,899,900` (unregistered menu item & stall browse fallback)

---

## 3. REST Endpoints & WebSocket Coverage (`PROTO=10`)

- **Client REST endpoints (`20`):**
  `/api/v1/auth/{captcha,forgot/email,forgot/question,forgot/reset,login,logout,me,password/request,register,session}`, `/api/v1/bug-reports`, `/api/v1/channels`, `/api/v1/characters`, `/api/v1/characters/%s`, `/api/v1/characters/%s/enter`, `/api/v1/client/crash`, `/api/v1/feature-requests`, `/api/v1/public/health`, `/api/v1/public/mall?client=godot`, `/api/v1/public/security-questions`.
  *(Note: SMTP-dependent `/captcha`, `/forgot/email`, `/password/request` return honest `503 err.account.smtp_unconfigured`.)*
- **Client literal WebSocket C2S messages:** `130` distinct types (excl. dynamic prefix `"bank."`).
- **Server JS handlers (`protocol.js` C2S = `100` legacy + modular extensions = `192` `case` labels).**
- **Truly unmatched literal client WS messages (`13`):**
  1. `avatar.bless`, `avatar.blessInfo` (Avatar Bless UI exists, server handler absent)
  2. `devil.activate`, `devil.ignore` (Devil button/window UI exists, server handler absent)
  3. `inv.loadout` (Contract mismatch: server uses `loadout.get` / `loadout.save`)
  4. `cargo.unload`, `trade.buy`, `trade.deliver`, `trade.pick`, `trade.sell`, `trade.shop`, `trade.transport`, `trade.walk` (Legacy trade UI calls; server `sistem_job.js` uses `job.*` and `caravan.*`)
- **Server-only handlers not invoked by literal client call:** `pvp.attack` (client uses `combat.attack`/`skill.cast`), `exch.*` legacy staking, `auction.op` (client uses `market.*`), `char.inspect` (let's confirm wiring), `duel.*` (UI button gap).

---

## 4. 8-State Feature Inventory (Evidence-Based)

| Feature | Classification | Evidence |
| --- | --- | --- |
| Auth / Login / Session / Register / Sec-Q Reset | **Implemented and Working** | REST live & tested; email reset `503` (no SMTP) |
| Login Roc 3D Background (Login) | **Implemented and Working** | `elsaidy_s6_login_roc.pck` live; active on Login |
| Login Roc Behind Character Select / Create | **Broken (in v10) → Fixed in Source (Phase 33)** | v10 calls `p213_leave()` + missing `charsel_select`; fixed in `login_flow.gd`, `char_select.gd`, `char_create.gd`, `login_scene.gd` |
| Return Scroll / Return Buff Validation | **Partial (in v10) → Implemented in Source (Phase 33)** | v10 lacked Hwan/dance/wall check & `return.confirm`; fixed & 10/10 Node + Godot tests passed (NOT yet deployed to prod) |
| PvP Cape Window + Top HUD / Menu Button | **Implemented and Working (Server) / Not Tested (Device)** | In v9 & v10; `pvp_window.gd` + `top_hud.gd` + `main_menu.gd` |
| Open-World PK & Karma (`#FF58FE`) | **Implemented and Working (Server) / Not Tested (Device)** | Phase 31/32 in `v10` (`4aad138`, `8fd2a77`) |
| Market (Gold & Silk Escrow) | **Implemented and Working** | Live tested by owner on device |
| Inventory / Equipment / Storage | **Implemented and Working** | `sistem_envanter.js`, `sistem_banka-depo.js` live |
| Skills / Mastery / Combat / Buffs | **Implemented and Working** | `sistem_beceri.js` (note: buff-item scroll bridge in `inv.use` still deferred) |
| Party / Party Match / Friends / Block / Guild | **Implemented and Working (Core)** | Server handlers live; `whispers_window.gd` dead registry entry |
| Arena / CTF / Survival | **Partial** | UTC scheduler + `elsaidy_s6_p25_arenas.pck` live; awaiting multi-player live test |
| Quests / NPC Shops / Teleporters | **Implemented and Working (Core)** | `sistem_gorev.js`, `sistem_dukkan.js`, `sistem_donus-isinlanma.js` |
| Pets / Mounts (COS) | **Implemented and Working (Core)** | `sistem_binek-pet.js` live |
| Item Mall & Premium | **Implemented and Working** | `/api/v1/public/mall` + `mall.buy` live |
| Loadout Presets | **Implemented but Not Connected** | Client sends `inv.loadout`; server handles `loadout.get` / `loadout.save` |
| Avatar Bless (`avatar.bless*`) | **UI Only** | Window exists in APK; zero server handler |
| Devil Spirit Activate/Ignore (`devil.*`) | **UI Only** | Look renders on preview; `devil.activate`/`devil.ignore` unhandled on server |
| Legacy Trade/Caravan (`trade.buy/sell/walk/...`) | **Implemented but Not Connected** | Client sends `trade.*` / `cargo.unload`; server uses `job.*` / `caravan.*` |
| 1v1 Duel (`duel.*`) & Inspect (`char.inspect`) | **Server Only** | Handled in `sistem_pvp.js`, no standalone button/flow verified on device |
| Email Password Reset / Captcha | **Missing (Infra)** | Returns honest `503` until SMTP configured |
| Physical Samsung A16 (`SM-A165F`) v10/P33 Test | **Not Tested** | No USB `adb` device attached to VPS |
