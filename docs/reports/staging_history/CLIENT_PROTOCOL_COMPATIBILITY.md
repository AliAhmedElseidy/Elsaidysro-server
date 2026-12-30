# توافق بروتوكول Unity Client مع السيرفر الحالي وطبقة `adapter.mjs`

> **نطاق الفحص:** قراءة فقط (Read-Only) داخل `/opt/sro-mobile/unity-app/Assets/Scripts/` (`27` ملف C#، `28,192` سطرًا) ومقارنتها مع `/opt/sro-mobile/app/server/protocol.js` (`194` رسالة)، `/opt/sro-mobile/app/server/sistem_pvp.js`، و`/opt/JOBSRO_STAGING/adapter/adapter.mjs` + نتائج `JOBSRO_REVERSE_ENGINEERING`.

## 1. ملخص التغطية الكمي

| البُعد | السيرفر الحالي (`protocol.js`) | Unity Client (`elsaidy-sro-unity`) | مرجع `JOBSRO.apk` (للمقارنة فقط) |
|---|---:|---:|---:|
| **عنوان الاتصال** | `https://hag.elsaidy.org` (`ws://127.0.0.1:3000/ws`) | **`https://hag.elsaidy.org` (`wss://hag.elsaidy.org/ws`)** — مطابق 100% | `https://game.job-sro.com` (مقفل بـ`P163_HOSTS`) |
| **إصدار البروتوكول** | `proto: 10` (`{t, d, q}` JSON) | **`ProtoVersion = 10`** (`NativeWebSocket` + `batch`) | `PROTO: = 10` (`{t, d, q}` + `batch`) |
| **مسارات REST** | `12` أساسية (دون `/admin`) | **`10`** (`login`, `logout`, `me`, `register`, `session`, `characters` + `enter`, `security-questions`, `server-info`, `status`) | `19` (`+captcha`, `channels`, `health`, `mall`, ...) |
| **WS C2S (`16..126`)** | `100` | **`74 / 100` (74.0%)** | `81 / 100` (81.0%) |
| **WS S2C (`128..216`)** | `89` | **`57 / 89` (64.0%)** | `75 / 89` (84.3%) |
| **WS SYS (`240..244`)** | `5` | **`2 / 5` (40.0%)** | `3 / 5` (60.0%) |
| **إجمالي `protocol.js`** | `194` | **`133 / 194` (68.6%)** | `159 / 194` (82.0%) |
| **امتدادات Run #42 (`sistem_pvp.js`)** | `pvp.cape`, `pvp.capeUpdate`, `pvp.attack`, `duel.*` | **متصل بالكامل (`YES`)** | غير متطابق في الأسماء (`pvp.cape.on/off`) |

## 2. توافق Unity مع `adapter.mjs`
- **هل يحتاج Unity إلى `adapter.mjs` ليعمل مع `hag.elsaidy.org`؟** **لا.**
  - Unity متصل أصلًا مباشرةً بـ`hag.elsaidy.org` ويستخدم `batch` و`ticket` و`resumeToken` و`proto: 10` وأسماء أحداث `sistem_pvp.js` الأصلية.
  - لا يطلب `/api/v1/channels` ولا `/api/v1/public/health` ولا `world.ready`/`world.activate`.
- **أين يفيدنا `adapter.mjs` ونتائج `JOBSRO`؟**
  - كـ**مرجع تقني نظيف** فقط لاستكمال الرسائل الناقصة في Unity (مثل `macro.save`, `autopotion.save`, `hotbar.save`, `env.clock`, `cast.start`/`ok`/`cancel`, `vitals.update`, `progress.update`/`levelUp`, `world.logout`, `inv.split`/`destroy`, `item.repair`).

## 3. الرسائل الناقصة في Unity Client (مرتّبة بالأولوية)

### أولوية قصوى (P1 — مزامنة لعب كاملة مع السيرفر)
- **المزامنة والحالة:** `cast.start` (138), `cast.ok` (139), `cast.cancel` (196), `cast.queued` (200), `vitals.update` (150), `progress.update` (144), `progress.levelUp` (145), `statuses.update` (199), `appearance.update` (151), `entity.pickup` (155), `combat.monsterAction` (197), `env.clock` (205).
- **حفظ الماكرو والأشرطة على السيرفر:** `macro.save` (24), `autopotion.save` (30), `hotbar.save` (31), `world.logout` (87). *(مهم جدًا: حاليًا هذه الإعدادات غير مربوطة بالخادم عبر WS في Unity!)*
- **المخزون والإصلاح:** `item.repair` (54), `item.repairHammer` (42), `item.reset` (94), `inv.split` (43), `inv.destroy` (47).
- **REST ناقص:** `POST /api/v1/auth/forgot/question`, `POST /api/v1/auth/forgot/reset`, `POST /api/v1/bug-reports`, `POST /api/v1/feature-requests`.

### أولوية متوسطة (P2 — جودة الحياة والاجتماعي والاقتصاد)
- `entity.guild` (172), `entity.premium` (190), `premium.buy` (120), `premium.update` (189), `fx.itemUsed` (187), `fx.levelUp` (188), `fx.petAppear` (198), `taction.marks` (215), `auto.windup` (216).
- **أنظمة غير موجودة بعد لا في السيرفر ولا في Unity (من مرجع JOBSRO):** `friend.*`, `block.*`, `market.*`, `job.*`, `caravan.*`, `event.*`/`arena.*`/`guildboss.*`, `hwan.*`, `devil.*`.

### أولوية منخفضة (P3 — أنظمة ثانوية في السيرفر فقط)
- `exch.*` (12 رسالة بورصة)، `auction.*` (4 رسائل مزاد)، `gather.*`/`profession.*`/`stone.craft`/`carrier.op` (10 رسائل)، `item.spscroll`, `item.expand`, `progress.gainFx`.
