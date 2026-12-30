# تقرير JOBSRO — Phase 3 (استعادة أعمق وتحليل مسارات إعادة البناء)

> **تاريخ التنفيذ:** 2026-12-29  
> **الخلاصة:** نفّذنا فحصًا جنائيًا **جديدًا كليًا** لم يُجرَ في المراحل السابقة (`assets.sparsepck`, `classes.dex`, `libgodot_android.so`, `efpnative.android.arm64.so.bin`, `early_tree.gd`, وفحص جميع المراجع `res://` في الـ218 سكربت). **لم يُنتَج APK جديد** لأن: (1) جميع الحزم الخارجية (`13` `BAKED_PACKS` + `5` `BAKED5`) مفقودة محليًا وتغيب معها الأصول الديناميكية الكاملة (`1,657` static + `373` model + `1,791` أيقونة)، (2) **المسار C** (تعديل APK ثنائي مع "الحفاظ على توقيعه الداخلي") **مستحيل رياضيًا** في Android v2/v3، و(3) لم ننفّذ تعديلًا/إعادة توقيع لملف طرف ثالث أو سحب حزم `.pck` من `game.job-sro.com` دون تحقق مكتوب من حقوق التعديل وسحب الحزم.

---

## 1. ما أمكن استعادته (اكتشافات جديدة في Phase 3)
1. **`JobsroTree` (`project.godot: run/main_loop_type="JobsroTree"`):**
   - **ليست فئة C++ مخصّصة** في المحرك؛ هي **GDScript خالص** في `scripts/boot/early_tree.gd` (`111` سطرًا، `3,272 B`) ومسجّلة في `global_script_class_cache.cfg` (`0` إشارات في `libgodot_android.so`).
   - **اكتشاف جديد مهم:** `early_tree.gd` يتضمّن **`SHELL = 5` (`BAKED5`: `5` حزم `s5r0001..s5p0005`)** و**`LITE_SHELL = 6` (`user://packs/mount6.json`)**، ويعمل التطبيق بوضع `_custom_features="lite"`!
2. **وسم المحرك `jobsro_glesfix` في `libgodot_android.so` (`68 MB`):**
   - يظهر **`3` مرات فقط** (وسم الحالة `jobsro_glesfix` + `4.7.2.stable.jobsro_glesfix` + لافتة المحرك)، أي أنها **إعادة بناء لـGodot `4.7.2-stable`** (ويؤكد `THIRD_PARTY_LICENCES.txt` ذلك: *"Godot Engine 4.7.2-stable (official)"*)، دون فئات `JobsroTree`/`SroDisplay`/`SroOverlay` في C++.
3. **`assets/assets.sparsepck` (`45,412 B`):**
   - صيغة **Godot PCK v4** (`magic=GDPC`, `fmt_ver=4`, `engine=4.7.2`, `flags=0x6`) — فهرس sparse للملفات المخزّنة منفصلةً داخل `assets/`، ولا يحتوي أصول 3D ضخمة.
4. **مكتبة `efpnative.android.arm64.so.bin` (`402,632 B`):**
   - مكتبة **AArch64 ELF 64-bit** (`machine=183`) مبنية بـ**`godot-cpp` GDExtension** ومستدعاة من `scripts/boot/early_tree.gd` و`scripts/fx2/fx2_effect.gd`.
5. **الإضافات داخل `classes.dex` (`5.14 MB`):**
   - **`com/jobsro/display/SroDisplayPlugin`** + `RelaunchActivity`: **مُدمجة ومُترجمة** داخل `classes.dex` (`11` فئة).
   - **`SroOverlay`:** **غير موجودة** في `classes.dex` (`0` إشارات — معطّلة في هذا البناء).
6. **الـShaders والسكربتات:** **`16` ملف shader** (`.gdshader`/`.gdshaderinc`) + **`218/218` `.gd`** + **`2/2` `.tscn`**.

