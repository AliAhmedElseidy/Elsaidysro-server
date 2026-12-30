# خارطة طريق التنفيذ المرتّبة بالأولوية (Roadmap)

> **المبدأ المعماري:** بناء **طبقة توافق معزولة (Sidecar Compatibility Adapter)** بجانب السيرفر الحالي دون تعديل `/opt/sro-mobile/app/` الإنتاجي، بحيث يستمر موقع `hag.elsaidy.org` وعميل Unity في العمل بصفر انقطاع.

## المرحلة 0 — الحسم المعماري والقانوني (قبل أي كود)
- **الهدف:** حسم القرار بين:
  1. بناء/استخدام **عميل Godot أصلي خاص بك** (يستهلك نفس `PROTO = 10` والأصول الخاصة بك من `/opt/sro-mobile/extracted_pk2/` دون الاعتماد على حزمة `JOBSRO.apk` التابعة لطرف ثالث)، **أو**
  2. توسيع سيرفر `hag.elsaidy.org` بنفس عقود الميزات الناقصة ليخدم عميلك Unity / Web.
- **مخرجات المرحلة:** تحديد قرار العميل + التحقق من المساحة الحرة على القرص (`21G` متاح — يفضّل التنظيف قبل أي build جديد).

## المرحلة 1 (P0) — الدخول إلى العالم (Login → CharSelect → World Entry)
*الهدف: إثبات عبور جلسة كاملة حتى `world_active = true` عبر بيئة معزولة (Staging/Sidecar).*
1. إنشاء **Adapter معزول** (Node.js على منفذ داخلي منفصل مثل `3010` يوجّه إلى `127.0.0.1:3000`).
2. دعم مسارات REST الأساسية الناقصة:
   - `GET /api/v1/public/health` → `{ok: true, status: "up"}`
   - `GET /api/v1/channels` → قناة واحدة `{kanallar: [{id: 1, name: "Elsaidy", population: N, full: false, kind: "normal"}], oneri: 1}`
3. التحقق الآلي من عقود JSON لـ: `register`, `login`, `session`, `me`, `characters` (`GET/POST/DELETE/:id/enter`), وتمرير `build` اختياريًا.
4. إضافة **جسر `world.ready` / `world.activate`** في طبقة WS:
   - عند وصول `world.ready {zone, loadMs}` → إرسال `world.ready {zoneId, resumed, transfer, serverLoadMs}` ثم `world.activate {loadMs}` + `env.clock`.
5. تجاهل/تسجيل (`dry-run log`) لرسائل `client.diag` و`settings.save` دون إغلاق الـWebSocket.
6. **معيار النجاح:** تسجيل دخول → اختيار شخصية → دخول `jangan_province` → استلام `zone.init` + `world.activate` → بقاء الاتصال مستقرًا بالـ`ping/pong`.

## المرحلة 2 (P1) — اللعب الأساسي (Core Gameplay Verification)
*الهدف: التحقق من الأنظمة التي تبلغ نسب توافقها `70%–95%` أصلًا.*
1. **Movement & Entity:** التحقق من `move.click/stop`, `entity.move/stop/teleport` + إضافة `autowalk.start/stop` و`trace.start/stop` و`view.players`.
2. **Combat & Skills:** اختبار `target.*`, `combat.*`, `skill.cast`, `cast.*`, `buffs.update`, `buff.cancel` + إضافة `buff.ended` و`skill.timing`.
3. **Inventory, Alchemy & Storage:** اختبار `inv.move/use/split/destroy`, `loot.pickup`, `item.enhance/repair`, `stone.apply`, `bank.*` + إضافة `inv.autostack/drop/sell` و`alchemy.rates`.
4. **Macro:** التحقق من `macro.save`, `autopotion.save`, `hotbar.save` وتجربة حلقة الصيد التلقائي في بيئة اختبار.
5. **PvP Cape Adapter:** مواءمة أحداث `sistem_pvp.js` الحالية (`pvp.cape`, `pvp.capeUpdate`) مع أسماء العقد المطلوب (`pvp.cape.on/off/state/revive`).

## المرحلة 3 (P2) — الأنظمة الاجتماعية وجودة الحياة
1. **Friends & Block (`sistem_sosyal.js`):** جدولي `WebFriend` و`WebBlock` + الـ7 أحداث (`friend.*`, `block.*`). *(تكلفة منخفضة، قيمة عالية جدًا للاعبين — تفيد عميل الويب وUnity أيضًا!)*
2. **Party & Guild Polish:** إضافة `party.assist`, `party.resync`, `party.buffs`, `party.delta`, `party.inviteExpired` و`guild.applications`.
3. **Shops, Mall & Mail/Chests:** إضافة `GET /api/v1/public/mall`, `shop.info`, `chest.*`, `rank.list`.
4. **Loadouts & Auth Extras:** `inv.loadout`, `loadout.get/save`, `captcha`, `forgot/email`.

## المرحلة 4 (P2–P3) — الاقتصاد الحديث والكتالوج الموسّع
1. **Market (`sistem_market.js`):** تصميم نظام سوق `market.*` (10 أحداث) منفصل عن `sistem_borsa.js` أو كواجهة ثانية فوقه بعد تصميم جداول DB واضحة.
2. **توسيع الكتالوج:** دمج العناصر المفقودة المختارة (مثل `arrow_01`, `bolt_01`, `devil_spirit_*`) وتوسيع `pets.json`/`mounts.json`/`growth-pets.json` تدريجيًا مع اختبار التوازن.
3. **Hwan & Devil Spirit:** إضافة حالتَي `hwan.*` و`devil.*` داخل `combat.js` + حفظهما.

## المرحلة 5 (P3) — أنظمة JOB SRO الكبرى والأحداث التنافسية
1. **Job System + Caravan Trade:** `sistem_job.js` + `sistem_caravan.js` + منطقة `thief_village` + `cos.cargo` + قيود القنوات.
2. **Uniques Enhancements:** إضافة `unique.damage`, `unique.status`, `unique.goActivity`.
3. **الأحداث والساحات:** بناء وحدة أحداث مستقلة (`CTF`, `Battle Arena`, `Arena 1v1`, `Tower Defend`, `Guild Boss`, `Survival Colosseum`, `Styria Clash`) مع خرائطها الخاصة.
4. **Multi-Channel Architecture:** دعم عدة عمليات/قنوات + قناة أحداث مستقلة + `redirect` و`partyChannel`.

> **ملاحظة حاسمة:** المراحل 1 و2 لا تتطلب أي إعادة هيكلة لقاعدة البيانات، ويمكن تنفيذ المرحلة 3 (`Friends/Block`, `Party`, `Rankings`) كميزات نظيفة تضيف قيمة مباشرة لسيرفر `hag.elsaidy.org` وعميل Unity بغضّ النظر عن قرار عميل Godot.
