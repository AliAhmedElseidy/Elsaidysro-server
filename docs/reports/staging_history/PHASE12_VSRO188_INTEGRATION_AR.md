# JOBSRO Phase 12 — تحقيق التكامل الأصلي مع vSRO 1.188 (`READ-ONLY`)

> **التاريخ:** 2026-12-29 | **النطاق:** فحص وقراءة فقط (`READ-ONLY`)  
> **الالتزام:** لم يُعدّل أي APK أو PCK أو قاعدة بيانات أو خدمة إنتاج (`PM2` / `Docker` / `Nginx`)، ولم يُشغّل أي ملف `.exe` مجهول، ولم يُبنَ أي Filter أو Bridge قبل إثبات البروتوكول والتوافق.

---

## 0. الإجابة التنفيذية المختصرة (الخلاصة المباشرة)

1. **هل يعتمد JOBSRO الأصلي على Filter/Proxy فوق vSRO 1.188 (`SR_GameServer.exe`)؟**
   - **لا — مُثبت قطعيًا بالأدلة البرمجية.** كلا مشروعي `JOBSRO.apk` و`hag.elsaidy.org` (`/opt/sro-mobile/app/server/`) مشتقان من نفس الأصل **`D:/FORUM-SHARE/`** (`son-server` المبني بـNode.js + عميل الويب `index-DzRqDn3Z.js`).
   - عميل `JOBSRO` على **Android** وعميل **PC** هما **نفس تطبيق Godot 4.7.2** ويتحدثان بروتوكول **HTTPS REST + WSS JSON (`PROTO=10`, `{t, d, q}`)** مباشرةً مع خادم Node.js — ولا يوجد أي Filter أو Gateway أو Proxy أو Client DLL أو DevKit يربطهما بـ`SR_GameServer.exe` داخل الملفات المتاحة.
2. **هل يمكن استخدام vSRO 1.188 مباشرة مع JOBSRO عبر Filter/Gateway تقليدي؟**
   - **لا عبر Filter تقليدي** (لأن فلاتر vSRO المعتادة تتوسط بين `sro_client.exe` و`GatewayServer`/`AgentServer` ببروتوكول Joymax الثنائي + Blowfish).
   - **نعم بشكل غير مباشر** فقط عبر **بوابة ترجمة بروتوكول Stateful (`WSS JSON PROTO=10 ↔ vSRO TCP Binary + CBlowFish + SecurityMode`)** تقف أمام `VSRO_TestIn` (على بيئة Windows Server معزولة)، بحيث يخدم **Bridge/Gateway واحد** كلًّا من **JOBSRO Android** و**JOBSRO PC (Godot)** في نفس عالم **PC `sro_client.exe`**.
3. **ما أقل تعديل مطلوب في APK (دون إعادة كتابة الواجهة أو الجرافيك)؟**
   - **صفر تعديل في الواجهة أو الـ3D أو الجرافيك.** يلزم فقط تعديل عنوان السيرفر وقائمة السماح `P163_HOSTS` (في `scripts/net.gd:13,2636-2648`, `project.godot:59-60`, `boot.gd:36`, `changelog_window.gd:39`, `mall_window.gd:57`, `settings_window.gd:679,909`) لتوجيه HTTPS/WSS نحو الـBridge.
4. **هل يمكن الاستغناء عن Game Server Node.js الحالي؟**
   - **نعم مستقبليًا** (وتقليصه إلى REST/API Adapter فقط بجانب الـBridge)، **لكن ليس قبل** إتمام طبقة ترجمة حزم Joymax الثنائية للأنظمة الأساسية وتشغيل `VSRO_TestIn` على Windows VM وإصلاح فجوات قاعدة البيانات الموثّقة في القسم 8.

---

## 1. البحث عن Filter / Proxy / Gateway / Client DLL / GS Addon / DevKit

تم فحص جميع المسارات المطلوبة (`recovered_godot/`, `extracted_apk/`, `JOBSRO_REVERSE_ENGINEERING/`, `VSRO_TestIn.rar`, `FORUM-SHARE.rar`, `VSRO_Client/`, `/opt/sro-mobile/app/server/`):

