# 08 — القرار الهندسي النهائي (`JOBSRO Phase 2E`)

> **حالة الإنتاج:** لم يتم تعديل أو حذف أو إعادة تشغيل أي ملف أو خدمة أو قاعدة بيانات في الإنتاج. لم يُنفَّذ أي سكربت SQL ولم يُعَد بناء أي APK.  
> **التحقق من Phase 2D:** `67/67 OK` (`FAIL_COUNT=0`).  
> **المقارنة:** `41/50 IDENTICAL`، `9/50 MODIFIED` (مع الفروق الكاملة في [diffs/](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/))، `0 MISSING_IN_ELSAIDY`، و`51 NEW_IN_ELSAIDY` (`2` كود/اختبار + `3` ملفات upstream منقولة مطابقة بايت-ببايت + `46` ملف بيانات/JSON).

---

## الإجابات النهائية على الأسئلة الخمسة (A–E)

### A. هل يمكن إعادة استخدام سيرفر Upstream (`FORUM-SHARE`) المسترد مباشرةً؟
- **لا — لا يُنصح باستخدامه خامًا بدل السيرفر الحالي.**
  - النسخة الخام (`son-server v1.0.0`, بلا ترخيص ولا Git/commit) تفتقر إلى **تحسينات الأمان الحرجة** المضافة بالفعل في `/opt/sro-mobile/app/server/` (`extractClientIp` المضاد للتزوير، محدد السرعة `429` على مسارات المصادقة، حد كلمة المرور `8` أحرف، وحماية traversal في Linux).
  - كما تفتقر إلى `sistem_pvp.js` وإصلاح حالة الأحرف على Linux وإصلاح `port` في `db.js`.

### B. أيّ من الملفات الـ`9` المعدّلة ضرورية فعلًا؟
- **ضرورية (`4` ملفات + ملف جديد واحد):**
  1. **`routes_auth.js`** — **حرج أمنيًا** (حماية `CF-Connecting-IP`/`X-Real-IP` + `rate limit 429` + `min password 8` + تسجيل IP الحقيقي). *(ملاحظة: راجع لاحقًا قرار إجبار جميع الشخصيات الأوروبية على البدء في Jangan + Starter Pack.)*
  2. **`server.js`** — **حرج أمنيًا وتشغيليًا** (`sistem_pvp.js`، `Retry-After`، `resolveCaseInsensitive` على Linux، سد traversal).
  3. **`sistem_envanter.js`** — مهم لتجربة اللعب (سقف تهدئة الجرعات `800ms` + `maxHp/maxMp`).
  4. **`world.js`** — ضروري لإظهار `p.cape` للاعبين الآخرين.
  5. *(جديد)* **`sistem_pvp.js`** — مطلوب إذا أردنا PvP Cape / Duel / Inspect.
- **جزئي / للمراجعة (`2` ملفان):**
  6. **`db.js`** — نحتفظ فقط بسطر `port: c.port ?? 1433`؛ **انتبه:** الدالة `Db.register()` **كود ميت لا يُستدعى** وفيها خطآن خطيران (كتابة `scrypt` بدل `MD5`، وكتابة `questionId` في `sec_primary` مما قد يمنح صلاحية GM!). التسجيل الفعلي يتم عبر `routes_auth.js` → `WebRegisterAccount` بـ`md5vsro` بشكل صحيح!
  7. **`gameloop.js`** — حذف فحص `savasta` (خارج القتال)، ما يعني تجدّد `HP/MP` بنسبة `2.5%` كل `2.5s` **حتى أثناء القتال**؛ يجب تأكيد رغبتك في هذا السلوك أو إعادة شرط خارج القتال.
- **اختيارية (`3` ملفات):** `sistem_donus-isinlanma.js` (`reverse_return_scroll` غير موجود بـAPK)، `sistem_dirilis-unique.js` (مكافآت ذهب/سيلك)، `sistem_beceri.js` (سماح `sword`/`blade` مع `bicheon`).

