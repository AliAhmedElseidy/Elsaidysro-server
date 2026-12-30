# تقرير المرحلة 6 — تطبيق Android الصغير (`JOBSRO_ELSAIDY_TEST_v5.apk`) وتنزيل الموارد الخارجية (`Shell 6`)

> **التاريخ:** 2026-12-29  
> **مساحة العمل المعزولة:** `/opt/JOBSRO_STAGING/phase6/`  
> **المعمارية:** تطبيق Bootstrap صغير (**`33.96 MiB`**) خالٍ تمامًا من أي ملفات `.pck` أو `seed_packs/`، ينزّل موارد اللعبة الفعلية خارجيًا إلى تخزين الهاتف عبر `Shell 6` (`content6.gd`) — مطابقةً لمعمارية `JOBSRO` الأصلية (`30–36 MB`).

---

## 1. الناتج النهائي (`JOBSRO_ELSAIDY_TEST_v5.apk`)

- **المسار الكامل:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v5.apk`
- **ملف `SHA-256`:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v5.sha256`
- **الحجم:** **`35,613,815` بايت (`33.96 MiB`)** *(ضمن الهدف `30–36 MB` مباشرةً)*
- **`SHA-256`:** `f1133fa1d27cb36fc3895a3cc3cc1e14dc28dfd578c0d3789bdabdba11a67a48` (`sha256sum -c`: `OK`)
- **`Package ID` / الإصدار:** `org.elsaidy.sro.jobsro.test` — **`versionCode=5`** — **`versionName=0.5.0`**
- **إعدادات Android:** `minSdkVersion=24`, `targetSdkVersion=36`, `glEsVersion=0x30000`, `extractNativeLibs=true`, `INTERNET`, `ACCESS_NETWORK_STATE`
- **المحاذاة والتوقيع:** `zipalign -c -p 4`: **`ZIPALIGN_OK`** | `apksigner verify`: **`Verifies`** (`v2=true`, `v3=true`, شهادة `SHA-256: 4950f922...`)
- **فحص ZIP و`gdre_tools`:** `729` entry | `testzip() = None` | `gdre_tools --list-files`: `EXIT=0`, **`642`** ملف `res://`, **`0` أخطاء**
- **إثبات خلو APK من أي PCK أو `seed_packs/`:**
  - `Any .pck in v5: []`
  - `Any seed_packs in v5: []`
  - أكبر الملفات داخل APK: `lib/arm64-v8a/libgodot_android.so` (`71.1 MB` قبل الضغط), `classes.dex` (`5.1 MB`), `skill_tooltips.json` (`4.0 MB`), `item_visuals.json` (`2.1 MB`), `item_defs.json` (`1.47 MB`), `libc++_shared.so` (`1.37 MB`).
- **الأمان:** `project.binary` يحوي `hag.elsaidy.org=True` و`job-sro.com=False` | `forbidden_files: []` | جميع مكتبات ARM64 (`ELF64 LE AArch64`) محاذاة لـ `16 KB` (`min_pt_load_align=16384`).
- **حفظ جميع الإصدارات السابقة دون تعديل:**
  - `JOBSRO_ELSAIDY_TEST.apk` (`v1`): `intact=True` (`667ab71e...`)
  - `JOBSRO_ELSAIDY_TEST_v2.apk`: `intact=True` (`e1102196...`)
  - `JOBSRO_ELSAIDY_TEST_v3.apk`: `intact=True` (`aa5bf92c...`)
  - `JOBSRO_ELSAIDY_TEST_v4.apk`: `intact=True` (`c1f5af45...`)

---

## 2. معمارية تنزيل الموارد الخارجية (`Shell 6` — بدون `seed_packs`)

- **نقطة الـ Manifest الإنتاجية الافتراضية داخل `v5`:**
  `https://hag.elsaidy.org/godot/production/manifest.json`
- **ملف الـ Manifest الحقيقي الجاهز في Staging:**
  `/opt/JOBSRO_STAGING/phase6/cdn_staging/manifest.json`
  - `v: 1`, `minShell: 6`, `version: "elsaidy-s6-jangan-1"`
  - `shell6.base`: `elsaidy_s6_base_imported.pck` (`470,776,164 B` / `448.97 MiB`, `SHA-256: 2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8`)
  - `shell5.packs[0]`: `elsaidy_s6_jangan_world.pck` (`42,655,652 B` / `40.68 MiB`, `SHA-256: d99345469beaa82b0e9d7241285cfc8e0dccd760a8630994485611bc85b6c6ed`)
