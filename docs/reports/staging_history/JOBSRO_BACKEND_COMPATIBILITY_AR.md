# المرحلة 5: توافق `JOBSRO` مع الـBackend الحالي (`server.js`)

> **المرجع المقاس:** `/opt/JOBSRO_REVERSE_ENGINEERING/reports/WEBSOCKET_PROTOCOL_MATRIX.csv` (`338` صفًا) + فحص حي قراءة فقط (`GET`) على `127.0.0.1:3000` + اختبارات Staging (`adapter.mjs` ↔ `mock_sro_upstream.mjs`).

## 1. ملخص الأرقام
- **بروتوكول `protocol.js` (`PROTO = 10`, `{t, d, q}` + `batch`):**
  - **C2S (`16..126`):** **`81 / 100` (81.0%)** متطابق (منها 3 أوامر `bank.*` ديناميكية في `storage_window.gd`).
  - **S2C (`128..216`):** **`75 / 89` (84.3%)** متطابق.
  - **SYS (`240..244`):** **`3 / 5` (60.0%)** متطابق.
  - **الإجمالي:** **`159 / 194` (82.0%)** + **`3` نواة (`auth`, `ping`, `batch`)** + **`1` امتداد متطابق (`pvp.cape`)** = **`163` رسالة متوافقة بالاسم**.
- **البيانات:** **`3,256 / 3,256` (100%)** مهارات · **`3,005 / 3,006` (99.97%)** عناصر · **`27 / 27` (100%)** ملفات changelog.

## 2. الفجوات التفصيلية (REST + WS + حقول Payload)

### أ) المصادقة والجلسات والقنوات (REST)
| المسار | السيرفر الحي (`:3000`) | JOBSRO | الحل في `adapter.mjs` |
|---|---|---|---|
| `GET /api/v1/public/health` | `404` | مطلوب لفحص الاتصال | **جاهز في Adapter** (`200 {ok, status, proto:10}`) |
| `GET /api/v1/channels` | `404` | يطلب `{kanallar, oneri, partyChannel}` | **جاهز في Adapter** (قناة `1` افتراضيًا) |
| `GET /api/v1/public/mall` | غير موجود | تحديث كتالوج المول | fallback موجود في `mall_catalog.json`؛ يُضاف لاحقًا |
| `GET /api/v1/auth/captcha`, `POST /forgot/email`, `/password/request` | غير موجود | أوضاع forgot/captcha | غير مانعة للدخول العادي بالاسم/كلمة المرور أو أسئلة الأمان |
| `POST /api/v1/client/crash` | غير موجود | تشخيص أعطال | تجاهل آمن بـ`200` في Adapter |
| `POST /api/v1/characters/:id/enter` | يعيد `{wsUrl, ticket}` | يرسل `{"build":...}` ويتوقع `{wsUrl, ticket}` | **جاهز في Adapter** (يعيد كتابة `wsUrl` ليمر عبر `:3010`) |

### ب) دخول العالم واللعب الأساسي (WS)
| الفجوة | التفاصيل الدقيقة | المعالجة المقترحة |
|---|---|---|
| **`world.ready` / `world.activate`** | السيرفر يعتمد `girisAkisi()` ولا يملك `world.ready`/`world.activate`؛ بينما `main.gd:664,895-903` ينتظر `world.activate` | **جاهز في Adapter** (`world.ready` → ack + `world.activate` + `zone.ready` لتحديث `env.clock`) |
| **`cast.start.d.q`** | مخطط `data/schemas.json` يضع `q` داخل `d.q` لا في الجذر | متطابق مع السيرفر؛ اختُبر في Staging (`10/10 PASS`) |
| **`client.diag`, `settings.save`** | يرسلها العميل دون وجودها في `server.js` | **جاهز في Adapter** (تجاهل آمن بدون كسر الجلسة) |
| **`pvp.cape.*`** | السيرفر (`sistem_pvp.js`) يستخدم `pvp.cape` / `pvp.capeUpdate`؛ JOBSRO يستخدم `pvp.cape.{on,off,state,revive}` | طبقة ترجمة صغيرة داخل Adapter (المرحلة 2) |
| **`inv.autostack/drop/loadout/sell`, `alchemy.rates`, `loadout.*`** | غير موجودة في `sistem_envanter.js` | إضافة لاحقة في Staging/Server (أولوية P1–P2) |
| **`guild.applications`, `party.assist/resync/buffs/delta/inviteExpired`** | غير موجودة في `sistem_lonca.js` / `sistem_parti.js` | أولوية P2 |
| **`buff.ended`, `skill.timing`, `autowalk.*`, `trace.*`, `view.players`, `teleport.points`, `world.logout.cancel`** | غير موجودة في السيرفر | أولوية P1–P2 (غير مانعة للدخول والقتال) |

### ج) الأنظمة الغائبة كليًا عن Backend الحالي (تحتاج وحدات + جداول SQL جديدة لاحقًا)
- **Friends / Block (`7`):** `friend.*` (4), `block.*` (3) — **أخف وأعلى قيمة**.
- **Market (`10`):** `market.*` (بدل `sistem_borsa.js` المختلف تمامًا).
- **Job System + Caravan Trade (`31+`):** `job.*`, `trade.{buy,sell,deliver,pick,drop,transport,walk,shop,...}`, `caravan.*`, `cargo.unload`, `thief.deliver`, `cos.cargo`.
- **Events & Arenas (`31+`):** `event.*`, `arena.*`, `guildboss.*`, `styria.*`, `tdefend.*`, `solo.*`, `zealot.*`, `unique.{damage,status,goActivity}`.
- **Hwan / Devil / Chest / Bless / Silk Redeem:** `hwan.*`, `devil.*`, `chest.*`, `avatar.bless*`, `silk.redeem`, `giftsilk.balance`, `gold.redeemed`.

### د) رسائل في السيرفر غير مستخدمة في `JOBSRO` (`35` رسالة `SERVER_ONLY`)
`exch.*` (12)، `auction.*` (3)، `gather.*` (5)، `profession.*` (2)، `carrier.*` (2)، `stone.craft(ed)` (2)، `item.spscroll`, `item.expand`, `bank.withdrawGold/moveItem`, `fx.returnStart/petAppear`, `progress.gainFx`, `unique.timers`, `zone.ready`. *(تبقى كما هي دون حذف للحفاظ على عميل الويب وUnity!)*

## 3. توصية معمارية الـAdapter
الاحتفاظ بـ**`/opt/JOBSRO_STAGING/adapter/adapter.mjs`** كـSidecar معزول على `:3010` (لا يمسّ `server.js`) مع إضافة: (1) تمرير trusted IP headers لاحترام Rate Limit (`429`) لكل لاعب على حدة، (2) مصفوفة ترجمة اختيارية لـ`pvp.cape*`, و(3) تسجيل منظم لأي `APK_ONLY` غير معالَجة أثناء أول اختبار Android حقيقي.
