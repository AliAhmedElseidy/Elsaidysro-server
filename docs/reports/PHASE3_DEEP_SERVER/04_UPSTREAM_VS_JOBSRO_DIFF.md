# 04 — مقارنة `son-server` (Upstream) مع تعديلات Elsaidy ومع `JOBSRO` المغلق

> **القاعدة الصارمة:** لا ننسِب أي تعديل محلي في `/opt/sro-mobile/app/server/` إلى `JOBSRO` دون دليل مباشر. الفروق الموحّدة الكاملة محفوظة في [PHASE2E/.../diffs/](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2E_UPSTREAM_STAGING/diffs/).

---

## 1. تحليل الملفات الـ`9` المعدّلة في فرع Elsaidy مقابل Upstream (`FORUM-SHARE`)

| # | الملف | السلوك الأصلي (Upstream) | السلوك المعدّل (Elsaidy) | السبب التقني الظاهر | أثره على اللعب | أثر التوافق | قابل للإثبات من سلوك JOBSRO العام؟ | هل يحتاجه Elsaidy؟ |
|---:|---|---|---|---|---|---|---|---|
| 1 | `server.js` (`+69/-12`) | دون `sistem_pvp.js`؛ `name:'SON'`؛ لا يمرر `r.headers`؛ خطأ `startsWith(CLIENT)` | يربط `PVP`، يمرر `Retry-After`، يغيّر الاسم إلى `Elsaidy`، `resolveCaseInsensitive` على Linux، يغلق prefix traversal | الأمان + Linux FS + PvP | إضافة PvP/Duel + إعادة تسمية | غير مؤثر سلبًا | **لا** (خاص بـElsaidy) | **نعم (حرج)** |
| 2 | `routes_auth.js` (`+289/-9`) | يثق بـ`X-Forwarded-For`؛ بلا rate limit؛ بلا حد 8 أحرف؛ سباق أوروبي يبدأ في Constantinople | `extractClientIp` (Cloudflare CIDR)، rate limiter `429`، `MIN_PASSWORD_LEN=8`، IP حقيقي بـ`forgotReset`، **Starter Pack + إجبار Jangan للجميع** | حماية أمنية + إطلاق بيتا | أبطأ هجوم تخمين؛ 50k ذهب + جرعات + Reverse للبداية | `reverse_return_scroll` غير موجود بـAPK `items.json`! | **لا** (خاص بـElsaidy) | **الأمان نعم (حرج)**؛ Starter/Jangan للمراجعة |
| 3 | `gameloop.js` (`+8/-6`) | تجدد HP/MP كل `1s` **خارج القتال فقط** (`savasta`) | تجدد كل `2.5s` (`2.5%` واقف / `6%` جالس) **بلا شرط `savasta`** + إرسال `maxHp/maxMp` | تقليد تجدد vSRO + إكمال حقل `vitals.update` | **تجدد حتى أثناء القتال!** (قد يغيّر توازن PvP/الوحوش) | آمن سلكيًا | **لا** | `maxHp/maxMp` **نعم**؛ حذف `savasta` **للمراجعة** |
| 4 | `db.js` (`+3/-3`) | دون `port`؛ `Db.register()` يكتب `Play123Time` و`scrypt` و`questionId→sec_primary` | أضاف `port: c.port ?? 1433`؛ حذف `Play123Time` فقط | توافق منفذ/عمود SQL | لا أثر (لأن **`Db.register()` كود ميت بلا أي مستدعٍ!**) | خطير فقط لو استُدعيت `Db.register()` لاحقًا | **لا** | `port` **نعم**؛ حذف `Db.register()` مستحب |
| 5 | `sistem_envanter.js` (`+4/-2`) | تهدئة الجرعة من `d.cooldownMs`؛ دون `maxHp/maxMp` | سقف `800ms` للجرعات (`hp/mp/vigor/pill`) + `maxHp/maxMp` | منع `ERR_BUSY` أثناء القتال | استجابة أسرع للجرعات | قد يسهل spam الشفاء إذا لم يُضبط | **لا** | **نعم** |
| 6 | `world.js` (`+1/-0`) | لا يضيف `cape` للكيان | يضيف `p.cape = e.pvpCape` إذا كانت مفعّلة | إظهار عباءة PvP للاعبين الآخرين | بصري فقط | يلزم التحقق أن Godot يقرأ `cape` أم `pvpCape` | **لا** | **نعم** (مع `sistem_pvp.js`) |
| 7 | `sistem_beceri.js` (`+2/-1`) | يتحقق من `reqWeapons` فقط | يسمح بـ`sword` و`blade` لكل مهارات `bicheon` | تفادي قفل السلاح | مرونة أعلى للـBicheon | لا يكسر البروتوكول | **لا** | **اختياري** |
| 8 | `sistem_dirilis-unique.js` (`+35/-1`) | إعلان قتل الزعيم فقط | يمنح ذهب + سيلك (`WebWallet.jadeUnits += silk*10000`) + لافتة | مكافآت البيتا | تحفيز صيد الزعماء | غير مؤثر سلكيًا | **لا** | **اختياري** |
| 9 | `sistem_donus-isinlanma.js` (`+35/-13`) | `taction.teleport` يشترط `premium` + تهدئة `1m` | يسمح بـ`reverse_return_scroll` (`2.5s`، بلا premium وبلا تهدئة) | دعم سكرول العودة العكسي | استهلاك العنصر من الحقيبة | العنصر مفقود في `items.json` للـAPK! | **لا** | **اختياري** |

