# 04 — تحليل فجوات الخادم الخلفي واستنتاجات المعمارية (`Facts vs Hypotheses`)

> **قاعدة منهجية:** العميل وحده لا يُثبت لغة البرمجة أو بنية الخادم الداخلية لـ`game.job-sro.com`. لذلك يُفصل هنا بصرامة بين **الحقائق المثبتة (`CONFIRMED`)** وبين **الاستنتاجات/الفرضيات (`INFERRED / HYPOTHESIS`)**.

---

## 1. ما يمكن إثباته يقينًا من كود العميل (`CONFIRMED`)

| العنصر | الحقيقة المثبتة | الدليل المصدري |
|---|---|---|
| **الحركة سلطة للخادم (Server-Authoritative)** | يرسل العميل وجهة النقر `move.click {x, z}` (مع `px/pz` اختياريين عند `soft_move`)، بينما يبث الخادم `entity.move {id, fx, fz, tx, tz, speed}` و`entity.stop` و`entity.teleport`. | `net.gd:570-574`, `schemas.json`, `server.js` |
| **القتال والمهارات سلطة للخادم** | العميل يرسل `skill.cast {groupId, targetId?}` ويقوم فقط ببوابة محلية (`p46_gate` / `p28_queue`) ثم ينتظر `cast.start` / `skill.fire` / `combat.event {dmg, ...}` أو `err {code, q}` لإلغاء التنبؤ. | `net.gd:540-589`, `server.js:3030-3035` |
| **معرفات الكيانات (Entity IDs)** | `entityId` رقم صحيح مؤقت داخل الذاكرة للجلسة/العالم (`++entitySayaci` بدءًا من `1000` في Node)، بينما `charId` يمثل معرف الشخصية الدائم (`_Char.CharID`). | `server.js:446,2876`, `schemas.json` |
| **إدارة المناطق والقنوات** | يتعامل العميل مع `GET /api/v1/channels` (`{kanallar, oneri, partyChannel}`), و`?ch=N`، وقناة أحداث خاصة `P20U_EVENT_CHANNEL = 10`، و`zone.transfer {zoneId, wsUrl?, ticket?}`. | `net.gd:35-39,838`, `API_AND_NETWORK_ANALYSIS.md` |
| **فترات المزامنة والنبض** | العميل يرسل `ping` كل **`2.0s`** (`_ping_t >= 2.0`), ويفعّل probe عند صمت دام **`5000ms`** (`PROBE_IDLE_MS`), ويعلن موت الاتصال بعد **`15000ms`** (`PROBE_WAIT_MS`). خادم Node يدور بحلقة عالم **`100ms` (`10 Hz`)** (`config.json`: `tickMs: 100`). | `net.gd:409-410,630-651`, `config.json`, `server.js:3508,3535` |
| **إعادة الاتصال والجلسات** | عند انقطاع WebSocket بدون `kick` (`login_elsewhere=4009`, `device_limit=4013`, `char_reset=4027`, `outdated=4026`)، يحاول العميل `resume` باستخدام **`resumeToken` أحادي الاستخدام** (`server.js:3048`) بعد `1.0s` (`resume_delay_s = 1.0`). | `net.gd:315,341-475,988-1052,1824-1826` |
| **معالجة الأخطاء والتحديد (Rate Limit)** | `schemas.json` يضم `13` فئة `rateClass` (`move`, `combat`, `inv`, `exchange`, `shop`, `trade`, `stall`, `quest`, `chat`, `progression`, `ping`, `misc`, ...)، ويحفظ العميل آخر `64` طلبًا لمطابقة `err.q`. | `protocol.js:8-15`, `net.gd:582,592`, `server.js:227-254` |
| **حفظ حالة الشخصية والمخزون** | في خادم Node الحالي: حلقة حفظ كل `100ms` تتحقق من `ilerlemeImzasi(ch)` ولا تنفذ `UPDATE` إلا عند تغير القيمة (مع حارس `KAYIT_UCUSTA` لمنع تداخل الكتابات وإعادة المحاولة عند فشل DB!). والمخزون يتبع معاملة ذرية داخل كل قاعدة (`SRO_VT_SHARD` ثم `SRO_WEB_GAME`). | `server.js:3470-3508`, `kalicilik.js:85-94` |

