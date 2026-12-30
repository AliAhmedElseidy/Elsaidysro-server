# 06 — التدقيق العميق لخادم Node.js الحالي (`/opt/sro-mobile/app/server/`)

> **الوضع:** تدقيق ساكن كامل (`READ-ONLY`). لم يُعدَّل أي سطر، ولم تُقرأ أسرار `config.json`.

---

## 1. دورة حياة الطلب الكاملة ومخطط الاستدعاءات (`Call Graph`)

```mermaid
flowchart TD
    Client["Android Godot APK (PROTO=10)"] --> HTTP["HTTP Server (server.js:1181-1459)"]
    Client --> WS["WebSocketServer /ws (server.js:3018-3412)"]

    HTTP -->|"auth/*, characters/*, public/*"| AuthR["routes_auth.js (extractClientIp + 429 rateLimiter)"]
    HTTP -->|"admin/*"| AdminG["AUTH.gmTazele(JID) -> 403 if not GM (server.js:1218-1221)"]
    AuthR --> SqlAuth["WebRegisterAccount / WebGetAuth / WebCreateSession / _Char"]

    WS --> RateG["hizKapisi(ws, t) (server.js:2337 — gozlem:true!)"]
    RateG -->|"t === 'auth'"| AuthWs["ticket / resumeJetonlari (server.js:3037-3071)"]
    AuthWs --> Enter["dunyayaAl(ws, tk, ch) (server.js:2810)"]
    Enter --> LoadMods["modulleriYukle(ch) + KALICI.yukle(ch) (server.js:2853-2863)"]
    LoadMods --> InitFrames["auth.ok -> kick old socket (4009) -> zone.init -> girisAkisi"]

    RateG -->|"ws.isAuthed === true"| Pvp["PVP.handleMessage(ws, t, d) (server.js:3076)"]
    Pvp -->|"false"| Loop["LOOP.mesaj(ws, t, d, q) (server.js:3081, gameloop.js)"]
    Loop -->|"false"| Sys["sistemlereDagit(ws, t, d, q) (server.js:3084 — 21 modules)"]
    Sys -->|"false"| CoreSw["server.js switch(t): ping / zone.ready / move.click / move.stop / chat.send / world.logout"]

    Tick1["setInterval 100ms (server.js:3475)"] --> SaveCheck["ilerlemeImzasi(ch) + KAYIT_UCUSTA"]
    SaveCheck --> SaveDB["AUTH.saveCharProgress + KALICI.kaydet"]
    Tick2["setInterval 100ms (server.js:3511)"] --> Batch["batchZarfi(tik(), []) -> hamGonder"]
    Close["ws.on('close') (server.js:3377)"] --> Cleanup["PVP.onDisconnect -> WORLDSIM.oyuncuCik -> cikis()/ayril() -> konumuKaydet()"]
```

---

## 2. نتائج التدقيق لكل محور رئيسي (`CONFIRMED`)

