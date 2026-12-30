# التقرير النهائي — تحليل ومقارنة `JOBSRO.apk` بمشروع `hag.elsaidy.org`

## 1. ملخص تنفيذي سريع
تم تنفيذ جميع المراحل الست **بوضع القراءة/الفحص فقط** دون أي تعديل أو حذف أو إعادة تشغيل لأي خدمة أو حاوية Docker، ودون تشغيل الـAPK أو الاتصال بأي سيرفر لعبة خارجي.

- **موقع مشروع `hag.elsaidy.org` الفعلي:** `/opt/sro-mobile/app/` (`server/` + `client/` + `DATABASE/`)، ويُخدم عبر Nginx (`/etc/nginx/sites-available/hag.elsaidy.org`) -> PM2 `sro-mobile` (`PID 14792`, منفذ `3000`) -> SQL Server Docker `sro-mssql` (`127.0.0.1:1433`).
- **`JOBSRO.apk`:** لم يكن موجودًا على السيرفر، فتم تنزيله من رابط الإصدار الرسمي (`v1.3.0`) إلى `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk` (`37,619,286` بايت، SHA256: `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39`).
- **نجاح استعادة المصدر (`GDRE Tools v2.7.4` مع Godot `4.7.2.stable.jobsro_glesfix` / GDSC v101):**
  - استخراج APK كاملًا: **`753 / 753` (100%)**
  - استعادة سكربتات GDScript: **`218 / 218` (100%)** (تشمل السكربتات العشرة المطلوبة كلها قابلة للقراءة والفحص الكامل)
  - استعادة المشاهد (`.tscn`): **`2 / 2` (100%)**
  - تحويل الموارد المستوردة: **`231 / 231` (100%)** (`11` lossy بسبب ضغط ETC2 الأصلي، `0` فشل)
  - قراءة وفحص JSON: **`124 / 124` (100%)**
  - طريقة حساب النسبة: `recovered / total` لكل فئة (دون دمج الملفات الثنائية الخارجية غير المضمنة أصلًا في الـAPK).
  - ملفات بقيت ثنائية داخل `recovered_godot/`: `218` `.gdc` (نسخ أصلية محفوظة)، `2` `.scn`، `11` `.ctex`، `2` `.bin`.

## 2. أهم اكتشاف: العلاقة بين `JOBSRO.apk` و`hag.elsaidy.org`
- **السيرفر مختلف تمامًا:** `JOBSRO.apk` يتصل بـ`https://game.job-sro.com` (`0` إشارات إلى `elsaidy` أو `hag.elsaidy.org`).
- **لكن الأصل البرمجي مشترك ومثبت بنسبة قاطعة (`D:/FORUM-SHARE/`):**
  - **`27 / 27`** ملف changelog إنجليزي (`0001..0026*.en.md` + `index.json`) متطابقة **SHA256 بايت ببايت**.
  - **5 ملفات JSON** داخل الـAPK (`audio.json`, `alchemy_data.json`, `item_defs.json`, `shop_data.json`, `skill_tree/index.json`) تذكر حرفيًا اسم حزمة الويب **`index-DzRqDn3Z.js`** الموجودة في `/opt/sro-mobile/app/client/app/index-DzRqDn3Z.js`.
  - **`audio.json` و`pet_data.json`** يذكران المسار **`D:/FORUM-SHARE/`** مباشرة، كما بقيت المفاتيح التركية **`$kaynak`** و**`oneri`**.
  - **`3,256 / 3,256` (100%)** تطابق في معرّفات المهارات (`skills.json` ↔ `macro_skills.json`).
  - **`3,005 / 3,006` (99.97%)** تطابق في معرّفات العناصر (`items.json` ↔ `item_defs.json`).
  - **`159 / 194` (82.0%)** تطابق في رسائل WebSocket (`PROTO = 10`، تغليف `{t, d, q}`): `81/100` C2S (تشمل 3 عمليات `bank.*` ديناميكية)، `75/89` S2C، `3/5` SYS.

## 3. ماذا يملك `JOBSRO.apk` ولا يملكه `hag.elsaidy.org` (والعكس)
- **في JOBSRO فقط:** أنظمة القوافل والتجارة (`trade.buy/sell/deliver/pick/transport/walk/shop`, `caravan.*`)، نظام الـJob PvP (`job.*`)، السوق (`market.*`)، أحداث CTF/Battle Arena/Tower Defend/Guild Boss (`event.*`, `arena.*`, `guildboss.*`)، القنوات + Captcha + استعادة كلمة المرور عبر البريد، `friend.*`/`block.*`/`chest.*`/`rank.list`، `devil.*`/`hwan.*`/`avatar.bless`/`pvp.cape*`، وماكرو عميل ضخم (`macro.gd` = `6,421` سطرًا).
- **في `hag.elsaidy.org` فقط (أو غير مستخدم في APK):** البورصة الكاملة (`exch.place/cancel/stake/...`)، المزاد (`auction.op/list/mine`)، المهن/الجمع (`gather.*`, `profession.learn/scroll`, `stone.craft`, `carrier.op`)، `reverse_return_scroll`، `zone.ready`.

## 4. ملفات التقرير والمخرجات (جميعها داخل `/opt/JOBSRO_REVERSE_ENGINEERING/`)
- السكربت القابل لإعادة التشغيل: `extract_jobsro.sh`
- التقارير داخل `reports/`:
  1. `FINAL_REPORT_AR.md`
  2. `FINAL_REPORT_EN.md`
  3. `SERVER_PROJECT_ANALYSIS.md`
  4. `APK_ANALYSIS.md`
  5. `PROJECT_COMPARISON.md`
  6. `API_AND_NETWORK_ANALYSIS.md`
  7. `GAME_SYSTEMS_ANALYSIS.md`
  8. `FILES_INDEX.csv`
  9. `SCRIPTS_STATUS.csv`
  10. `RECOVERY_ERRORS.md`
  11. `SHA256SUMS.txt`

## 5. الخطوة التالية التي تحتاج قرارك
1. المساحة المتاحة على القرص حاليًا **`22G` (نسبة استخدام `90%`)** — أخبرني إذا كنت ترغب في تنظيف أو الإبقاء على `/opt/JOBSRO_REVERSE_ENGINEERING/`.
2. لا يُنصح بنسخ كود مُفكّك من تطبيق طرف ثالث إلى مشروعك العام؛ لكن بما أن **سيرفر `hag.elsaidy.org` يعمل بالفعل بنفس بروتوكول `PROTO = 10` (`{t, d, q}`)**، يمكنك أن تطلب تصميم خطة ميزات أصلية (مثل `channels` أو `friend`/`block` أو `market`) داخل سيرفرك `/opt/sro-mobile/app/` وعميلك Unity `/opt/sro-mobile/unity-app/`.
3. تذكير: `JOBSRO.apk` لا يحتوي على أصول الـ3D والخرائط والصوت (تُحمّل من `game.job-sro.com`) ولم يتم تنزيل أي حزم خارجية التزامًا بقواعد الأمان.
