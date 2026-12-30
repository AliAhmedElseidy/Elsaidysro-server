# 06 — القرار المعماري النهائي لعميل Android (`JOBSRO`)

> **الأولوية:** لعبة Android متعددة اللاعبين حية ومستمرة (`login → enter world → move → fight → interact → save → disconnect → reconnect`) قبل أي توافق مع PC `sro_client.exe`.

---

## 1. مقارنة الخيارات الثلاثة بالأدلة الفعلية

| المعيار | **الخيار (A): استكمال خادم Node.js الحالي (+ `adapter.mjs`)** | **الخيار (B): vSRO 1.188 كمحرك خلف Gateway مخصص** | **الخيار (C): نظام هجين** |
|---|---|---|---|
| **تغطية البروتوكول الجاهزة اليوم** | **`163` رسالة WS مطابقة فورًا** (`82%` من `protocol.js`) + `14/14` اختبار Staging ناجحًا في `adapter.mjs` | **`0%`** (لا يوجد أي Filter/Bridge لـ`WSS JSON ↔ CBlowFish TCP`) | يعتمد على جزء vSRO فيحتاج نفس الـBridge! |
| **البنية التحتية على هذا VPS** | **يعمل الآن على Linux** (`PM2` + `sro-mssql` Docker، صفر تكلفة VM) | **يتطلب Windows Server VM جديدة** + ODBC 32-bit + استعادة `4` قواعد نظيفة (`13G` حرة غير كافية محليًا) | يتطلب Windows VM + Node.js معًا (أعلى تعقيد) |
| **توافق البيانات والمهارات** | `3,256/3,256` مهارة و`3,005/3,006` عنصر جاهزة ومربوطة | يتطلب تحويل `MagParam`, `InventorySize <= 109`, `QuestID`, `WebGuild*`, `MD5`, وربط آلاف IDs | **أعلى خطر تعارض بيانات** (كاتبان لنفس الجداول = rollback/dup!) |
| **الجهد للوصول لأول نسخة Android قابلة للعب** | **منخفض جدًا (أيام قليلة)** — معظم الأنظمة الأساسية **موجودة بالفعل** | **مرتفع جدًا (أسابيع إلى أشهر)** | **الأعلى على الإطلاق** (صيانة محركين) |
| **التوافق المستقبلي مع PC** | سهل جدًا! نفس مشروع Godot يصدَّر لـWindows (كما فعل `JOBSRO-PC-1.1.4`!) | يدعم `sro_client.exe` الرسمي | معقد |

---

## 2. القرار الهندسي الموصى به: **الخيار (A) — استكمال خادم Node.js الحالي مع `adapter.mjs`**

**لماذا الخيار (A) هو الفائز الحاسم بالأدلة؟**
1. **إثبات الواقع:** اكتشفنا أن `JOBSRO` نفسه (Android **و**Windows `JOBSRO-PC-1.1.4`) **لا يستخدم vSRO `SR_GameServer.exe` أصلًا**، بل صُمم كاملًا حول `PROTO=10` JSON وNode.js `son-server` (`D:/FORUM-SHARE/`).
2. **أنت تملك بالفعل ~80% من اللعب الأساسي جاهزًا** في `/opt/sro-mobile/app/server/` (`auth`, `characters`, `movement`, `combat`, `skills`, `mastery`, `inventory`, `drops`, `storage`, `quests`, `party`, `guild`, `P2P trade`, `stalls`, `pets/mounts`, `teleport`, `chat`, `autosave`, `resumeToken`).
3. **أعلى عائد بأقل مخاطرة:** صفر حاجة لـWindows VM، صفر خطر على `sro-mssql` أو تعارض `MagParam`/`InventorySize`، ويمكن لاحقًا إضافة بوابة vSRO اختيارية كمشروع مستقل إذا أردت يومًا `sro_client.exe` الرسمي.
4. **تنبيه قانوني وتشغيلي:** أصول Joymax والملف `JOBSRO.apk` لا ينبغي رفعها لأي مستودع عام؛ وتبقى التعديلات في بيئة Staging معزولة مع تصريح واضح.

---

## 3. الإجابة النهائية الواضحة: **ما الذي يجب تنفيذه بالضبط ليدخل لاعبو Android الحقيقيون ويلعبوا ويعيدوا الاتصال؟**

بترتيب تنفيذي صارم (خطوات صغيرة وقابلة للقياس — بدون إعادة بناء كل شيء من الصفر):

