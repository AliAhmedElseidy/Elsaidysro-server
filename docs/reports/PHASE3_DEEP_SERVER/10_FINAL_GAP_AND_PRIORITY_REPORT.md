# 10 — التقرير النهائي للفجوات والأولويات (`JOBSRO Phase 3 Final Report`)

> **تأكيد الالتزام بالقواعد:** مهمة `READ-ONLY` بالكامل — **صفر** تعديلات على الإنتاج أو `sro-mobile` أو `adapter.mjs` أو APK/PCK، **صفر** تنفيذ SQL أو إنشاء قواعد بيانات، **صفر** اختبارات Gameplay.  
> **ملف الإنتاج:** `/opt/sro-mobile/app/server/` سليم وغير ملموس.  
> **ملفات Phase 3 (كلها عربية + `3` CSVs + مخططات Mermaid وCall Graph):** داخل `/opt/JOBSRO_REVERSE_ENGINEERING/PHASE3_DEEP_SERVER/`.

---

## الإجابات المباشرة على الأسئلة الاثني عشر

1. **هل نستطيع فهم طريقة عمل `JOBSRO` دون امتلاك السورس المغلق؟**
   - **نعم — بنسبة `~80–85%` من البنية والنواة (`CONFIRMED` لنحو `163` رسالة وبروتوكول `PROTO=10` والبنية العامة).** لأن نواة `JOBSRO` هي نفسها `FORUM-SHARE / son-server` الموجودة لدينا بالكامل، وكل عقود العميل (`net.gd`, `main.gd`, `216` سكربت `.gd`) مكشوفة لنا ساكنًا. ما لا نراه هو فقط الكود الداخلي للإضافات المغلقة.

2. **ما الأنظمة التي فهمناها بالفعل؟**
   - المصادقة والجلسات والشخصيات، `hello` / `auth` / `zone.init` / `env.clock` / `batch`، الحركة المزلجة `bacak`، القتال والمعادلات `combat.js`، الـ`3,256` مهارة والماستري، المخزون الهجين (`Shard + Web`)، اللوت، المخزن، المهام (`FNV-1a`)، الفريق الأساسي، النقابات (`WebGuild*`)، المبادلة P2P، المتاجر `stalls`، الدردشة، الحيوانات والدواب، الانتقال، الزعماء الستة، `world.ready`/`world.activate`، ونمط فصل خادم الأصول (`Range 206` + `immutable`).

3. **ما الأنظمة التي لا تزال مجهولة (`UNKNOWN` من جهة السيرفر المغلق)؟**
   - منطق ومخطط قواعد بيانات **القوافل/الوظائف** (`job.*`, `trade.*`, `caravan.*`, `cargo.unload` — `30` رسالة)، **الفعاليات والأرينا** (`event.*`, `arena.*`, `styria.*`, `guildboss.*`, `tdefend.*` — `22` رسالة + قناة `10`)، **السوق الجديد** (`market.*` — `10` رسائل)، **صندوق الهدايا والسيلك** (`chest.*`, `silk.*` — `9` رسائل)، **الأصدقاء والحظر** (`friend.*`, `block.*` — `7` رسائل)، و**توزيع القنوات الـ`16` داخليًا**.

4. **ما الذي يمكن إثباته عن Backend `JOBSRO`؟**
   - `CONFIRMED`: خلف **Caddy** (`TLS 1.2/1.3`, `h2`, `alt-svc: h3`) على OVH (`51.195.61.88` إنتاج، `37.187.159.145` تطوير) بدون Cloudflare؛ خادم ملفات منفصل **Nginx `1.18.0` (Ubuntu)** على `151.80.142.191`؛ نفس `PROTO=10` لـPC وAndroid؛ إطار `hello` الحي يحمل `caps: ["worldActivate"]`؛ `16` قناة حية بمفاتيح تركية (`bu`, `kilit`, `kanallar`, `canli`, `oneri`).
   - `STRONG INDICATOR`: مبني على **Node.js** فوق سلالة `FORUM-SHARE`، ويستخدم **Brevo** للبريد.