*(الإضافة الجديدة: `sistem_pvp.js` `302 L` + `test_auth_security.mjs` — كلاهما خاصان بـElsaidy وليسا من `JOBSRO`.)*

---

## 2. حالة ملفات الأنظمة الـ`21` في Upstream (`17` متطابقة + `4` معدّلة)
- **متطابقة بايت-ببايت (`17` ملفًا):** `arayuz-durumu`, `banka-depo`, `binek-pet`, `borsa`, `dukkan`, `gelistirme`, `gorev`, `kucuk-sistemler`, `lonca`, `meslek`, `npc-yasam`, `parti`, `stat-ustalik`, `tezgah`, `ticaret`, `yerinde-dirilis`, `lonca_sema.sql`.
- **معدّلة (`4`):** `beceri`, `dirilis-unique`, `donus-isinlanma`, `envanter`.
- **الاستنتاج (`CONFIRMED`):** نواة الـ`21` نظامًا جاهزة ومختبرة من upstream، وهي **الأرضية نفسها** التي بُني عليها `JOBSRO`.

---

## 3. الأنظمة المغلقة المحتملة في `JOBSRO` (لا توجد في Upstream)
> **تحذير:** لا نختلق كودًا لها ولا ننسبها لـ`FORUM-SHARE`. الدليل على وجودها هو **رسائل العميل والاستجابات العامة فقط**.

| النظام المغلق | عدد رسائل `APK_ONLY` | الدليل | الأولوية لـElsaidy |
|---|---:|---|---|
| Caravan Trade & Job (`job.*`, `trade.*`, `caravan.*`, `cargo.unload`) | **`30`** | `job_client.gd`, `trade_client.gd` | `P3` (بعد الإطلاق) |
| Events & Arenas (`event.*`, `arena.*`, `styria.*`, `guildboss.*`, `tdefend.*`) | **`22`** | `event_ctf.gd`, `arena_bases.gd`, `styria_clash.gd` + تخطي قناة `10` | `P3` |
| Market (`market.*`) | **`10`** | `market_window.gd` (بديل/غلاف لـ`borsa`) | `P2` |
| Multiple Channels (`16` قناة: `1..9, 11..17`) | REST | `GET /api/v1/channels` الحي | `P3` (قناة `1` تكفي للبداية) |
| Friends & Block (`friend.*`, `block.*`) | **`7`** | `social_window.gd` | `P2` (سهل التنفيذ) |
| Chest & Silk Redeem (`chest.*`, `silk.*`) | **`9`** | `chest_window.gd`, `silk_confirm.gd` | `P2` |
| World Activation + PvP Cape v2 (`world.ready/activate`, `pvp.cape.*`) | **`7`** | `main.gd:673,895-903`, `pvp_cape.gd`, `hello.caps` | **`P0` (فوري!)** |
| Inventory/Party/Movement QoL (`inv.*`, `party.*`, `trace.*`, `autowalk.*`, `view.players`) | **`16`** | `inventory_window.gd`, `follow.gd`, `autowalk.gd` | `P1` |
| Auth Extensions (`captcha`, `forgot/email`, `password/request`, `health`, `crash`) | REST | `login_flow.gd`, `net.gd`, TXT `brevo-code` | `health/crash` **`P0`**؛ البريد/CAPTCHA `P2` |
| Devil Spirit & Hwan (`devil.*`, `hwan.*`, `alchemy.rates`, `loadout.*`) | **`+6`** | `devil.gd`, `macro.gd` | `P3` |
