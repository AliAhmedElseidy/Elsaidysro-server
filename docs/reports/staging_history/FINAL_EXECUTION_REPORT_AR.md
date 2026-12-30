# التقرير النهائي التنفيذي — استعادة وتكامل عميل JOBSRO (Godot 4.7.2) مع ELSAIDY SRO

> **التاريخ:** 2026-12-29 | **البيئة:** `/opt/JOBSRO_STAGING/` (معزولة بالكامل عن الإنتاج `/opt/sro-mobile/`)  
> **حالة الإنتاج:** سليم تمامًا دون أي تعديل أو إعادة تشغيل (`sro-mobile online PID 14792`، `sro-mssql Up 4 days`، `BASELINE_SHA256SUMS.txt`: `6/6 OK`).

---

## 1. المهام المكتملة والتحقق منها فعليًا (`COMPLETED`)

### أ) مساحة عمل Godot 4.7.2 المعزولة
- المسار: `/opt/JOBSRO_STAGING/client/` (نسخة نظيفة من `recovered_godot/`، بينما الأصل في `/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/` غير ممسوس).
- إعداد التصدير: `/opt/JOBSRO_STAGING/client/export_presets.cfg` (Android ARM64، `custom_features="lite"`، `min_sdk="24"`، `target_sdk="35"`، المعرّف المنفصل `org.elsaidy.sro.jobsro.test`).
- **التحقق من عدم تجاوز الحماية:** بصمة `SHA-256` لكل من `scripts/net.gd` و`scripts/boot/boot.gd` و`project.godot` متطابقة (`IDENTICAL`) مع `recovered_godot/` (لم يُمس `P163_HOSTS`).

### ب) خريطة الأصول الصريحة الكاملة
- السكربت: `/opt/JOBSRO_STAGING/tools/build_asset_mapping.py` (تم إصلاح سطر `PY` الزائد في نهايته).
- المخرجات:
  - `/opt/JOBSRO_STAGING/asset_mapping_full.json` (`2,873` مدخلًا مفهرسًا مقابل `10,677` ملف أصول ويب و`106,433` ملف PK2 مفهرس).
  - `/opt/JOBSRO_STAGING/asset_mapping_summary.csv`.
- توزيع الحالات الفعلي:
  - `zone_static`: `1,351` (`LOCAL_PATH_REMAP`) — `344.47 MB`
  - `zone_model`: `344` (`LOCAL_DIRECT_COPY`) — `257.23 MB`
  - `audio`: `708` (`LOCAL_PATH_REMAP`)، `7` (`PK2_NEEDS_CONVERSION`)، `37` (`MISSING_AUDIO`)
  - `character_glb`: `16` (`LOCAL_DIRECT_COPY`) — `35.66 MB` (`1` مكرر مع `static_res` وهو `chinaman_warrior/base.glb`)
  - `static_res`: `312` (`ALREADY_IN_PROJECT`)، `7` (`LOCAL_DIRECT_COPY`)، `6` (`LOCAL_PATH_REMAP`)، `8` (`PK2_READY_DIRECT`)، `11` (`PK2_NEEDS_CONVERSION`)، `13` (`DYNAMIC_PREFIX_PATTERN`)، `20` (`DYNAMIC_PREFIX_UNRESOLVED`)، `29` (`MISSING_NOT_FOUND_LOCALLY`)، `4` (`PC_OR_X86_ONLY_SKIP`)

### ج) حزمة المحتوى الحقيقية `elsaidy_s6_base.pck` + `manifest.json` (`Shell 6`)
- السكربت: `/opt/JOBSRO_STAGING/tools/build_s6_pck.py` (يبني من الملفات المحلية فقط داخل `/opt/sro-mobile/app/client/assets/` بوضعية قراءة فقط، ويمسح المجلد المؤقت `pck_stage/` تلقائيًا).
- الملفات الناتجة في `/opt/JOBSRO_STAGING/pck_out/`:
  - `elsaidy_s6_base.pck` — **`676,051,556` بايت (`644.73 MB`)**
  - **الرأس (Header):** `GDPC v4`, `engine=4.7.2` (مطابق تمامًا لرأس `assets.sparsepck`)
  - **SHA-256:** `4ffe6e1cf4bd57c79a80767643013f74df8adf5b7f23cd505b1478a975e6d85d`
  - **التحقق عبر `gdre_tools --list-files`:** **`2,432 / 2,432`** ملف (`2,431` أصل فريد بعد إزالة التكرار + `elsaidy_pack_meta.json`)، موثقة في `elsaidy_s6_base_files.txt`.
  - `manifest.json` (`v: 1`، `minShell: 6`، `shell6.base`، `shell5.packs: []`) متوافق مباشرةً مع `boot.gd` و`content6.gd`.
