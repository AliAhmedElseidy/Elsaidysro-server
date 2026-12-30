# VSRO_DATABASE_COMPATIBILITY — تحليل توافق قاعدة بيانات `vSRO 1.188` مع `SQL Server` و`Node.js`

> **الوضع:** تحليل ساكن `100%` — صفر تنفيذ SQL أو تعديل على الإنتاج.

---

## 1. بيئة SQL Server الفعلية (`CONFIRMED`)
- **الإصدار:** `Microsoft SQL Server 2022 (RTM-CU28-GDR) (KB5133578) - 16.0.4335.5 (X64) Express Edition` على Linux (`sro-mssql`).
- **الحد:** **`10 GB`/قاعدة بيانات** (Express).
- **القواعد الحيّة الموجودة حاليًا (`/var/opt/mssql/data/` = `893M`):**
  - `SRO_VT_ACCOUNT` (`199M` mdf + `101M` ldf = `300M`) — من `backups/SRO_VT_ACCOUNT.bak` (`14M`).
  - `SRO_VT_SHARD` (`304M` mdf + `201M` ldf = `505M`) — من `backups/SRO_VT_SHARD.bak` (`71M`).
  - `SRO_WEB_GAME` (`8M` mdf + `8M` ldf = `16M`) — من `QUERY/01..06*.sql`.
- **القواعد الناقصة لمحرك vSRO الأصلي (`SR_GameServer.exe`):** `SRO_CERTIFICATION` و`SRO_VT_LOG` غير موجودتين، وجدول `_Shard` فارغ (`0` صفوف — حسب `PHASE2_GAMEPLAY/05_VSRO_MAPPING_ANALYSIS.md`).

---

## 2. مصفوفة التوافق: `vSRO 1.188 DB` ↔ `Node.js Backend` ↔ `JOBSRO Godot Client`

| النطاق | جدول/إجراء `vSRO 1.188` | ما يفعله `Node.js` (`sro-mobile`) | مدى التوافق مع `vSRO` الأصلي | مدى التوافق مع `JOBSRO Godot` | ملاحظة فنية حرجة |
|---|---|---|---|---|---|
| **الحسابات** | `TB_User` (`MD5`, `sec_primary=3/1`) | `routes_auth.js:540` → `WebRegisterAccount` يكتب **`md5vsro`** + `sec_primary=3`؛ و`WebAuth` يخزّن `scrypt`. | **متوافق حيًا** *(باستثناء **`Db.register()` الميتة** في `db.js:101-134` التي تكتب `scrypt` و`questionId→sec_primary`!)* | متوافق بعد `adapter`/دمج `health` | تحقَّق من وجود عمود `Play123Time` في `TB_User` قبل تشغيل `05_yordamlar.sql` في Staging! |
| **الشخصيات والموضع** | `_Char`, `_User`, `_AccountJID` | `WebCreateCharacter`, `WebListCharacters`, `WebDeleteCharacter`, `saveCharProgress` (`_Char.InventorySize=397`) | **جزئي** — `InventorySize=397` يتجاوز `255` (`TINYINT`!)؛ `ch.dead` لا يُحفظ (`HP` مقصوص إلى `>=1` بـ`routes_auth.js:1080`) | متوافق | `06_shard_parite.sql` يعالج خطأ `@charid` (`Turkish_CI_AS`) داخل `_DeleteCharPermanently_NoTX`. |
| **المخزون والعتاد** | `_Items`, `_Inventory` (`0..239`), `_InventoryForAvatar` | تخزين هجين في `kalicilik.js`: **`MagParam = (val << 32) \| optId`**، وخانات `227+` والأفاتار في `WebCharInventory` | **غير متوافق مباشرة** لـ`MagParam` والأفاتار و`>109` | متوافق للأساسي (`+64` عنصرًا ناقصة بـ`items.json`) | لا كتابة مزدوجة مع `SR_GameServer.exe` دون توحيد ترميز `MagParam`. |
| **المهارات والماستري** | `_CharSkill`, `_CharSkillMastery`, `_RefSkill` | يكتب مباشرة في `_CharSkill`/`_CharSkillMastery`؛ بيانات المهارات من `data/skills.json` (`3,256` مهارة) | **متوافق مبدئيًا** (`INFERRED` — يلزم تدقيق معرفات `SkillID`) | متوافق (`3,256/3,256`) | `vSRO` يضم `29,327` صف مهارة (شاملةً مستويات المهارات والوحوش). |
| **المهام (`Quests`)** | `_CharQuest` (`_RefQuest.ID`) | `sistem_gorev.js` يخزن **FNV-1a 32-bit hash** داخل `_CharQuest.QuestID` (`81` مهمة) | **غير متوافق (`CONFIRMED`)** | متوافق مع Node فقط | يلزم جدول ربط مع `questdata.txt` (`712` صفًا) لو أردت توافقًا مع vSRO. |
| **النقابات (`Guilds`)** | `_Guild`, `_GuildMember`, `_GuildChest` | `sistem_lonca.js` يتجاهلها ويستخدم `WebGuild*` (`6` جداول + `10` procs) | **منفصل كليًا (`CONFIRMED`)** | متوافق الأساسي | `WebGuild` يدعم `plus/dur/variance/blues/rolls` التي لا يتسع لها `_GuildChest`. |
| **المخزن (`Storage`)** | `_Chest` | يخلط `_Chest` + `WebBank`/`WebBankInfo` | **جزئي** | متوافق | مقبول في Node.js وحده. |
| **بيانات المرجع (`RefData`)** | `_RefObjCommon`, `_RefObjItem`, `_RefSkill`, `_RefMagicOpt`, `_RefDrop*`, `_RefDummySlot` | `server.js` يقرأ معظم منطق اللعب من `data/*.json` ويستخدم `_RefObjCommon`/`_RefDummySlot`/`_RefMagicOpt` في `kalicilik.js` و`routes_auth.js` | **هجين** (`itemmap-tam.json` يربط `2,860/2,860` عنصر بـ`_RefObjCommon.ID`) | `JOBSRO` يحمل `3,069` عنصرًا | يمكن توليد JSONs محدثة من `RefData` في SQL + `textdata/` دون استبدال Node. |
| **أنظمة vSRO الإضافية** | `siegefortress*`, `gacha*` (Magic Pop), `academy`, `consignment` | غير منفذة في `Node` | **0%** | غير موجود بـ`v1.3.0` | **تحتاج قرار تصميم قبل بنائها في Node.** |

---

## 3. الخلاصة المعمارية لقواعد البيانات
- **`SRO_VT_ACCOUNT` و`SRO_VT_SHARD` ضروريتان** لدعم `Node.js` (`01..06*.sql` تعتمدان عليهما)، لكن **المعمارية الهجينة (`SHARD` + `WEB`) غير مصمّمة لتشغيل `SR_GameServer.exe` بالتوازي مع `Node.js`**.
- **الخطر الأكبر عند الإقلاع:** عدم تنفيذ `07_bakim_CleanDB.sql` على أي قاعدة، وتأكيد وجود عمود `Play123Time` قبل `05_yordamlar.sql`، واستخدام `SRO_STG_*` معزولة وحساب منخفض الصلاحية.