| المسار المفحوص | النتيجة | الدليل |
|---|---|---|
| `/opt/JOBSRO_REVERSE_ENGINEERING/` | **غير موجود** | الملفات الثنائية الوحيدة: `libgodot_android.so` (`71.1 MB`), `libc++_shared.so`, `efpnative.android.arm64.so.bin` (`402 KB` — مكتبة جسيمات/FX2 فقط), و`libGodotMonoDecompNativeAOT.so` (تابع لأداة GDRE). صفر ملفات `.dll`/`.exe` أو Filter. |
| `recovered_godot/addons/sro_overlay/` | **ليس Filter شبكيًا** | يربط مكتبة Android `androidx.webkit:webkit:1.11.0` (`sro_overlay_plugin.gd:20`) كغلاف WebView للتفاعل مع عميل الويب Babylon.js عبر `eval_js("window.__mmoMobile...")` (`logout_window.gd:102-104`, `main.gd:115-119,809`). |
| `recovered_godot/scripts/` (`218` ملفًا) | **صفر مراجع لبروتوكول vSRO الثنائي** | `0` تطابقات لـ`GatewayServer`, `AgentServer`, `SR_GameServer`, `SR_ShardManager`, `Blowfish`, `DIVISIONINFO`, `GATEPORT`, `0x6102`, `0x6103`, `0x7001`, `0x7021`, `0x7074`, `0xB021`, `put_u16`, `put_u32`. |
| `/opt/sro-mobile/downloads/FORUM-SHARE.rar` (`1.1G`) | **لا يوجد Filter أو DevKit** | حزمة ويب + خادم Node.js (`client/app/*.js` + `changelog/*.md` + `server/`) دون أي `.exe` أو `.dll` أو Proxy لـvSRO. |
| `/opt/sro-mobile/downloads/VSRO_TestIn.rar` (`15M`, `180` عنصرًا) | **سيرفرات vSRO 1.188 الأصلية فقط (Win32 PE)** | يحتوي الملفات الرسمية الكاملة: `GlobalManager.exe`, `GatewayServer.exe`, `DownloadServer.exe`, `FarmManager.exe`, `AgentServer.exe`, `MachineManager.exe`, `SR_ShardManager.exe` (`4.55 MB`), `SR_GameServer.exe` (`8.92 MB`), `SMC.exe`, `Replace.Certification.exe`, `_IPSpoofing.exe`, `_SMM.exe` + `SMPlugins/*.dll`. **لا يحتوي أي Filter/Proxy مخصص لـJOBSRO أو WebSocket/JSON.** |
| `/opt/sro-mobile/pc-client/VSRO_Client/` | **عميل PC الرسمي `sro_client.exe` فقط** | `sro_client.exe` (`11 MB`), `silkroad.exe`, `SilkroadLauncher.exe`, `GFXFileManager.dll`, `Pk2Writer.dll` + ملفات `.pk2` (`Data`, `Map`, `Media`, `Music`, `Particles`). لا يوجد DLL لـJOBSRO أو DevKit. |
| `/opt/opensro/repo/` (مرجع جانبي محلي) | **إعادة بناء مستقلة v1.150 بـGo/WebGPU (AGPL-3.0)** | ليست جزءًا من JOBSRO ولا تتصل بـvSRO 1.188 مباشرة؛ هي مرجع هندسي منفصل فقط. |

> **ملاحظة مهمة عن سبب التباس وجود "vSRO" داخل `JOBSRO`:**  
> جميع الإشارات لـ`vsro` داخل `recovered_godot/data/` (`audio_vsro.json`, `donwhang_ambient.json`, `job_suits.json`, `loco_map.json`, `npc_fx.json`, `mob_body_fx.json`, `blue_range.json`, `trade_data.json`) هي **جداول أصول وتوقيتات وبيانات مستخرجة من PK2 لـvSRO 1.188** وليست بروتوكول اتصال بسيرفر vSRO.

---

## 2. مقارنة مصادر PC وMobile وطريقة الاتصال الفعلية

كشف فحص الكود المستعاد في `recovered_godot/` حقيقتين حاسمتين:

| البُعد | JOBSRO Mobile (`JOBSRO.apk`) | JOBSRO PC (وفق إشارات نفس الكود) | عميل PC الرسمي (`sro_client.exe`) |
|---|---|---|---|
| **المحرك** | Godot `4.7.2.stable.jobsro_glesfix` (ARM64) | **نفس مشروع Godot 4.7.2 مصدّرًا لـWindows** (`OS.get_name() == "Windows"` في `net.gd:1805,1843,1998,2656` و`tls_trust.gd:57-69` و`main.gd:67-70` و`boot.gd:415` و`settings_store.gd:960`) | Win32 x86 C++ (`Direct3D 9` + `DirectSound`) |
| **الحماية / الشهادات** | Android system CA (`TLSOptions.client()`) | Windows Cert Store + `ISRG Root X1/X2` + `res://pc/pc_devguard.gd` + `MachineGuid` | `XTrap` / Joymax `SecurityMode` |
| **النقل (Transport)** | HTTPS REST + `WebSocketPeer` (`wss://`) | نفس HTTPS REST + `WebSocketPeer` (`wss://`) | WinSock2 raw TCP (`WS2_32.dll`) + UDP ping |
| **عنوان الاتصال** | `https://game.job-sro.com` (`P163_HOSTS`) | نفس `https://game.job-sro.com` | `Media.pk2/DIVISIONINFO.TXT` + `GATEPORT.TXT` (`15779`) |
| **صيغة الرسائل** | UTF-8 JSON `{ "t": "...", "d": {...}, "q": N }` (`PROTO=10`) | نفس JSON `PROTO=10` | Joymax binary (`size + opcode + security + payload`) + **`CBlowFish`** |

**النتيجة:** إذا كان المقصود بـ"JOBSRO PC" هو **مشغل JOBSRO الخاص على Windows** (وهو نسخة Godot Windows من نفس السورس، مستدلًا من `pc_devguard.gd`, `pc_dualgpu.gd`, `MachineGuid`) فطريقته مطابقة 100% للـAndroid (`HTTPS/WSS JSON`). أما إذا كان المقصود هو **عميل Silkroad PC الرسمي (`sro_client.exe`)** فهو يستخدم بروتوكول TCP/Blowfish مختلفًا كليًا عن JOBSRO.

---

## 3. هل توجد طبقة ترجمة جاهزة بين REST/WebSocket JSON وبروتوكول vSRO 1.188؟

- **لا — غير موجودة داخل أي ملف محلي** (مؤكد في `audit/PROTOCOL_AUDIT/JOBSRO_PROTOCOL_COMPARISON_VSRO_1188.md` وبحثنا المستقل):
  - `sro_client.exe` وجميع التنفيذيات الخمسة في `VSRO_TestIn.rar` (`GlobalManager`, `GatewayServer`, `AgentServer`, `SR_GameServer`, `SR_ShardManager`) تحتوي **`ws = 0` و`json_api = 0`** وتفرض **`CBlowFish` + `ED_BEFORE_HANDSHAKE` + `SecurityMode`**.
  - لا يوجد أي `SilkroadSecurity` أو `ByteBuf` أو محلل opcodes ثنائي في `JOBSRO.apk` أو في `/opt/sro-mobile/app/server/` أو في `/opt/JOBSRO_STAGING/adapter/adapter.mjs`.
  - `/opt/JOBSRO_STAGING/adapter/adapter.mjs` الحالي يترجم فقط **`PROTO=10 JSON ↔ PROTO=10 JSON`** (إضافة `health`, `channels`, `mall`, `crash`, `world.ready`, `pvp.cape.*`, `manifest.json`/`PCK` Range 206) ولا يتصل بـTCP `15779`/`15884`.

---

## 4. فحص ملفات vSRO 1.188 الموجودة لدينا ونقاط التكامل

