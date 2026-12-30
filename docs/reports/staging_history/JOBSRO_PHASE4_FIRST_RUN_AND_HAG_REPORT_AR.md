# تقرير المرحلة 4 — إصلاح الإقلاع الأول (`First-Run`) والربط مع `hag.elsaidy.org` وبناء `v3`

> **التاريخ:** 2026-12-29  
> **البيئة:** `/opt/JOBSRO_STAGING/` (معزولة بالكامل عن الإنتاج `/opt/sro-mobile/`)  
> **القرار النهائي:** **`READY FOR INSTALL & FIRST-RUN / CONNECTIVITY TESTING`** — *(غير جاهز بعد للعب ثلاثي الأبعاد كامل بسبب فجوة أصول `res://zones/` المكتشفة فعليًا أثناء تشغيل `main.tscn` في الاختبار!).*

---

## 1. الناتج النهائي (`JOBSRO_ELSAIDY_TEST_v3.apk`)

- **المسار الكامل:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v3.apk`
- **ملف `SHA-256`:** `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST_v3.sha256`
- **الحجم:** **`510,776,054` بايت (`487.11 MiB`)**
- **`SHA-256`:** `aa5bf92cd4114c838629e10c372618452c519d1de0e51964637b1fdfc4a5ea57`
- **`Package ID` / الإصدار:** `org.elsaidy.sro.jobsro.test` — **`versionCode=3`** — **`versionName=0.3.0-jobsro-test-v3`**
- **التوقيع والمحاذاة:** `zipalign -c -p 4`: `ZIPALIGN_OK` | `apksigner verify`: `Verifies` (`v2=true`, `v3=true`, شهادة `SHA-256: 4950f922...`)
- **فحص `gdre_tools --list-files`:** `EXIT=0`, **`16,666`** ملف `res://`, **`0` أخطاء**
- **الفحص الثنائي (`MD5` + `CRC32`):** `testzip() = None` | `assets.sparsepck`: **`16,662 / 16,662`** OK | `elsaidy_s6_base_imported.pck`: **`16,024 / 16,024`** OK
- **ملفات حساسة/غير مرغوبة داخل APK:** `[]` (لا يوجد `.keystore`, `.jks`, `keystore_pass`, `export_presets.cfg`, `gdre_export.log`, أو بيانات اعتماد).
- **الحفاظ على الإصدارات السابقة:**
  - `JOBSRO_ELSAIDY_TEST_v2.apk`: سليم وغير ممسوس (`e11021964d0245b77cccfd7ce61c15309c9a57744c7b10a8c83f9357c04027a6`)
  - `JOBSRO_ELSAIDY_TEST.apk` (`v1`): سليم وغير ممسوس (`667ab71e...`)

---

## 2. تحليل مسار الإقلاع الأصلي (`Boot Flow Analysis`)

1. `project.godot`: يحدد `run/main_scene="res://scenes/boot.tscn"`، `run/main_loop_type="JobsroTree"` (`scripts/boot/early_tree.gd`)، `_custom_features="lite"`، و`autoload`: `Net` و`Bench`.
2. `early_tree.gd`: يفحص `OS.has_feature("lite")` → يفعّل `LITE_SHELL = 6`، يقرأ `user://packs/mount6.json` (غير موجود في أول تشغيل)، ويستخرج `efpnative.android.arm64.so.bin` مع فحص `SHA-256`.
3. `boot.tscn` (`scripts/boot/boot.gd`): هي نقطة البداية الصحيحة (وليست `main.tscn` مباشرة)؛ تُشغّل `p24b_safe_boot.gd` و`RenderGuard` وتعرض `loading_zangan.webp` ثم تستدعي `p6_run()`.
4. **سبب مشكلة First-Run في `v2`:** كانت `p6_run()` تطلب `https://game.job-sro.com/godot/production/manifest.json` وتعلق في حلقة `"No internet connection"` عند عدم وجود `user://packs/current.json` حتى مع وجود جميع الأصول الـ `16,024` داخل `assets/` و`assets.sparsepck`.

---

## 3. التعديلات المنفّذة في النسخة المستقلة `/opt/JOBSRO_STAGING/client_v3/`

- **النسخ الاحتياطية الأصلية:** `/opt/JOBSRO_STAGING/backups_phase4/` + `SHA256SUMS.txt` + ملف الفروقات الكامل `phase4_changes.diff` (`8,723` بايت).
- **الملفات التي لم تُمسّ نهائيًا:** `recovered_godot/`, `/opt/JOBSRO_STAGING/client/`, `early_tree.gd`, `content6.gd`, `tls_trust.gd`, `p163_origin_ours` منطق التحقق.

