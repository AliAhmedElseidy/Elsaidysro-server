# تقرير المرحلة 5 — استعادة عالم Jangan الحقيقي وبناء `JOBSRO_ELSAIDY_TEST_v4.apk`

> **التاريخ:** 2026-12-29  
> **مساحة العمل المعزولة:** `/opt/JOBSRO_STAGING/phase5/` (دون المساس بـ `/opt/sro-mobile/` أو `recovered_godot/` أو `v1/v2/v3`)  
> **الحالة:** **تم بناء وتوقيع `v4` مع عالم Jangan الحقيقي (`0` أخطاء و`0` `SCRIPT ERROR` في اختبارَي First-Run وSecond-Run داخل Godot 4.7.2)، ولم يُختبر بعد على جهاز Android فعلي (لا يوجد جهاز/محاكي متصل).**

---

## 1. المخرجات النهائية (`Artifacts`)

### أ) حزمة عالم Jangan المستقلة (`elsaidy_s6_jangan_world.pck`)
- **المسار الكامل:** `/opt/JOBSRO_STAGING/phase5/pck_out/elsaidy_s6_jangan_world.pck`
- **الحجم:** **`42,655,652` بايت (`40.68 MiB`)**
- **`SHA-256`:** `d99345469beaa82b0e9d7241285cfc8e0dccd760a8630994485611bc85b6c6ed`
- **الترويسة:** `GDPC v4`, `engine=4.7.2`
- **فحص `gdre_tools --headless --list-files`:** `EXIT=0`, **`491`** ملفًا, **`0` أخطاء**
- **فحص `MD5` الثنائي الكامل:** **`491 / 491` OK** (مع إزالة ملفات الجذر المتعارضة: `project.binary`, `.godot/uid_cache.bin`, `.godot/global_script_class_cache.cfg`)
- **نسخة احتياطية قبل إصلاح `2d_array_texture`:** `/opt/JOBSRO_STAGING/phase5/backups/elsaidy_s6_jangan_world_pre_2darray.pck.bak`

### ب) حزمة الأصول الأساسية المستوردة (`elsaidy_s6_base_imported.pck` — محفوظة من المراحل السابقة)
- **المسار:** `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base_imported.pck`
- **الحجم:** `470,776,164` بايت (`448.97 MiB`)
- **`SHA-256`:** `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8`

### ج) ملف Android APK الجديد (`v4`)
- **المسار الكامل:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v4.apk`
- **ملف `SHA-256`:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v4.sha256`
- **الحجم:** **`549,051,776` بايت (`523.62 MiB`)**
- **`SHA-256`:** `c1f5af45fac94df99cdf3a6d0eaa0ae973077cb2872087ccaa82388effea4001`
- **`Package ID` / الإصدار:** `org.elsaidy.sro.jobsro.test` — **`versionCode=4`** — **`versionName=0.4.0-jobsro-test-v4`**
- **`ZIP entries`:** **`732` فقط** (أسرع بكثير في التثبيت مقارنة بـ `16,753` في `v2/v3`!)
- **التوقيع والمحاذاة:** `zipalign -c -p 4`: `ZIPALIGN_OK` | `apksigner verify`: `Verifies` (`v2=true`, `v3=true`, شهادة `SHA-256: 4950f922...`)
- **فحص `gdre_tools --list-files` على APK:** `EXIT=0`, **`645` ملف `res://`**, **`0` أخطاء**
- **فحص `CRC32` + `MD5` + `SHA-256`:** `testzip() = None` | `assets.sparsepck`: **`641 / 641`** OK | `seed_packs/elsaidy_s6_base_imported.pck` (`ZIP_STORED`): `size_ok=True`, `sha256_ok=True` | `seed_packs/elsaidy_s6_jangan_world.pck` (`ZIP_STORED`): `size_ok=True`, `sha256_ok=True`
- **المكتبات الأصلية ARM64:** جميعها `ELF64 LE AArch64 (183)` مع `min_pt_load_align=16384` (`16 KB` page alignment): `libgodot_android.so` (`71.1 MB`), `libc++_shared.so` (`1.37 MB`), `efpnative.android.arm64.so.bin` (`402 KB`)
- **الأمان:** `Forbidden files: []` | `project.binary`: `hag.elsaidy.org=True`, `job-sro.com=False` | لا توجد أي بيانات اعتماد أو كلمات مرور داخل الـ APK.

### د) الإصدارات السابقة المحفوظة دون أي تعديل
- `JOBSRO_ELSAIDY_TEST.apk` (`v1`): `intact=True` (`667ab71e...`)
- `JOBSRO_ELSAIDY_TEST_v2.apk`: `intact=True` (`e1102196...`)
- `JOBSRO_ELSAIDY_TEST_v3.apk`: `intact=True` (`aa5bf92c...`)

