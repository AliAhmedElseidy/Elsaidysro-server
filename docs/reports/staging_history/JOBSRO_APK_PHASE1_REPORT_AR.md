# تقرير JOBSRO APK — Phase 1 (تشغيل التطبيق الأصلي على `hag.elsaidy.org`)

> **تاريخ التنفيذ:** 2026-12-29  
> **الخلاصة الصريحة:** تم تنفيذ **المرحلة الأولى (الفحص + الـBackup)** و**المرحلة الثالثة (طبقة Compatibility Adapter + اختبارات البروتوكول الـ10 في Staging + فحص قراءة فقط للسيرفر الحي)**. **توقّفنا صراحةً** عند **المرحلة الثانية (تعديل `JOBSRO.apk` و`P163_HOSTS` وإعادة بنائه)** لعدم توفر ترخيص تعديل (`license: None`)، إضافة إلى غياب أدوات بناء Godot `4.7.2` المخصص وAndroid SDK وحزم الـ`.pck` الـ13 على الـVPS.

---

## 1. حالة APK الأصلي
- **المسار:** `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk` (**لم يُلمس أو يُعدَّل**)
- **الحالة:** مطابق لبصمة SHA256 الأصلية (`OK`): `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39`
- **النسخ الاحتياطية (مع بصمات SHA256):** حُفظت نسخة قراءة فقط من ملفات السيرفر الـ9 المرجعية (`protocol.js`, `server.js`, `routes_auth.js`, `giris.js`, `sistem_pvp.js`, `sistem_envanter.js`, `sistem_binek-pet.js`, `sistem_lonca.js`, `sistem_beceri.js`) داخل `/opt/JOBSRO_STAGING/backups_phase1/` مع `SHA256SUMS.txt`.
- **حالة الإنتاج:** `unity-app` نظيف على `f94e222` (Run #49)، `/opt/sro-mobile/app` ليس مستودع Git، `pm2 sro-mobile` (`online`, `PID 14792`)، `sro-mssql` (`Up 4 days`)، `nginx -t` سليم — **لم يُعدَّل أي ملف إنتاج ولم تُعَد أي خدمة**.

## 2. الملفات التي تم تعديلها أو إنشاؤها
- **الإنتاج (`/opt/sro-mobile/` وNginx وPM2 وDocker وDB):** **صفر ملفات معدّلة.**
- **ملفات `JOBSRO.apk` / المصدر المستعاد:** **صفر ملفات معدّلة** (انظر القسمين 3 و8).
- **ملفات Staging التي أُنشئت/حُدّثت داخل `/opt/JOBSRO_STAGING/`:**
  - `backups_phase1/*` + `backups_phase1/SHA256SUMS.txt` (نسخ احتياطية مرجعية).
  - `server/mock_sro_upstream.mjs` (توسيعه بدعم `inv.move`/`inv.use`/`pet.summon`/`pet.dismiss`/`gpet.summon`/`guild.query`).
  - `tests/test_staging_phase1.mjs` (اختبار الـ10 تدفقات المطلوبة شاملًا `WebSocket reconnect` عبر `resumeToken`).
  - `logs/phase1_test.log` و`logs/adapter_ro_probe.log`.
  - `JOBSRO_APK_PHASE1_REPORT_AR.md` (هذا التقرير).

## 3. الدومينات التي تم تغييرها (والجرد الفعلي للدومينات داخل التطبيق)
- **لم يتم تغيير أي دومين داخل `JOBSRO.apk`** احترامًا لشرط *"لا تتجاوز أي حماية أو ترخيص دون التحقق من حقوق الاستخدام"* — لأن مستودع `mohamedtahaelgabbas-spec/jobsro-download` بدون ترخيص (`license: None`).
- **الجرد الكامل للمواضع التي تحمل الدومين داخل المصدر المستعاد (قراءة فقط):**
  1. `project.godot:59-60` (ومترجم في `assets/project.binary`): `server/origin="https://game.job-sro.com"` و`server/origin.staging="https://game.job-sro.com:8443"`.
  2. `scripts/net.gd:13,929,2636`: `BASE = "https://game.job-sro.com"`، `https://dev.job-sro.com:8443`، وحارس النطاق **`P163_HOSTS = ["game.job-sro.com", "dev.job-sro.com"]`** (يرفض أي مضيف آخر في `user://server.cfg` ويحصر `127.0.0.1`/`localhost` بوضع `editor` فقط).
  3. `scripts/boot/boot.gd:36`: `BASE = "https://game.job-sro.com"` (يدعم `user://updater.cfg` بدون فحص `P163_HOSTS`).
  4. `scripts/ui/changelog_window.gd:39`, `scripts/ui/mall_window.gd:57`, `scripts/ui/settings_window.gd:679,909`: `https://game.job-sro.com`.
  5. `data/mall_catalog.json:860`: رابط تعليق `$source` فقط.
  6. إشارات الحزمة: `scripts/main.gd:5285` و`scripts/settings_store.gd:914` (`com.forumshare.game.staging`).
  7. **شهادات TLS (`scripts/net/tls_trust.gd`):** لا يوجد Certificate Pinning؛ يستخدم مخزن شهادات Android القياسي.

## 4. حالة حزم PCK الخارجية الـ13
- جميع الحزم الـ13 المذكورة في `scripts/boot/boot.gd:21-34` (`BAKED_PACKS`) **غير موجودة محليًا على الـVPS** ولم يتم تنزيلها من `game.job-sro.com`:
  - `p0001-c0c0adc59a749db8b41128bff496ace271d1402b3a6c9520a2a2a056484aae12.pck`
  - `p0002-445ab78674cf9dbeb2567be1a98b9caa3ee1108c45dbd1a218e26222f37f1c03.pck`
  - `p0003-bd6a88d4a061ee2d9eed7e2db6410754278ce847177d5d4c0f2d900c50ec05d1.pck`
  - `p0004-65d00c5b458b5787e9c2a8f6670b0569b01a5f563ee60a10eff6ea55a2797e10.pck`
  - `p0005-9b37fc5120ad70ae97c4ace8914e2585d3412314c045a42ddd3d5c449405fa72.pck`
  - `p0006-e1cf7221e1f68108af0eb15211547f7f37e147ca28ee58093d96fa048562aa5c.pck`
  - `p0007-fb476a4ea6327e904e349aa93bb857e8e4edc0d858c50798db84ce55ece5c594.pck`
  - `p0008-cedff35186826f08e3bb343ab1205d792c599dc13101390749670b9800bff760.pck`
  - `p0009-b9452f120693816fae98d0d7b76e8a50493fcf6e578dac9ad5939d570bae15be.pck`
  - `p0010-30caa9c9090beed8f8485dc7e4e7719bd95f28756286da82d3a5ac34e7a4fc5b.pck`
  - `p0011-2316c60312a0ddacc2d1a2e86c087c83caa062b2190ad3505db1db87add5e04f.pck`
  - `p0012-cd7d12b6d2a49369a2875d680fa5af7a97381e61862a919310c4d9c10e8be3f0.pck`
  - `p0013-9a6e2294ae0fc1d268b60cb1ea5988405a1685af35bd2407c43beb4eff1a8f86.pck`
- بدون هذه الحزم (أو حزم `.pck` بديلة مبنية من أصولك)، لن يتمكن عميل Godot من تحميل الخرائط ثلاثية الأبعاد والشخصيات والوحوش والصوت.

## 5. توافق البروتوكول (مقارنة حقيقية مع السيرفر الحي)
- `protocol.js` (`PROTO = 10`, `{t, d, q}` + `batch`): **`159 / 194` (82.0%)** متطابق (`81/100` C2S، `75/89` S2C، `3/5` SYS) + `3` رسائل نواة (`auth`, `ping`, `batch`) + `pvp.cape`.
- **فحص السيرفر الحي (`http://127.0.0.1:3000`, قراءة فقط):**
  - `GET /api/v1/public/status` → `200` (`{"online":0,"status":"up"}`)
  - `GET /api/v1/public/server-info` → `200` (`{"name":"Elsaidy","version":"1.0.0-son","rates":{"xp":25,"sp":40,"gold":30}}`)
  - `GET /api/v1/public/security-questions` → `200`
  - **`GET /api/v1/public/health` → `404`** *(يعالجه الـAdapter)*
  - **`GET /api/v1/channels` → `404`** *(يعالجه الـAdapter)*
- **تحقق وحدات السيرفر الفعلية:**
  - `sistem_binek-pet.js`: يعالج `pet.summon/dismiss/settings`, `gpet.summon/dismiss/command`, `mount.use/dismount` ويبثّ `pet.state`, `gpet.state`, `mount.update`.
  - `sistem_envanter.js`: يعالج `inv.move/use/split/destroy` (بينما `inv.autostack/drop/sell` غير موجودة بالسيرفر).
  - `sistem_lonca.js`: يبثّ `guild.state/bankState/directory/invited/left/log` (بينما `guild.applications` غير موجودة).
  - `server.js`: يفتقد `world.ready` و`world.activate` *(يعالجهما الـAdapter)*.

## 6. التعديلات التي تمت على السيرفر
- **لا يوجد أي تعديل على سيرفر الإنتاج `/opt/sro-mobile/app/server/`.**
- كل الترجمة والتوافق معزولة داخل **`/opt/JOBSRO_STAGING/adapter/adapter.mjs`** (`127.0.0.1:3010`) ولم يُكسر أي عميل حالي (Web أو Unity).

## 7. نتائج الاختبارات الفعلية
> **إفصاح صريح:** لم يُختبر **APK حقيقي على جهاز Android**. الاختبارات أدناه نُفّذت فعليًا بين `adapter.mjs` و`mock_sro_upstream.mjs` المعزول في الذاكرة، بالإضافة لفحص `GET` قراءة فقط للـAdapter مقابل السيرفر الحي.

### أ) اختبار التدفقات الـ10 (Staging Adapter ↔ Mock Upstream) — **`10 / 10 PASS`**
1. Register / Login (عبر Adapter): **PASS** (`health=200 channels=1`)
2. Authentication / Session resume: **PASS**
3. Character Select & Enter (`wsUrl` معاد توجيهه للـAdapter): **PASS**
4. World Initialization (`zone.init` + `world.ready` → `world.activate`): **PASS**
5. Movement (`move.click` → `entity.move`): **PASS**
6. Skills / Combat (`skill.cast` → `cast.start`, `combat.attack` → `combat.event`): **PASS**
7. Inventory / Items (`inv.move` & `inv.use` → `inv.update`): **PASS**
8. Pets (`pet.summon/dismiss`, `gpet.summon`): **PASS**
9. Guild (`guild.query` → `guild.state`): **PASS**
10. WebSocket reconnect (`resumeToken` + `world.activate`): **PASS**

### ب) فحص قراءة فقط (`adapter.mjs :3012` → السيرفر الحي `127.0.0.1:3000`)
- `GET /api/v1/public/health` → `{"ok":true,"status":"up","proto":10,"online":0,"adapter":"jobsro-compat-staging"}`
- `GET /api/v1/channels` → `{"kanallar":[{"id":1,"name":"Elsaidy (Staging)","population":0,"full":false,"kind":"normal"}],"oneri":1,"partyChannel":null}`
- `GET /api/v1/public/server-info` → `{"name":"Elsaidy","version":"1.0.0-son","rates":{"xp":25,"sp":40,"gold":30}}`
- *(تم إيقاف عمليات Staging والمنافذ `3010`/`3011`/`3012` نظيفًا بعد الفحص.)*

## 8. هل تم بناء APK جديد بنجاح؟
**لا — للأسباب الأربعة المثبتة:**
1. **عدم ثبوت حقوق التعديل/الترخيص:** مستودع `JOBSRO.apk` بدون ترخيص (`license: None`)، ومع شرطك الصريح بعدم تجاوز أي حماية أو ترخيص دون التحقق من حقوق الاستخدام، لم يُعدَّل `P163_HOSTS` ولم يُعد توقيع/بناء APK طرف ثالث.
2. **غياب محرك Godot وأدوات Android على الـVPS:** `godot`, `godot4`, `sdkmanager`, `gradle`, `apksigner`, `zipalign`, `apktool` كلها **`MISSING`** (المتوفر فقط `java` و`keytool`)؛ كما أن التطبيق بُني بنسخة مخصّصة **`4.7.2.stable.jobsro_glesfix`** لا تتوفر قوالب تصديرها.
3. **غياب حزم الـ`.pck` الـ13** (القسم 4).
4. **مساحة القرص المحدودة:** `/` مستخدم **`90%`** (**`21G`** متاح فقط)، وتثبيت Godot + Export Templates + Android SDK يستهلك جزءًا كبيرًا منها.

## 9. رابط أو مسار APK النهائي
- **لا يوجد APK معدّل** — لم يُنتَج أي APK جديد لتفادي إنتاج حزمة غير مصرح بها أو غير صالحة/غير موثّقة.

## 10. المشكلات المتبقية والخطوة التالية
1. **القرار القانوني:** لتشغيل `JOBSRO.apk` نفسه على `hag.elsaidy.org` يلزم أولًا **إذن صريح/ترخيص من مالك `JOBSRO`** يسمح بتعديل النطاق وإعادة الحزم واستخدام الـ13 حزمة `.pck` (بما فيها `P163_HOSTS`).
2. **القرار التقني البديل (العملي والأسرع):** **لا يحتاج Unity Client (`/opt/sro-mobile/unity-app/`) لأي تعديل حماية أو حزم طرف ثالث أو مساحة VPS**، ولديه CI يبني `Elsaidy.apk` تلقائيًا بالفعل؛ أو إن أردت تطبيق **Godot** أصلي خاص بك بهوية `Elsaidy SRO` فالأصح إنشاؤه نظيفًا من الصفر بأصولك الخاصة وربطه مباشرةً بـ`hag.elsaidy.org`.
3. **في حال أُعطي الإذن الصريح لـ`JOBSRO`:** تثبيت Godot + Android SDK على جهاز بناء خارجي (حفاظًا على مساحة الـVPS)، توفير قاعدة بيانات Staging مستقلة، ربط `adapter.mjs` بها، وتوسيع الـAdapter لدعم الفروق المتبقية (`guild.applications`, `inv.autostack/drop/sell`, `market.*`, `friend.*`/`block.*`, إلخ).