| الملف | التعديل | السبب |
| --- | --- | --- |
| `scripts/boot/boot.gd` | تغيير `BASE` إلى `https://hag.elsaidy.org` + إضافة `_elsaidy_embedded_ok()` + معامل `max_attempts` اختياري لـ `_fetch_manifest()` + fallback آمن داخل `p6_run()` عند غياب `manifest.json`/`current.json` | الحفاظ الكامل على Shell 6 (`minShell`, `content6.gd`, فحص SHA-256) مع التحقق الفعلي من `res://elsaidy_pack_meta.json` و`5` موارد أساسية قبل الانتقال إلى `main.tscn` عبر `_start([])` |
| `scripts/net.gd` | تغيير `BASE` ورابط `staging` إلى `https://hag.elsaidy.org`، وحصر `P163_HOSTS` في `["hag.elsaidy.org"]` | منع أي اتصال بـ `game.job-sro.com` أو `dev.job-sro.com` مع الإبقاء على التحقق الصارم `p163_origin_ours` (TLS + allowlist) |
| `project.godot` | `server/origin` و`server/origin.staging` ← `"https://hag.elsaidy.org"` | مطابقة الإعدادات الافتراضية دون المساس بـ `_custom_features="lite"` أو `main_scene` أو `JobsroTree` |
| `scripts/ui/changelog_window.gd` | `BASE_URL` ← `"https://hag.elsaidy.org"` | إزالة الرابط الصلب المتبقي نحو `job-sro.com` |
| `scripts/ui/mall_window.gd` | `BASE_URL` ← `"https://hag.elsaidy.org"` | إزالة الرابط الصلب المتبقي نحو `job-sro.com` |
| `scripts/ui/settings_window.gd` | السطران `679` و`909` ← `"https://hag.elsaidy.org"` | إزالة الروابط الصلبة المتبقية نحو `job-sro.com` |
| `export_presets.cfg` | `version/code=3`, `version/name="0.3.0-jobsro-test-v3"`, `exclude_filter="export_presets.cfg"` | إصدار مستقل عن `v2` بنفس `Package ID` (`org.elsaidy.sro.jobsro.test`) |

- **فحص التبقيات في الكود/الإعدادات:** `Remaining job-sro refs in code/config: []` (الإشارة الوحيدة في `data/mall_catalog.json:860` هي حقل تعليق `$source` نصي غير مُنفَّذ).
- **تأكيد اختلاف البايت كود داخل `v3` عن `v2`:** `assets/project.binary` (`hag=True, job-sro=False`), `boot.gdc`, `net.gdc`, و`AndroidManifest.xml` مختلفة جميعًا عن `v2`.

---

## 4. فحص التوافق (`READ-ONLY`) مع `hag.elsaidy.org` و`/opt/sro-mobile/`

- **شهادة TLS:** `CN=elsaidy.org`, المصدر: `Google Trust Services (WE1)`, سارية `2026-12-18` إلى `2027-02-16` (موثوقة تلقائيًا على Android).
- **WebSocket (`wss://hag.elsaidy.org/ws` و`?ch=1`):**
  - استجابة `HTTP/1.1 101 Switching Protocols` عبر Cloudflare.
  - أول إطار مستلَم فعليًا: `{"t":"hello","d":{"worldId":"world1","proto":10,"serverTime":1798548643319}}`.
  - يطابق `net.gd` (`PROTO=10`, JSON `{t,d,q}`) و`server.js:3035-3085` (مصادقة `ticket` الصادر من `POST /api/v1/characters/:id/enter` + `wsUrl: "${proto}://${host}/ws"`).
- **نقاط REST المباشرة على `hag.elsaidy.org`:**
  - `GET /api/v1/public/server-info` → **`HTTP 200`**
  - `GET /api/v1/auth/status` → **`HTTP 401`** (موجودة)
  - `POST /api/v1/auth/login`, `/session`, `GET /api/v1/characters`, `POST /api/v1/characters/:id/enter` → موجودة ومطابقة لتوقعات `net.gd`.
  - `GET /api/v1/channels` → `404` *(تعود `net.gd:840` تلقائيًا إلى القناة `1` دون توقف)*.
  - `GET /api/v1/public/health` → `404` *(تُستخدم فقط في حلقات إعادة الاتصال بعد الانقطاع، لا تمنع الدخول الأول)*.
  - `GET /api/v1/public/mall` → `404` *(يستخدم `mall_window.gd` ملف `res://data/mall_catalog.json` المضمَّن)*.
  - `GET /godot/production/manifest.json` → `404` *(يتعامل معه `boot.gd` الجديد تلقائيًا في `144 ms`)*.
- **ملاحظات WS:** `server.js` لا يملك `world.ready` / `world.activate` (لكن `main.gd:730-750` يغلق شاشة التحميل بدون انتظار `world.activate`؛ بينما `_p91b_kick` فقط يعتمد على `world_active`). و`pvp.cape.*` مختلف في الأسماء عن `sistem_pvp.js`. (استخدام `adapter.mjs` كـSidecar لاحقًا يحل هذه النقاط دون تعديل `server.js`).

---

## 5. نتائج الاختبارات الثمانية (بأدلة فعلية)

