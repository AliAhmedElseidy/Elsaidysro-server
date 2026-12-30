# المرحلة 3: جرد الاستعادة الكامل لعميل `JOBSRO`

> **حالة الاختبار المفصولة بوضوح:** كل العناصر أدناه مُحقّقة عبر **Source Inspection** (`extracted_apk/` + `recovered_godot/`). الاختبار الآلي (`10/10 PASS`) تم فقط على **Mock Upstream + `adapter.mjs`**، بينما **Actual Android Runtime** و**Visual Verification** لعميل `JOBSRO` المعدّل ما زالا **`NOT RUN (0%)`**.

## 1. الجرد الكمي الإجمالي
- **GDScript:** **`218 / 218`** ملفًا (`125,083` سطرًا، `0` فشل فك تجميع) — `scripts/ui` (`108`), `scripts` (`43`), `scripts/fx` (`14`), `scripts/ui/login` (`12`), `scripts/env` (`8`), `scripts/fx2` (`8`), `scripts/boot` (`6`), `scripts/events` (`5`), `scripts/movement` (`3`), `scripts/jobs` (`2`), `scripts/net` (`2`), `scripts/post` (`2`), `scripts/audio` (`1`), `scripts/kit` (`1`), `scripts/trade` (`1`), `addons/*` (`2`).
- **Scenes:** **`2 / 2`** (`boot.tscn`, `main.tscn`).
- **Shaders:** **`16 / 16`** (`hpbar`, `pvp_mark`, `splat`, `water`, `sky_*` ×8, `sro_fog`, `town_sway*` ×3).
- **JSON Data:** **`124 / 124`** صالحة للقراءة (`item_defs.json` `3,069` عنصرًا، `macro_skills.json` `3,256` مهارة، `skill_tree/` `13` mastery، `zones.json` `20` منطقة، `zone_assets.json` `5` محافظات، `mall_catalog.json`، `alchemy_data.json`، `trade_data.json`، `job_suits.json`، `pet_data.json`، `audio.json`، `chat_i18n_en.json`).
- **Native / Plugins:**
  - `assets/native/efpnative.android.arm64.so.bin` (`402,632 B`, AArch64 `godot-cpp` GDExtension) — **مسترجَع**.
  - `SroDisplayPlugin` (`com/jobsro/display/`, `11` فئة في `classes.dex`) — **اختياري** (`has_singleton("SroDisplay")` في 4 مواضع)، لا يوجد مصدر/AAR له.
  - `SroOverlay` — **غير مستخدم** (`0` فئات في `classes.dex`).
  - `JobsroTree` — **GDScript خالص** (`scripts/boot/early_tree.gd`).
- **ناقص من مشروع Godot القابل للتصدير:** `export_presets.cfg`، `pc/pc_devguard.gd`، `pc/pc_dualgpu.gd` (PC فقط)، وحزم `.pck` (`13` `BAKED_PACKS` + `5` `BAKED5`).

## 2. حالة الاستعادة والتبعيات لكل نظام