## 2. فرضيات معمارية حول خادم `game.job-sro.com` (`INFERRED / HYPOTHESIS`)
- **فرضية 1 (غير مؤكدة قطعيًا):** أن خادم `game.job-sro.com` الحي مبني أيضًا على Node.js/TypeScript مشتق من `FORUM-SHARE` مع توسعة القنوات (`?ch=N`) والأحداث (`CTF`/`Arena`/`Caravan`). *الدليل المرجّح:* تطابق `PROTO=10` وحقل `oneri` التركي و`27/27` changelog و`index-DzRqDn3Z.js`؛ *لا يمكن الجزم* إن كان أُعيدت كتابة أجزاء منه بلغة أخرى (Go/Rust/C#).
- **فرضية 2:** وجود Redis أو وسيط بين القنوات (لربط `partyChannel` و`channel 10` و`login_elsewhere`) — **غير مثبت من العميل**، وقد يكون عملية واحدة أو عدة عمليات Node خلف Nginx/Caddy.
- **فرضية 3:** استخدام `MagParam` مخصصة أو جداول إضافية لـ`market.*`/`chest.*`/`friend.*` في `game.job-sro.com` — **لا يمكن التحقق منه** من العميل وحده.

---

## 3. الفجوات الفعلية في خادم Node.js الحالي (`/opt/sro-mobile/app/server/`)

### فجوات حرجة تعيق اللعب الفعلي على Android (`P0` / `P1`)
1. **`world.ready` و`world.activate` مفقودان في `server.js` (`0` أسطر)** — ضروريان لرفع `world_active = true` في `main.gd:895-903`. *(مُعالج في `adapter.mjs`!)*
2. **`GET /api/v1/public/health` و`GET /api/v1/channels` و`GET /api/v1/public/mall` و`POST /api/v1/client/crash` مفقودة** في `:3000`. *(مُعالجة في `adapter.mjs`!)*
3. **خطأ `db.js:103-114`:** يخزن أول 50 حرفًا من `scrypt` في `TB_User.password` بدل `md5vsro(password)` (يكسر التوافق مع أدوات vSRO و`GatewayServer`).
4. **مواءمة `pvp.cape.*`:** السيرفر يستقبل `pvp.cape {color}` بينما APK يرسل `pvp.cape.{state,on,off,revive}`. *(مُعالج في `adapter.mjs` ما عدا اللون `white`!)*
5. **`inv.autostack`, `inv.drop`, `inv.sell`, `alchemy.rates`, `autowalk.*`, `trace.*`, `view.players`, `party.assist/resync/buffs/delta`, `guild.applications`, `buff.ended`, `skill.timing`, `world.logout.cancel`, `teleport.points`.**
6. **توحيد `items.json`:** `+64` عنصرًا موجودة في APK (`devil_spirit_*`, `arena_coin`, `arrow_01`, `bolt_01`, ...) وغير معرّفة في السيرفر؛ و`reverse_return_scroll` موجود في السيرفر فقط.
7. **حفظ `resumeJetonlari` في الذاكرة فقط:** إعادة تشغيل `sro-mobile` تفقد جميع `resumeToken` (مقبول للبداية، ويُلزم إعادة دخول تلقائي عبر `sessionToken`).

### فجوات متوسطة (`P2`)
- **الأصدقاء والحظر** (`friend.*`, `block.*` = `7` أحداث) — سهل جدًا (`WebFriend` + `WebBlock`).
- **المتجر/السوق الحديث** (`market.*` = `10` أحداث) — بديل مختلف عن `exch.*` / `auction.*`.
- **صندوق الهدايا** (`chest.*` = `5` أحداث)، `silk.redeem`, `avatar.bless*`, `rank.list`, `loadout.get/save`, `ammo.low`, `GET /api/v1/auth/captcha`, `forgot/email`.

### فجوات كبيرة (`P3` — يمكن تأجيلها بعد إطلاق النسخة الأساسية)
- **Caravan Trade & Job System** (`job.*`, `trade.buy/sell/deliver/...`, `caravan.*`, `cargo.unload`).
- **Events / Arenas / Guild Boss / CTF / Colosseum / Styria Clash** (`+25` حدثًا و`+10` خرائط/مناطق).
- **Devil Spirit & Hwan** (`devil.*`, `hwan.*`).
