# دليل بناء وتثبيت عميل JOBSRO (Godot 4.7.2) على Elsaidy SRO

> **تنبيه حالة البناء الحالية:** لم يتم بناء ملف `JOBSRO_ELSAIDY_TEST.apk` على هذا السيرفر حتى الآن (`BLOCKED`). جميع الملفات الجاهزة للبناء معدة داخل `/opt/JOBSRO_STAGING/` دون أي تعديل على بيئة الإنتاج `/opt/sro-mobile/`.

## 1. أسباب عدم البناء مباشرة على سيرفر الإنتاج (VPS)
1. **المساحة المتاحة:** القرص `/` مستخدم بنسبة **90%** (المتبقي ~`21G` فقط) ويستضيف **41 حاوية Docker** نشطة. تثبيت `Godot 4.7.2` + `export_templates` + `Gradle/NDK cache` يستهلك `6–9 GB` إضافية وقد يسبب امتلاء القرص.
2. **الأدوات الناقصة على VPS:** لا يوجد `godot` أو `godot4` أو `export_templates` أو `Gradle` أو `NDK` مثبتة.
3. **حالة التصريح:** لا يوجد ملف تصريح مكتوب في المستودع (`mohamedtahaelgabbas-spec/jobsro-download` بلا ترخيص: `license: None`)، لذلك لم يتم تعديل `P163_HOSTS` داخل `client/scripts/net.gd` أو إعادة توقيع `JOBSRO.apk` الأصلي.
4. **جهاز الاختبار:** لا يوجد هاتف Android متصل عبر `adb devices` حاليًا.

## 2. المتطلبات المسبقة قبل تنفيذ البناء
1. **تصريح مكتوب واضح** من مالك مشروع `JOBSRO` يحدد نطاق:
   - تعديل الكود المستعاد وربطه بدومين `hag.elsaidy.org`.
   - استخدام أو استبدال ملفات الأصول والـ PCK.
   - توقيع APK بمفتاح خاص والاستخدام/التوزيع.
2. **تحديث إعدادات الاتصال (بعد الحصول على التصريح فقط):**
   - `client/project.godot` (الأسطر 59–60)
   - `client/scripts/net.gd` (`P163_HOSTS`، السطور 2636–2648)
   - `client/scripts/boot/boot.gd` (`BASE`، السطر 36)
   - `client/scripts/ui/changelog_window.gd` (السطر 39)
   - `client/scripts/ui/mall_window.gd` (السطر 57)
   - `client/scripts/ui/settings_window.gd` (السطور 679 و909)
   - **ملاحظة:** يجب وضع `https://hag.elsaidy.org` (وإذا كان عبر Adapter مؤقت في بيئة معزولة، يُمرر عنوان الـ Staging فقط). لا تعيد استخدام شهادة أو توقيع `JOBSRO` الأصلي.
3. **مراجعة `jobsro_glesfix`:**
   - نتائج الفحص أثبتت أن `JobsroTree` مكتوب بالكامل بـ GDScript (`early_tree.gd`) وأن `SroDisplay` اختياري، لكن وسم `4.7.2.stable.jobsro_glesfix` يجب التحقق منه عمليًا على هاتف Android بواجهة `GLES3` للتأكد من عدم وجود خلل رسومي.
4. **قاعدة بيانات Staging معزولة (موصى بها قبل أي اختبار تسجيل دخول/كتابة):**
   - عدم اختبار كتابة حسابات أو شخصيات تجريبية مباشرة على قاعدة `sro-mssql` الإنتاجية.

## 3. تشغيل البناء على GitHub Actions (Runner منفصل)
1. أنشئ مستودعًا **خاصًا (Private)** يحتوي على:
   - مجلد `client/` من `/opt/JOBSRO_STAGING/client/` (بعد مراجعة الحقوق وإزالة أي ملفات محمية غير مصرح بها).
   - ملف `.github/workflows/build-godot-apk.yml` منسوخًا من `/opt/JOBSRO_STAGING/ci/build-godot-apk.yml`.
   - ملف علامة الموافقة `AUTHORIZATION_APPROVED.flag` بعد توثيق الإذن المكتوب.
   - **تحذير:** لا ترفع أي ملفات `.pk2` أو `.keystore` أو أسرار أو أصول Joymax إلى مستودع عام!