---

## 2. سبب فشل المحاولة السابقة وإصلاح `tiles_grid.png` (`CompressedTexture2DArray`)

1. **السبب الأول (`task-240`):** استخدمت أول محاولة اسم importer غير صحيح في Godot 4.7 (`texture_array_layered`)، فأعاد Godot كتابة `tiles_grid.png.import` إلى `importer="texture"` (`CompressedTexture2D`)، وهو ما لا يطابق `uniform sampler2DArray tiles;` في `splat.gdshader`.
2. **السبب الثاني (`task-245` / PID `1168275`):** بعد تصحيح الاسم إلى `2d_array_texture`، أكمل Godot 4.7 ضغط `tiles_grid.png` إلى `4.6M` `etc2.ctexarray` + `4.6M` `s3tc.ctexarray` بنجاح، ثم تعلّق عامل استيراد متوازٍ على 4 ملفات مؤقتة فارغة (`water104/105/106/108.png.*.ctex-*`). تم إيقاف العملية العالقة وحذف الملفات الصفرية الأربعة وإكمال `--import --quit` بنجاح (`IMPORT_EXIT=0` خلال `17s`).
3. **التحقق الفعلي داخل `Godot 4.7.2` (`verify_tiles_layered.gd`):**
   - `class`: **`CompressedTexture2DArray`**
   - `importer`: **`2d_array_texture`**
   - `is_texture_layered`: **`true`** | `is_compressed_2d_array`: **`true`**
   - **`layers`: `110`** (`10 × 11`، يضم جميع الـ `102` بلاطة حقيقية من `zones.json["jangan_province"]["palette"]` بترتيبها المطابق لـ `splat.bin` `0..101`)
   - `width`: **`256`** | `height`: **`256`** | `has_mipmaps`: **`true`**
   - الترويسة الثنائية لـ `etc2.ctexarray`: `magic=b'GSTL'`, `version=1`, `layers=110`, `size=4,809,236 B`

---

## 3. الموارد الأصلية المستعادة والمحوّلة داخل `elsaidy_s6_jangan_world.pck`

| المسار داخل Godot (`res://`) | المصدر الأصلي الحقيقي | التفاصيل |
| --- | --- | --- |
| `res://zones/jangan/heights.bin` | `/opt/sro-mobile/app/client/assets/zones/jangan_province/heights.bin` | `10,335,012 B` (`MMHF v1`, `1920×1344`, `cell=3`) |
| `res://zones/jangan/nav.bin` | `/opt/sro-mobile/app/client/assets/zones/jangan_province/nav.bin` | `7,164,916 B` (`MMNV v1`, **`167,836` مانع تصادم**) |
| `res://zones/jangan/statics.json` | `/opt/sro-mobile/app/client/assets/zones/jangan_province/statics.json` | `685,039 B` (`6,630` عنصرًا، **`410/410` موديل GLB متوفر!**) |
| `res://zones/jangan/env.bin` | `/opt/sro-mobile/app/client/assets/zones/jangan_province/env.bin` | `70,592 B` (`MMEV v1`, `120×84`, `cell=48`) |
| `res://zones/jangan/splat.bin` | `/opt/sro-mobile/app/client/assets/ground/splat/jangan_province.bin` | `5,167,490 B` (`bpv=2`, معرفات البلاطات `0..101`) |
| `res://zones/jangan/water.json` | `client_v3/data/jangan_water.json` | `7,059 B` (`141` مسطح مائي) |
| `res://assets/terrain/tiles_grid.png` | `102 × 512×512 PNG` من `/opt/sro-mobile/app/client/assets/ground/tiles/` | أطلس `10×11` (`2560×2816`) → `CompressedTexture2DArray` (`110` طبقات `ETC2`) |
| `res://assets/static/bld_cj_portal.glb` | `/opt/sro-mobile/app/client/assets/models/static/bld_cj_portal.glb` | أكمل `410 / 410` من `statics.json` |
| `res://assets/sky/*.png` (`37` ملفًا) | `/opt/sro-mobile/app/client/assets/sky/` | يشمل `moon01.png` .. `moon30.png` (`30/30`) و`lens*.png` |
| `res://assets/water/water101..130.png` | `/opt/sro-mobile/app/client/assets/water/` | **`30 / 30`** إطار ماء متحرك |
| `res://assets/water/ice_water201.png` | `/opt/sro-mobile/extracted_pk2/Map/water/water201.ddj` | محوّل من `JMXVDDJ 1000` (`DDS`) إلى `512×512 PNG` |
| `res://assets/ui/notice/com_*.png` | `/opt/sro-mobile/extracted_pk2/Media/interface/ifcommon/` | **`9 / 9`** (`notice/warning/quest` × `corner/edge/edge2`) |
| `res://assets/map/*` | `/opt/sro-mobile/app/client/assets/map/` | `manifest.json` (`34,344 B`), `parchment.webp` (`2.18 MB`), `10` أيقونات UI، و**`280`** بلاطة `detail/*.webp` (`155..174 × 89..102`) محفوظة كبايتات خام لـ `FileAccess.get_file_as_bytes()` |

