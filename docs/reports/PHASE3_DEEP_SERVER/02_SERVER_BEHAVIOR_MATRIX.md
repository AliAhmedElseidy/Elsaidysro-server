# 02 — مصفوفة سلوك السيرفر عبر الواجهات المتاحة (`Server Behavior Matrix` — 38 مرحلة)

> **الملف الكامل بصيغة CSV:** [server_behavior_matrix.csv](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE3_DEEP_SERVER/server_behavior_matrix.csv) (`38` صفًا).  
> **تنبيه منهجي:** لا توجد أي اختبارات تشغيلية على حساب حقيقي في `game.job-sro.com`؛ كل سلوك منسوب لـ`JOBSRO` مصدره إما `GET` عام سلبي + مصافحة `hello`، أو كود العميل المستعاد، بينما تنفيذ `son-server` مصدره التحليل الساكن المباشر للكود.

| # | النظام / المرحلة | طلب العميل | استجابة السيرفر | تغيير حالة العميل | الـPersistence | الدليل / درجة الثقة |
|---:|---|---|---|---|---|---|
| 1 | Authentication | `POST /api/v1/auth/login` | `200 {token, sessionToken, account}` | حفظ الرموز | `WebSession`, `WebLoginLog` | Node `CONFIRMED`؛ JOBSRO `STRONG INDICATOR` |
| 2 | Session validation | `POST /api/v1/auth/session` | `200 {token}` / `401` | تجديد الجلسة | `WebSession` | Node `CONFIRMED`؛ JOBSRO `INFERRED` |
| 3 | Character list | `GET /api/v1/characters` | `200 {characters:[...]}` | عرض القائمة | قراءة `_Char`, `WebCharZone`, التجهيز | Node `CONFIRMED` |
| 4 | Character creation | `POST /api/v1/characters` | `201 {character}` | إضافة للشخصيات | `_Char` (`397`), `_Inventory`, `WebCharInventory` | Node `CONFIRMED` |
| 5 | Character selection | اختيار UI ثم `enter` | حالة محلية | تحديد `charId` | لا | APK `CONFIRMED` |
| 6 | Channel selection | `GET /api/v1/channels` + `?ch=N` | `{kanallar,oneri,partyChannel,bu,kilit}` | `16` قناة حية / `1` في adapter | لا | Live GET `CONFIRMED` |
| 7 | Enter world | `POST /api/v1/characters/:id/enter` | `200 {wsUrl, ticket}` | فتح WSS | `ticket` في RAM | Node + APK `CONFIRMED` |
| 8 | World initialization | WS `auth` | `hello(caps:["worldActivate"])` → `auth.ok` → `zone.init` → `env.clock` → `batch` | إنشاء المشهد واللاعب | قراءة `_Char` + `KALICI.yukle` | Live `hello` + Node `CONFIRMED` |
| 9 | World activation | `world.ready {zone,loadMs}` | `world.ready` + `world.activate {loadMs}` | `world_active=true` (`main.gd:901`) | لا (**مفقود بـNode**، مُجسَّر بـadapter) | APK + Adapter `CONFIRMED` |
| 10 | Player visibility | تلقائي عند الدخول/الحركة | `state.delta {add,upd,rem}` | إظهار/إخفاء اللاعبين | RAM (`zones` Map) | Node + APK `CONFIRMED` |
| 11 | Movement | `move.click {x,z}` / `move.stop` | `entity.move` / `entity.stop` | تحريك `bacak` | `_Char.PosX/PosZ` (`100ms` dirty) | Node + APK `CONFIRMED` |
| 12 | Entity movement | tick `100ms` | `batch` + `entity.move/stop` | استيفاء الكيانات البعيدة | RAM | Node + APK `CONFIRMED` |
| 13 | Combat | `target.set`, `combat.attack/stop` | `combat.event`, `combat.death`, `entity.hp` | أنيميشن وأرقام ضرر | XP/Gold/HP في `_Char` | Node + APK `CONFIRMED` |
| 14 | Skills | `skill.cast {groupId,targetId}` | `cast.start/ok/cancel`, `skill.fire` | شريط إلقاء وVFX | Cooldowns RAM؛ المهارات `_CharSkill` | Node + APK `CONFIRMED` |
| 15 | Buffs | `skill.cast` / `buff.cancel` | `buffs.update` *(ينقص `buff.ended`)* | شريط البفات | RAM فقط (يضيع بالريستارت) | Node + APK `CONFIRMED` |
| 16 | HP/MP updates | تجدد / جرعة / ضرر | `vitals.update {hp,mp,maxHp?,maxMp?}` | شريط HP/MP | `_Char` (دوري) | Node `CONFIRMED` |
| 17 | Death & respawn | `respawn.request` / `revive.respond` | `combat.death`, `revive.offer/result` | شاشة الموت | **`dead` في RAM فقط!** (`HP` يُثبَّت `>=1` بـDB!) | Node `CONFIRMED` (`routes_auth.js:1080`) |
| 18 | Loot | `loot.pickup {id}` | `entity.pickup` + `inv.update` | حذف من الأرض وإضافة للحقيبة | `_Items`/`_Inventory` + `WebCharInventory` | Node + APK `CONFIRMED` |
| 19 | Inventory | `inv.move/use/split/destroy` (+`4` ناقصة) | `inv.update`, `fx.itemUsed` | تحديث الحقيبة/العتاد | تخزين هجين Shard+Web | Core `CONFIRMED`؛ الباقي `MISSING` |
| 20 | Storage | `bank.deposit*/withdraw*` | `bank.items` + `inv.update` | نافذة المخزن | `_Chest` + `WebBank`/`WebBankInfo` | Node + APK `CONFIRMED` |
| 21 | Quests | `quest.accept/abandon/claim` | `quest.catalog/state/progress` | متتبع المهام | `_CharQuest` (FNV-1a hash، كتابة كل `15s` + `cikis()`) | Node + APK `CONFIRMED` |
| 22 | Party | `party.create/invite/respond/leave/kick/lead` | `party.update/invited/left` | واجهة الفريق | RAM (`WebPartyMatch` بالقاعدة) | Core `CONFIRMED`؛ `assist/resync/buffs/delta` `MISSING` |
| 23 | Guild | `guild.create/manage/bank/query` | `guild.state/log/bankState/directory` | نافذة النقابة | `WebGuild*` (`6` جداول، `10` procs) | Node + APK `CONFIRMED` |
| 24 | Chat | `chat.send` / `chat.whisper` | `chat.recv` / `chat.pm` | سجل الدردشة | RAM فقط | Node + APK `CONFIRMED` |
| 25 | Trading (P2P) | `trade.request..confirm/cancel` | `trade.incoming/update/close` | نافذة المبادلة | تبديل ذري عبر `kalicilik` | Node + APK `CONFIRMED` |
| 26 | Market | `market.*` (`10` `APK_ONLY`) | `UNKNOWN` | نافذة السوق | `UNKNOWN` (في Node: `exch.*`/`auction.*` مختلفان) | `UNKNOWN` |
| 27 | NPC interaction | `shop.*`, `item.repair`, `quest`, `teleport` | `inv.update` / `quest.*` / `return.*` | متاجر/حوارات | حسب الوحدة | Node + APK `CONFIRMED` |
| 28 | Teleport | `teleport.use`, `return.start`, `taction.teleport` | `return.begin/end`, `zone.transfer` | تحميل المنطقة الجديدة | `WebCharMarks`, `WebCharZone` | Node + APK `CONFIRMED` |
| 29 | Mounts & pets | `pet.*`, `gpet.*`, `mount.*` | `pet.state`, `gpet.state`, `mount.update` | إظهار الحيوان/الدابة | `WebCharPet`, `WebCharGrowthPet` | Node + APK `CONFIRMED` |
| 30 | PvP | Node: `pvp.cape`/`duel.*`؛ APK: `pvp.cape.{state,on,off,revive}` | Node: `pvp.capeUpdate`؛ Adapter: **خلل `revive`!** | عباءة PvP ومبارزة | RAM فقط | `CONFIRMED` (تعارض + خلل) |
| 31 | Job / Caravan | `job.*`(9), `trade.*`(17), `caravan.*`(3), `cargo.unload` | `UNKNOWN` | واجهات القوافل | `UNKNOWN` (`0%` في Node) | `UNKNOWN` |
| 32 | Unique monsters | `unique.op` | `unique.timers/board` (+`4` `APK_ONLY`) | لوحة الزعماء | `WebUniqueKill` + مكافأة `WebWallet` (Elsaidy) | Core `CONFIRMED` |
| 33 | Events | `event.*`/`arena.*`/`styria.*`/`guildboss.*`/`tdefend.*` (`22`) | `UNKNOWN` | CTF / Arena / Clash | `UNKNOWN` (`0%` في Node) | `UNKNOWN` |
| 34 | Disconnect | انقطاع/إغلاق مقبس | `state.delta.rem` + `cikis()`/`ayril()` | دخول وضع انتظار resume | `konumuKaydet` **بلا `await` (سباق!)** | Node `CONFIRMED` (`server.js:3377-3411`) |
| 35 | Reconnect | محاولة تلقائية بعد `1s` | إن >`15s`: `ERR_AUTH`/`4001` → تجديد `sessionToken` | إعادة مصادقة | `WebSession` | `CONFIRMED` |
| 36 | Resume | `auth {resumeToken}` | `auth.ok` + `zone.init` (نفس `ch`) | استعادة سلسة `<15s` | **RAM فقط (`resumeJetonlari` Map)** | Node `CONFIRMED` (`server.js:2125,3045`) |
| 37 | Character save | نبضة `100ms` (تغيير فقط) + `close` | لا توجد استجابة (تسجيل أخطاء فقط) | — | `_Char` + `WebCharInventory` (`y/zone/dead/pvpCape` ناقصة بـ`imza`!) | Node `CONFIRMED` (`server.js:3469-3508`) |
| 38 | Logout | `world.logout` *(ينقص `.cancel`)* | إغلاق + حفظ | عودة لقائمة الشخصيات | `konumuKaydet` (تبقى `WebSession` حتى `/auth/logout`) | Node + APK `CONFIRMED` |
