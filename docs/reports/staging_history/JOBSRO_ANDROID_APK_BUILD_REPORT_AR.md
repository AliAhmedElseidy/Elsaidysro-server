# تقرير المرحلة 3 — بناء ملف Android APK الجديد (`JOBSRO_ELSAIDY_TEST_v2.apk`)

> **التاريخ:** 2026-12-29  
> **البيئة:** `/opt/JOBSRO_STAGING/` (معزولة بالكامل عن الإنتاج `/opt/sro-mobile/`)  
> **حالة البناء:** **تم بناء وتوقيع ملف APK ARM64 قابل للتثبيت ومُضمَّن فيه كامل الأصول المستوردة المعتمدة** (مع ملاحظة مهمة بشأن `LITE_SHELL=6` وعدم تعديل ملفات `boot.gd`/`net.gd`/`project.godot` خارج التفويض، وعدم توفر جهاز/محاكي Android لاختبار التشغيل الحي).

---

## 1. الناتج النهائي (`Artifact`)

- **المسار الكامل:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v2.apk`
- **ملف الـ SHA-256:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v2.sha256`
- **ملف التوقيع الملحق:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v2.apk.idsig` (`3.9M`)
- **الحجم:** **`510,776,054` بايت (`487.11 MiB`)**
- **`SHA-256`:** `e11021964d0245b77cccfd7ce61c15309c9a57744c7b10a8c83f9357c04027a6`
- **الحزمة المعتمدة المستخدمة (دون إعادة Import أو Validation):**
  - `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base_imported.pck`
  - **`SHA-256` المؤكد قبل وبعد البناء:** `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8`
- **سكربت البناء:** `/opt/JOBSRO_STAGING/tools/build_android_apk_v2.py`
- **سجل التصدير:** `/opt/JOBSRO_STAGING/logs/godot_export_android_v2.log`
- **ملف بيانات البناء:** `/opt/JOBSRO_STAGING/logs/apk_v2_build_meta.json`

### المقارنة مع APK القديم (المحفوظ دون لمس)

| البند | APK القديم (`JOBSRO_ELSAIDY_TEST.apk`) | APK الجديد (`JOBSRO_ELSAIDY_TEST_v2.apk`) |
| --- | --- | --- |
| `versionCode` | `1` | **`2`** |
| `versionName` | `0.1.0-jobsro-test` | **`0.2.0-jobsro-test-v2`** |
| الحجم | `35,609,790` بايت (`33.96 MiB`) | **`510,776,054` بايت (`487.11 MiB`)** |
| `SHA-256` | `667ab71e6a1a9e80c80a3dc55203e9cd934133c76e06e62b197e3446096ad0d7` | **`e11021964d0245b77cccfd7ce61c15309c9a57744c7b10a8c83f9357c04027a6`** |
| محتوى `.godot/imported/` | `11` ملفًا فقط (بدون أصول اللعبة) | **`8,022` ملفًا** (`11` أساسي + `8,011` من الـ PCK المستورَد) |
| فهرس `assets/assets.sparsepck` | `639` ملفًا (`45,616` بايت) | **`16,662` ملفًا (`1,775,976` بايت)** |

---

## 2. فحص الأدوات قبل البناء (`Pre-Build Audit`)

- **المحرك:** `Godot 4.7.2.stable.official.ed1daf0bf` (`/opt/JOBSRO_BUILD/Godot_v4.7.2-stable_linux.x86_64`)
- **قوالب التصدير:** `~/.local/share/godot/export_templates/4.7.2.stable/` (`android_debug.apk` `122M`, `android_release.apk` `100M`)
- **JDK:** `OpenJDK 17.0.21.1` (`/usr/lib/jvm/java-17-openjdk-amd64`)
- **Android SDK:** `/opt/opensro/twa/android-sdk` (`build-tools 34.0.0 & 35.0.0`, `platforms/android-35`, `platform-tools/adb`)
- **مفتاح التوقيع:** `/opt/JOBSRO_BUILD/elsaidy_jobsro_test.keystore` (PKCS12، alias: `elsaidy_jobsro_test`، شهادة `SHA-256`: `4950f922e6d5babde377612d5b6d721d56d7abea622dfa4b9cf48b625471b0d6` — لم تُعرض كلمة المرور في الأوامر أو السجلات).
- **المساحة قبل / بعد البناء:** `19.29 GiB` ← **`18.81 GiB` / `19G` متاحة (`91%` مستخدم على `/`)** بعد حذف مجلدات العمل المؤقتة تلقائيًا.

---

## 3. طريقة الدمج وبناء `assets/assets.sparsepck`

1. نُسِخ `/opt/JOBSRO_STAGING/client/` إلى مجلد معزول مؤقت `/opt/JOBSRO_BUILD/apk_v2_proj/` (دون تعديل `/opt/JOBSRO_STAGING/client/`).
2. عُدِّل `export_presets.cfg` داخل النسخة المؤقتة **فقط** لرفع `version/code=2`، `version/name="0.2.0-jobsro-test-v2"`، وتفعيل `exclude_filter="export_presets.cfg"`.
3. صُدِّر هيكل `release` الرسمي من `Godot 4.7.2` (`exit=0` خلال `27.2s`, `35,609,719` بايت، `0` أخطاء).
4. دُمِجت جميع الأصول الـ **`16,024`** من `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base_imported.pck` (مع استبعاد `gdre_export.log` فقط) مباشرة داخل `assets/` مع **`0` تصادمات مسار** (`ZIP_STORED` للملفات الثنائية `.ctex`, `.scn`, `.oggvorbisstr`, `.sample`, `.png`, `.sparsepck` و`ZIP_DEFLATED` للملفات النصية `.import`, `.json` مطابقة لاصطلاح Godot 4.7.2).
5. أُعيد بناء `assets/assets.sparsepck` بصيغة `GDPC v4` (`engine=4.7.2`, `flags=0x6: PACK_REL_FILEBASE | PACK_SPARSE_BUNDLE`, `files_base=0`, `dir_offset=104`) لجميع الملفات الـ **`16,662`**.
6. أُجريت محاذاة `zipalign -p -f 4` ثم التوقيع بـ `apksigner` (`v1+v2+v3`؛ ولأن `minSdkVersion=24` يستخدم `apksigner` مخططَي `v2` و`v3` افتراضيًا).

---

## 4. نتائج الاختبارات العشرة (`Verification Matrix`)

| # | الاختبار | النتيجة | الدليل الفعلي |
| :---: | --- | --- | --- |
| 1 | وجود APK وحجمه | **PASS** | `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v2.apk` — `510,776,054` بايت (`487.11 MiB`)، `sha256sum -c JOBSRO_ELSAIDY_TEST_v2.sha256`: `OK`. |
| 2 | `Package ID` و`Version` والصلاحيات | **PASS** | `aapt dump badging/permissions/xmltree`: `org.elsaidy.sro.jobsro.test`, `versionCode=2`, `versionName='0.2.0-jobsro-test-v2'`, `minSdkVersion=24`, `targetSdkVersion=36`, `glEsVersion=0x30000`, `extractNativeLibs=true`, `INTERNET`, `ACCESS_NETWORK_STATE`. |
| 3 | التوقيع والمحاذاة (`Signature & Alignment`) | **PASS** | `zipalign -c -p 4`: `ZIPALIGN_OK (exit 0)`. `apksigner verify --verbose --print-certs`: `Verifies` (`v2=true`, `v3=true`, `Signer #1 SHA-256: 4950f922...`, RSA 2048). |
| 4 | المكتبات الأصلية (`Native ARM64 ELF`) | **PASS** | جميعها `ELF64 LE AArch64 (EM_AARCH64=183)` ومتوافقة مع صفحات **`16 KB`** (`min_pt_load_align=16384`): `lib/arm64-v8a/libgodot_android.so` (`71,114,944 B`), `lib/arm64-v8a/libc++_shared.so` (`1,374,336 B`), `assets/native/efpnative.android.arm64.so.bin` (`402,632 B`). |
| 5 | ملفات Godot والـ PCK المُضمَّنة | **PASS** | `gdre_tools --headless --list-files` مباشرة على APK: `EXIT=0`, **`16,666` ملف `res://`**, **`0` أخطاء**. `zipfile.testzip()`: `None` (`16,753` entry بدون تلف CRC32). تطابق MD5+الحجم: **`16,662 / 16,662`** مع `assets.sparsepck`، **`16,024 / 16,024`** مع `elsaidy_s6_base_imported.pck`، **`44 / 44`** مع `elsaidy_s6_wav_fix.pck`. تفاصيل `.godot/imported/`: `.ctex=5594`, `.scn=1712`, `.oggvorbisstr=689`, `.sample=27`. ملفا `export_presets.cfg` و`gdre_export.log` مستبعدان (`False`). |
| 6 | عدم استخدام APK القديم | **PASS** | APK القديم (`35.6 MB`, `versionCode=1`, `667ab71e...`) محفوظ دون تعديل؛ الجديد مختلف تمامًا في الحجم، الإصدار، الـ `SHA-256`، والمحتوى. |
| 7 | التثبيت والتشغيل على جهاز أو محاكي Android | **NOT TESTED (لا يوجد جهاز/محاكي)** | `adb devices` فارغ على الـ VPS وعلى جهاز Windows المحلي، ولا يوجد `emulator` أو AVD مثبت. |
| 8 | حفظ `Logcat` وأخطاء Godot الحية | **NOT TESTED (لا يوجد جهاز/محاكي)** | غير قابل للتنفيذ بدون جهاز أو محاكي متصل. |
| 9 | شاشة البداية وعدم وجود `Crash` | **NOT TESTED (لا يوجد جهاز/محاكي)** | غير قابل للتنفيذ بصريًا بدون جهاز أو محاكي متصل. |
| 10 | Gameplay أو الاتصال بالسيرفر | **NOT CLAIMED / NOT TESTED** | لم يتم اختبار اللعب الفعلي أو الاتصال بسيرفر Elsaidy على جهاز حي؛ ولم يُدرَج أي Mock أو بيانات تجريبية داخل الـ APK. |

