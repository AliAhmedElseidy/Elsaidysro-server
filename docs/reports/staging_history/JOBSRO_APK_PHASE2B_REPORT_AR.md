# تقرير JOBSRO — Phase 2B (فحص الجدوى السريع وبناء `JOBSRO_TEST.apk`)

> **تاريخ التقرير:** 2026-12-29  
> **النتيجة:** ⛔ **لم يُبْنَ `JOBSRO_TEST.apk` — توقّف فني وتنظيمي مبرَّر بعد فحص الجدوى الفوري.** تم اكتشاف `/opt/opensro/twa/android-sdk/` (`609M`) ووجود الإصدار الرسمي `Godot 4.7.2-stable`، **لكن** البناء النظيف غير ممكن حاليًا بسبب **4 عوائق حاسمة** موثّقة أدناه (أهمها: `0/13` `.pck`، نسخة المحرك المخصّصة `4.7.2.stable.jobsro_glesfix`، غياب ملفات `AAR`/مصدر إضافات Android `sro_display`/`sro_overlay`، وعدم التحقق من تغطية الإذن الشفهي لتحميل حزم `.pck` من `game.job-sro.com`).

---

## 1. الأدوات المثبتة والإصدارات (فحص فوري — لم نثبّت حزمًا جديدة)
- **الموارد:** `6` CPU، RAM `11Gi` (`4.9Gi` متاح)، Swap `8.0Gi` (`4.8Gi` متاح)، القرص `/` **`193G` (`172G` مستخدم / `21G` متاح — `90%`)**.
- **متوفر بالفعل على الـVPS:**
  - `openjdk 17.0.21.1`, `keytool`, `node v20.20.2`, `python3 3.12.3`
  - **مكتشف جديد (موجود مسبقًا):** `/opt/opensro/twa/android-sdk/` (`609M`) يحتوي: `cmdline-tools`, `platform-tools` (`adb`), `build-tools/34.0.0`, `build-tools/35.0.0` (`apksigner`, `zipalign`, `aapt2`), `platforms/android-35`.
- **غير متوفر (ولم يُثبَّت):**
  - **`/opt/JOBSRO_BUILD/`:** غير موجود (لم ننشئه/ننزّل فيه ~`1.36 GB`+ قبل حل عوائق التوافق والحزم).
  - **`godot` / `godot4` / `export_templates` / `gradle` / `apktool`:** غير موجودة.

## 2. إصدار Godot وتوافق قوالب التصدير
- **المطلوب في `JOBSRO.apk` الأصلي:** **`4.7.2.stable.jobsro_glesfix`** (`lib/arm64-v8a/libgodot_android.so` = `68M` — بناء مخصّص يحمل إصلاح GLES).
- **المتاح رسميًا على GitHub (`godotengine/godot`):** الإصدار القياسي **`4.7.2-stable`** (`2026-08-18`):
  - `Godot_v4.7.2-stable_linux.x86_64.zip` (`77.9 MB`)
  - `Godot_v4.7.2-stable_export_templates.tpz` (`1,281.3 MB`)
- **الحكم:** لا تتوفر نسخة `jobsro_glesfix` المخصّصة ولا قوالبها محليًا أو رسميًا. **والتزامًا بشرط "عدم استخدام إصدار Godot غير متوافق بصمت"**، لم نثبّت النسخة القياسية ولم نُعِد بناء المشروع بها.
- **مكوّن إضافي مفقود لإعادة البناء بـGradle:**
  - `recovered_godot/addons/sro_display/` و`addons/sro_overlay/` تحتويان فقط على سكربتَي `EditorExportPlugin` (`.gd`)؛ ملفات الإضافة المترجمة (`AAR`/Kotlin/Java) غير موجودة في المشروع المستعاد.
  - يوجد أيضًا ملف ثنائي مخصّص داخل الـAPK: `assets/native/efpnative.android.arm64.so.bin` (`402,632 B`).