- **متطلبات التخزين على هاتف اللاعب:**
  - حجم الـ APK: **`~34 MiB`**
  - حجم التنزيل الخارجي (الحد الأدنى لتشغيل Jangan الحقيقي): **`513,431,816 B` (`489.65 MiB`)** + `64 MiB` هامش أمان ≈ **`~600 MiB`** مساحة حرة مطلوبة!
- **التعديلات في `/opt/JOBSRO_STAGING/phase6/client_v5/` (النسخ الأصلية في `phase6/backups/client_v5_orig/`، الفروقات في `phase6_changes.diff` — `12,874 B`):**
  1. إزالة مجلد `seed_packs/` وكل مراجع `seed_packs` بالكامل من `boot.gd`.
  2. `boot.gd` يعرض رسالة الخطأ مع زر **`Retry`** عند غياب خادم الموارد (`HTTP 404` / انقطاع الاتصال) دون أي انهيار.
  3. `boot.gd` يعرض حجم التنزيل المطلوب (`Game data required: 489 MB (2 pack(s))…`) ويتحقق من `space_short` قبل البدء.
  4. `content6.gd` يتولى التنزيل عبر HTTP/HTTPS، الاستئناف (`Range` / `206 Partial Content`)، التحقق من `SHA-256`، حفظ `.ok` و`current.json` و`mount6.json` تحت `user://packs/`.
  5. `_p6_mount_and_launch()` يركّب الحزمتين فور اكتمال التحقق (بدون الحاجة إلى `SroDisplay.relaunch()` في قالب Godot الرسمي)، يتحقق من 7 موارد أساسية (`WORLD_PROBES`)، يضبط `jobsro_update_check.ok=true` بعد التحقق، ثم ينتقل إلى شاشة الدخول مع خلفية `jangan_province`.
  6. `export_presets.cfg`: `version/code=5`, `version/name="0.5.0"`, `exclude_filter="export_presets.cfg,*.pck,seed_packs/*"`, إزالة `*.pck` من `include_filter`.
- **التحقق من غياب المراجع غير المرغوبة:** `bad_refs: []` (`0` مراجع لـ `seed_packs` أو `job-sro`).

---

## 3. نتائج الاختبارات الفعلية

| الاختبار | النتيجة | الدليل الفعلي |
| --- | --- | --- |
| **Test A:** استجابة الإنتاج الحالية (`https://hag.elsaidy.org/godot/production/manifest.json`) | **PASS (معالجة 404 آمنة)** | محاولة 1 (`HTTPClient`): `http 404` (`239 ms`) → محاولة 2 (`HTTPRequest`): `http 404` (`236 ms`) → عرض `"Game data server is unavailable right now (result 0 SUCCESS, http 404)."` مع زر `Retry` — **`SCRIPT_ERROR = 0`**, **`0` Crash**. |
| **Test B — Run 1:** First-Run ضد **Staging CDN المحلي (`127.0.0.1:3012`)** مع `user://packs/` فارغ وملف `.part` بحجم `1 MiB` لاختبار الاستئناف | **PASS (Staging Localhost فقط)** | `manifest ok (54 ms)` → `downloading 489 MB (2 pack(s), total 490 MB)` → تنزيل واستئناف `HTTP 206` بسرعة `60–69 MB/s` (`488 MB` خلال `7s`) → `SHA-256` مطابق للحزمتين → `.ok` + `current.json` + `mount6.json` → `verified & mounted 2/2` → `world (jangan_province) 1109 ms` → `nav 167,836 blockers` → `login start` → إبقاء `jangan_province` خلف شاشة الدخول — **`SCRIPT_ERROR = 0`, `ERROR = 0`**. |
| **Test B — Run 2:** التشغيل الثاني (`mount6.json` محفوظ) | **PASS** | `early mount: 2 pack(s) before the autoloads in 115 ms` → `manifest ok (58 ms)` → `packs loaded 2/2` (صفر إعادة تنزيل) → `world (jangan_province)` → `login start` — **`SCRIPT_ERROR = 0`, `ERROR = 0`**. |
| **Test C:** إيقاف Staging CDN والتحقق من المنافذ | **PASS** | المنافذ `3010–3012`: **`FREE`**. |
| فحص `v5.apk` (`aapt`, `zipalign`, `apksigner`, `gdre_tools`, `CRC32`, `ELF64`) | **PASS** | `33.96 MiB`, `v2/v3 verified`, `ZIPALIGN_OK`, `GDRE 642/0 errors`, `testzip=None`, `0` `.pck`, `0` `seed_packs`, `16 KB ELF align`. |
| **التنزيل الخارجي الإنتاجي الفعلي من `https://hag.elsaidy.org`** | **BLOCKED (ينتظر النشر بموافقتك)** | **مهم:** المسار الإنتاجي لا يزال `HTTP 404`. **لا ندّعي** عمل التنزيل الإنتاجي حتى يُعتمد نشر `/godot/production/` على Nginx. |
| التثبيت والتشغيل الفعلي على هاتف Android | **NOT TESTED** | لا يوجد جهاز أو محاكي متصل (`adb devices` فارغ). |

