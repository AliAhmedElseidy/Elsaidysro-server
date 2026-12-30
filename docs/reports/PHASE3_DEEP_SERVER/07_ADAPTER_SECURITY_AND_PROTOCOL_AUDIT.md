# 07 — التدقيق الأمني والبروتوكولي لـ`adapter.mjs` (تحليل ساكن فقط)

> **المسار الفعلي المُتحقَّق منه:** [adapter.mjs](file:///opt/JOBSRO_STAGING/adapter/adapter.mjs) (`540 L`, `SHA-256: aa6bd2775479f9d9...`) — متطابق بايت-ببايت مع نسخة [PHASE2D/.../adapter.mjs](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/authorized_source/elsaidy_staging/adapter.mjs). *(المسار `PHASE2E_UPSTREAM_STAGING/authorized_source/...` غير موجود.)*  
> **تحذير صريح حول الاختبارات السابقة:** نتيجة **`14/14 PASS`** في `phase5_test.log` كانت **اختبارات Mock ضد `mock_sro_upstream.mjs` في الذاكرة (`:3011`) فقط وليست اختبارات E2E ضد `server.js` + SQL Server الحقيقيين!** كما أن probe الحي ضد `:3000` كان `5` طلبات `GET` عامة فقط.

---

## 1. تدقيق النقاط الـ`13` المطلوبة (حالة كل نقطة: لم يُصلَح شيء بعد!)

| # | البند | السطر في `adapter.mjs` | الحالة الفعلية (`CONFIRMED`) | الخطورة | التوصية قبل Staging |
|---:|---|---|---|---|---|
| 1 | **`pvp.cape.revive` → `revive`** | `L512-517` | **مكسور (`ADAPTER_BUG_BROKEN`)**: يرسل `{t:'revive', d:{kind:choice}}` بينما `server.js`/`gameloop.js` لا يملكان أي معالج `'revive'`! (الموجود: `respawn.request` opcode `80` و`revive.respond` opcode `85`). | **عالية (`HIGH`)** | ترجمة `choice:'town'` إلى `respawn.request`، وربط `'here'` بمسار `yerinde-dirilis` الحقيقي أو رفضه بوضوح. |
| 2 | **`resolveTrustedClientIp` و`CF-Connecting-IP`** | `L69-78, L133-135` | **ثغرة أمان (`HIGH`)**: يقبل `CF-Connecting-IP` متى كان `remoteAddress` loopback **بلا أي تحقق من نطاق Cloudflare CIDR**، ثم يحذف `cf-connecting-ip` ويكتب القيمة المزوّرة داخل `x-real-ip` — ما **يُبطل حماية `routes_auth.js:100-112`**! | **عالية (`HIGH`)** | نسخ منطق `isCloudflareIp` من `routes_auth.js` إلى `adapter.mjs`، أو اعتماد `x-real-ip` فقط في Staging المحلي. |
| 3 | **عدم تطابق `manifest.json` / `.pck`** | `L299-300` | يخدم `manifest.json` المشير إلى **PCK خام `644.73 MB`** (`elsaidy_s6_base.pck`) بدل **`manifest_imported.json`** المشير إلى **PCK مستورد بـGodot 4.7.2 بحجم `448.97 MB`** (`elsaidy_s6_base_imported.pck`). | **عالية (`HIGH`)** | إضافة متغير بيئي `MANIFEST_FILE=manifest_imported.json` والتحقق من `GDPC v4` و`SHA-256`. |
| 4 | **ترتيب `world.ready` و`world.activate`** | `L477-489` | يرسل `world.ready` ack و`world.activate` **فورًا وبالتزامن** قبل انتظار رد `zone.ready` / `env.clock` من السيرفر. | **متوسطة (`MEDIUM`)** | انتظار `env.clock` (مع مهلة `2s` fallback) قبل إطلاق `world.activate` أو دمجها في `server.js` نفسه! |
| 5 | **أعلام `resume` (`resumed` / `transfer`)** | `L483` | مثبّتة دائمًا على `resumed: false, transfer: false` حتى عند إعادة الاتصال بـ`resumeToken` أو النقل بـ`zone.transfer`! | **متوسطة (`MEDIUM`)** | تتبع `wasResumed` من إطار `auth` (`d.resumeToken`) و`wasTransfer` من `zone.transfer`. |
| 6 | **`hello.caps`** | غير موجود | لا يحقن `"caps": ["worldActivate"]` في إطار `hello` القادم من `server.js` (بينما السيرفر الحي `game.job-sro.com` يرسلها صراحةً!). | **متوسطة (`MEDIUM`)** | حقن `caps: ['worldActivate']` داخل `translateUpstreamFrame` عند `msg.t === 'hello'`. |
| 7 | **`pvp.cape.state` (حالة RAM فقط)** | `L369, L424-428, L492-496` | تُحفظ في متغير `selfCape` داخل الذاكرة فقط؛ وإذا وصلت `pvp.capeUpdate` داخل `batch` تُرسل `pvp.cape.state` خارج الـ`batch` قبل تغليفه (ترتيب غير صارم!). | **منخفضة–متوسطة** | إدراج `pvp.cape.state` داخل نفس مصفوفة `batch` المرسلة للعميل. |
| 8 | **عكس `q` (`q echo`)** | `L497-517` + `sistem_pvp.js` | الـAdapter يمرر `q` إلى `server.js`، لكن **`sistem_pvp.js` لا يعكس `q`** ولا يرد بـ`err` على الألوان غير المدعومة. | **منخفضة** | تحديث `sistem_pvp.js` مستقبلًا أو الرد من adapter بـ`q` المطابق. |
| 9 | **مصادقة رسائل `pvp.cape.*`** | `L492-517` | **لا يتحقق** `adapter.mjs` أن الجلسة أكملت `auth.ok` (`selfEntityId > 0`) قبل الرد على `pvp.cape.state` أو تمرير `pvp.cape.on/off`. | **منخفضة–متوسطة** | تتبّع علم `isAuthed = true` عند استقبال `auth.ok` ورفض/تجاهل `pvp.cape.*` قبله. |
| 10 | **لون العباءة `white`** | `L27, L498-502` | يرفض `white` بخطأ `err.pvp.cape_colour` لأن `sistem_pvp.js` يدعم فقط `red/blue/yellow/black`. | **منخفضة** | إبقاء الرفض الصريح أو إضافة `white` لاحقًا في `sistem_pvp.js` إن استُخدمت بالعميل. |
| 11 | **شراء المتجر (`Mall Purchase`)** | `L258-268` | يقدّم كتالوج قراءة فقط (`GET /api/v1/public/mall` من `mall_catalog.json` `17K`؛ `5` تبويبات). لا يتحقق من تطابق معرفات العناصر وأسعارها مع `items.json` في `server.js` عند `mall.buy`! | **متوسطة (`MEDIUM`)** | مطابقة `mall_catalog.json` مع `data/items.json.itemMall` قبل تفعيل الشراء بـStaging! |
| 12 | **انكشاف `/_adapter/metrics`** | `L317-323` | **بلا أي مصادقة**؛ يكشف `upstreamHttp`، و`listen`، وإحصاءات الرسائل غير المعالجة. | **متوسطة** | إبقاؤه على `127.0.0.1` فقط وحجبه صراحةً في أي Nginx عام (`return 404;`). |
| 13 | **سلوك ترويسات البروكسي (`proxy headers`)** | `L127-162` | يعيد كتابة `host`, `x-real-ip`, `x-forwarded-for`, ويحذف `cf-connecting-ip`, `content-length`؛ لكنه **لا يمرّر `Set-Cookie`** ويحدّ الجسم بـ`1 MB` (بينما `server.js` يسمح بـ`4 MB`) وقد يُعيد `content-type` فقط في الردود (`L342`). | **منخفضة** | مقبول لـREST JSON بـBearer token، مع تمرير `Retry-After` (مطبّق بـ`L343`). |

---

## 2. خلاصة التقييم
- `adapter.mjs` **نموذج أولي ممتاز لـStaging**، لكن **لا يُعتمد عليه في الإنتاج** قبل:
  1. إصلاح `CF-Connecting-IP` CIDR (`L69-78`)،
  2. إصلاح `pvp.cape.revive` (`L512-517`)،
  3. تحويله إلى `manifest_imported.json` (`L300`) + حقن `hello.caps` + تتبع `isAuthed`/`wasResumed`،
  4. وتشغيل اختبار فعلي ضد **`server.js` الحقيقي + `SRO_STG_*`** بدل `mock_sro_upstream.mjs`.