| # | الاختبار | النتيجة | الدليل |
| :---: | --- | --- | --- |
| 1 | `First Run` على جهاز نظيف | **PASS (Headless) / NOT TESTED ON DEVICE** | اختبار `Case B` داخل Godot 4.7.2 مع `user://packs/` فارغ تمامًا: `boot.gd` فحص `https://hag.elsaidy.org/godot/production/manifest.json` (`http 404` خلال `144 ms`) → تحقق من الحزمة المضمَّنة (`elsaidy-s6-base-imported-1`) → أنشأ `mount6.json: []` → انتقل إلى `main.tscn`. (لم يتوفر جهاز/محاكي Android للاختبار الحي). |
| 2 | تحميل الموارد المضمَّنة | **PASS** | `16,024 / 16,024` MD5 مطابق داخل APK؛ واختبار `Case B` حمّل `res://assets/characters/chinaman_warrior/base.glb` بنجاح. *(لكن `res://zones/` غير مضمَّنة أصلًا — انظر القسم 6).* |
| 3 | ظهور شاشة البداية | **NOT TESTED ON DEVICE** | لا يوجد جهاز أو محاكي Android متصل (`adb devices` فارغ). |
| 4 | الانتقال للمشهد الرئيسي | **PASS (Headless، مع فجوة أصول)** | وصل التنفيذ فعليًا إلى `main.gd._ready()` و`_build_world()` و`_process()`، لكن ظهرت أخطاء بسبب غياب `res://zones/jangan/*` و`moon*.png`. |
| 5 | الاتصال بـ `hag.elsaidy.org` | **PASS** | Godot 4.7.2 نفسه أتم اتصال TLS حقيقي إلى `https://hag.elsaidy.org` (`144 ms` / `213 ms`)، و`curl --http1.1` أتم ترقية `wss://hag.elsaidy.org/ws` و`?ch=1` (`101 Switching Protocols`). |
| 6 | توافق رسائل WebSocket | **PASS (الأساسي) مع فجوات موثقة** | `proto: 10`, `{t,d,q}`, `hello` متطابق؛ فحوص `p163_origin_ours` داخل Godot: قبول `https://hag.elsaidy.org` ورفض `game.job-sro.com` و`http://` وأي نطاق غريب. |
| 7 | تسجيل الدخول | **NOT TESTED** | لا توجد بيانات اختبار أو تفويض كتابة على SQL/Production. |
| 8 | عدم حدوث `Crash` | **NOT TESTED ON DEVICE** | لا يوجد جهاز/محاكي Android متصل لتشغيل التطبيق وجمع `Logcat`. |

---

## 6. فجوة أصول حرجة مكتشفة أثناء اختبار `main.tscn` (`phase4_case_b.log`)

أثناء تشغيل `main.tscn` فعليًا بحزمة `elsaidy_s6_base_imported.pck` المدمجة، اكتُشفت الملفات التالية **مفقودة من الحزمة الحالية** (مسببة أخطاء في `main.gd`):

1. **`res://zones/jangan/` غير موجودة بالكامل (`0` ملف `zones/` في الـ PCK)** — رغم وجود `/opt/sro-mobile/app/client/assets/zones` على القرص:
   - `terrain.gd:55`: `Cannot call method 'get_32' on a null value` → يكرر `920x` خطأ `Out of bounds get index '0'` في `terrain.gd:115`.
   - `statics.gd:72` و`water.gd:8`: فشل `Parse JSON` (غياب ملفات المنطقة).
   - `nav.gd:158`: `heights.bin missing/invalid in res://zones/jangan`.
   - `env_controller.gd:230`: `no env.bin`.
2. **`res://assets/sky/moon01.png` .. `moon30.png`** (`30` خطأ `Resource file not found`).
3. **`res://assets/ui/notice/com_{notice,warning,quest}_{corner,edge,edge2}.png`** (`9` أخطاء).
4. **`4` ملفات مؤثرات خرائط** (`cj_pal_potal_blue.json`, `w_cd_potal_blue_g.json`, `cj_pal_lamp_red.json`, `multigi.json`) و`UiMinimap manifest.json`.

**الخطوة التالية المقترحة قبل اختبار اللعب الكامل (`Phase 5`):** فحص وتحويل/تضمين `zones/` (خاصة `jangan`: `heights.bin`, `env.bin`, بيانات الـ terrain/statics/water) وملفات `moon*.png` و`notice/*.png` داخل PCK مستقل، ثم إعادة بناء `v4`.

---

## 7. سلامة البيئة والإنتاج

- `BASELINE_SHA256SUMS.txt`: **`6 / 6 OK`**
- `/opt/JOBSRO_STAGING/client/` مطابق بالـ `SHA-256` مع `/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/` (`net.gd`, `boot.gd`, `early_tree.gd`, `project.godot`).
- `pm2`: `sro-mobile` (`online`, `pid=14792`) | `docker`: `sro-mssql` (`Up 4 days`) | المنافذ `3010–3012`: **`FREE`** | المساحة الحرة على `/`: **`19G`** (`91%` مستخدم).