- **المساحة الحرة بعد التنظيف:** `21G` متاح (`90%` استخدام على `/`).

### د) ترقية محوّل التوافق (`adapter.mjs`) واختبارات المرحلة 5
- الملف المرقّى: `/opt/JOBSRO_STAGING/adapter/adapter.mjs` (مع نسخة احتياطية قبل التعديل في `/opt/JOBSRO_STAGING/backups/adapter.mjs.bak_pre_phase5`).
- المزايا المضافة:
  1. تمرير عنوان IP الموثوق فقط من `CF-Connecting-IP` / `X-Real-IP` عند الاتصال من `loopback`، وحجب تزوير `X-Forwarded-For`.
  2. `POST /api/v1/client/crash` (يرجع `200 {ok: true}` ويسجل ملخصًا آمنًا بدون رموز أو أسرار في `/opt/JOBSRO_STAGING/logs/client_crash_reports.jsonl`).
  3. `GET /api/v1/public/mall?client=godot` (يقدم `/opt/JOBSRO_STAGING/client/data/mall_catalog.json` — `5` تبويبات، `17,267` بايت).
  4. `GET /godot/{production|staging}/manifest.json` و`GET/HEAD /godot/{production|staging}/elsaidy_s6_base.pck` مع دعم `Range` / **`206 Partial Content`** ومنع Path Traversal.
  5. ترجمة `pvp.cape.{state,on,off,revive}` ↔ `sistem_pvp.js` (`pvp.cape` / `pvp.capeUpdate` / `revive`)، مع رفض اللون غير المدعوم على السيرفر (`white`) برمز `err.pvp.cape_colour`.
  6. عداد `unhandledEvents` في `/_adapter/metrics` عند رجوع `ERR_UNKNOWN_MSG`.
- نتائج الاختبار (`/opt/JOBSRO_STAGING/tests/test_staging_phase5.mjs`، السجل `/opt/JOBSRO_STAGING/logs/phase5_test.log`):
  - **Mock Upstream (`:3011`) + Adapter (`:3010`):** **`14 passed, 0 failed`** (بما فيها بث `644.73 MB` كاملًا عبر loopback والتحقق من `Range 206` و`GDPC v4` و`SHA-256`، والتسجيل/إنشاء الشخصية/الدخول/`world.ready`/القتال/المهارات/الحقيبة/الـ Pet/النقابة/`pvp.cape`/إعادة الاتصال عبر `resumeToken`/حماية IP ومنع تسريب السر في سجل crash).
  - **فحص القراءة فقط على الإنتاج (`:3012` → `:3000`، `GET` فقط بدون أي كتابة في قاعدة البيانات):**
    - `GET /api/v1/public/health` → `HTTP 200`
    - `GET /api/v1/channels` → `HTTP 200`
    - `GET /api/v1/public/server-info` → `HTTP 200`
    - `GET /api/v1/public/mall?client=godot` → `HTTP 200 (17267 bytes)`
    - `GET /godot/production/manifest.json` → `HTTP 200 (558 bytes)`
  - تم إيقاف جميع خوادم الـ Staging بعد الاختبار؛ المنافذ `3010 / 3011 / 3012` **فارغة** الآن.

### هـ) قالب CI ودليل البناء والتثبيت
- `/opt/JOBSRO_STAGING/ci/build-godot-apk.yml` (غير مرفوع لأي مستودع GitHub، يحتوي على فحص `AUTHORIZATION_APPROVED.flag` ومنع رفع `.pk2`/`.keystore`، ويستخدم `Godot 4.7.2-stable` + Android SDK 35 + `zipalign` + `apksigner`).
- `/opt/JOBSRO_STAGING/BUILD_AND_INSTALL_AR.md` (خطوات التجهيز، التشغيل على Runner منفصل، الاستضافة، التثبيت عبر `adb`، وقائمة اختبار الهاتف).

---

## 2. المهام الجزئية (`PARTIAL`)

