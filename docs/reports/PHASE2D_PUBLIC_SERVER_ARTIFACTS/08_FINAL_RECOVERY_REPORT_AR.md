# 08 — التقرير النهائي لاسترداد ملفات السيرفر (`JOBSRO Phase 2D`)

> **ملخص تنفيذي:** تم استرداد **`67` ملفًا حقيقيًا موثّقًا ببصمات `SHA-256`** (في [SHA256SUMS.txt](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/SHA256SUMS.txt)، إجمالي `~2.6 MB`) دون المساس بـ`/opt/sro-mobile/` أو قواعد البيانات أو الخدمات أو الملفات الأصلية.

---

## الإجابات المباشرة على الأسئلة السبعة

1. **هل وجدنا سورس سيرفر `JOBSRO` الفعلي المعدّل الحي على `game.job-sro.com`؟**
   - **لا.** غير منشور على GitHub (بما فيه حساب المالك الرسمي `mohamedtahaelgabbas-spec`) ولا GitLab ولا Codeberg ولا npm ولا Docker Hub ولا في الوصول المحلي المصرح به.

2. **هل `FORUM-SHARE / son-server` مرتبط فعلًا بـ`JOBSRO`؟**
   - **نعم — مُثبت بشكل قاطع (`CONFIRMED lineage`).** هو الإصدار العام المنشور على Elitepvpers (`[RELEASE] Silkroad Online in your Browser`)، وتطابقه مع `JOBSRO` مثبت بـ`PROTO=10`, `worldId="world1"`, `27/27` changelog SHA-256، ذكر `"D:/FORUM-SHARE/"` و`"index-DzRqDn3Z.js"` في `5` ملفات JSON داخل `JOBSRO.apk`, `3,256/3,256` مهارة، والمفاتيح التركية المطابقة (`$kaynak`, `oneri`, `kanallar`, `bu`, `kilit`, `canli`).

3. **هل استرددنا `server.js` ومعالجات اللعب الفعلية؟**
   - **نعم — النسخة الأصلية (Upstream `FORUM-SHARE`):** استرددنا **`50` ملفًا** (`server.js` `3,545 L`, `gameloop.js` `2,947 L`, `combat.js` `1,542 L`, `routes_auth.js` `1,394 L`, `kalicilik.js` `969 L`, `giris.js` `329 L`, `db.js` `291 L`, `protocol.js` `131 L` + كل الـ`21` وحدة `sistem_*.js`) داخل `public_source/FORUM-SHARE/server/`.
   - **لا** للوحدات المغلقة الحصرية بـ`JOBSRO` (`market.*`, `job.*`/Caravan, `event.*`/`arena.*`, `chest.*`, `friend.*`/`block.*`, الـ`16` قناة).

4. **هل استرددنا ملفات الإعداد وقاعدة البيانات الأصلية؟**
   - **نعم للـUpstream:** `configs/config.example.json`, `BASLAT.bat`, `README.md`, `packages/package.json` (`ws`, `mssql`), `package-lock.json`, و`database/QUERY/01..08*.sql` + `SURUM-UYARISI.txt` (`0` أسرار مكشوفة).

5. **أي الملفات يمكن إعادة استخدامها مباشرةً؟**
   - **كل نواة `sro-mobile/app/server/` الحالية!** لأنها أصلًا **مطابقة حرفيًا (`41/50`) + محسّنة (`9/50` + `sistem_pvp.js`)** على نفس `FORUM-SHARE / son-server`، بالإضافة إلى `authorized_source/elsaidy_staging/adapter.mjs` الذي يسد النواقص الحرجة.

6. **ما المكوّنات التي يجب تكييفها لعميل Android؟**
   - `hello.caps: ["worldActivate"]` + `world.ready`/`world.activate` + `/api/v1/public/health` + `/api/v1/channels` + `/api/v1/public/mall` + `/api/v1/client/crash` + `pvp.cape.*` (**معظمها منفَّذ ومختبر `14/14` بالفعل في `adapter.mjs`!**)، إضافةً إلى إصلاح `db.js:103-114` (`md5vsro` في `TB_User.password`) و`inv.autostack/drop/sell` وحماية الـ`64` عنصرًا الإضافية.

7. **ما أقصر طريق آمن لتشغيل سيرفر Mobile متعدد اللاعبين حقيقي؟**
   - **لا تعِد كتابة الخادم ولا تنتظر سورس `JOBSRO` المغلق!**
     1. استضف `adapter.mjs` أمام **Staging DB معزولة** (منشأة من `database/QUERY/01..08*.sql` المستردة!).
     2. استضف حزمة `elsaidy_s6_base_imported.pck` (`448.97 MB`, `GDPC v4`, `4.7.2`) مع `manifest_imported.json` عبر HTTPS بدعم `Range 206` (وعلى خادم ملفات منفصل لاحقًا كما يفعل `151.80.142.191`).
     3. *(بعد توثيق الإذن)* وجّه `BASE` و`P163_HOSTS` في نسخة العمل من عميل Android نحو Staging واختبر جهازين فعليين لدورة اللعب الكاملة (`login → Jangan → move → fight → save → disconnect → resumeToken reconnect`).
