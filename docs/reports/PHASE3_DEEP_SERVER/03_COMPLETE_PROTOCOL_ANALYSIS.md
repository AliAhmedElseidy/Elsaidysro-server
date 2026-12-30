# 03 — التحليل الكامل لبروتوكول `PROTO=10` (`Complete Protocol Analysis`)

> **الجدول الشامل بصيغة CSV (`338` صفًا):** [protocol_complete_matrix.csv](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE3_DEEP_SERVER/protocol_complete_matrix.csv) (يدمج `WEBSOCKET_PROTOCOL_MATRIX.csv` + `data/schemas.json` + المسح الفعلي لملفات `server/*.js` + `adapter.mjs`).

---

## 1. إحصائيات المخطط والبروتوكول (`CONFIRMED`)
- **`data/schemas.json` (`FDC1752F...`):** `196` مخططًا موثقًا (`102` `c2s` + `89` `s2c` + `5` أنظمة/مشتركة)، مقسمة على **`13` فئة `rateClass`:**
  `auth:1`, `chat:2`, `combat:6`, `exchange:16`, `inv:15`, `misc:27`, `move:4`, `ping:1`, `progression:5`, `quest:3`, `shop:7`, `stall:6`, `trade:9`.
- **`protocol.js`:** `194` رسالة (`C2S` opcodes `16..126` = `100` رسالة + `auth(1)` + `ping(2)`؛ `S2C` opcodes `128..216` = `89` رسالة؛ `SYS` `240..244` = `5` رسائل).
- **`WEBSOCKET_PROTOCOL_MATRIX.csv` (`338` رسالة):** `159` `MATCHED` + `3` `MATCHED_CORE` + `1` `MATCHED_EXT` (`pvp.cape`) + `35` `SERVER_ONLY` + `140` `APK_ONLY`.
- **حقيقة حاسمة (`protocol.js:22-28`):** **عميل المتصفح/Godot لا يتحقق من Zod runtime!** التحقق موجود فقط على السيرفر، ولذلك فإن وجود schema وحده **لا يُثبت** وجود handler فعلي على السيرفر!

---

## 2. مصفوفة الرسائل المحورية المطلوبة

| الرسالة | الاتجاه | `Schema` (`schemas.json`) | `Client Handler` | `Upstream Handler` | `Adapter Handler` | Persistence | التصنيف والدليل |
|---|---|---|---|---|---|---|---|
| `hello` | S2C (128) | YES | `net.gd:687` | `server.js` (دخول) | passthrough (**لا يحقن `caps`!**) | لا | `Server response confirmed` (الحي يرسل `caps:["worldActivate"]`) |
| `auth` | C2S | YES | `net.gd:692-698` (`caps:{"partyDelta":true}`) | `server.js:3037` | passthrough | لا (`ticket`/`resumeToken` RAM) | `Fully understood` (`CONFIRMED`) |
| `auth.ok` | S2C (129) | YES | `net.gd:699-704` | `server.js:2907` | passthrough | لا | `Fully understood` (`CONFIRMED`) |
| `zone.init` | S2C (131) | YES | `net.gd:727`, `main.gd:854,904` | `server.js:2940` | `adapter.mjs:402` (قراءة فقط) | قراءة `_Char` + `WebCharInventory` | `Fully understood` (`CONFIRMED`) |
| `zone.ready` | C2S (81) | YES | **0 استدعاءات بالعميل!** (`giris.js:68`) | `server.js:3090` (+ اصطناعي) | يُولَّد عند `world.ready` | لا | `Upstream implemented` (`CONFIRMED`) |
| `world.ready` | C2S/S2C | **NO** | `main.gd:673,895` | **NONE (`0` أسطر)** | `adapter.mjs:477-489` (**يثبت `resumed:false`**) | لا | `Adapter translated` (`MOCK_ONLY`) |
| `world.activate` | S2C | **NO** | `main.gd:900` (`world_active=true`) | **NONE** | `adapter.mjs:486` (متزامن قبل رد upstream!) | لا | `Adapter translated` (`MOCK_ONLY`) |
| `zone.transfer` | S2C (132) | YES | `main.gd:871-873` | `bolge.js` / `server.js:2386` | `adapter.mjs:402` | `WebCharZone` | `Fully understood` (`CONFIRMED`) |
| `env.clock` | S2C (205) | YES | `uyt.setAnchor` | `giris.js:44`, `server.js:3114` | passthrough | لا | `Fully understood` (`CONFIRMED`) |
| `state.delta` | S2C (133) | YES | `main.gd:929` | `world.js`, `server.js:3383` | passthrough | لا | `Fully understood` (`CONFIRMED`) |
| `move.click` | C2S (16) | YES | `net.gd:570` | `server.js:3119` (`bacakKur`) | passthrough | `_Char.PosX/PosZ` (`100ms` dirty) | `Fully understood` (`CONFIRMED`) |
| `move.stop` | C2S (17) | YES | `follow.gd:70` | `server.js:3233` | passthrough | دوري | `Fully understood` (`CONFIRMED`) |
| `entity.move` | S2C (134) | YES | `net.gd:678` | `gameloop.js`, `bacak.js` | passthrough | لا | `Fully understood` (`CONFIRMED`) |
| `combat.*` | C2S/S2C | YES | `main.gd:2730` | `gameloop.js`, `combat.js`, `sistem_pvp.js` | passthrough | XP/Gold/HP | `Fully understood` (أساسي) |
| `skill.*` | C2S/S2C | YES (`skill.timing` NO) | `main.gd:2789` | `sistem_beceri.js` (`3,774 L`) | passthrough | `_CharSkill` | `Fully understood` (`CONFIRMED`) |
| `inv.*` | C2S/S2C | جزئي (`4` APK فقط) | `inventory_window.gd` | `sistem_envanter.js` (`move/use/split/destroy`) | passthrough | `_Items`/`_Inventory` + `WebCharInventory` | Core `CONFIRMED`؛ `autostack/drop/sell/loadout` `Missing` |
| `loot.*` | C2S/S2C | YES | `main.gd:2528` | `gameloop.js` (`loot.pickup`) | passthrough | Shard + Web | `Fully understood` (`CONFIRMED`) |
| `party.*` | C2S/S2C | جزئي (`6` APK فقط) | `party_window.gd` | `sistem_parti.js` | passthrough | RAM (`WebPartyMatch` DB) | Core `CONFIRMED`؛ `assist/resync/buffs/delta` `Missing` |
| `guild.*` | C2S/S2C | YES (`applications` لا) | `guild_window.gd` | `sistem_lonca.js` (`1,887 L`) | passthrough | `WebGuild*` | Core `CONFIRMED` |
| `trade.*` | C2S/S2C | P2P فقط؛ **17 Caravan NO** | `trade_window.gd` / `trade_client.gd` | `sistem_ticaret.js` (P2P فقط!) | passthrough | ذري لـP2P | P2P `CONFIRMED`؛ Caravan `Missing` |
| `stall.*` | C2S/S2C | YES | `stall_window.gd` | `sistem_tezgah.js` | passthrough | ذري عند الشراء | `Fully understood` (`CONFIRMED`) |
| `teleport.*` | C2S/S2C | YES (`points` لا) | `teleport_bar.gd` | `sistem_donus-isinlanma.js` | passthrough | `WebCharMarks` | Core `CONFIRMED` |
| `pvp.cape` / `.*` | C2S/S2C | **NO** | `pvp_cape.gd:79-175` | `sistem_pvp.js:197` (`pvp.cape` فقط!) | `adapter.mjs:492-517` (**`revive` مكسور!**) | RAM فقط | `Adapter translated` + `ADAPTER_BUG_BROKEN` |
| `respawn.request` | C2S (80) | YES | `main.gd:2931` | `gameloop.js:391` | passthrough | `HP`/`Pos` | `Fully understood` (`CONFIRMED`) |
| `revive.respond` | C2S (85) | YES | `revive_prompt.gd:165` | `yerinde-dirilis` + `kucuk-sistemler` + `dirilis-unique` | passthrough | `HP`/`MP` | `Fully understood` (`CONFIRMED`) |