### أ) محتوى `VSRO_TestIn.rar` (مقروء بدون استخراج أو تشغيل)
- **البنية الكاملة المتاحة:**
  - `GlobalManager.exe` (`1,417,216 B`) — يرتبط بـ`Certification "192.168.1.121",32000`.
  - `GatewayServer.exe` (`1,028,096 B`) — بوابة الدخول/التحديث/Captcha (`LastFullVersion_SR_Client 130`, `IBUVStringSize 0`, Certification `15880`).
  - `DownloadServer.exe` (`864,256 B`), `FarmManager.exe` (`860,160 B`), `MachineManager.exe` (`864,256 B`) — Certification `15880`.
  - `AgentServer.exe` (`933,888 B`) — خادم الجلسات/الانتقال للعالم (Certification `15882`).
  - `SR_ShardManager.exe` (`4,558,848 B`) — يربط `BILLING_SERVER_URL "http://192.168.1.121:15778/"` و`LOCALE_VIETNAM` (Certification `15882`).
  - `SR_GameServer.exe` (`8,925,184 B`) — محرك العالم والقتال (`LOCALE_VIETNAM`, `ExpRatio 100`, Certification `15882`).
  - `VSRO Cert & Billing/Replace.Certification.exe` (`26,112 B`) + `Replace.Common.dll` (`75,776 B`).
  - `SMC/` (`SMC.exe` + `SMPlugins/*.dll` + `SR_GameRefData/*.txt`) + `Script/VIETNAM/*.sct` (`Quest.sct` `1.13 MB`, `Event.sct`).
- **النسخ الاحتياطية في `VSRO_Database.rar` (`7.1M`):**
  - `SRO_CERTIFICATION.bak`, `SRO_VT_ACCOUNT.bak`, `SRO_VT_LOG.bak`, `SRO_VT_SHARD.bak`.
- **متطلبات التشغيل الحرجة:**
  - جميع الملفات التنفيذية **Win32 Windows PE** وليست Linux؛ يلزم **Windows Server VM معزولة** مع **32-bit ODBC DSN** (لا يُنصح أبدًا بتشغيلها على نفس VPS الإنتاجي أو عبر Wine للإنتاج).
  - نقاط التكامل الرسمية القياسية في vSRO 1.188:
    1. **بروتوكول `GatewayServer` (`15779` TCP)** — فحص الإصدار، جلب قائمة الشاردات، تسجيل الدخول، وتحويل `AgentServer` Token.
    2. **بروتوكول `AgentServer` (`15884` TCP)** — اختيار/إنشاء الشخصية، دخول العالم، الحركة، القتال، المهارات، المخزون، الدردشة، الحفلات، النقابة، التجارة، المتاجر، المهام.
    3. **SQL Server (`SRO_VT_ACCOUNT` / `SRO_VT_SHARD` / `SRO_VT_LOG` / `SRO_CERTIFICATION`)** — نقطة الحقيقة الوحيدة (Single Source of Truth) للويب/التسجيل/الـMall/الترتيب.
    4. **Billing HTTP (`15778`)** — لتكامل رصيد Silk إن لزم.

---

## 5. هل يخدم Filter واحد أو Gateway واحد كلاً من Android وPC معًا؟

**نعم — بحسب نوع عميل PC:**

```text
                    ┌─► JOBSRO Android (Godot 4.7.2 APK) ──┐
                    │       HTTPS REST + WSS JSON          │
                    │          (PROTO=10 {t,d,q})          ▼
                    │                         ┌──────────────────────────────┐
                    ├─► JOBSRO PC (Godot Win)─┤  Node.js API Adapter +       │
                    │       HTTPS REST + WSS  │  Protocol Translation Bridge │
                    │                         │  (WSS JSON ◄─► Joymax TCP)   │
                    │                         └──────────────┬───────────────┘
                    │                                        │ Raw TCP + CBlowFish
                    │                                        │ (15779 GW / 15884 Agent)
                    │                                        ▼
sro_client.exe (PC) ─────────────────────────► [Optional vSRO Filter] ─► GatewayServer / AgentServer
     Raw TCP + CBlowFish                                                         │
                                                                                 ▼
                                                                   SR_GameServer / SR_ShardManager
                                                                                 │
                                                                                 ▼
                                                        SQL Server (SRO_VT_ACCOUNT / SHARD / LOG / CERT)
```

- **بوابة واحدة (`Bridge + API Adapter`)** تخدم **JOBSRO Android** و**JOBSRO PC (Godot Windows)** لأن كلاهما يتكلم `PROTO=10 JSON`.
- **عميل `sro_client.exe` الرسمي** يتصل مباشرة بـ`GatewayServer`/`AgentServer` (أو عبر vSRO Filter ثنائي قياسي إن أُريد حماية/ميزات إضافية)، **ومع ذلك** يجتمع مع عملاء JOBSRO داخل **نفس `SR_GameServer.exe` ونفس العالم الفعلي ونفس SQL Server**.
- **تنبيه معماري مهم:** يجب أن يدير الـBridge **اتصال TCP مستقلًا (Gateway ثم Agent)** لكل لاعب متصل عبر WebSocket، مع خريطة تحويل حالة (`Entity UniqueID`, `Zone/Region`, `Inventory Slot`, `Skill ID`, `Quest ID`, `Cooldowns`).