### الخطوة 1 — عزل بيئة اختبار حقيقية (Staging DB + Adapter)
- تجهيز **قاعدة بيانات Staging معزولة** (لا نختبر الكتابة على قاعدة الإنتاج) أو نسخة اختبار منفصلة ومراجعة مساحة القرص أولًا (`13G` حرة حاليًا).
- تشغيل `/opt/JOBSRO_STAGING/adapter/adapter.mjs` أمام Node.js Staging، فهو يغطي بالفعل النواقص الحرجة لدورة الدخول:
  - `GET /api/v1/public/health`
  - `GET /api/v1/channels` (`{kanallar:[...], oneri:1}`)
  - `GET /api/v1/public/mall?client=godot`
  - `POST /api/v1/client/crash`
  - `world.ready` → `world.ready` + `world.activate` + `zone.ready`
  - `pvp.cape.{state,on,off,revive}` ↔ `sistem_pvp.js`
  - `GET /godot/{production|staging}/manifest.json` + `.pck` (`Range 206`)

### الخطوة 2 — حزمة محتوى Android المتوافقة (`Shell 6`)
- استضافة الحزمة المستوردة النظيفة `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base_imported.pck` (`448.97 MB`, `GDPC v4`, `4.7.2`, خالية من `project.binary` المتعارض وتحتوي الـ22 ملف `PCM WAV` المصلَحة) مع `manifest_imported.json` عبر HTTPS مع دعم `Range 206`.
- التحقق على جهاز Android حقيقي من تحميل `manifest.json` ثم `.pck` ثم الدخول لـ**Jangan** دون أخطاء `ResourceLoader` أو `GLES3` (واستكمال أي خرائط/مناطق مطلوبة مثل `donwhang`/`hotan` لاحقًا).

### الخطوة 3 — توجيه عميل Android لبيئة Staging (دون لمس الواجهة/الجرافيك)
- *(بعد توثيق الإذن المطلوب)* تحديث عناوين السيرفر و`P163_HOSTS` فقط في نسخة العمل (`scripts/net.gd:13,2636-2648`, `project.godot:59-60`, `boot.gd:36`, `mall_window.gd:57`, `changelog_window.gd:39`, `settings_window.gd:679,909`) لتشير إلى HTTPS/WSS الخاص ببيئة Staging، وإعادة بناء APK الاختبار الموقّع بمفتاحنا التجريبي.

### الخطوة 4 — سد الفجوات المتبقية للعب المستمر والمستقر في Node.js (P0/P1 فقط)
1. **دمج منطق `adapter.mjs` (أو تشغيله كـSidecar دائم):** `health`, `channels`, `world.ready`/`world.activate`, `mall`, `crash`, `pvp.cape.*`.
2. **إصلاح `db.js:103-114`:** تخزين `md5vsro(password)` في `TB_User.password` (وإبقاء `scrypt` في `WebAuth`).
3. **إضافة `client.diag` و`settings.save` و`world.logout.cancel` و`inv.autostack/drop/sell`** (صغيرة جدًا وسريعة).
4. **مراجعة `items.json` مقابل `item_defs.json`:** منع تعطل العميل إذا استُعلم عن أي عنصر من الـ`64` غير المعرفة بالسيرفر (إما إضافتها أو تجاهلها بأمان).
5. **اختبار حفظ البيانات وإعادة الاتصال (End-to-End على هاتفين Android فعليين):**
   - حساب A وحساب B يسجلان ويدخلان `jangan_province`.
   - التحقق من ظهور اللاعبين (`state.delta`) + الحركة المتزامنة (`entity.move`).
   - التحقق من القتال (`combat.attack` + `skill.cast`) واللوت والتخزين (`inv.move`/`loot.pickup`) والدردشة والحفلة والتبادل/المتجر.
   - قطع الشبكة `5–10s` والتحقق من استرجاع الجلسة عبر `resumeToken` (وبقاء `level/xp/gold/hp/mp/pos/inventory` محفوظة بعد الخروج والدخول).

### الخطوة 5 — مؤجَّل لما بعد نجاح الإطلاق الأساسي (`P2 / P3`)
- `friend.*` + `block.*` (`7` أحداث بسيطة)، `market.*` (`10`)، `chest.*` (`5`)، `guild.applications`، `party.assist/resync/buffs/delta`، `autowalk.*`، ثم الأنظمة الكبيرة (`job.*`/Caravan Trade، `arena.*`/`ctf`/Guild Boss، `devil.*`/`hwan.*`).