| المحور | الموقع الدقيق | ماذا يفعل الكود فعليًا؟ | ملاحظات / ثغرات مكتشفة |
|---|---|---|---|
| **تسجيل المسارات (REST)** | `server.js:1181-1459` | يسجّل `auth/*` (`register/login/session/logout/forgot/*/me`)، `admin/*` (`19` مسارًا)، `characters` (`GET/POST/DELETE/:id/enter`)، `bug-reports`، `feature-requests`، و`public/{security-questions,races,status,server-info,community,uniques,rankings}` و`news`. | **مفقود:** `/api/v1/public/health`, `/api/v1/channels`, `/api/v1/public/mall`, `/api/v1/client/crash`, `/api/v1/auth/captcha`, `/api/v1/auth/forgot/email`, `/api/v1/auth/password/request`. |
| **أمان CORS** | `server.js:831, 1916` | يرسل `access-control-allow-origin: '*'` و`access-control-allow-headers: '*'` في كل استجابة. | مقبول لتطبيق Android أصلي، لكنه متساهل جدًا للمتصفحات مع وجود نقاط حساسة (`/api/v1/admin/*`). |
| **أمان Admin** | `server.js:1218-1221` | يتحقق **حيًا** من `AUTH.gmTazele(acc.JID)` (`TB_User.sec_primary/sec_content`) ويرفض بـ`403`، ويسجّل كل POST/DELETE في `KUTUK.panel`. | **جيد ومحصّن**؛ لكن يجب التأكد من عدم فتح `config.json` أو تجاوز `127.0.0.1` في الإنتاج. |
| **أمان المصادقة** | `routes_auth.js:100-233, 504-645` | `extractClientIp` يرفض `X-Forwarded-For` ويتحقق من `Cloudflare CIDR` قبل قبول `CF-Connecting-IP`؛ rate limiter نافذة منزلقة يرجع `429 + Retry-After`؛ حد أدنى `8` أحرف؛ `WebRegisterAccount` يكتب `md5vsro` + `sec_primary=3`. | **`Db.register()` في `db.js:101-134` كود ميت خطير** (`scrypt` + `questionId→sec_primary`)؛ يجب عزله/حذفه مستقبلًا. |
| **حماية WebSocket (`hizKapisi`)** | `server.js:2323-2372` + `data/sunucu-ayarlari.json` | **`HIZ_VARSAYILAN = { gozlem: true, pencereMs: 10_000, siniflar: {} }`**؛ وبما أن `data/sunucu-ayarlari.json` **لا يحتوي مفتاح `hizSiniri`**، فالحارس يعمل بوضع **المراقبة فقط (`fail-open` — لا يحظر ولا يطرد أي سيل رسائل WS!)**. | **ثغرة أمان/استقرار (`HIGH`)!** أي عميل مصادق يمكنه إغراق `skill.cast`/`move.click`/`inv.use` دون تلقي `ERR_RATE`. |
| **استقبال وتوزيع WS** | `server.js:3018-3375` | `auth` (بـ`ticket` أو `resumeToken`) → `PVP.handleMessage` → `LOOP.mesaj` → `sistemlereDagit` (`21` وحدة بترتيب `SISTEM_ADLARI` في `L2438-2467`) → `switch(t)`. | ترتيب `yerinde-dirilis` قبل `kucuk-sistemler` و`dirilis-unique` مقصود لمنع ابتلاع `revive.respond` (`offerId >= 900000000`). **لا يوجد `q` deduplication مركزي.** |
| **دخول العالم (`dunyayaAl`)** | `server.js:2810-2960` | تطبيع `BigInt` (`Number(v)`)؛ الحفاظ على حالة `ch.dead`؛ `await modulleriYukle(ch)` ثم `await KALICI.yukle(ch)` قبل رفع `isAuthed=true`؛ فحص إغلاق المقبس أثناء الـ`await`؛ إصدار `resumeToken` (`15s`)؛ طرد الجلسة القديمة (`login_elsewhere`, `4009`)؛ إرسال `zone.init` + `girisAkisi`. | **ممتاز الهندسة** (يعالج مشاكل الشبح والـNaN وسباق التحميل). ينقصه فقط `world.ready`/`world.activate` و`hello.caps`. |
| **حلقة اللعب (`gameloop.js`)** | `gameloop.js:1-105, 2906-2928` | `10 Hz` (`tickMs: 100`)؛ `bacak.js` للحركة المزلجة؛ `aid` hygiene لتوقيت الضربات؛ سقف ذهب `999,999,999,999`؛ تجدد HP/MP كل `2.5s` (`2.5%` واقف / `6%` جالس). | **ملاحظة:** إزالة شرط `savasta` تتيح التجدد حتى أثناء القتال! |
| **محرك القتال (`combat.js`)** | `combat.js:1-80` (`1,542 L`) | معادلات موثقة من `combat.json` (تضمين `levelGap.slope/cap` بدقة float، `variance` 5-bit لكل مجموعة، `durability`، `statusLevelGap`). | متطابق حرفيًا مع Upstream (`IDENTICAL`). |
| **الحركة والمزامنة (`world.js`/`bacak.js`/`nav.js`)** | `server.js:3119-3243, 3511-3535` | يمنع حركة الميت و`NaN/Infinity`؛ `bacakKur` يمنع الانتقال الفوري ويمنع `snap > 3`؛ يبث `batchZarfi(tik(), [])` كل `100ms`. | `KAPILAR` (`gates`) فارغة لأن بيانات `gates: []` في المناطق الخمس؛ الانتقال بين المناطق عبر البوابات أو `teleport.use`. |
| **المخزون والحفظ (`kalicilik.js` + `server.js`)** | `kalicilik.js:85-94, 829-957`; `server.js:3403-3508` | حفظ هجين (`_Items`/`_Inventory` حتى `239` + `WebCharInventory` لـ`227+` والأفاتار)؛ نبضة `100ms` تفحص `ilerlemeImzasi(ch)` وتحمي بـ`KAYIT_UCUSTA`. | **3 عيوب حقيقية:** (1) `konumuKaydet` عند `close` بلا `await`/بلا فحص `KAYIT_UCUSTA`؛ (2) `ilerlemeImzasi` ناقصة (`y/zone/dead/pvpCape`)؛ (3) `saveCharProgress` تقص `HP>=1` وتضيع `dead=true`. |
| **الأداء** | `server.js:3475, 3511` | `setInterval` بـ`100ms` لحفظ المتغيرات + `100ms` للبث (قفل CPU واحد Node.js). مع `tickMs=100` و`batch` فارغ، ممتاز لعشرات إلى مئات اللاعبين. | قد تزداد استعلامات SQL عند تحرك عشرات اللاعبين معًا (كل `100ms` تغيير `x/z` ينتج `UPDATE`!) — **يُفضَّل تخفيف حفظ `x/z` إلى `1–2s` عند التوسع** مع بقاء `close` فوريًا. |
| **المهارات واللوت** | `sistem_beceri.js` (`3,774 L`), `gameloop.js` | `3,256/3,256` مهارة، طوابير كومبو/حالات، لوت بملكية `15s` وانتهاء `60s`. | **ثغرة بسيطة:** تعديل `sistem_beceri.js:663` فتح `sword` و`blade` لكل `bicheon` دون التحقق من توازن PvP. |