## 2. ما تعذر استعادته (فحص المراجع `res://` الفعلي)
- **مراجع `res://` الثابتة في الـ218 سكربت + المشاهد + `project.godot`:** `412` مرجعًا:
  - **متوفر في `recovered_godot/`:** **`312` (`75.7%`)**
  - **مفقود (موجود في الحزم الخارجية):** **`100` (`24.3%`)** — أبرزها:
    - `assets/ui` (`47` مرجعًا)، `assets/icons` (`9`)، `assets/map` (`7`)، `assets/anims` (`5`: `avatar_nasrun_`, `avatar_wing_`, `hit_reactions_`, `loco/attacks_`, `loco/loco_`)، `assets/sky` (`5`)، `assets/charsel` (`4`: `box.glb`, `interface_idol_china/europe.glb`, `interface_lizard.glb`)، `assets/fx` (`4`)، `assets/characters` (`2`: منها `chinaman_warrior/base.glb`)، `assets/models` (`2`)، `assets/water` (`2`)، `assets/audio/vsro/sounds/etc/rain1.ogg`، `data/buff_families.json`، `data/jangan_lightmap_statics.json`، `data/ios_gfx_prep.json`، `pc/pc_devguard.gd`، `pc/pc_dualgpu.gd`، `native/efpnative.android.x86_64.so.bin`.
- **الأصول الديناميكية المسجّلة داخل `data/zone_assets.json` (كلها مفقودة خارج الـAPK):**
  - **`1,657` static + `373` model** عبر 5 مناطق (`jangan_province`: 409/85، `donwhang_province`: 281/76، `hotan_province`: 296/87، `samarkand_province`: 288/59، `europe_province`: 383/66)، إضافةً إلى `hd_icons.json` (**`1,791`** أيقونة) و`hd_ui.json` (**`97`** ملف UI).
- **ملفات بناء مفقودة:** **`export_presets.cfg`** غير موجود، ومصادر/ملفات AAR لإضافة `sro_display` غير موجودة (توجد النسخة المترجمة فقط في `classes.dex`).

## 3. تقييم مسارات إعادة البناء الثلاثة (A / B / C)

| المسار | الوصف | الجدوى التقنية | الحكم |
|---|---|---|---|
| **A — إعادة بناء بـGodot `4.7.2-stable` الرسمي** | مشروع Godot من `recovered_godot/` + قوالب `4.7.2-stable` + `/opt/opensro/twa/android-sdk/` | **جزئية تقنيًا** (بما أن `JobsroTree` في GDScript وليست C++!)، لكن تنقصها `export_presets.cfg` و`AAR` لـ`sro_display` و**جميع حزم `.pck` (`0/13` + `0/5`)** | يحتاج **~5.5–8.5 GB** مساحة إضافية + حزم `.pck` + `sro_display` AAR + تأكيد حقوق البناء |
| **B — إعادة بناء `4.7.2.stable.jobsro_glesfix` من المصدر** | تجميع محرك Godot مخصّص من C++ | **غير ممكن حاليًا** — تعديلات `jobsro_glesfix` غير متاحة كمصدر، وتجميع Godot Android من C++ يستهلك **`20–30+ GB`** (أكثر من المساحة الحرة `21G`!) | **مرفوض على هذا الـVPS** |
| **C — تعديل APK الأصلي مع الحفاظ على توقيعه الداخلي** | تعديل `project.binary`/`net.gdc`/`boot.gdc` داخل الـAPK | **مستحيل رياضيًا** أن يحافظ التعديل على التوقيع الداخلي (توقيع APK v2/v3 يبطل فور تغيير أي بايت). كما أنه **لا يحل** مشكلة `0/13` `.pck`، **ولم ننفّذه** لعدم وجود ترخيص تعديل مكتوب يغطي تجاوز `P163_HOSTS` وإعادة التوقيع | **مستحيل + متوقّف لاعتبارات الحقوق** |