5. **ما الذي لا يمكن إثباته؟**
   - لغة التشغيل الدقيقة لكل خدمة داخلية، نظام تشغيل خادمَي اللعبة (`51.195.61.88` / `37.187.159.145`)، محرك وإصدار قاعدة البيانات الحية، وجود Redis أو Queue، توزيع القنوات الـ`16` (عملية واحدة أم عدة عقد)، وتفاصيل خوارزميات `market.*`/`job.*`/`event.*`.

6. **هل `son-server` أساس كافٍ لإكمال Mobile Backend؟**
   - **نعم — بل فرعنا `/opt/sro-mobile/app/server/` أفضل منه أمنيًا ووظيفيًا (`50/50` + `9` تعديلات + `sistem_pvp.js` + `test_auth_security.mjs`).** لا نحتاج لإعادة كتابة الخادم من الصفر!

7. **ما الذي ينقص Node.js تحديدًا؟**
   - **عاجل (`P0`):** `GET /api/v1/public/health`, `GET /api/v1/channels`, `GET /api/v1/public/mall`, `POST /api/v1/client/crash`, `hello.caps: ["worldActivate"]`, `world.ready`/`world.activate`, تفعيل **`hizSiniri` (`gozlem: false`)**, إصلاح حفظ `ch.dead` (`HP>=1` في `routes_auth.js:1080`), إصلاح سباق `konumuKaydet` عند `close` (`server.js:3403`), إكمال `ilerlemeImzasi` (`y/zone/dead`), وإضافة `q` deduplication للعمليات المالية/المخزون + مواءمة `pvp.cape.*`.
   - **تحسينات (`P1`):** `inv.autostack/drop/sell`, `party.assist/resync/buffs/delta`, `autowalk.*`, `trace.*`, `view.players`, توحيد `+64` عنصرًا في `items.json`.
   - **متأخر (`P2`/`P3`):** `friend/block`, `chest`, `market`, `captcha/forgot/email`, `job/caravan`, `events/arena`, القنوات المتعددة.

8. **هل `Adapter` ضروري؟ وما مسؤولياته الصحيحة؟**
   - **مفيد مؤقتًا في Staging فقط** لعزل الإنتاج ومراقبة `unhandledEvents`، لكنه **غير ضروري طويل الأمد** (يفضّل دمج الـ`6` جسور الصغيرة في `server.js` نفسه لإزالة قفزة شبكة ومخاطر `CF-Connecting-IP` وتزامن `selfCape`).
   - *(ملاحظة: يجب إصلاح `pvp.cape.revive` و`CF-Connecting-IP` و`manifest_imported.json` في `adapter.mjs` قبل استخدامه في Staging!)*

9. **هل نحتاج `vSRO 1.188` أم لا؟**
   - **نعم كقاعدة بيانات ومخطط أصول مرجعي فقط (`SRO_VT_ACCOUNT` + `SRO_VT_SHARD` من ملفات `.bak` لأن `01..06` تعتمد عليها)، ولا نحتاج أبدًا إلى محرك سيرفر `vSRO` الثنائي أو بروتوكول Joymax (`15779`/`15884`)** ما لم يصبح تشغيل `sro_client.exe` الأصلي هدفًا (وهو ليس هدفنا — Android Godot هو الأولوية المطلقة!).

10. **ما أقصر طريق للوصول إلى لعبة Android Online حقيقية؟**
    1. إنشاء قواعد `SRO_STG_*` معزولة (~`850 MB`) + خادم Staging Node (`:3011`)؛
    2. إصلاح `adapter.mjs` (العيوب الـ`3` الحرجة) على `:3010`؛
    3. دمج `health`/`channels`/`mall`/`crash`/`hello.caps`/`world.ready`/`world.activate` لاحقًا في `server.js`؛
    4. استضافة `elsaidy_s6_base_imported.pck` (`448.97 MB`) عبر Nginx `Range 206` منفصل؛
    5. *(بعد توثيق الإذن)* توجيه نسخة عمل APK نحو Staging وتنفيذ الاختبارات الـ`16` على جهازين فعليين!