## 3. حالة حزم `BAKED_PACKS` الـ13 (**`0 / 13` متوفرة محليًا**)
- تم البحث عبر `/opt`, `/root`, `/home`, `/srv`, `/var/tmp` (باستثناء Docker/GDRE) — **صفر** ملفات `.pck` مطابقة لقائمة `BAKED_PACKS` الـ13.
- **الأصول المضمّنة فعليًا داخل `JOBSRO.apk` فقط:** `assets/data` (`17M`), `assets/scripts` (`5.0M`), `assets/rc_assets` (`1.5M`), `assets/native` (`400K`), `assets/assets` (`180K`), `assets/legal` (`92K` — `THIRD_PARTY_LICENCES.txt`), `assets/assets.sparsepck` (`45K`). **لا توجد أي حزم خرائط/شخصيات/أصوات `.pck` مضمّنة.**
- **لم ننزّل شيئًا من `game.job-sro.com`:** وفق شرطك *"verify that downloading and reusing them is within the granted permission before retrieval"*، لم يُؤكَّد بعد أن الإذن الشفهي يشمل سحب وإعادة استخدام الحزم الـ13 من سيرفر `JOBSRO`. ولم تُنشأ أي حزم `.pck` وهمية.

## 4. الملفات التي تم تعديلها
- **صفر تعديلات** على: `/opt/sro-mobile/` (إنتاج)، `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk`، `recovered_godot/`، Nginx، PM2، Docker، وقاعدة البيانات.
- **الإنشاء الوحيد:** هذا التقرير `/opt/JOBSRO_STAGING/JOBSRO_APK_PHASE2B_REPORT_AR.md`.

## 5. تغييرات نقاط النهاية (Endpoints)
- **لم تُطبَّق بعد** (معلّقة بانتظار رفع العوائق). قائمة المواضع الدقيقة جاهزة في [JOBSRO_APK_PHASE2_REPORT_AR.md](file:///opt/JOBSRO_STAGING/JOBSRO_APK_PHASE2_REPORT_AR.md) القسم 5 (`project.godot`/`project.binary`, `scripts/net.gd` + `P163_HOSTS`, `scripts/boot/boot.gd`, `changelog_window.gd`, `mall_window.gd`, `settings_window.gd`, `mall_catalog.json`، مع إبقاء `TLSOptions.client()` و`wss://hag.elsaidy.org/ws`).

## 6. حالة بناء APK
- **NOT BUILT** — مجلد `/opt/JOBSRO_STAGING/builds/` فارغ، ولا يوجد ملف `JOBSRO_TEST.apk`.

## 7. التحقق من التوقيع والمحاذاة
- غير منطبق لعدم وجود APK مبني. *(ملاحظة: أدوات `apksigner` و`zipalign` موجودة بالفعل داخل `/opt/opensro/twa/android-sdk/build-tools/35.0.0/` وجاهزة للاستخدام فور بناء APK شرعي.)*

## 8. SHA256 لملف الاختبار
- غير منطبق (لا يوجد `JOBSRO_TEST.apk`). بصمة الـAPK الأصلي ما زالت: `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39`.

## 9. نتائج اختبار Android الحقيقي
- **لم يُنفَّذ** (لا يوجد APK معدّل مبني، ولا جهاز Android حقيقي متصل بالـVPS للاختبار).

## 10. العوائق المتبقية وأسرع مسار آمن للمتابعة
1. **المطلوب من مالك `JOBSRO` (لتسريع البناء الحقيقي فورًا):**
   - **مشروع المصدر الكامل** (بما يشمل `addons/sro_display` و`addons/sro_overlay` AAR/source) — أو الموافقة الصريحة على طريقة البناء.
   - **نسخة/قوالب `4.7.2.stable.jobsro_glesfix`** (أو تأكيد صريح بأن `4.7.2-stable` القياسي متوافق ويمكن استخدامه للاختبار الداخلي).
   - **تأكيد مكتوب + ملفات/رابط مخوّل لحزم الـ`.pck` الـ13** مع SHA256 والأحجام.
2. **مسار البناء الأسرع عند توفّر البنود أعلاه:**
   - **استخدام GitHub Actions CI منفصل** (بدل تثبيت `Godot` + `export_templates` + `Gradle` فوق VPS الإنتاج ذي `21G` متاح)، **أو** تحرير مساحة إضافية على `/opt/JOBSRO_BUILD/` والاستفادة من `/opt/opensro/twa/android-sdk/` الموجود أصلًا (`609M`).
3. **التوافق مع السيرفر:** طبقة `adapter.mjs` جاهزة في Staging (`10/10 PASS` ضد Mock Upstream + `health`/`channels`/`server-info` قراءة فقط ضد `:3000`). لن يُوجَّه أي traffic إنتاجي عبرها قبل اختبار توافق حقيقي على قاعدة Staging منفصلة.

---
**سلامة الإنتاج:** `pm2 sro-mobile` (`online`, `PID 14792`) و`sro-mssql` (`Up 4 days`) يعملان دون أي تغيير أو إعادة تشغيل.
