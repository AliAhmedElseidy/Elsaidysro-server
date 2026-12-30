# 05 — تحليل المطابقة مع vSRO 1.188 وقواعد البيانات الحالية (`READ-ONLY`)

## 1. جدول المطابقة بين أنظمة JOBSRO وقاعدة/سيرفر vSRO 1.188

| نظام JOBSRO | جداول vSRO 1.188 (`SRO_VT_*`) | ما يفعله Node.js الحالي | مدى قابلية التطابق المباشر مع `SR_GameServer.exe` |
|---|---|---|---|
| **الحسابات** | `SRO_VT_ACCOUNT.dbo.TB_User` | `db.js:103-114` يكتب `scrypt` مقصوصًا بدل `MD5` | **متوافق بعد إصلاح سطر واحد** (`md5vsro(password)` في `TB_User.password`) |
| **الشخصيات** | `SRO_VT_SHARD.dbo._Char`, `_User` | `db.js:236-276`, `routes_auth.js:1086` | **متوافق جزئيًا** (مع الانتباه لإحداثيات `LatestRegion/PosX/Y/Z` وعدم الكتابة أثناء عمل `SR_GameServer`) |
| **المخزون والتجهيز** | `_Items`, `_Inventory`, `_InventoryForAvatar` | `kalicilik.js`: **`MagParam = (val << 32) \| optId`**, **`InventorySize = 397`**, أفاتار + خانات `227..383` في `WebCharInventory` | **غير متوافق مباشرة** (يتطلب تحويل `MagParam` لترميز Joymax وخفض `InventorySize <= 109`) |
| **المهارات والماستري** | `_CharSkill`, `_CharSkillMastery` | `sistem_stat-ustalik.js:348-349,471-599` يكتب مباشرًا فيهما | **متوافق مبدئيًا** (تحقق من `SkillID`/`MasteryID`) |
| **المهام (`81` مهمة)** | `_CharQuest` + `Script/VIETNAM/Quest.sct` | `sistem_gorev.js:53,123` يحول النص بـ**FNV-1a 32-bit** إلى `QuestID` | **غير متوافق** (مطلوب مطابقة `_RefQuest.ID` الحقيقية) |
| **النقابة** | `_Guild`, `_GuildMember`, `_GuildChest` | `sistem_lonca.js:136-139` **يتجاهلها** ويستخدم `WebGuild*` | **منفصل كليًا** |
| **المخزن/البنك** | `_Chest` | `sistem_banka-depo.js` يخلط `_Chest` و`WebBank*` | **جزئي** |
| **الحفلة / التجارة / المتاجر / الدردشة** | الذاكرة الحية في `AgentServer`/`SR_GameServer` | Node.js RAM | يتطلب **ترجمة opcodes لحظية عبر TCP** |
| **القواعد النظامية المطلوبة لـvSRO** | `SRO_CERTIFICATION`, `SRO_VT_LOG`, `SRO_VT_ACCOUNT._Shard` | **مفقودة في `sro-mssql` الحي** (`_Shard = 0`) | متوفرة فقط كنسخ نظيفة داخل `VSRO_Database.rar` |

## 2. هل بناء Adapter/Gateway لـvSRO 1.188 واقعي تقنيًا؟

**واقعي تقنيًا (نعم، ممكن هندسيًا)، لكنه مُكلِف جدًا للنسخة الأولى مقارنةً بالبديل:**

### ما الذي يحتاج ترجمة فعليًا في بوابة `WSS JSON PROTO=10 ↔ vSRO TCP Binary`؟
1. **طبقة النقل والتشفير:** محاكاة كاملة لعميل Joymax TCP (`SecurityMode` handshake + `CBlowFish` + count/CRC + إعادة توجيه `GatewayServer:15779` → `AgentServer:15884`) لكل لاعب متصل (`1` اتصال TCP لكل WebSocket).
2. **المصادقة والشخصيات:** `POST /auth/login` + `GET /characters` + `POST /characters/:id/enter` + `hello/auth/auth.ok` ↔ opcodes تسجيل الدخول، التحقق من الإصدار، Captcha، واختيار/إنشاء الشخصية.
3. **العالم والحركة والكيانات (`~20` رسالة):** `zone.init`, `state.delta`, `move.click/stop`, `entity.move/stop/teleport/hp`, تحويل `(RegionID, PosX/Y/Z)` ↔ `(x, z, y)`.
4. **القتال والمهارات (`~25` رسالة):** `target.*`, `combat.*`, `skill.cast/learn`, `cast.*`, `skill.fire`, `buffs.update`, `mastery.raise`, `stats.allocate`, `revive.*` + جدول ربط **`3,256` مهارة (`groupId` ↔ `RefSkillID`)**.
5. **المخزون والكيمياء والتخزين (`~20` رسالة):** `inv.*`, `loot.pickup`, `item.*`, `stone.*`, `bank.*` + جدول ربط **`3,069` عنصر (`itemId` ↔ `RefObjID`)** وتوافق `MagParam`/`InventorySize`.
6. **الأنظمة الاجتماعية (`~45` رسالة):** `chat.*`, `party.*`, `guild.*`, `trade.*`, `stall.*`, `quest.*`, `teleport.*`, `pet.*`, `gpet.*`, `mount.*`.
7. **أنظمة `APK_ONLY` (`140` رسالة):** العديد منها (`market.*`, `chest.*`, `arena_score_8`, `styria.*`, `tdefend.*`, `client.diag`, `settings.save`) **غير موجود أصلًا في vSRO 1.188**، ولن تعمل عبر الـAdapter إلا بتعطيلها أو برمجتها كخدمات جانبية منفصلة.
8. **شرط البنية التحتية:** ملفات `VSRO_TestIn.rar` هي **Win32 Windows PE فقط** وتتطلب **Windows Server VM معزولة + ODBC 32-bit DSN**؛ ولا يمكن تشغيلها على VPS Linux الإنتاجي الحالي (`13G` فقط متاحة!).

> **خلاصة القسم:** بناء vSRO Gateway يُكسبك منطق vSRO الأصلي الكامل (وكروس بلاي مع `sro_client.exe`)، لكنه **لا يوفر عليك** بناء طبقة بروتوكول/مزامنة معقدة (أصعب من إكمال فجوات Node.js القائمة فعلًا!) ويدخلك في صيانة VM Windows إضافية.
