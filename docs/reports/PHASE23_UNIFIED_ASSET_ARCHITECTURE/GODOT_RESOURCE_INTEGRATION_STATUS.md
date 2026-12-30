# GODOT_RESOURCE_INTEGRATION_STATUS — إثبات آلية التحميل وحالة دمج الموارد في Godot 4.7.2

> **السؤال الحاسم:** *هل يقرأ `JOBSRO` Godot 4.7.2 أرشيفات `.pk2` مباشرةً؟*  
> **الجواب المُثبَت بالكود والاختبارات: لا (`CONFIRMED`).**

---

## 1. إثبات عدم قراءة `.pk2` مباشرةً من الكود الحيّ

تم فحص كامل مستودع عميل Android (`/opt/GITHUB_IMPORT/Elsaidysro-android/` — `659` ملفًا، `216`+ سكربت GDScript، `project.godot`, `export_presets.cfg`):

| البحث | عدد النتائج | الدليل / المواقع |
|---|---:|---|
| `.pk2` / `GFXFileManager` / `Pk2Reader` / `open_pk2` / `blowfish` | **`0`** | لا يوجد أي قارئ PK2 أو مكتبة Blowfish في GDScript أو `libgodot_android.so` أو `efpnative.android.arm64.so.bin` أو `classes.dex` |
| `load_resource_pack(s)` / `manifest.json` / `current.json` / `Range: bytes=` / `HASH_SHA256` | **`31`** | `boot.gd` (`L127,173,179,218,307,595,625,642,652`), `content6.gd` (`L170,216,238`), `early_tree.gd` (`L62,67,75,95`), `world_fx.gd` (`L357,406`), `update_guard.gd` (`L123`), `settings_window.gd` (`L113,684,687`), `net.gd` (`L1000`), `fx2_effect.gd` (`L1134`) |

**مسار التحويل الفعلي المُعتمد:**
```text
vSRO 1.188 (*.pk2)
  ──[dump_all_pk2_master.py / Offline]──▶ /opt/sro-mobile/extracted_pk2/ (106,433 files)
  ──[convert_sro_region.py / Offline]───▶ /opt/sro-mobile/app/client/assets/ (GLB/PNG/JSON/BIN)
  ──[Godot 4.7.2 Headless Import]───────▶ .godot/imported/ (ETC2/ASTC, CompressedTexture2DArray, OggVorbis)
  ──[build_s6_pck.py / build_phase16_pck.py]──▶ GDPC v4 PCK files (/var/www/godot/production/*.pck)
  ──[boot.gd + content6.gd + early_tree.gd]───▶ Android user://packs/ + ProjectSettings.load_resource_packs()
```

---

## 2. حالة الحزم الـ`7` الحيّة حاليًا (`manifest.json`: `elsaidy-s6-fullworld-1`)

**`manifest.json`:** `2,266 B`, SHA-256 `066f5e453c8dc7d757d1c5491eafe3669a86cfe164304877238ad678f21c5ef2`, `minShell=6`, `formatVersion=4`.

| الطبقة | اسم ملف PCK | الحجم (Bytes) | الحجم (MiB) | الإدخالات | SHA-256 | المحتوى الرئيسي |
|---:|---|---:|---:|---:|---|---|
| `1` | `elsaidy_s6_base_imported.pck` | `470,776,164` | `448.97` | `16,025` | `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8` | الأساس المستورد + إصلاح `22` WAV PCM |
| `2` | `elsaidy_s6_jangan_world.pck` | `42,655,652` | `40.68` | `491` | `d99345469beaa82b0e9d7241285cfc8e0dccd760a8630994485611bc85b6c6ed` | مقاطعة Jangan + `tiles_grid` (`110` طبقة) |
| `3` | `elsaidy_s6_visual_recovery.pck` | `181,714,420` | `173.30` | `11,951` | `04114d83b131fff45610b517cf8d8a3098335dd1f4bc27acd89584bc09762289` | استعادة الواجهات والأيقونات والمجسمات الأصلية |
| `4` | `elsaidy_s6_phase8_integration.pck` | `151,617,736` | `144.59` | `4,279` | `e30288bb81a572381db7d193642c7a6aee567abc74224f02073009885b572ba1` | `368` `items_eu`, صوت `audio_vsro`, موسيقى `38/38`, `2,086` `.efp`, `3` TTFs |
| `5` | `elsaidy_s6_phase9_core_assets.pck` | `7,999,716` | `7.63` | `169` | `fcd52c62eef755a4bdc030e5b2f932324490d7242a55ee90f485cf65ffd2bcb7` | `16` مركبة/حيوان/رامي + `4` بوابات ومعالم + `13` FX ذات مسافات |
| `6` | `elsaidy_s6_phase9_provinces.pck` | `183,640,580` | `175.13` | `1,368` | `de4d469071a01b3d33932a229ef99b8cfc2f800448e9e6eb9b4224bc50b6c3a4` | `Donwhang`, `Hotan`, `Samarkand`, `Europe` + 4 `CompressedTexture2DArray` + `water.json` + `map/detail/` |
| `7` | `elsaidy_s6_phase16_stabilization.pck` | `20,612` | `0.02` | `6` | `7408af6a35ae08a6f6365cfbe7ef49e7bccd33fc4e578889b9de1d8ede19cde5` | **`5×` `zones/*/move.json` مطابقة للسيرفر (صفر ثلج!)** + `51/51` `hd_icons.json` |
| **∑** | **`7` حزم حيّة** | **`1,038,424,880`** | **`990.30`** | **`34,289`** *(+overlay)* | — | **الإجمالي مع APK `v9` (`33.99 MiB`) = `1,024.29 MiB`** |

