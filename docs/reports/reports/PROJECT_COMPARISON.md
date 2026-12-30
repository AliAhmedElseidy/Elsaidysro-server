# مقارنة تطبيق `JOBSRO.apk` بمشروع `hag.elsaidy.org` (`/opt/sro-mobile/app/`)

## الخلاصة التنفيذية (بأدلة ملفات مباشرة)
1. **هل يتصل التطبيق بنفس السيرفر (`hag.elsaidy.org`)؟** **لا.**
   - `JOBSRO.apk` يشير صراحةً إلى `https://game.job-sro.com` (staging: `https://game.job-sro.com:8443`، مرجع dev: `https://dev.job-sro.com:8443`).
   - عدد مرات ورود `elsaidy` أو `hag.elsaidy` في جميع السكربتات (218) وملفات البيانات: **`0`**.
2. **هل ينتمي المشروعان إلى نفس الأصل البرمجي؟** **نعم — مثبت بشكل قاطع.**
   - كلا المشروعين مبنيان فوق حزمة **`D:/FORUM-SHARE/`** نفسها (`son-server` + عميل الويب `index-DzRqDn3Z.js`):
     - **`27 / 27` ملف changelog إنجليزي** (`0001..0026*.en.md` + `index.json`) متطابقة **بـSHA256 حرفيًا بايت ببايت**.
     - `assets/data/audio.json` يحتوي نصيًا على: `"source":"D:/FORUM-SHARE/client/app/index-DzRqDn3Z.js (web client audio tables)"` (بتاريخ توليد `2026-09-26T23:19:23.873Z`).
     - `assets/data/pet_data.json` يحتوي نصيًا على: `"$source":"D:/FORUM-SHARE/server/data pets.json, mounts.json, growth-pets.json, items..."`.
     - **5 ملفات JSON** داخل الـAPK (`audio.json`, `alchemy_data.json`, `item_defs.json`, `shop_data.json`, `skill_tree/index.json`) تذكر اسم الحزمة المطابق تمامًا للموجود في `/opt/sro-mobile/app/client/app/index-DzRqDn3Z.js`.
     - اسم حزمة Android هو `com.forumshare.game` (تطابق مباشر مع بنية `FORUM-SHARE/`).
     - بقاء المفاتيح التركية من السيرفر الأصلي: **`$kaynak`** في `teleporters.json` (`"GERCEK/paket_veri/zones/<bolge>.json -> teleporters[] (birebir)"`) و`modelmap.json`، ومفتاح **`oneri`** (اقتراح القناة) في `net.gd` / `ui_root.gd` / `top_hud.gd`.

## جدول المقارنة الكمي

| البُعد | `hag.elsaidy.org` (`/opt/sro-mobile/app/`) | `JOBSRO.apk` (`v1.3.0`) | التطابق |
|---|---|---|---|
| **عنوان السيرفر** | `https://hag.elsaidy.org` (`ws://127.0.0.1:3000/ws`) | `https://game.job-sro.com` | **مختلف (0% تطابق)** |
| **إصدار البروتوكول** | `proto: 10` (`{t, d, q}` JSON) | `PROTO: = 10` (`{t, d, q}` JSON) | **متطابق تمامًا** |
| **رسائل C2S (16..126)** | `100` رسالة في `protocol.js` | `78` نصًا مباشرًا + `3` عبر `"bank." + op` (`depositGold`/`depositItem`/`withdrawItem`) | **`81 / 100` (81.0%)** |
| **رسائل S2C (128..216)** | `89` رسالة | `75` نصًا مباشرًا | **`75 / 89` (84.3%)** |
| **رسائل SYS (240..244)** | `5` رسائل | `3` (`err`, `kick`, `auction.notice`) | **`3 / 5` (60.0%)** |
| **الإجمالي WS** | `194` رسالة | `159` مطابقة مثبتة | **`159 / 194` (82.0%)** |
| **المهارات (`skills`)** | `3,256` (`skills.json`, `13` mastery) | `3,256` (`macro_skills.json`, `13` mastery) | **`3,256 / 3,256` (100.0%)** |
| **العناصر (`items`)** | `3,006` (`items.json`) | `3,069` (`item_defs.json`) | **`3,005 / 3,006` (99.97%)** — الوحيد بالسيرفر فقط: `reverse_return_scroll` (أُضيف محليًا)؛ `+64` عنصرًا جديدًا في JOBSRO (مثل `arena_coin`, `devil_spirit_*`, `arrow_01`, `bolt_01`, `avatar_sultan_*`) |
| **ملفات Changelog** | `26` `.en.md` + `index.json` | `26` `.en.md` + `index.json` | **`27 / 27` SHA256 متطابق (100%)** |
| **المناطق (`zones.json`)** | `7` مفاتيح (`5` أساسية + `2` deprecated) | `20` مفتاحًا (`5` أساسية + `thief_village` + مناطق Arena/CTF/Hideout/Login/CharSel) | `5/5` الأساسية مشتركة؛ `15` إضافية في JOBSRO |
| **الانتقال (`teleporters.json`)** | `7` مناطق (`27,645 B` بعد تعديل v40؛ سابقًا `21,720 B`) | `8` مناطق (`22,458 B`، يشمل `thief_village`) | `7/7` مشتركة مع اختلافات نسخية |
| **متاجر NPC** | `38` متجرًا (`npcshops.json`) | `30` NPC (`shop_data.json`) | متقارب من نفس المصدر (`index-DzRqDn3Z.js`) |
| **خانات التجهيز (`EQUIP_SLOTS`)** | `15` خانة (`head`, `shoulder`, `chest`, `gloves`, `pants`, `boots`, `avatarDress`, `avatarHat`, `avatarAttach`, ...) | نفس الأسماء الحرفية (مؤكدة في `character.gd`: `DEVIL_HIDE_SLOTS`) | **متوافق** |