---

## 5. فحص آلية `LITE_SHELL=6` (نقطة مهمة جدًا قبل التشغيل على الهاتف)

التحليل الفعلي لملفات `early_tree.gd` و`content6.gd` و`boot.gd` و`net.gd` و`project.godot` أظهر ما يلي:

- يضبط `project.godot` و`export_presets.cfg` الخاصية `custom_features="lite"`.
- عند التشغيل، يفعّل `early_tree.gd` وضع `LITE_SHELL = 6` (`Engine.set_meta(&"jobsro_shell", 6)`).
- بعد ذلك يستدعي `boot.gd` الدالة `p6_run()` التي تطلب **`https://game.job-sro.com/godot/production/manifest.json`** (أو `user://packs/current.json` إن وُجد مسبقًا)، وتتحقق من وجود ملفات `user://packs/*.pck` و`*.ok` مطابقة لـ `SHA-256`.
- **الأثر الفعلي على الهاتف:** رغم أن جميع الأصول المستوردة الـ `16,024` مضمَّنة فعلًا داخل `assets/` و`assets.sparsepck` في `JOBSRO_ELSAIDY_TEST_v2.apk`، فإن `boot.gd` **غير المعدَّل** (التزامًا بالقيود وعدم وجود تصريح مكتوب لتعديل `boot.gd` أو `net.gd` أو `P163_HOSTS` أو `project.godot`) سيبقى عند الإقلاع يحاول جلب `manifest.json` من `https://game.job-sro.com` بدلًا من تجاوز التنزيل وتشغيل `main.tscn` مباشرة بالأصول المضمَّنة.
- **ملاحظة سجل التصدير:** ظهر تحذير غير مانع `Could not find version of build tools that matches Target SDK, using 34.0.0` لأن قالب Godot 4.7.2 يستخدم `targetSdkVersion=36` بينما المتوفر محليًا `build-tools 34.0.0 & 35.0.0` (وتم التوقيع والمحاذاة لاحقًا بأداة `build-tools/35.0.0`).
- **ما يلزم لاحقًا (بعد تفويض مكتوب فقط):**
  1. لتشغيل الأصول المضمَّنة محليًا دون تنزيل خارجي: تحديث محدود ومُصرَّح به في `boot.gd` لتخطي `p6_run()` عند توفر الأصول المستوردة داخل `res://`، **أو**
  2. لوضع `Shell 6` الخارجي: توجيه `boot.gd` / `net.gd` / `project.godot` (`P163_HOSTS` و`BASE`) إلى نطاق خادم Elsaidy المصرح به الذي يقدّم `manifest_imported.json` و`elsaidy_s6_base_imported.pck`.

---

## 6. التحقق من الحفاظ على البيئة والإنتاج

- `BASELINE_SHA256SUMS.txt`: **`6 / 6 OK`** (`JOBSRO.apk`, `protocol.js`, `server.js`, `routes_auth.js`, `giris.js`, `sistem_pvp.js`).
- `/opt/JOBSRO_STAGING/client/` مطابق تمامًا للأصل `/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/` (`SHA-256 IDENTICAL`):
  - `scripts/net.gd` (`9817ddaedcd7bbe8...`)
  - `scripts/boot/boot.gd` (`85add048610b65d6...`)
  - `scripts/boot/early_tree.gd` (`3c6ed869c2419aab...`)
  - `project.godot` (`2a01b4e1de984c3e...`)
- `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base_imported.pck`: لم يتغير (`2cbdfd6b...`).
- `pm2`: `sro-mobile` (`online`, `pid=14792`, لم يُعَد تشغيله).
- `docker`: `sro-mssql` (`Up 4 days`).
- المنافذ `3010–3012`: **`FREE`**.
- المساحة الحرة على `/`: **`19G`** (`91%` مستخدم).