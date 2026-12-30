# 07 — مقارنة الملفات المستردة مع `/opt/sro-mobile/app/server/` (`SHA-256`)

> **نتيجة الفحص الفعلي بين `public_source/FORUM-SHARE/server/` (`50` ملفًا) و`/opt/sro-mobile/app/server/`:**
> - **متطابق بايت-ببايت (`IDENTICAL`):** **`41` ملفًا**
> - **معدّل في Elsaidy (`MODIFIED`):** **`9` ملفات** (`db.js`, `gameloop.js`, `routes_auth.js`, `server.js`, `sistem_beceri.js`, `sistem_dirilis-unique.js`, `sistem_donus-isinlanma.js`, `sistem_envanter.js`, `world.js`)
> - **حصري في Elsaidy (`ONLY_IN_ELSAIDY`):** **`2` ملفان** (`sistem_pvp.js`, `test_auth_security.mjs`)

| المكوّن | هل وُجد السورس الأصلي؟ | التنفيذ الحالي في `/opt/sro-mobile/` | قابل لإعادة الاستخدام؟ | العمل المتبقي لتوافق Android `PROTO=10` |
|---|---|---|---|---|
| **Auth / Sessions / Characters** | ✅ **Upstream** (`routes_auth.js`, `db.js`) | محسّن أمنيًا (`rate limit 429`, `min password 8`) | **نعم** | إصلاح `db.js:103-114` (`MD5` في `TB_User.password`)؛ إضافة `captcha`/`forgot/email` لاحقًا |
| **WS Framing / `hello` / `batch` / `ping`** | ✅ **Upstream** (`server.js`, `protocol.js`, `giris.js`) | مطابق `163` رسالة | **نعم** | دمج `caps:["worldActivate"]` + `world.ready`/`world.activate` من `adapter.mjs` |
| **Channels (`/api/v1/channels`)** | ❌ **مغلق (JOBSRO فقط)** | مغطى بقناة واحدة داخل `adapter.mjs` | نعم (نموذج الـAdapter) | إضافة قنوات متعددة فقط عند الحاجة لتوسع اللاعبين |
| **World / Movement / Entities** | ✅ **Upstream** (`world.js`, `gameloop.js`, `nav.js`) | جاهز ومعدل (v42) | **نعم** | إضافة `autowalk.*`, `trace.*`, `view.players` (اختياري P1) |
| **Combat / Skills / Mastery** | ✅ **Upstream** (`combat.js`, `sistem_beceri.js`, `sistem_stat-ustalik.js`) | جاهز (`3,256/3,256` مهارة) + `sistem_pvp.js` | **نعم** | مواءمة `pvp.cape.*` (جاهز بـ`adapter.mjs`)؛ تأجيل `hwan`/`devil` |
| **Inventory / Enhance / Storage / Drops** | ✅ **Upstream** (`sistem_envanter.js`, `gelistirme.js`, `banka-depo.js`, `kalicilik.js`) | جاهز | **نعم** | `inv.autostack/drop/sell`, `alchemy.rates`, مراجعة `64` عنصرًا إضافيًا |
| **Quests / Party / Guild / Trade P2P / Stall / Pets / Chat / Teleport** | ✅ **Upstream** (`sistem_*.js`) | جاهزة للأساسي | **نعم** | `party.assist/resync`, `guild.applications`, `teleport.points` |
| **Friends / Block / Market / Chest** | ❌ **مغلق (JOBSRO فقط)** | غير موجود | لا | كتابة وحدات خفيفة لاحقًا (`P2`) |
| **Caravan Trade / Jobs / Events / Arenas** | ❌ **مغلق (JOBSRO فقط)** | غير موجود | لا | مشاريع مستقلة (`P3` بعد الإطلاق) |
| **Patch/PCK Delivery (`Shell 6`)** | ✅ **Clean-room** (`adapter.mjs`) | يخدم `manifest_imported.json` + `Range 206` | **نعم** | نقله لخادم ملفات/CDN منفصل في الإنتاج |
| **Deployment (Caddy/Nginx/PM2)** | ❌ (فقط `BASLAT.bat` في upstream) | PM2 + Nginx موجودة على الإنتاج | جزئي | نقل `adapter.mjs` أو دمج فروقه عند الاستعداد للإنتاج |