---

## 3. مراجعة آليات النقل والاعتمادية (`CONFIRMED`)
- **التسلسل `q` وإعادة المحاولة:** يولّد العميل `q` متزايدًا ويحتفظ بآخر `64` طلبًا (`net.gd:581-592`). **السيرفر لا يملك أي `q` deduplication أو idempotency cache** (مؤكد بـ`grep`)؛ إنما يعكس `q` داخل `err` (`server.js:2211, 3030-3035`) لإلغاء التنبؤ المحلي (`cancelByQ`). *(تنبيه: `sistem_pvp.js` لا يعكس `q`!)*
- **الرسائل المجمّعة (`batch`):** `{t: "batch", tick: <int>, d: [...]}` تُبث كل `100ms` (`server.js:3525`). **خطأ قديم أُصلح في upstream:** `batch.tick` حدث داخلي في العميل وليس رسالة سلكية (`giris.js:17-40`). `net.gd:672-676` يفك `batch` تكراريًا.
- **الأخطاء (`err` `240` و`kick` `241`):** `server.js:2209-2212` و`kickAt:2288`. رموز `kick` الحرجة: `login_elsewhere (4009)`, `device_limit (4013)`, `outdated (4026)`, `char_reset (4027)`.
- **إعادة الاتصال و`resumeToken`:** `net.gd:462, 704` يخزن `resume_token`؛ عند انقطاع بلا `kick` يحاول مرة واحدة بعد `1s`. `server.js:2125` يحتفظ بها في `Map` **بالذاكرة فقط** (`15s`، أحادي الاستخدام). **مؤكد:** لا ينجو من إعادة تشغيل العملية.
- **`P_LANE_HOLD` (`net.gd:2297`):** `["zone.init", "zone.transfer", "world.ready", "world.activate", "auth.ok", "hello", "kick"]` — تأكيد مباشر أن العميل يعامل `world.ready`/`world.activate` كإطارات تحكم عالية الأولوية!
- **فرق `caps`:** العميل يرسل `auth.caps = {"partyDelta": true}` (`net.gd:2011`)، والسيرفر الحي يرسل `hello.caps = ["worldActivate"]` (فحص سلبي).