11. **ما المخاطر التقنية التي قد تمنع المشروع من النجاح؟**
    1. **ضيق مساحة القرص (`13G` فقط / `94%` على `/`)** + سقف **`10 GB`/قاعدة** في SQL Server 2022 Express.
    2. **وضع `gozlem: true` في `hizKapisi`** (حماية WebSocket غير مفعلة حاليًا!).
    3. **ثغرات الحفظ والتزامن:** سباق `konumuKaydet` عند `close`، ضياع `ch.dead` عند restart، وعدم وجود MSDTC أو `q` deduplication.
    4. **الاعتماد على اختبارات Mock (`14/14`)** بدل اختبارات E2E فعلية (أخفت خطأ `pvp.cape.revive`).
    5. **الوضع القانوني غير الواضح (`license: None` / `UNKNOWN`)** لأرشيف `FORUM-SHARE` وأصول `vSRO`/ثنائيات `JOBSRO` قبل أي إطلاق عام.
    6. **غياب محرك `Job/Caravan` و`Events/Arena` (`52` رسالة)** عن Node.js إن كانت متطلبًا لإطلاق النسخة الأولى.

12. **أول `10` مهام تنفيذية مقترحة (عند صدور موافقة التنفيذ):**
    1. تحرير `3–5 GB` على القرص `/` (اختياري/موصى به قبل Restore) والتحقق من نسخة احتياطية حديثة خارجيًا.
    2. تنفيذ خطة `SRO_STG_ACCOUNT` + `SRO_STG_SHARD` + `SRO_STG_WEB` (`01..06` فقط، مع تخطّي `07_bakim_CleanDB.sql`!) بحساب `sro_staging_srv` معزول.
    3. إصلاح الـ`3` عيوب الحرجة في `/opt/JOBSRO_STAGING/adapter/adapter.mjs` (`pvp.cape.revive`, `CF-Connecting-IP` CIDR, `manifest_imported.json`) + `hello.caps` + `wasResumed`.
    4. تشغيل Staging Node (`127.0.0.1:3011`) + Staging Adapter (`127.0.0.1:3010`) وإعادة تشغيل اختبار Phase 5 **ضد `server.js` الحقيقي** بدل Mock!
    5. إصلاح `konumuKaydet` (انتظار/قفل `KAYIT_UCUSTA`) + إكمال `ilerlemeImzasi` (`y/zone/dead`) + حفظ `ch.dead` (عدم قص `HP` إلى `1` لميت) في فرع Staging.
    6. تفعيل `hizSiniri` (`gozlem: false`) بعد قياس عتبات اللعب الفعلية في Staging، وحذف/عزل `Db.register()` الميتة.
    7. إضافة `q` idempotency cache قصيرة الأجل للعمليات الحساسة (`inv.use`, `loot.pickup`, `trade.confirm`) ومطابقة `mall_catalog.json` مع `items.json`.
    8. مراجعة قرار `gameloop.js` (تجدد أثناء القتال) وقرار `routes_auth.js` (بدء الأوروبي في Jangan + `reverse_return_scroll`).
    9. استضافة `elsaidy_s6_base_imported.pck` (`448.97 MB`) عبر HTTPS بدعم `Range 206` وإجراء فحص إقلاع فعلي كامل على مشهد Godot (`boot → main`).
    10. تنفيذ اختبارات القبول الـ`16` ([09_STAGING_E2E_TEST_PLAN.md](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE3_DEEP_SERVER/09_STAGING_E2E_TEST_PLAN.md)) على جهازي Android وتوثيق `unhandledEvents` كقائمة عمل `P1`.