### C. هل خادم Node.js الحالي (`/opt/sro-mobile/app/server/`) أكثر اكتمالًا من Upstream؟
- **نعم — يقينًا.** يحتوي `100%` من ملفات كود Upstream (`50/50`) + `9` تعديلات أمنية ووظيفية + `sistem_pvp.js` + `test_auth_security.mjs` + كل ملفات البيانات (`46` ملف JSON). لكنه **لا يزال ناقصًا** مقارنة بـ`game.job-sro.com` الحي في الإضافات المغلقة (`market.*`، `job.*`/Caravan، `event.*`/`arena.*`، `chest.*`، `friend.*`/`block.*`، الـ`16` قناة).

### D. ما قاعدة البيانات الدقيقة المطلوبة لـStaging المعزول؟
- **لا تكفي سكربتات `01..08*.sql` وحدها** لأنها تنشئ فقط `SRO_WEB_GAME` (`40` جدولًا + `42` إجراءً).
- المطلوب لبيئة Staging معزولة داخل نفس حاوية `sro-mssql` (**SQL Server 2022 Express**, حد `10 GB`/قاعدة، حجم إضافي `~850 MB` فقط من أصل `13G` متاحة!):
  1. **`SRO_STG_ACCOUNT`** — مستعادة من `SRO_VT_ACCOUNT.bak` (`14M`).
  2. **`SRO_STG_SHARD`** — مستعادة من `SRO_VT_SHARD.bak` (`71M`).
  3. **`SRO_STG_WEB`** — منشأة من نسخ معدّلة الأسماء من `01..06*.sql` (**مع تخطّي `07_bakim_CleanDB.sql` تمامًا!**).
  4. حساب SQL منخفض الصلاحية **`sro_staging_srv`** معزول تمامًا عن `SRO_VT_*` و`SRO_WEB_GAME`.
- الخطة والأوامر والتراجع الكامل موثّقة في [05_STAGING_CREATION_PLAN.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/05_STAGING_CREATION_PLAN.md).

### E. ما أصغر تنفيذ آمن لإدخال لاعبي Android معًا إلى نفس العالم؟
1. **إنشاء قواعد `SRO_STG_*` + عملية Node معزولة على `127.0.0.1:3011`** (بإعادة استخدام ملفات `/opt/sro-mobile/app/server/` عبر `config.json` منفصل يشير فقط إلى `SRO_STG_*`، دون لمس `:3000`).
2. **إصلاح `3` عيوب محددة في `adapter.mjs` قبل أي اختبار فعلي:**
   - تصحيح `pvp.cape.revive` ليرسل `respawn.request` (أو `revive.respond`) بدل `revive` الوهمية غير الموجودة في `server.js`.
   - إضافة فحص `Cloudflare CIDR` في `resolveTrustedClientIp` (لسد ثغرة تزوير `CF-Connecting-IP`).
   - توجيه `adapter.mjs` إلى `manifest_imported.json` (`448.97 MB`, Godot `4.7.2`) وإضافة `caps: ["worldActivate"]` في `hello` وتمرير حالة `resumed` الحقيقية في `world.ready`.
3. **تشغيل اختبارات القبول الـ`10` على جهازين** ([07_MOBILE_MULTIPLAYER_TEST_PLAN.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/07_MOBILE_MULTIPLAYER_TEST_PLAN.md)) — مع الانتباه أن `resumeToken` **لا ينجو من إعادة تشغيل الخادم** (`Map` في الذاكرة، `15s`) وأن الخادم **لا يملك `q` deduplication** مركزيًا.

> **بانتظار موافقتك الصريحة** للبدء في تنفيذ خطوة Staging (`SRO_STG_*` + تعديلات `adapter.mjs` الثلاثة في `/opt/JOBSRO_STAGING/` فقط).
