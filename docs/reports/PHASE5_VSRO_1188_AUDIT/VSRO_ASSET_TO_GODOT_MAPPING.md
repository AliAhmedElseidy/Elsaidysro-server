# VSRO_ASSET_TO_GODOT_MAPPING — خريطة تحويل موارد `vSRO 1.188` إلى `Godot 4.7.2`

> **القاعدة البصرية:** تستخدم هذه الخريطة فقط **لإكمال النواقص وتحسين الدقة/الوضوح/الأداء** دون تغيير هوية `JOBSRO APK` البصرية أو إعادة تصميم واجهاته.

---

## 1. خريطة التحويل حسب نوع المورد (`PK2` → `Godot 4.7.2`)

| نوع المورد في `vSRO 1.188` | المصدر | العدد | صيغة `Godot 4.7.2` | الأداة الموجودة لدينا / المطلوبة | جاهزية الاستخدام |
|---|---|---:|---|---|---|
| **صور الواجهة والأيقونات والخرائط المصغرة (`.ddj`)** | `Media.pk2` (`interface/`, `icon/`, `icon64/`, `minimap/`) | `18,908` | **`.png`** (مع alpha، ثم استيراد `.ctex` / `ETC2/ASTC`) | **جاهز `100%`!** محوّلة مسبقًا إلى `.png` في `extracted_pk2/Media/`! | **مباشر** (نسخ انتقائي فقط، مع الالتزام بحماية UI Baseline!) |
| **موسيقى الخلفية (`.ogg`)** | `Music.pk2` | `45` | **`.ogg`** (Vorbis، ثم `.oggvorbisstr`) | لا يحتاج تحويل صيغة | **مباشر** |
| **المؤثرات الصوتية (`.wav`)** | `Data.pk2/prim/snd/` | `2,159` | **PCM RIFF `.wav`** أو `.ogg` | **مهم:** انتبه لمشكلة ملفات `OggS` المقنّعة بامتداد `.wav` (سُجلت `22` حالة سابقة وأُصلحت بـ`build_wav_fix_pck.py`) | **مباشر بعد فحص header (`RIFF` مقابل `OggS`)** |
| **التضاريس وخرائط الإضاءة (`.m`, `.o2`, `.t`, `.ifo`)** | `Map.pk2` | `3,442` `.m` / `3,300` `.o2` / `3,432` `.t` | Terrain meshes/heightmaps + JSON placements + `.jpg`/`.png` lightmaps (`FLIP_TOP_BOTTOM`) | **موجود:** `/opt/sro-mobile/tools/convert_sro_region.py` (تم اختباره على `168x97`) | **يحتاج تحويلًا بالأداة الموجودة** |
| **النماذج ثلاثية الأبعاد (`.bsr`, `.bms`, `.bmt`, `.bsk`, `.ban`)** | `Data.pk2` | `5,563` `.bsr` / `16,853` `.bms` / `3,564` `.ban` | **`.glb` (glTF 2.0)** + `.scn` بعد Godot Import | `build_v39_cap80_pack.py` + `convert_sro_region.py`؛ **`2,002` `.glb` جاهزة** في `app/client/assets/models/`. يتبقّى `6` `.bsr` فقط في `remaining_assets_report.json`! | **يحتاج تحويل BSR→GLB مكمّل** (للـ`6` نماذج الباقية + أي توسع مستقبلي) |
| **أنسجة النماذج (`.ddj`)** | `Data.pk2` | `12,163` | `.png` (أو WebP / ETC2 عبر Godot Import) | Joymax DDJ strip (`20 B` `JMXVDDJ` → DDS → Pillow PNG) | **يحتاج تحويلًا** |
| **المؤثرات البصرية (`.efp` + `.ddj`)** | `Particles.pk2` | `2,086` `.efp` / `868` `.png` | Textures: **جاهزة `100%` (`.png`)**؛ ملفات `.efp`: تحتاج مترجم **FX2 / `efpnative`** أو إعادة بناء `GPUParticles3D` | `efpnative.android.arm64.so.bin` (موجود في APK) أو ترجمة `.efp`→JSON | **الأنسجة مباشرة / `.efp` معقّدة** |
| **تخطيط الواجهات (`resinfo/*.txt`, `*.2dt`)** | `Media.pk2` | `247` `.txt` + `42` `.2dt` | مرجع قياسات/مواضع فقط (دون كسر واجهات APK الحالية!) | `compile_resinfo_layout.py` | **مرجع فقط (مقيد بقاعدة الحفاظ على UI)** |
| **ملفات التصادم والحركة (`.nvm`)** | `Data.pk2/navmesh/` | `5,040` | `nav.bin` / OBB colliders للسيرفر + `follow`/`autowalk` | `gen_navbin_duvar.mjs` + `gen_statik_carpisma.mjs` | **تحويل بالأدوات الموجودة** |
| **الشادرز (`.c`) والخطوط (`.ttf`)** | `Data.pk2` / `Media.pk2` | `38` `.c` + `3` `.ttf` | **لا تُستخدم مباشرة!** GLES3/Mobile shaders خاصة بـGodot؛ وخطوط مفتوحة الترخيص بدل `영문서체.ttf` التجاري | — | **غير قابل للنقل المباشر (إعادة بناء/استبدال)** |