2. أضف الأسرار التالية في إعدادات المستودع (GitHub Secrets):
   - `ANDROID_KEYSTORE_BASE64`: نسخة Base64 من ملف التوقيع الخاص بك (لا تحفظه على VPS العام أو Git).
   - `ANDROID_KEYSTORE_PASSWORD`: كلمة مرور Keystore.
   - `ANDROID_KEY_ALIAS`: اسم المفتاح (Alias).
   - `ANDROID_KEY_PASSWORD`: كلمة مرور المفتاح.
3. شغّل الـ Workflow يدويًا (`workflow_dispatch`) بالقيم:
   - `godot_version`: `4.7.2`
   - `build_mode`: `release` (أو `debug` للاختبار السريع)
4. يتحقق الـ Workflow تلقائيًا من:
   - `zipalign -c -v 4 builds/JOBSRO_ELSAIDY_TEST.apk`
   - `apksigner verify --verbose --print-certs builds/JOBSRO_ELSAIDY_TEST.apk`
   - توليد `SHA256SUMS.txt`

## 4. استضافة حزمة المحتوى `elsaidy_s6_base.pck` و `manifest.json`
الحزمة المبنية تجريبيًا موجودة في:
- `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base.pck`
- `/opt/JOBSRO_STAGING/pck_out/manifest.json`

عند اختبار الـ Adapter محليًا (`/opt/JOBSRO_STAGING/adapter/adapter.mjs`) يقدّم الـ Adapter المسارين تلقائيًا:
- `GET /godot/production/manifest.json` (و `/godot/staging/manifest.json`)
- `GET /godot/production/elsaidy_s6_base.pck` (مع دعم `Range` / `206 Partial Content` للاستكمال التلقائي في `content6.gd`)

**ملاحظة مهمة عن الأصول:** راجع `/opt/JOBSRO_STAGING/asset_mapping_summary.csv` للاطلاع على الملفات الـ `87` الثابتة و`44` الصوتية التي لم تُنسخ مباشرةً (ملفات ديناميكية أو تحتاج تحويل `.ddj`/`.bsr`/`.wav` من `extracted_pk2/`). قد يحتاج العميل أيضًا تحويل الموارد الخام إلى صيغة مستوردة من Godot إذا لم تكن تُحمّل عبر `FileAccess` / `GLTFDocument` مباشرةً.

## 5. التثبيت على هاتف Android والاختبار اليدوي
```bash
# 1) التحقق من بصمة الملف
sha256sum -c SHA256SUMS.txt

# 2) التأكد من ظهور الجهاز
adb devices

# 3) التثبيت (معرّف حزمة منفصل org.elsaidy.sro.jobsro.test لا يستبدل JOBSRO الأصلي ولا Unity)
adb install -r JOBSRO_ELSAIDY_TEST.apk

# 4) متابعة سجل التشغيل الفعلي
adb logcat -c
adb logcat -s godot
```

### قائمة فحص الاختبار اليدوي بعد التثبيت
- [ ] الإقلاع: تحميل `manifest.json` بنجاح عبر HTTPS (`TLS` صالح، بدون تجاوز الشهادة).
- [ ] تحميل حزمة `elsaidy_s6_base.pck`، والتحقق من `SHA-256`، واستكمال التحميل بعد انقطاع مؤقت (`Range 206`).
- [ ] ظهور شاشة تسجيل الدخول دون تعليق GLES3 أو شاشة سوداء.
- [ ] التسجيل / تسجيل الدخول بحساب **Staging** (لا يُمس الإنتاج).
- [ ] جلب القنوات `GET /api/v1/channels` واختيار القناة 1.
- [ ] اختيار/إنشاء شخصية ودخول عالم **Jangan** (`world.ready` → `world.activate`).
- [ ] التحقق من حركة الشخصية والـ Collision والأرضية والمجسمات (`static`/`models`).
- [ ] التحقق من القتال (`combat.attack`) والمهارات (`skill.cast`) والصوتيات.
- [ ] التحقق من الحقيبة (`inv.*`) والـ Pet (`pet.*`/`gpet.*`) والنقابة (`guild.*`).
- [ ] التحقق من عباءة PvP (`pvp.cape.*` ↔ `pvp.cape` / `pvp.capeUpdate`).
- [ ] فتح المتجر (`GET /api/v1/public/mall`) والتحقق من استجابة `POST /api/v1/client/crash` (`200`).
- [ ] اختبار إعادة الاتصال بعد إيقاف الشبكة 10 ثوانٍ (`resumeToken`).
