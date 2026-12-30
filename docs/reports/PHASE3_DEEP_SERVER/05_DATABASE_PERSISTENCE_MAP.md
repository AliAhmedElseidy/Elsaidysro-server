# 05 — خريطة قواعد البيانات والـPersistence (`Database & Persistence Map`)

> **الجدول الكامل بصيغة CSV (`27` نطاق بيانات):** [database_persistence_matrix.csv](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE3_DEEP_SERVER/database_persistence_matrix.csv).  
> **الوضع:** تحليل ساكن `100%` — **صفر تنفيذ SQL** على قواعد الإنتاج أو استعادة `.bak`.

---

## 1. الإصدار والحدود الحرجة لـSQL Server (`CONFIRMED`)
- **الإصدار (من `errorlog` في `sro-mssql`):** `Microsoft SQL Server 2022 (RTM-CU28-GDR) (KB5133578) - 16.0.4335.5 (X64) Express Edition` على Linux.
- **حد Express الحرج:** **`10 GB` كحد أقصى لكل ملف بيانات قاعدة بيانات** (مقارنةً بملف `.bak` المضغوط!).
- **ملاحظة حجم البيانات (لا يُستنتج من `.bak` وحده!):**
  - `SRO_VT_ACCOUNT.bak` (`14M`) → الملفات الفعلية على الإنتاج حاليًا: **`199M` `.mdf` + `101M` `.ldf` = `300M`**.
  - `SRO_VT_SHARD.bak` (`71M`) → الملفات الفعلية على الإنتاج حاليًا: **`304M` `.mdf` + `201M` `.ldf` = `505M`**.
  - `SRO_WEB_GAME` → **`8M` `.mdf` + `8M` `.ldf` = `16M`**.
  - الإجمالي في `/var/opt/mssql/data/` = **`893M`** (مع قواعد النظام). المتاح على القرص `/` هو **`13G` فقط (`94%`)** — أي Restore مستقبلي لنسخة Staging يضيف **`~850 MB–1.0 GB`** (مناسب حاليًا بشرط `RECOVERY SIMPLE`، لكن يجب مراقبة القرص وتجنب نمو `.ldf`!).
- **تحذير `SURUM-UYARISI.txt`:** نسخة `03_SRO_WEB_GAME.bak` من **SQL Server 2025 (`17.x`)** وترفضها SQL 2022؛ البديل المعتمد هو `QUERY/01..06*.sql`.

---

## 2. ربط الجداول بالأنظمة (ملخص من المسح الفعلي لـ`server/*.js` و`01..06*.sql`)

| المجال | الجداول الفعلية | قاعدة البيانات | الإجراءات المخزنة (`.execute`) |
|---|---|---|---|
| **الحسابات والمصادقة** | `TB_User`, `WebAuth`, `WebSecurity`, `WebSecurityQuestion`, `WebSession`, `WebLoginLog` | `ACCOUNT` + `WEB` | `WebRegisterAccount`, `WebGetAuth`, `WebCreateSession`, `WebResolveSession`, `WebDropSession`, `WebGetSecurityQuestion/Answer`, `WebResetPassword`, `WebMigrateAuth` |
| **الشخصيات والمنطقة** | `_Char`, `_User`, `_AccountJID`, `WebCharStyle`, `WebCharZone`, `WebCharUi`, `WebCharCarrier` | `SHARD` + `WEB` | `WebCreateCharacter`, `WebListCharacters`, `WebDeleteCharacter` (`_DeleteCharPermanently_NoTX`), `WebSaveCharPos`, `WebSaveCharUi` |
| **المخزون والتجهيز** | `_Items`, `_Inventory` (`0..239`), `_InventoryForAvatar` *(غير مستخدم للأفاتار)*, `WebCharInventory` (`227+` + أفاتار), `WebCharInventoryEk` (`maxDur`/`rolls`) | `SHARD` + `WEB` | معاملات SQL مباشرة (`sql.Transaction`) في `kalicilik.js` |
| **المهارات والماستري** | `_CharSkill`, `_CharSkillMastery`, `_RefSkill` | `SHARD` | استعلامات مباشرة في `sistem_stat-ustalik.js` |
| **المهام** | `_CharQuest` (**`QuestID` = FNV-1a hash! غير متوافق مع vSRO الأصلي!**) | `SHARD` | كتابة دورية كل `15s` + `cikis()` في `sistem_gorev.js` |
| **المخزن (Bank)** | `_Chest`, `WebBank`, `WebBankInfo` | `SHARD` + `WEB` | `sistem_banka-depo.js` |
| **النقابات** | `WebGuild`, `WebGuildMember`, `WebGuildApplication`, `WebGuildChest`, `WebGuildLog`, `WebGuildPenalty` *(يتجاهل `_Guild*`)* | `WEB` | `10` procs (`WebLoadGuilds`, `WebSaveGuild*`, `WebDeleteGuild*`, ...) |
| **الفريق والمطابقة** | RAM للفريق النشط + `WebPartyMatch`, `WebPartyMatchApplication` | `RAM` + `WEB` | `sistem_parti.js` |
| **المهن / الحيوانات / العلامات** | `WebCharProfession`, `WebCharPet`, `WebCharGrowthPet`, `WebCharMarks` | `WEB` | `WebGetCharProfessions`, `WebSaveCharProfession`, إلخ |
| **الاقتصاد والزعماء والإدارة** | `WebWallet`, `WebExchangeOrder`, `WebExchangeTrade`, `WebStake`, `WebPremium`, `WebAuction`, `WebAuctionBid`, `WebUniqueKill`, `WebGmLog`, `WebBugReport`, `WebFeatureRequest` | `WEB` | `WebGetWallet`, `WebPlaceOrder`, `WebCancelOrder`, `WebCreateStake`, `WebClaimStake`, `WebSetPremium`, `WebLogGmAction`, `WebAddBugReport`, `WebAddFeatureRequest` |
| **بيانات ثابتة (غير DB)** | `data/*.json` (`items`, `skills`, `itemstats`, `mobs`, `spawns`, `drops`, `npcshops`, `quests`, `uniques`, ...) | القرص المحلي | قراءة عند الإقلاع (`server.js`) |
| **غير محفوظ (RAM فقط)** | `resumeJetonlari`, `tickets`, `ch.dead`, `activeDuels`, `pvpCape`, البفات النشطة، الدردشة، الفريق النشط | RAM | **تضيع كلها عند إعادة التشغيل** |

