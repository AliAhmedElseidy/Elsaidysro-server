# تحليل واجهات API وبروتوكول الشبكة (`JOBSRO.apk` مقابل `hag.elsaidy.org`)

> **تقييد أمني:** لم يتم الاتصال بـ`game.job-sro.com` أو أي خدمة خارجية، كما لم تُعرض أي كلمات مرور أو Tokens أو مفاتيح سرية.

## 1. طبقة النقل والتغليف (Framing)
كلا المشروعين يستخدمان نفس بروتوكول WebSocket (`PROTO = 10`):
- صيغة الرسالة النصية JSON:
  ```json
  { "t": "<event_name>", "d": { ... }, "q": <sequence_int> }
  ```
- دعم حزم مجمّعة في `JOBSRO.apk` (`net.gd`): `"t": "batch"` مع مصفوفة `"d": [...]` وأولوية عاجلة لـ`pong`/`ping`/`kick`/`auth`/`err`/`hello`.
- المصادقة على WebSocket:
  1. الخادم يرسل `hello` (`serverTime`, `worldId`, `proto`).
  2. العميل يرد بـ`ticket` أو `resumeToken` مع `proto: 10` (و`JOBSRO.apk` يضيف `version: "2026.09.03-d640b73"`, `client: "godot"`, `build`).
  3. الخادم يرد بـ`auth.ok` (يحمل `resumeToken` للاستئناف).
- نبضة الاتصال: `ping` / `pong` لقياس `rtt_ms`.
- آلية `SroOverlay`: يضم `net.gd` وضع جسر اختياري (`bridge_mode`) يمرّر الإطارات عبر Singleton `SroOverlay` عند توفره.

## 2. مقارنة مسارات REST (`/api/v1/*`)

| المسار | `hag.elsaidy.org` (`server.js` / `routes_auth.js`) | `JOBSRO.apk` (`.gd`) | التوافق |
|---|---|---|---|
| `POST /api/v1/auth/register` | موجود | موجود | مشترك |
| `POST /api/v1/auth/login` | موجود | موجود | مشترك |
| `POST /api/v1/auth/session` | موجود | موجود | مشترك |
| `POST /api/v1/auth/logout` | موجود | موجود | مشترك |
| `GET /api/v1/auth/me` | موجود | موجود | مشترك |
| `POST /api/v1/auth/forgot/question` | موجود | موجود | مشترك |
| `POST /api/v1/auth/forgot/reset` | موجود | موجود | مشترك |
| `GET /api/v1/public/security-questions` | موجود | موجود | مشترك |
| `GET/POST /api/v1/characters` & `/:id/enter` | موجود | موجود | مشترك (JOBSRO يضيف `{"build": ...}` و`?ch=N`) |
| `POST /api/v1/bug-reports` | موجود | موجود | مشترك |
| `POST /api/v1/feature-requests` | موجود | موجود | مشترك |
| `POST /api/v1/auth/captcha` | غير موجود | موجود | JOBSRO فقط |
| `POST /api/v1/auth/forgot/email` | غير موجود | موجود | JOBSRO فقط |
| `POST /api/v1/auth/password/request` | غير موجود | موجود | JOBSRO فقط |
| `GET /api/v1/channels` | غير موجود | موجود | JOBSRO فقط |
| `POST /api/v1/client/crash` | غير موجود | موجود | JOBSRO فقط |
| `GET /api/v1/public/health` | غير موجود | موجود | JOBSRO فقط |
| `GET /api/v1/public/mall` | غير موجود | موجود | JOBSRO فقط |
| `/api/v1/public/status`, `server-info`, `races`, `community`, `uniques`, `rankings`, `/api/v1/news` | موجود | غير مستدعى بالاسم في `.gd` | السيرفر فقط |
| `/api/v1/admin/*` (`19` مسارًا) | موجود | غير موجود | لوحة إدارة السيرفر فقط |

## 3. تفاصيل نظام القنوات (`net.gd`)
- يعيد توجيه الطلبات عبر query param: `?ch=<N>` عند `channel > 1`.
- يحتفظ بقناة الأحداث الخاصة `P20U_EVENT_CHANNEL = 10`.
- يقرأ الحقل التركي **`oneri`** (اقتراح السيرفر للقناة الأنسب) ويدعم `partyChannel` و`redirect` عند امتلاء القناة (`409 err.trade.channel1_goods` / `err.job.channel1`).
- يخزن آخر قناة لكل شخصية في `user://last_channel.cfg`.

## 4. ملخص أحداث WebSocket الرئيسية
- **متطابقة (`159 / 194`):** الحركة (`move.click`, `move.stop`, `entity.move`, `entity.stop`, `entity.teleport`)، القتال والمهارات (`target.*`, `combat.*`, `skill.cast`, `cast.*`, `buff.cancel`, `buffs.update`, `skill.fire`)، المخزون والتطوير (`inv.move/use/split/destroy/update`, `item.enhance/repair/repairHammer/reset`, `stone.apply`, `loot.pickup`)، التجارة/المتاجر (`shop.*`, `stall.*`, `trade.request/respond/offerItem/retract/setGold/approve/unapprove/confirm/cancel`), الاجتماعي (`chat.*`, `party.*`, `guild.*`), المهام (`quest.*`), المرافقين (`pet.*`, `gpet.*`, `mount.*`), المول (`mall.buy`, `premium.buy`)، الماكرو (`macro.save`, `autopotion.save`, `hotbar.save`).
- **مضافة في `JOBSRO.apk` فقط:** `job.*` (12)، `trade.*` للقوافل والبضائع، `caravan.*`، `cargo.unload`، `market.*` (10)، `event.*` (19)، `arena.*` (3)، `guildboss.*` (2)، `friend.*` (4)، `block.*` (3)، `chest.*` (5)، `rank.list`، `devil.*`، `hwan.*`، `avatar.bless*`، `pvp.cape*`، `autowalk.*`، `trace.*`، `loadout.*`، `inv.autostack/drop/loadout/sell`، `world.ready/activate`، `settings.save`، `client.diag`.
- **موجودة في `hag.elsaidy.org` فقط (أو غير مستخدمة في APK):** `exch.place/cancel/withdrawGold/mock*/stake/claimStake/book/orders/trades/fill/stakes`، `auction.op/list/mine`، `gather.*`، `profession.learn/scroll`، `stone.craft`، `carrier.op`، `item.spscroll/expand`، `zone.ready`، `bank.withdrawGold/moveItem`.