---

## 6. هل يمكن تحويل Node.js الحالي إلى API Adapter فقط مع جعل vSRO هو Game Server الأساسي؟

**نعم من ناحية التصميم — مع فصل واضح بين طبقتين داخل `/opt/sro-mobile/app/server/`:**

1. **طبقة يُحتفظ بها (تُحوّل إلى API Adapter فقط):**
   - `routes_auth.js` + `db.js` (معدلًا ليكتب `MD5` في `TB_User.password`!).
   - مسارات `GET /api/v1/public/*`, `/api/v1/channels`, `/api/v1/client/crash`, `/api/v1/bug-reports`, `/api/v1/feature-requests`, واستضافة حزم Godot `/godot/production/manifest.json` + `.pck`.
   - `adapter.mjs` كواجهة WebSocket `PROTO=10` للعميلين Android/PC (تتوسع لتصبح الـBridge نحو `GatewayServer`/`AgentServer`).
2. **طبقة يُستغنى عنها تدريجيًا بمجرد اكتمال الـBridge:**
   - `server.js` (جزء WebSocket/GameLoop)، `gameloop.js`, `combat.js`, `world.js`, `nav.js`, `terrain.js`, و`21` وحدة `sistem_*.js` (`beceri`, `envanter`, `gelistirme`, `gorev`, `lonca`, `parti`, `pvp`, `tezgah`, `ticaret`, `binek-pet`, `donus-isinlanma`, `dirilis-unique`, `meslek`, `borsa`, ...).
3. **تنبيه عملي:** لا يمكن إيقاف `server.js` الآن لأن الـBridge الثنائي (`CBlowFish` + `SecurityMode` + ترجمة `100 C2S` + `89 S2C` + `140 APK_ONLY`) **غير مبني بعد**.

---

## 7. التعديلات اللازمة في `JOBSRO.apk` (بدون المساس بالواجهة أو الجرافيك)

إذا اعتُمد مسار الـBridge (`WSS JSON ↔ vSRO TCP`):

1. **إلزامي (ملفات الإعداد والاتصال فقط):**
   - `scripts/net.gd:13` (`BASE`) و`scripts/net.gd:2636-2648` (`P163_HOSTS`).
   - `project.godot:59-60` (`server/origin`).
   - `scripts/boot/boot.gd:36` (`BASE`).
   - `scripts/ui/changelog_window.gd:39`, `scripts/ui/mall_window.gd:57`, `scripts/ui/settings_window.gd:679,909`.
   - تحديث `manifest.json` لاستضافة حزمة المحتوى المتوافقة مع `Shell 6` (`elsaidy_s6_base_imported.pck` + أي أصول خرائط/مناطق مطلوبة).
2. **صفر تعديل مطلوب في:**
   - `scripts/ui/*` (الـ108 شاشة)، `scripts/fx/*`, `scripts/fx2/*`, `scripts/env/*`, `scripts/anim.gd`, `scripts/character.gd`, الشادرات (`16` ملفًا)، وأصول الـ3D/الصوت.
3. **معالجة الفروق عبر الـBridge (وليس بتفكيك العميل):**
   - إحداثيات `x/z/y` ↔ إحداثيات `(RegionID, PosX, PosY, PosZ)` في vSRO 1.188.
   - معرفات المهارات/العناصر/الوحوش (جدول مطابقة `RefObjID` / `RefSkillID` ↔ أسماء النصوص في `item_defs.json` و`macro_skills.json`).
   - الميزات `APK_ONLY` غير الموجودة أصلًا في vSRO 1.188 (مثل `market.*` المخصص, `arena_score_8`, `chest.*`, `client.diag`, `settings.save`): إما تُرد برسالة تجاهل آمنة في الـBridge أو تُعطّل من قائمة السيرفر.
   - ملاحظة حول `efpnative.android.arm64.so.bin`: مستقلة عن الشبكة (رسوميات FX2 فقط).