## الفروق الرئيسية: ما يوجد في طرف ولا يوجد في الآخر

### موجود في `JOBSRO.apk` وغير موجود في `hag.elsaidy.org`
- **نظام القنوات والولوج المتقدم:** `/api/v1/channels`، `channel` query param، قناة الأحداث `P20U_EVENT_CHANNEL = 10`، `captcha`، `forgot/email`، `password/request`، `/api/v1/client/crash`، `/api/v1/public/health`، `/api/v1/public/mall`.
- **Job System & Caravan Trade:** `job.*` (`12` حدثًا)، `trade.buy`/`sell`/`deliver`/`pick`/`transport`/`walk`/`shop`/`leash`/`kit_cooldown`، `caravan.*`، `cargo.unload`.
- **الأحداث التنافسية والغارات:** `event.*` (`19` حدثًا)، `arena.*` (`3`)، `guildboss.*` (`2`)، مناطق `sook_ctf`, `ctf_arena`, `arena_1v1`, `arena_score_8`, `battle_arena_random`, `survival_colosseum`, `styria_clash`, `zealot_hideout`, `kalia_hideout`, `guild_boss_room`.
- **السوق والمكافآت الاجتماعية:** `market.*` (`10`)، `friend.*` (`4`)، `block.*` (`3`)، `chest.*` (`5`)، `rank.list`، `silk.redeem`، `giftsilk.balance`، `gold.redeemed`.
- **ميزات عميل/لعب إضافية:** `devil.*`، `hwan.*`، `avatar.bless*`، `pvp.cape(s)`، `autowalk.*`، `trace.*`، `loadout.*`، `inv.autostack`/`drop`/`loadout`/`sell`، `party.assist`/`resync`/`buffs`/`delta`، `unique.damage`/`status`/`goActivity`، `world.ready`/`world.activate`، `view.players`، `settings.save`، `client.diag`.

### موجود في `hag.elsaidy.org` وغير مستخدم في `JOBSRO.apk`
- **البورصة والتخزين المؤقت/المزاد:** `exch.place`/`cancel`/`withdrawGold`/`mockDeposit`/`mockWithdraw`/`stake`/`claimStake`/`book`/`orders`/`trades`/`fill`/`stakes` (توجد فقط `exch.open`/`close`/`wallet` في الـAPK)، `auction.op`/`list`/`mine`.
- **المهن والجمع (Gathering):** `profession.learn`/`scroll`, `gather.*`, `stone.craft`, `carrier.op`.
- **أخرى:** `item.spscroll`, `item.expand`, `zone.ready` (استُبدلت بـ`world.ready`/`world.activate`)، `bank.withdrawGold`/`bank.moveItem` (الـAPK يرسل `depositGold`/`depositItem`/`withdrawItem`)، `fx.returnStart`, `fx.petAppear`, `unique.timers`, `progress.gainFx`, وعنصر `reverse_return_scroll`.

> **ملاحظة:** لا يُوصى بافتراض أن `JOBSRO.apk` سيعمل مباشرة ضد `hag.elsaidy.org` دون تعديل؛ لأن مسار الدخول يطلب `channels` / `captcha` / `world.ready` ويعتمد على أحداث `job.*`/`market.*`/`event.*` غير الموجودة في سيرفر `hag.elsaidy.org`.