---

## 2. حالة الفجوة الفعلية في `asset_mapping_full.json` (`2,873` مدخلًا للـGodot PCK)
- **متوفر/جاهز محليًا:** `708` صوت (`LOCAL_PATH_REMAP`), `16` character GLB, `344` zone model, `1,351` zone static, `312` `ALREADY_IN_PROJECT`, `8` `PK2_READY_DIRECT`, `7` `LOCAL_DIRECT_COPY`, `6` `LOCAL_PATH_REMAP`.
- **يحتاج تحويلًا من `extracted_pk2/` فقط:** **`6` نماذج `.bsr`** (`box.glb`, `interface_idol_china.glb`, `interface_idol_europe.glb`, `interface_lizard.glb`, `getflag.glb`, إلخ) + **`7` أصوات** (`PK2_NEEDS_CONVERSION`).
- **غير موجود أصلًا في `vSRO 1.188` PK2:** **`29` أصلًا ثابتًا** (`hit_flash.png`, `silk_gold.png`, `job_trader.png`, ...) + **`37` صوتًا** (أغلبها لوحوش Jupiter/Arabia الأحدث من 1.188!) + **`20` بادئة ديناميكية** غير محلولة.

---

## 3. توزيع الموارد عبر `Cloudflare CDN` (تحديث جزئي + استكمال التحميل)

> مستلهم من البنية المثبتة لـ`151.80.142.191` + هيكل `packs.json v25` الحالي:

1. **فصل الحزم إلى `3` طبقات غير قابلة للتغيير (`Immutable Versioned Filenames`):**
   - **الطبقة 1 — Base PCK (`~449 MB`):** `elsaidy_base_godot472_v1.pck` (مُستورَد بـGodot 4.7.2 + `ETC2/ASTC` لتقليل VRAM وتسريع التحميل!). لا يُعاد بناؤه إلا نادرًا.
   - **الطبقة 2 — Regional / Feature Packs (اختيارية عند الطلب):** `zone_donwhang_v1.pck`, `zone_hotan_v1.pck`, `zone_samarkand_v1.pck`, `zone_eu_v1.pck`, `audio_bgm_v1.pck` — لا يُحمّلها اللاعب إلا عند دخول المنطقة أو اختيار الجودة العالية.
   - **الطبقة 3 — Delta Patches (`0.1–20 MB`):** `patch_v2026_12_30_r1.pck` تحمل فقط الملفات الجديدة/المعدلة (UI polish محافظ، إصلاحات خامات، أيقونات ناقصة)، وتُركَّب بترتيب `manifest_imported.json` عبر `ProjectSettings.load_resource_pack(..., true)`.
2. **التحقق والاستكمال (`Range 206` + `SHA-256`):**
   - كل ملف `.pck` يُخدم مع:
     - `Accept-Ranges: bytes` (للاستكمال التلقائي بعد انقطاع إنترنت الموبايل باستخدام `Range: bytes=<downloaded>-` → `206 Partial Content`).
     - `Cache-Control: public, max-age=31536000, immutable` (مع تغيير اسم الملف في كل إصدار!).
     - **`manifest.json`** فقط يُخدم مع `Cache-Control: no-cache` (او `max-age=60`) ويضم `file`, `size`, `sha256`, `minClientVersion`, `priority`, `dependsOn`.
3. **تنبيه Cloudflare R2 / CDN:**
   - **لا تضع حزمة `449 MB` مباشرةً خلف Proxy Cloudflare المجاني** (قيود حجم الملف في التخزين المؤقت `512 MB` أو إعادة المحاولة البطيئة على خطط Free)؛ الخيار الأنسب هو **Cloudflare R2** (دعم أصلي لـ`Range 206`, `zero egress fees`, نطاق مخصص مثل `cdn.hag.elsaidy.org`)، أو تقسيم Base إلى شرائح **`128–150 MB`** لتحسين الاستكمال على شبكات 3G/4G!
   - **الالتزام القانوني قبل النشر العام:** لا تُرفع أصول `Joymax` المحمية إلى CDN عام قبل التحقق من حقوق الاستخدام أو استبدالها.