---

## 3. تدقيق سلامة الـPersistence (المخاطر الفعلية المثبتة بالكود)

| البند | الواقع المثبت | الخطورة | التصنيف |
|---|---|---|---|
| **Transaction Boundaries** | داخل `kalicilik.js:85-94, 914-950`: كل قاعدة لها `sql.Transaction` مستقل (**بلا MSDTC**). ترتيب الكتابة: `SHARD` ثم `WEB` (fallback لـ`WEB` إذا فشل `SHARD`). | **متوسطة** (احتمال split-brain عند موت العملية بين الـcommits) | `CONFIRMED` |
| **فترة الحفظ** | `setInterval(..., 100ms)` (`server.js:3475-3508`) تفحص `ilerlemeImzasi(ch)` — لا تكتب إلا عند التغيير؛ `sistem_gorev.js` يكتب كل `15s` + `cikis()`. | جيدة من حيث الأداء | `CONFIRMED` |
| **Lost Updates (`ilerlemeImzasi`)** | `server.js:3469-3473` تتجاهل **`ch.y`, `ch.zone`, `ch.dead`, `ch.pvpCape`, البفات**. | **متوسطة** (تغيير `zone` أو `y` أو `dead` بلا تغيير `x/z/hp` لا يُحفظ دوريًا!) | `CONFIRMED` |
| **Bug حفظ الموت (`ch.hp === 0`)** | `routes_auth.js:1080` تقصّ `HP` بالحد الأدنى **`1`** (`kirp(ch.hp ?? 1, 1, 2147483647)`) ولا تحفظ `ch.dead`! | **عالية** (الشخصية الميتة تعود حية بـ`HP=1` بعد restart/relogin) | `CONFIRMED` |
| **Race Condition عند الإغلاق** | `server.js:3403-3407`: `konumuKaydet(ws)` يُستدعى **بلا `await` وبلا فحص `KAYIT_UCUSTA`** ثم تُمسح المفاتيح مباشرةً! إذا تزامن autosave قديم مع `close` أو reconnect سريع، قد يكتب `UPDATE` الأقدم فوق الأحدث! | **عالية** (خطر rollback أو تداخل بيانات) | `CONFIRMED` |
| **Duplicate Writes** | `KAYIT_UCUSTA` يمنع التداخل داخل نبضة الـ`100ms` فقط، ولا يحمي مسار الإغلاق (`ws.on('close')`). | متوسطة | `CONFIRMED` |
| **Crash Recovery** | لا يوجد write-ahead journal في Node؛ أي تغييرات لم تُكتب خلال آخر `100ms` (أو أثناء فشل SQL أو `15s` للمهام قبل `cikis()`) تُفقد عند crash مفاجئ. | متوسطة | `CONFIRMED` |
| **Resume بعد Restart** | `resumeJetonlari` في RAM (`15s`)؛ بعد restart يرجع `ERR_AUTH`/`4001` ويضطر العميل لتجديد `sessionToken` (`WebSession`). | متوقعة/مقبولة مع fallback | `CONFIRMED` |
| **`07_bakim_CleanDB.sql`** | تتضمن أسماء إنتاج ثابتة (`[SRO_VT_ACCOUNT]`, `[SRO_VT_SHARD]`, `[SRO_VT_LOG]`) وتنفذ `TRUNCATE TABLE` عند `EXEC`. | **كارثية لو نُفّذت خطأً** | `CONFIRMED` |