---

## 8. توحيد الحسابات والشخصيات وInventory وSkills وQuests في SQL Server

### الحالة الفعلية المكتشفة في `/opt/sro-mobile/app/server/` (مقابل vSRO 1.188 الأصلي)

| النظام | ما يفعله Node.js حاليًا (بدليل السطور) | ما يتوقعه vSRO 1.188 (`SR_GameServer.exe`) | التوافق الآن؟ | المطلوب للتوحيد |
|---|---|---|---|---|
| **الحسابات (`TB_User`)** | `db.js:103-114` يستدعي `hashPassword(password)` (`scrypt`!) ويخزّن أول `50` حرفًا في `TB_User.password` رغم أن التعليق يقول `MD5`! | `TB_User.password` = **MD5 hex (32 حرفًا)** | **❌ متعارض** | تصحيح `db.js` لكتابة `md5vsro(password)` في `TB_User.password` مع إبقاء `scrypt` في `WebAuth` للويب/REST فقط. |
| **الشخصيات (`_Char`, `_User`)** | `db.js:236-276` و`routes_auth.js:1086` تكتب مباشرة في `_Char` و`_User` (`LatestRegion, PosX/Y/Z, Level, Gold, STR/INT`). | نفس `_Char` و`_User` في `SRO_VT_SHARD` | **⚠️ جزئي** | التأكد من أن `LatestRegion` و`PosX/Y/Z` متسقة مع `SR_GameServer` + إنشاء عبر `_AddNewChar` أو عبر `AgentServer` مباشرة (وليس SQL مخصص أثناء عمل `SR_GameServer`). |
| **المخزون والتجهيز (`_Items`, `_Inventory`)** | `kalicilik.js:15-16,49-51,64-75`: المسار الأساسي `_Items`/`_Inventory`، **لكن**: (1) `MagParam = (val << 32) \| optId` (صيغة مخصصة وليست Joymax!). (2) `InventorySize = 397` (`06_shard_parite.sql:6`). (3) الخانات `227..383` والأفاتار في `SRO_WEB_GAME.WebCharInventory`. | `InventorySize <= 109` (أو حد `TINYINT` الرسمي)، `MagParam` بصيغة Joymax الثنائية الأصلية، والأفاتار في `_InventoryForAvatar` (5 خانات). | **❌ غير متوافق مباشرة** | عند اعتماد vSRO، يصبح `SR_GameServer.exe` **الكاتب الوحيد** لـ`_Items`/`_Inventory`/`_InventoryForAvatar`، ويُرحَّل/يُحوّل أي عنصر قديم أو يُبدأ في Shard نظيف للـPoC. |
| **المهارات والماستري (`_CharSkill`, `_CharSkillMastery`)** | `sistem_stat-ustalik.js:348-349,471-599` يكتب ويقرأ مباشرة في `SRO_VT_SHARD.dbo._CharSkill` و`_CharSkillMastery`. | نفس الجدولين تمامًا! | **✅ متوافق مبدئيًا** | التحقق من مطابقة `SkillID`/`MasteryID` مع `_RefSkill`/`_RefSkillMastery` وإيقاف الكتابة المباشرة أثناء اتصال الشخصية داخل `SR_GameServer`. |
| **المهام (`_CharQuest`)** | `sistem_gorev.js:53,123,273-310` يحوّل اسم المهمة النصي (`"chain_01_mangyang"`) إلى رقم بـ**FNV-1a 32-bit** ويخزنه في `_CharQuest.QuestID`. | `_RefQuest.ID` الأصلي في vSRO 1.188 + حالة `Script/VIETNAM/Quest.sct`. | **❌ متعارض** | استبدال `FNV-1a` بجدول ربط حقيقي مع `_RefQuest.ID` (أو تفويض المهام بالكامل لـ`SR_GameServer` عبر packets). |
| **النقابة (`_Guild*`)** | `sistem_lonca.js:136-139` **يتعمد تجاهل** `_Guild`/`_GuildMember`/`_GuildChest` ويستخدم `SRO_WEB_GAME.WebGuild*`. | `_Guild`, `_GuildMember`, `_GuildChest` في `SRO_VT_SHARD`. | **❌ منفصل كليًا** | تفويض النقابات بالكامل لـ`SR_GameServer` وقراءتها فقط من `SRO_VT_SHARD` لعرض الويب/API. |
| **البنك/التخزين (`_Chest`)** | `sistem_banka-depo.js` يخلط `WebBank`/`WebBankInfo` مع `_Chest`. | `_Chest` في `SRO_VT_SHARD`. | **⚠️ جزئي** | الاعتماد على `_Chest` عبر `SR_GameServer`. |
| **قواعد البيانات الناقصة في الإنتاج** | وفق `audit/PROTOCOL_AUDIT/JOBSRO_ANDROID_TO_VSRO_COMPATIBILITY_PLAN.md:15`: يفتقر `sro-mssql` الحي إلى `SRO_CERTIFICATION` و`SRO_VT_LOG`، وجدول `SRO_VT_ACCOUNT._Shard` فارغ (`0`). | وجود `SRO_CERTIFICATION`, `SRO_VT_ACCOUNT` (مع `_Shard`), `SRO_VT_SHARD`, `SRO_VT_LOG`. | **❌ مفقود في الحي** | استعادة الأربع قواعد النظيفة من `VSRO_Database.rar` **داخل بيئة SQL معزولة للـPoC** (ممنوع تعديل `sro-mssql` الحي). |

