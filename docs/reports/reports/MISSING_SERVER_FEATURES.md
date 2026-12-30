# قائمة الميزات الناقصة في السيرفر الحالي مقارنةً بـ`JOBSRO.apk`

> مصنّفة حسب الأهمية لدورة حياة اللاعب، استنادًا إلى `WEBSOCKET_PROTOCOL_MATRIX.csv` (`140` حدث `APK_ONLY` + `7` مسارات REST ناقصة + فجوات البيانات والأصول).

## 1. مسارات REST الناقصة (7 مسارات)
| الأولوية | المسار | الغرض في التطبيق | الأثر عند غيابه |
|---|---|---|---|
| **P0 (دخول)** | `GET /api/v1/public/health` | فحص جاهزية الخادم وإعادة الاتصال (`net.gd:448,499`). | قد يعتبر التطبيق السيرفر غير متاح أثناء إعادة الاتصال. |
| **P0 (دخول/قنوات)** | `GET /api/v1/channels` | إرجاع `{kanallar, oneri, partyChannel}` (`net.gd:838`). | يتراجع تلقائيًا إلى `channel=1`، لكن توفيره يضمن سلوكًا نظيفًا. |
| **P1 (متجر)** | `GET /api/v1/public/mall` | تحديث كتالوج المول (`mall_catalog.json` كنسخة احتياطية). | يعمل الكتالوج المخبّأ مؤقتًا فقط. |
| **P1 (استعادة/تسجيل)** | `GET /api/v1/auth/captcha` | مطلوب في وضع `forgot` (`login_flow.gd:325,872`). | شاشة نسيان كلمة المرور تعتمد عليه. |
| **P2 (حسابات)** | `POST /api/v1/auth/forgot/email` | استعادة عبر البريد الإلكتروني. | غير متاح حاليًا (البديل: الأسئلة الأمنية). |
| **P2 (حسابات)** | `POST /api/v1/auth/password/request` | طلب تغيير كلمة مرور. | غير متاح حاليًا. |
| **P3 (تشخيص)** | `POST /api/v1/client/crash` | تقارير أعطال العميل. | اختياري تمامًا. |

## 2. أحداث WebSocket الناقصة (`APK_ONLY` = `140` حدثًا، مصنّفة بالأولوية)

### P0 — ضروري للدخول إلى العالم (World Entry)
- `world.ready` (C2S/S2C) — إشارة انتهاء تحميل المشهد ورفع حجب المهارات المعلّقة (`main.gd:673,895`).
- `world.activate` (S2C) — تفعيل `world_active = true` (`main.gd:900`).

### P1 — استقرار الجلسة واللعب الأساسي
- `world.logout.cancel` (C2S) — إلغاء عدّاد تسجيل الخروج.
- `teleport.points` (S2C) — نقاط انتقال مخصصة.
- `settings.save` (C2S) — حفظ تفضيلات العميل.
- `client.diag` (C2S) — قياسات تشخيصية (تُقبل وتُهمل بأمان في البداية).
- `buff.ended` (S2C)، `skill.timing` (S2C) — مزامنة نهاية الباف وتوقيت المهارات.
- `inv.autostack`, `inv.drop`, `inv.sell` (C2S) — عمليات يومية على المخزون.
- `alchemy.rates` (S2C) — عرض نسب النجاح في نافذة الكيمياء.
- `autowalk.start/stop/route/end`, `trace.start/stop/ok`, `view.players(.ok)` — التنقل التلقائي والتتبع وتحديد رؤية اللاعبين.
- `party.assist`, `party.resync`, `party.buffs`, `party.delta`, `party.inviteExpired` — تحسينات البارتي.
- `guild.applications` — قائمة طلبات الانضمام للنقابة.

### P2 — ميزات الجودة والمجتمع والتجارة الحديثة
- **الأصدقاء والحظر (`7` أحداث):** `friend.add/list/remove/update`, `block.add/list/remove`.
- **السوق (`10` أحداث):** `market.balance/box/buy/cancel/claim/list/meta/mine/result/sell`.
- **الرتب والهدايا والتجميل:** `rank.list`, `chest.list/claim/notify/received/claimed/claimedAll`, `avatar.bless/blessInfo`, `silk.redeem`, `giftsilk.balance`, `gold.redeemed`, `shop.info`.
- **Loadouts & QoL:** `inv.loadout`, `loadout.get/save`, `ammo.low`, `auto.stop`.
- **تحسينات PvP والـUnique:** مواءمة `pvp.cape.on/off/state/revive` (مقابل `pvp.cape` الحالية في `sistem_pvp.js`), `unique.damage`, `unique.status`, `unique.status.open`, `unique.goActivity`.

### P3 — الأنظمة الضخمة المستقلة (تتطلب وحدات سيرفر + جداول DB + خرائط)
- **Job System (`9`–`12` حدثًا):** `job.register/activate/cancel/leave/info/state/update/schedule/cast/cooldown/death/entity`.
- **Caravan Trade (`20+` حدثًا):** `trade.buy/sell/deliver/pick/drop/transport/mount/walk/shop/leash/kit_cooldown/result/safe/safe_notice/thief_button/transport_button`, `caravan.deposit/state/result`, `cargo.unload`, `thief.deliver`, `cos.cargo`.
- **Devil Spirit & Hwan:** `devil.activate/ignore/update`, `hwan.activate/update`.
- **الساحات والأحداث (`25+` حدثًا):** `event.*` (16+)، `arena.*` (3)، `guildboss.*` (2)، `arena_score.base_closed`, `solo.*`, `styria.*`, `tdefend.*`, `zealot.state`, `protect.update`, `notice.broadcast`.

## 3. فجوات البيانات والأصول الخارجية
1. **العناصر (`+64` عنصرًا في JOBSRO):** غير موجودة في `/opt/sro-mobile/app/server/data/items.json` (أبرزها `devil_spirit_*`, `arena_coin`, `arrow_01`, `bolt_01`, `avatar_sultan_*`, `avatar_abyss_king_*`).
2. **المرافقون والحيوانات:** `pet_data.json` يحتوي `12` pets / `4` mounts / `16` growthPets مقابل `4 / 3 / 2` في السيرفر.
3. **المناطق (`+15` منطقة في `zones.json`):** `thief_village`, `arena_1v1`, `arena_score_8`, `battle_arena_random`, `ctf_arena`, `sook_ctf`, `survival_colosseum`, `styria_clash`, `zealot_hideout`, `kalia_hideout`, `guild_boss_room`, ومشاهد `login_roc`/`charsel_*`.
4. **حزم الموارد ثلاثية الأبعاد (`.pck`):** الـ`13` حزمة المذكورة في `boot.gd` غير موجودة على السيرفر ولا في الـAPK؛ وتحتاج خط بناء أصول مستقل خاص بك إذا استُخدم عميل Godot.