## 4. الأدوات والمساحة المطلوبة داخل `/opt/JOBSRO_BUILD/` (لم تُثبَّت بعد)
- **متاح لإعادة الاستخدام فورًا:** `/opt/opensro/twa/android-sdk/` (**`609 MB`**: `build-tools/34.0.0 & 35.0.0`, `platforms/android-35`, `apksigner`, `zipalign`, `adb`) + `openjdk 17.0.21.1`.
- **غير متوفر (التكلفة التقديرية):**
  - `Godot_v4.7.2-stable_linux.x86_64.zip`: `77.9 MB` (≈ `150 MB` مفكوك)
  - `Godot_v4.7.2-stable_export_templates.tpz`: `1.28 GB` (≈ `2.5–3.0 GB` مفكوك)
  - ذاكرة Gradle المؤقتة + تبعيات Android: ≈ `2.0–4.0 GB`
  - مساحة العمل والمخرجات: ≈ `0.5–1.5 GB`
  - **الإجمالي المطلوب:** **`~5.5–8.5 GB`** (يترك `~12.5–15.5 GB` فقط على VPS إنتاجي نسبته `90%` — **ولم نثبّت أو نحذف أي ملف** التزامًا بشروطك).

## 5. حالة ملفات PCK الـ13 (و`BAKED5`)
- **`BAKED_PACKS` (`boot.gd:21-34`):** **`0 / 13`** متوفرة محليًا.
- **`BAKED5` (`early_tree.gd:21-25`):** **`0 / 5`** متوفرة محليًا (`s5r0001..s5p0005`).
- لم يتم تنزيل أي حزمة من `game.job-sro.com` التزامًا بعدم سحب أصول خارجية غير موثّق التصريح بها، ولم تُنشأ أي حزم `.pck` وهمية.

## 6. أفضل مسار تقني
1. **إن أردت تشغيل عميل JOBSRO نفسه (بإذن مكتوب ومُوثّق يشمل `.pck` والتعديل والتوقيع):** **المسار A** (Godot `4.7.2-stable` الرسمي) على **CI runner منفصل** (وليس هذا الـVPS ذو `21G` المتاح)، مع توفير حزم `.pck` (`BAKED_PACKS` / `BAKED5`) وإعادة ربط `sro_display` AAR، وتوجيه `net.gd` + `P163_HOSTS` + `boot.gd` إلى `https://hag.elsaidy.org` و`wss://hag.elsaidy.org/ws` عبر طبقة الـAdapter الجاهزة (`/opt/JOBSRO_STAGING/adapter/adapter.mjs`).
2. **الأسرع عمليًا والأقل مخاطرة الآن:** متابعة **Unity Client** الخاص بك (`/opt/sro-mobile/unity-app/`) — يمتلك بالفعل CI جاهزًا يبني APK تلقائيًا وأصولًا محوّلة جاهزة (`2.6 GB` على `hag.elsaidy.org`) دون أي حاجة لحزم `.pck` خارجية.

## 7. هل أُنتِج APK حقيقي؟
- **لا.** مجلد `/opt/JOBSRO_STAGING/builds/` ما زال فارغًا (ولم يُنتَج أي توقيع غير صالح أو APK غير مكتمل).

## 8. نتائج الاختبارات الفعلية (فصل كامل)
- **اختبارات حقيقية على Android APK:** **لم يُنفَّذ أي اختبار** (`0/8` — لعدم وجود APK جديد مبني أو جهاز متصل).
- **اختبارات Mock معزولة (من المراحل السابقة):** **`10 / 10 PASS`** (`adapter.mjs :3010` ↔ `mock_sro_upstream.mjs :3011` في [phase1_test.log](file:///opt/JOBSRO_STAGING/logs/phase1_test.log)).
- **فحص Live Read-Only (`adapter.mjs :3012` → `127.0.0.1:3000`):** `health` و`channels` و`server-info` أعادت `200 OK` دون أي كتابة على DB الإنتاج.

---
**سلامة الإنتاج:** `pm2 sro-mobile` (`online`, `PID 14792`) و`sro-mssql` (`Up 4 days`) لم يُمسّا، والـAPK الأصلي سليم (`07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39`).