*(ملاحظة: الـ 4 ملفات الاختيارية `cj_pal_potal_blue.json`, `w_cd_potal_blue_g.json`, `cj_pal_lamp_red.json`, `multigi.json` موجودة كـ `.efp` خام داخل `Particles/map/` ولم تُحوّل بعد؛ يتجاوزها `world_fx.gd` بتحذير فقط دون أخطاء).*

---

## 4. معمارية `Shell 6` لإدارة وتنزيل الحزم الخارجية + الـ Staging CDN

- **ملفات الـ Staging الجاهزة (دون تعديل Nginx/الإنتاج):**
  - `/opt/JOBSRO_STAGING/phase5/cdn_staging/manifest.json` (`elsaidy-s6-jangan-1`, `minShell: 6`, `totalBytes: 513,431,816` ≈ `489.65 MiB`):
    - `shell6.base`: `elsaidy_s6_base_imported.pck` (`470,776,164 B`, `2cbdfd6b...`)
    - `shell5.packs[0]`: `elsaidy_s6_jangan_world.pck` (`42,655,652 B`, `d9934546...`)
  - خادم HTTP `Range/206` مستقل للاختبار: `/opt/JOBSRO_STAGING/phase5/tools/serve_cdn_staging.mjs`
  - قالب Nginx مقترح للنشر لاحقًا (لم يُطبّق على الإنتاج): `/opt/JOBSRO_STAGING/phase5/cdn_staging/nginx_godot_location.conf.example`
- **اختبار التنزيل الخارجي واستئناف `HTTP 206` داخل `Godot 4.7.2` (`content6.gd` الفعلي):**
  - تم تمرير أول `1,048,576` بايت في `.part` ثم استدعاء `content6.gd:fetch_blocking()` ضد `127.0.0.1:3012/godot/production/`.
  - النتيجة الفعلية: `fetch_err=""`, `is_ok_sha256_verified=true`, `ok_marker="d9934546..."`, `mounted=true`, `heights_bytes=10335012`.
- **سبب استخدام `seed_packs/` في `v4`:** المسار الإنتاجي `https://hag.elsaidy.org/godot/production/manifest.json` يرجع حاليًا `HTTP 404` (وممنوع تعديل Nginx الإنتاجي دون موافقة صريحة). لذا يضم `v4` الحزمتين كـ `seed_packs/` غير مضغوطتين؛ عند أول تشغيل يقوم `boot.gd` ببثهما إلى `user://packs/` بقطع `4 MiB` على `Thread` آمن (`scalar fields` + انضمام آمن في `_exit_tree()` بعد إصلاح crash الـ `Dictionary` المكتشف أثناء الاختبار)، يتحقق من الحجم و`SHA-256`، يكتب `.ok` و`current.json` و`mount6.json`، يركّبهما فورًا، ويضبط `jobsro_update_check.ok=true` لمنع شاشة `update_guard` من حجب تسجيل الدخول. في التشغيل الثاني يركّبهما `early_tree.gd` مباشرة من `user://packs/mount6.json` خلال **`110 ms`**. وعند نشر `/godot/production/` على `hag.elsaidy.org` لاحقًا، يتولى `content6.gd` التحديثات التدريجية تلقائيًا (مثل Donwhang/Hotan/Samarkand/Europe).
- **المساحة المطلوبة على الهاتف:** `~524 MiB` للـ APK + `~490 MiB` في `user://packs/` (+ `64 MiB` هامش أمان) ≈ **`1.1 GB`** حرة.

---

## 5. الإصلاحات المنفّذة في `/opt/JOBSRO_STAGING/phase5/client_v4/`

النسخ الأصلية محفوظة في `/opt/JOBSRO_STAGING/phase5/backups/client_v4_orig/` والفروقات في `phase5_changes.diff` (`15,578` بايت):