1. **محتوى `elsaidy_s6_base.pck` ملفات خام (Raw Source Assets):**
   - الحزمة تحتوي على `.glb` / `.ogg` / `.png` خام في مسارات `res://` الصحيحة، ولكن بدون ملفات استيراد Godot المترجمة (`.godot/imported/*.scn`, `.oggvorbisstr`, `.ctex`) لأن محرك `Godot 4.7.2` غير مثبت على الـ VPS. وبما أن سكربتات مثل `entity.gd` تستدعي `ResourceLoader.exists()` / `_scene()` على `.glb`، فإن الحزمة تحتاج تمريرة `Godot 4.7.2 --import` / تصدير على Runner منفصل لضمان عمل `ResourceLoader` في وقت التشغيل.
2. **الأصول المتبقية غير المنسوخة تلقائيًا:**
   - `static_res`: `8` جاهزة في `extracted_pk2/` (`PK2_READY_DIRECT`)، `11` تحتاج تحويل (`PK2_NEEDS_CONVERSION` مثل `charsel/*.glb` و`euro_streetstall01.glb` و`rain1.ogg` و`glow.png`)، `13` أنماط بادئة ديناميكية، `20` بادئة غير محسومة، و`29` غير موجودة محليًا (مثل `parchment_t*.png` و`silk_gold.png` و`hit_flash.png`).
   - `audio`: `7` تحتاج تحويل من `.wav` داخل PK2 و`37` مفقودة محليًا.
3. **ترجمة `pvp.cape` للون `white`:**
   - `sistem_pvp.js` لا يقبل سوى `none|red|blue|yellow|black`. المحوّل يمرر الألوان الأربعة المدعومة ويرفض `white` بشكل صريح (`err.pvp.cape_colour`) دون تزييف اللون.
4. **ملفات `mall_catalog.json`:**
   - تتم قراءة الكتالوج بشكل ثابت من نسخة `client/data/mall_catalog.json`؛ ربط الشراء الفعلي بالمتجر الإنتاجي يتطلب مواءمة أسعار/عناصر `Jade/Silk` في قاعدة بيانات Staging أولًا.

---

## 3. المهام المتوقفة / المحجوبة (`BLOCKED`)

1. **ملف `JOBSRO_ELSAIDY_TEST.apk` غير مبني بعد:**
   - المجلد `/opt/JOBSRO_STAGING/builds/` **فارغ**؛ لم يتم توليد أي ملف APK (ولم ندّعِ وجوده).
   - السبب: `Godot 4.7.2` و`export_templates` و`Gradle` و`NDK` غير مثبتة على الـ VPS، وتثبيتها يحتاج `6–9 GB` على قرص إنتاج ممتلئ بنسبة `90%` (`21G` فقط متبقية مع `41` حاوية Docker).
2. **تعديل `P163_HOSTS` وعناوين الاتصال داخل `client/` وإعادة توقيع APK:**
   - لا يوجد ملف تصريح مكتوب في المشروع (`mohamedtahaelgabbas-spec/jobsro-download` بلا ترخيص: `license: None`)، لذلك أبقينا `net.gd` و`boot.gd` و`project.godot` دون تعديل.
3. **الاختبار الفعلي على جهاز Android (`adb`):**
   - `adb devices` لم يُظهر أي هاتف متصل، ولم يُختبر الأداء الرسومي `GLES3` ولا التوافق الفعلي مع وسم `4.7.2.stable.jobsro_glesfix`.
4. **اختبارات الكتابة الكاملة على قاعدة بيانات Staging حقيقية:**
   - لم توجد قاعدة SQL Server منفصلة للـ Staging، لذا اختُبرت عمليات التسجيل/إنشاء الشخصية/الدخول عبر `mock_sro_upstream.mjs` في الذاكرة فقط، بينما اقتصرت فحوص الإنتاج `:3000` على طلبات `GET` للقراءة فقط.
5. **الحزم الـ `18` الخارجية من `game.job-sro.com`:**
   - لم يتم تنزيلها التزامًا بالقيود الأمنية وحقوق الملكية.

---

## 4. التحقق النهائي من السلامة
- `BASELINE_SHA256SUMS.txt`: `6/6 OK` (`JOBSRO.apk`, `protocol.js`, `server.js`, `routes_auth.js`, `giris.js`, `sistem_pvp.js`).
- `scripts/net.gd`, `scripts/boot/boot.gd`, `project.godot`: `IDENTICAL` مع النسخة الأصلية المستخرجة.
- المنافذ `3010`, `3011`, `3012`: مغلقة/متاحة (`FREE`).
- خدمات الإنتاج: `sro-mobile` (`online`, `pid=14792`), `sro-mssql` (`Up 4 days`).
- المساحة الحرة على `/`: `21G` (`90%` مستخدم).