| النظام | الملفات الأصلية | حالة الاستعادة | رسائل Backend المطلوبة | موارد ناقصة | العمل المطلوب | حالة الاختبار الفعلية |
|---|---|---|---|---|---|---|
| **Graphics / Terrain / Water / Sky / Weather** | `terrain.gd`, `statics.gd`, `env/*`, `water.gdshader`, `splat.gdshader` | كود كامل (100%) | `env.clock`, `zone.init` | `tiles_grid.png`, `sky/*`, `water/*`, `rain1.ogg`, `jangan_lightmap_statics.json` | ربط/تحويل أصول محلية إلى `.pck` | Source inspection فقط |
| **Characters & Animation** | `character.gd` (`1476L`), `anim.gd` (`1672L`), `anim_native.gd`, `berserk.gd`, `devil.gd` | كود كامل (100%) | `appearance.update`, `entity.move/stop` | `assets/anims/*`, `hwan_hair_`, `charsel/*.glb` | فحص `base.glb` محليًا + تحويل الحركات المفقودة | Source inspection فقط |
| **Monsters / NPCs / Drops** | `entity.gd` (`1993L`), `mob_contacts.json`, `npc_motion.json`, `drop_models.json` | كود كامل (100%) | `state.delta`, `entity.*`, `combat.monsterAction` | `373/373` موديل موجود محليًا (غير محزوم `.pck` بعد) | إعادة تغليف `.pck` بمسارات مطابقة | Source inspection فقط |
| **VFX & Audio** | `fx/*` (`14`), `fx2/*` (`8`), `audio/vsro_audio.gd`, `efpnative` | كود + `efpnative.arm64` | `skill.fire`, `fx.*` | `44/752` ملف صوت + `hit_flash.png` + `mirage_texture_hwan.png` | إعادة تغليف `fx` و`sounds` + اختبار `efpnative` على ARM64 | Source inspection فقط |
| **UI (108+12 شاشة)** | `ui_root.gd`, `login/*`, `inventory/alchemy/skills/mall/market/guild/party/quest/pet/shop/stall/trade/map/chat` | كود كامل (100%) | حسب كل نظام | **`47` مرجع `assets/ui/*` + `hd_ui`/`hd_icons`** | استخراج/تحويل من `Media/interface` و`icon` المحليين | Source inspection فقط |
| **Auth / Login / Session / Channels** | `net.gd` (`2790L`), `boot.gd`, `login_flow.gd`, `char_select.gd`, `char_create.gd` | كود كامل (100%) | REST `/auth/*`, `/channels`, `/health`, WS `hello/auth/auth.ok` | تعديل `P163_HOSTS` و`BASE` (معلّق) | تشغيل `adapter.mjs` أمام DB Staging | Automated Mock **PASS** (10/10) |
| **WorldInit / Movement** | `main.gd` (`11336L`), `movement/*`, `autowalk.gd` | كود كامل (100%) | `zone.init`, `world.ready/activate`, `move.*`, `autowalk.*`, `trace.*` | حزمة `.pck` للمناطق | Adapter لـ`world.ready/activate` + فحص مسارات | Automated Mock **PASS** (أساسي) |
| **Combat & Skills** | `main.gd`, `skills_window.gd`, `skills_bot_panel.gd`, `hwan_gauge.gd`, `devil_spirit.gd` | كود كامل (100%) | `target.*`, `combat.*`, `skill.cast/learn`, `cast.*`, `buff.*` | `buff_families.json`, `hwan`/`devil` بالسيرفر | مواءمة `pvp.cape*` + تنفيذ لاحق لـ`hwan`/`devil` | Automated Mock **PASS** (أساسي) |
| **Inventory / Equipment / Alchemy / Storage** | `inventory_window.gd`, `alchemy_window.gd`, `storage_window.gd`, `item_detail.gd` | كود كامل (100%) | `inv.*`, `item.*`, `stone.apply`, `bank.*`, `alchemy.rates` | أيقونات `hd_icons` + `64` عنصرًا بالسيرفر | دعم `inv.autostack/drop/sell` لاحقًا | Automated Mock **PASS** (`move/use`) |
| **Quests / Guild / Party / Pets** | `quests_window.gd`, `guild_window.gd`, `party_window.gd`, `pet_window.gd` | كود كامل (100%) | `quest.*`, `guild.*`, `party.*`, `pet.*`, `gpet.*`, `mount.*` | `guild.applications`, `party.assist/resync`, `cos.cargo` | مواءمة العقود الدقيقة | Automated Mock **PASS** (`pet/guild`) |
| **Trading / Stall / Job / Market** | `trade_client.gd`, `job_client.gd`, `stall_window.gd`, `market_window.gd` | كود كامل (100%) | P2P+Stall (`MATCHED`)؛ `job.*`/`caravan.*`/`market.*` (`APK_ONLY`) | `thief_village` + وحدات سيرفر كاملة | تنفيذ جديد بالسيرفر للمتأخر منها | Source inspection فقط |
| **Events / Arenas / Macro** | `event_ctf.gd`, `events/*` (`5`), `arena_*`, `macro.gd` (`6421L`) | كود كامل (100%) | `macro.save`, `autopotion.save`, `unique.*`, `event.*`, `arena.*`, `guildboss.*` | `10+` ساحات/خرائط + وحدات أحداث | تأجيل الساحات للمرحلة المتأخرة | Source inspection فقط |