> **قاعدة ذهبية عند تشغيل vSRO الحقيقي:** يُمنع كتابة Node.js مباشرة في `_Char`/`_Inventory`/`_Items`/`_CharSkill`/`_CharQuest` أثناء اتصال الشخصية بـ`SR_GameServer.exe` (لأن `SR_GameServer` يحتفظ بحالة الشخصية في RAM ويكتبها دوريًا/عند الخروج مما يسبب **rollback أو duplication**!). يجب تمرير كل التعديلات عبر حزم `AgentServer` أو عبر SMC/SQL عند كون اللاعب offline فقط.

---

## 9. خطة اختبار إثبات المفهوم (`PoC`) — دون لمس الإنتاج

> **حالة التنفيذ الآن:** مخطط فقط (لم يُنفَّذ أي جزء منه التزامًا بقيد `READ-ONLY`).

### البيئة المعزولة المطلوبة
- **جهاز/VM Windows Server معزول** (مواصفات دنيا: 2–4 vCPU, 6–8 GB RAM, SQL Server 2019/2022 Express محلي، ODBC 32-bit DSN).
- استعادة النسخ النظيفة من `VSRO_Database.rar` (`SRO_CERTIFICATION`, `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_VT_LOG`).
- ضبط `server.cfg` (و`Media.pk2/DIVISIONINFO.TXT` لنسخة اختبار محلية من `sro_client.exe`) على IP الـVM الداخلي فقط (بدون فتح منافذ الإنتاج).
- تشغيل `Replace.Certification.exe` → `GlobalManager.exe` → `GatewayServer.exe` → `DownloadServer.exe` → `FarmManager.exe` → `MachineManager.exe` → `SR_ShardManager.exe` → `AgentServer.exe` → `SR_GameServer.exe` (مع التحقق من أن `IBUVStringSize = 0` للتجربة).
- **خدمة Bridge/PoC مستقلة** (في `/opt/JOBSRO_STAGING/poc_vsro_bridge/` بعد موافقتك على المرحلة القادمة) تتصل بـ`GatewayServer:15779` ثم `AgentServer:15884` بتنفيذ Joymax `CBlowFish` + `SecurityMode` وتكشف `HTTPS/WSS PROTO=10` على منفذ Staging محلي.

### خطوات الاختبار الخمس المطلوبة ومعايير النجاح (`Pass Criteria`)

1. **دخول Android (`JOBSRO` Test APK) إلى vSRO:**
   - تسجيل حساب تجريبي (`MD5` في `TB_User.password`) → جلب قائمة الشاردات عبر `GatewayServer` → استقبال تحويل `AgentServer` → عرض قائمة الشخصيات من `_Char` → دخول **Jangan** (`zone.init` مأخوذة من حزمة دخول العالم الحقيقية في `SR_GameServer`).
   - *معيار النجاح:* ظهور الشخصية في `SMC` / `SR_GameServer` كـ`online` في Jangan (مع تطابق `PosX/PosY/PosZ/Region`).