1. `scripts/boot/boot.gd`: تدفق `seed_packs` الآمن بالـ Thread (مع `_exit_tree` join، `4 MiB` buffer، تحديث شريط التقدم كل `250 ms`) + التحقق من الحجم و`SHA-256` و7 ملفات أساسية + تركيب فوري + ضبط `jobsro_update_check` بعد التحقق فقط.
2. `scripts/ui/login/login_scene.gd`: عند غياب حزمة `login_roc` الاختيارية، الإبقاء على عالم `jangan_province` الحقيقي كخلفية لشاشة تسجيل الدخول بدلًا من تفريغها والانهيار.
3. `scripts/main.gd`: التحقق من وجود `res://zones/login_roc/heights.bin` في `login_zone()`، واستخدام `loading_zangan.webp` كبديل إذا غابت `loading_china_1.webp`.
4. `scripts/terrain.gd`, `scripts/statics.gd`, `scripts/water.gd`: حواجز `null` آمنة عند فتح منطقة لم تُنزّل حزمتها بعد (دون المساس بسلوك المناطق الموجودة).
5. `export_presets.cfg`: `version/code=4`, `version/name="0.4.0-jobsro-test-v4"`, إضافة `*.pck` إلى `include_filter`.

---

## 6. نتائج الاختبارات الفعلية

| الاختبار | النتيجة | الدليل |
| --- | --- | --- |
| فحص `tiles_grid.png` (`2d_array_texture`) | **PASS** | `CompressedTexture2DArray`, `TextureLayered=true`, `layers=110`, `256×256`, `mipmaps=true` |
| فحص أصول Jangan (`statics`, `sky`, `water`, `notice`, `map`, `zones`) | **PASS** | `410/410` statics GLB (`bld_cj_portal.glb` محمّل), `30/30` moon, `30/30` water + `ice_water201`, `9/9` notice, `280` minimap webp, `6/6` zone files |
| استئناف تنزيل `HTTP 206` عبر `content6.gd` | **PASS** | من بايت `1,048,576` إلى `42,655,652 B`, `SHA-256` مطابق, `mounted=true` |
| **Run 1 (`First-Run` فارغ `user://`)** | **PASS (Headless)** | `boot p6: verified & mounted 2/2` → `world (jangan_province) 1121 ms` → `nav 167836 blockers` → `login start` → `login_scene keeps jangan_province` — **`SCRIPT ERROR = 0`, `ERROR = 0`** |
| **Run 2 (`Second-Run` من `mount6.json`)** | **PASS (Headless)** | `early mount: 2 pack(s) in 110 ms` → `world (jangan_province)` → `login start` — **`SCRIPT ERROR = 0`, `ERROR = 0`** |
| فحص APK (`aapt`, `zipalign`, `apksigner`, `gdre_tools`, `CRC32`, `ELF64`) | **PASS** | `523.62 MiB`, `v2/v3 verified`, `ZIPALIGN_OK`, `GDRE 645/0 errors`, `sparsepck 641/641`, `testzip=None`, `16 KB ELF align` |
| الاتصال بـ `hag.elsaidy.org` (`PROTO=10`, `{t,d,q}`) | **PASS (Read-Only)** | `wss://hag.elsaidy.org/ws` → `101` + `hello proto:10`, `server-info HTTP 200` (فجوات اختيارية موثقة: `/channels`, `/health`, `world.ready/activate`, `pvp.cape.*`) |
| التثبيت والتشغيل / الحركة / الكاميرا / الأنيميشن / الدخول على جهاز Android | **NOT TESTED ON DEVICE** | `adb devices` فارغ على الـ VPS وجهاز Windows ولا يوجد Emulator/AVD. *(لا يُدّعى اكتمال `Playable` حتى يُختبر فعليًا على الهاتف).* |

---

## 7. تعليمات التثبيت والاختبار على هاتف Android (`ARM64`)

1. انقل `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v4.apk` إلى جهازك (أو عبر `adb` بعد توصيل الهاتف):
   ```bash
   scp root@144.91.120.177:/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v4.apk .
   adb install -r JOBSRO_ELSAIDY_TEST_v4.apk
   adb logcat -s godot:* AndroidRuntime:E > jobsro_v4_logcat.txt
   ```
2. عند أول تشغيل: انتظر اكتمال شريط `"Preparing game data: X / 489 MB"` (مرة واحدة فقط — تأكد من توفر `1.2 GB` على الأقل).
3. راقب ظهور عالم Jangan خلف شاشة تسجيل الدخول. في التشغيل الثاني يجب أن يقلع فورًا دون إعادة نسخ.
4. لا تنشر الـ APK أو ملفات `.pck` في أي مستودع عام.

---

## 8. التحقق من الحفاظ على البيئة والإنتاج

- `BASELINE_SHA256SUMS.txt`: **`6 / 6 OK`** | `client/` == `recovered_godot/` (`net.gd`) | `v1, v2, v3` سليمة بالكامل.
- `pm2`: `sro-mobile` (`online`, PID `14792`) | `docker`: `sro-mssql` (`Up 5 days`) | المنافذ `3010–3012`: **`FREE`** | المساحة الحرة على `/`: **`18G`** (`91%` مستخدم).