---

## 4. خطوات النشر المطلوبة على `hag.elsaidy.org` (بعد موافقتك الصريحة — لم تُطبّق على الإنتاج)

1. انسخ محتويات `/opt/JOBSRO_STAGING/phase6/cdn_staging/` إلى مسار ثابت مخصص للتوزيع (مثل `/var/www/godot/production/` — لا تعتمد على Symlinks داخل `/opt/JOBSRO_STAGING/` إن كانت Nginx معزولة، بل انقل/اربط الملفين الحقيقيين + `manifest.json`).
2. راجع القالب الجاهز: `/opt/JOBSRO_STAGING/phase6/cdn_staging/nginx_godot_location.conf.example`:
   ```nginx
   location /godot/production/ {
       alias /opt/JOBSRO_STAGING/phase6/cdn_staging/;
       autoindex off;
       add_header Accept-Ranges bytes always;
       location ~* \.json$ {
           add_header Cache-Control "no-store, max-age=0" always;
       }
       location ~* \.pck$ {
           add_header Cache-Control "public, max-age=31536000, immutable" always;
       }
   }
   ```
3. بعد موافقتك وتفعيل القاعدة و`nginx -t && systemctl reload nginx`، تحقّق بـ:
   ```bash
   curl -i https://hag.elsaidy.org/godot/production/manifest.json
   curl -I -H "Range: bytes=0-1023" https://hag.elsaidy.org/godot/production/elsaidy_s6_jangan_world.pck
   ```
   يجب أن يعيد الأول `HTTP 200` والثاني `HTTP 206 Partial Content`.
4. **تنبيه Cloudflare:** تأكد أن الـ CDN أو قاعدة التخزين المؤقت لا تحذف `Accept-Ranges` ولا تتجاوز حد حجم الملف أو تفرض ضغطًا يفسد `Content-Length` على ملف `.pck` بحجم `449 MiB` (أو لاحقًا قسّم `base` إلى أجزاء أصغر أو استخدم R2/CDN مخصص).
5. **تعليمات تنزيل وتثبيت `v5` الصغير (`34 MiB`):**
   ```bash
   scp root@144.91.120.177:/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v5.apk .
   adb install -r JOBSRO_ELSAIDY_TEST_v5.apk
   adb logcat -s godot:* AndroidRuntime:E > jobsro_v5_logcat.txt
   ```
   *(ملاحظة: الملف المحلي `D:\SROMobile\JOBSRO_ELSAIDY_TEST_v4.apk` بحجم `411 MB` غير مكتمل نتيجة إلغاء `scp` السابق — لا تقم بتثبيته).*

---

## 5. التحقق من الحفاظ على البيئة والإنتاج

- `BASELINE_SHA256SUMS.txt`: **`6 / 6 OK`**
- `v1, v2, v3, v4`: سليمة بالكامل (`intact=True`)
- `pm2`: `sro-mobile` (`online`, PID `14792`) | `docker`: `sro-mssql` (`Up 5 days`) | المنافذ `3010–3012`: **`FREE`**
- لم يُمسّ `/opt/sro-mobile/` ولا Nginx ولا Cloudflare ولا SQL Server.