2. **دخول PC (`sro_client.exe` الرسمي) إلى نفس vSRO:**
   - الدخول بحساب تجريبي ثانٍ إلى نفس الـShard والوقوف عند نفس نقطة Spawn في Jangan.
   - *معيار النجاح:* كلا الحسابين متصلان بنفس `SR_GameServer.exe`.
3. **ظهور الشخصيتين في نفس المنطقة:**
   - إثبات أن الـBridge يحوّل حزم ظهور الكيانات (`spawn`) من vSRO إلى `state.delta` في JOBSRO والعكس (رؤية `AndroidHero` من شاشة `sro_client.exe` ورؤية `PCHero` من شاشة `JOBSRO`).
   - *معيار النجاح:* ظهور الاسم، الإحداثيات، والشكل الصحيح على الطرفين (توثيق باللقطات).
4. **مزامنة الحركة:**
   - تحريك `AndroidHero` بـJoystick في JOBSRO ← تحقق وصول `move.click` إلى `AgentServer` وبث حركة `SR_GameServer` إلى `sro_client.exe` (بفرق موقع `< 1.0 m`).
   - تحريك `PCHero` بالنقر في `sro_client.exe` ← تحقق تحديث موقع `PCHero` فورًا على شاشة JOBSRO.
   - *معيار النجاح:* حركة ناعمة بالاتجاهين دون teleport أو disconnect لمدة 3 دقائق متواصلة.
5. **تجربة قتال وحفظ البيانات:**
   - خروج الشخصيتين خارج بوابة Jangan الجنوبية → ضرب وحش (`Mangnyang`) من Android (حزمة هجوم/مهارة) ← التحقق من نزول HP الوحش في `sro_client.exe`، موت الوحش، منح `EXP`/`Gold`/Drop من `SR_GameServer` نفسه.
   - تسجيل الخروج والدخول مرة ثانية على كل من Android و`sro_client.exe` ← التأكد من حفظ `EXP`, `Gold`, `HP/MP`, `Pos`, وأي عنصر مُلتقط داخل `SRO_VT_SHARD` (`_Char`, `_Items`, `_Inventory`).
   - *معيار النجاح:* تطابق البيانات بعد relog على الطرفين دون تعديل يدوي في SQL من Node.js.

---

## 10. الخلاصة والقرار الموصى به

- **ما الموجود بالفعل ويمكن إعادة استخدامه فورًا؟**
  1. واجهة و3D ورسوميات **JOBSRO Godot 4.7.2** كاملة (`218` سكربتًا، `2` مشاهد، `16` شادرًا، حزمة `elsaidy_s6_base_imported.pck` المستوردة نظيفًا).
  2. ملفات السيرفر والقاعدة الرسمية **`VSRO_TestIn.rar` + `VSRO_Database.rar` + `VSRO_Client/`** (منطق vSRO 1.188 الأصلي كاملًا دون إعادة كتابته في Node.js!).
  3. **واجهة `adapter.mjs` / `routes_auth.js`** كأساس لطبقة الـREST API Adapter + بوابة `PROTO=10`.
- **هل أنصح بإعادة كتابة أنظمة اللعبة في Node.js؟**
  - **لا قبل اختبار مسار vSRO 1.188 PoC** إذا كان هدفك الأساسي هو تطابق vSRO 1.188 الحقيقي وتشغيل `sro_client.exe` جنبًا إلى جنب مع Android.
  - أما إذا قررت عدم توفير Windows Server VM، فالمسار العملي الوحيد حينها هو إبقاء Node.js (مع تصدير نفس مشروع Godot لـWindows كـJOBSRO PC).
- **أول خطوة تنفيذية مقترحة (بعد موافقتك):**
  - إنشاء **PoC معزول على Windows Server VM** وتشغيل `VSRO_TestIn` مع `VSRO_Database.rar` النظيفة، ثم بناء **Vertical Slice Bridge صغير** يغطي فقط: *(Login → CharSelect → Enter Jangan → See PC/Android → Move → Basic Attack → Relog)* لإثبات الجدوى عمليًا قبل ترجمة باقي الـopcodes.