> **إثبات تحميل Android الحقيقي (لوج Nginx `hag-access.log*`):** تم تحميل جميع الحزم `6/6` الأساسية بنجاح من المحاولة الأولى (`HTTP 200`, `0` أخطاء SHA)، وبعد ترقية التطبيق إلى `v8` لم يُعد تحميل أي بايت (فقط `GET manifest.json`).

---

## 3. الموارد المدمجة بالكامل مقابل المتبقية / غير المدمجة

| المجال | المدمج في Godot حاليًا | غير المدمج / المتبقي | السبب / التوصية |
|---|---|---|---|
| **المقاطعات الخمس** | `5/5` (`Jangan`, `Donwhang`, `Hotan`, `Samarkand`, `Europe`) + `100%` `statics.json` + `5/5` `move.json` | `hot-swap` حيّ داخل `main.tscn` أثناء التنقل بين المدن يحتاج تحقق `SM-A165F` | اختبار هاتفي مطلوب |
| **مناطق الأحداث / الخاصة** | — | **`3` مناطق في PC `1.1.4`:** `ctf` (`1.69 MiB`), `survival_colosseum` (`0.52 MiB`), `sook_ctf` (`0.08 MiB`) + **`15` خريطة خاصة** (`login_roc`, `charsel_*`, `arenas`) | حزمة اختيارية `elsaidy_events_arenas.pck` لاحقًا |
| **بيانات الملاحة `nav_p8.bin`** | `nav.bin` + `move.json` (Phase 16) | **`5` ملفات `nav_p8.bin`** موجودة في `JOBSRO-PC-1.1.4` (`34.5 MiB` إجمالًا) | التحقق من حاجة `nav.gd` لها قبل دمجها لتفادي تعارض الملاحة مع السيرفر |
| **العتاد والأفاتارات** | **`734/744` (`98.7%`)** في `item_visuals.json` (كل الصيني والأوروبي المتاح) | `10` أفاتارات Cap 120 غير موجودة في vSRO 1.188 + `49` ملف `items/avatars` في PC | تحتاج أرشيف أحدث للأفاتارات الناقصة |
| **الحركات (`.ban`)** | حركات مدمجة في `base.glb` (`41–56`) + `ride_m/w`, `avatar_fly_m` | `3,562` `.ban` خارجية + `36` ملف `anims/loco+mobs` في PC | تحتاج مطابقة `BSK` retargeting دقيقة |
| **الواجهات `@2x` HD** | `51/51` mastery/base في `hd_icons.json` (Phase 16) | `1,421` فرق ملفات/ميتاداتا `assets/ui/hd` بين PC وMobile | مراجعة بصرية اختيارية حتى لا نكسر هوية `JOBSRO` |
| **الإضاءة المخبوزة (`.t`)** | — | `981` / `3,432` خريطة إضاءة ثابتة | **`0/154` مبنى يحمل `UV2`** — غير مجدية دون إعادة تصدير UV2 |
| **الصوت والموسيقى** | **`681/681`** `audio_vsro` + **`38/38`** MD5 موسيقى فريدة | اختبار فعلي لمسار الصوت على Android | اختبار هاتفي مطلوب |
| **المؤثرات `FX2 / EFP`** | **`2,086`** `.efp` + `13/13` ذات مسافات + `efpnative.android.arm64.so.bin` | التحقق من استقرار `.so` تحت Android 14+ W^X | يوجد fallback آمن تلقائي إلى GDScript `Sim.new` |

---

## 4. ثغرات صغيرة في الكود الحالي للتحميل
1. `early_tree.gd:46-58` يتحقق عند الإقلاع اللاحق من وجود الملف وحجمه في `mount6.json` **دون إعادة مقارنة `sha256`**. (سريع لكنه لا يكتشف تلفًا صامتًا يحفظ الحجم!)
2. `content6.gd:267` يدعم بالفعل تنزيل **`e.gz` مضغوط البلوكات (`_get_blocks`)** مع استئناف `Range 206`، **لكنه معطّل فعليًا** لأن `manifest.json` لا يقدّم حقول `gz`!
3. `content6.gd:130` ينزّل حزمة واحدة بالتتابع (`sequential`)، ولا يدعم بعد **الحزم الاختيارية عند الطلب** (تضطر كل عملية تثبيت جديدة لتنزيل الـ`990.30 MiB` كاملة قبل دخول `Jangan`!).
