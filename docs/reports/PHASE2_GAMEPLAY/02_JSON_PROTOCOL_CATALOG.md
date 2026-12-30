# 02 — كتالوج بروتوكول JSON (`PROTO=10`, `{t, d, q}`)

> **القواعد:** لا توجد أي رسائل مُخترعة. جميع الأنواع والحقول مستخرجة مباشرةً من:
> - `/opt/sro-mobile/app/server/data/schemas.json` (`196` مخططًا موثّقًا) و`protocol.js` (`194` رسالة مسجلة)
> - `/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/scripts/**/*.gd` (الـAPK `v1.3.0`)
> - `/opt/JOBSRO_REVERSE_ENGINEERING/reports/WEBSOCKET_PROTOCOL_MATRIX.csv` (`338` صفًا)

---

## 1. صيغة التغليف والتسلسل
- **الرسالة النصية (Client → Server):** `{"t": "<name>", "d": { ... }, "q": <int>}` (`net.gd:581-585`, يزيد `_q` تلقائيًا لكل إرسال، ويحفظ آخر `64` طلبًا في `_sent[_q % 64]`).
- **مظروف الحزم المجمّعة (Server → Client):** `{"t": "batch", "tick": <int>, "d": [ {"t":...,"d":...}, ... ]}` (`giris.js:27`، و`net.gd:672-676`).
- **استرجاع الأخطاء:** السيرفر يعكس `q` داخل `err` (`{"t":"err","d":{"code":"...","q":<int>}}`) لإلغاء التنبؤ المحلي (`cast.start` / cooldown) (`server.js:3030-3035`).

---

## 2. مسارات REST (`/api/v1/*`)

| المسار | الطريقة | المرجع في العميل | الحالة في Node الحالي | الغرض |
|---|---|---|---|---|
| `/api/v1/public/health` | `GET` | `net.gd:448,499` | مفقود (يُغطيه `adapter.mjs`) | فحص جاهزية السيرفر وإعادة الاتصال |
| `/api/v1/channels` | `GET` | `net.gd:838` | مفقود (يُغطيه `adapter.mjs`) | `{kanallar, oneri, partyChannel}` |
| `/api/v1/public/security-questions` | `GET` | `login_flow.gd` | **موجود** | قائمة أسئلة الأمان للتسجيل |
| `/api/v1/auth/register` | `POST` | `login_flow.gd` | **موجود** | إنشاء حساب (`TB_User` + `WebAuth`) |
| `/api/v1/auth/login` | `POST` | `net.gd:132` | **موجود** | إرجاع `{token, sessionToken, account}` |
| `/api/v1/auth/session` | `POST` | `net.gd:144` | **موجود** | تجديد `token` عبر `sessionToken` |
| `/api/v1/auth/logout` | `POST` | `login_flow.gd` | **موجود** | إبطال الجلسة |
| `/api/v1/auth/me` | `GET` | `net.gd` | **موجود** | بيانات الحساب الحالي |
| `/api/v1/auth/forgot/question` & `/reset` | `POST` | `login_flow.gd` | **موجود** | استعادة كلمة المرور بسؤال الأمان |
| `/api/v1/auth/password/request` | `POST` | `net.gd` | مفقود | طلب تغيير كلمة مرور (APK فقط) |
| `/api/v1/auth/captcha` & `/forgot/email` | `GET/POST` | `login_flow.gd:325,872` | مفقود | استعادة عبر البريد وCAPTCHA (APK فقط) |
| `/api/v1/characters` | `GET/POST` | `net.gd:167` | **موجود** | قائمة الشخصيات / إنشاء شخصية |
| `/api/v1/characters/:id` | `DELETE` | `char_select.gd` | **موجود** | حذف ناعم (`_Char.Deleted = 1`) |
| `/api/v1/characters/:id/enter` | `POST` | `net.gd:190` | **موجود** | إرجاع `{wsUrl, ticket}` (العميل يرسل `{build}`) |
| `/api/v1/public/mall` | `GET` | `mall_window.gd:55` | مفقود (يُغطيه `adapter.mjs`) | كتالوج المتجر |
| `/api/v1/client/crash` | `POST` | `p20zf_crash_report.gd:18` | مفقود (يُغطيه `adapter.mjs`) | إرسال تقارير الأعطال |
| `/api/v1/bug-reports` & `/feature-requests` | `POST` | `ui_root.gd` | **موجود** | بلاغات الأخطاء والمقترحات |

---

## 3. كتالوج رسائل WebSocket الأساسية حسب النظام

*(الاختصار: `R/R` = طلب/استجابة، `SYNC` = بث/مزامنة مستمرة، `DB` = يتطلب حفظًا دائمًا في SQL.)*

### أ) المصادقة والنبض والتهيئة وإعادة الاتصال
| `t` | الاتجاه | `op` | `rateClass` | حقول `d` المؤكدة (النوع) | النمط | DB | المرجع |
|---|---:|---:|---|---|---|---|---|
| `hello` | S2C | 128 | — | `{worldId:string, proto:int, serverTime:number, requiredVersion?:string}` | R/R | لا | `schemas.json`, `net.gd:687` |
| `auth` | C2S | — | — | `{ticket?:string, resumeToken?:string, version:string, proto:10, client:"godot", build, caps}` | R/R | لا | `net.gd:692-698`, `server.js:3037` |
| `auth.ok` | S2C | 129 | — | `{charId:string, resumeToken:string}` | R/R | لا | `net.gd:699`, `schemas.json` |
| `ping` / `pong` | C2S/S2C | 2/130 | `ping` | `{t:number}` → `{t:number, serverTime:number}` | SYNC (`2s`) | لا | `net.gd:648-651,717`, `server.js:3087` |
| `zone.init` | S2C | 131 | — | `{zoneId:string, zoneName:string, kind:"safe"\|"field", tick:int, serverTime:number, self:{entityId,charId,name,...}}` | R/R | قراءة | `net.gd:727`, `main.gd:854` |
| `zone.transfer` | S2C | 132 | — | `{zoneId:string, wsUrl?:string, ticket?:string}` | R/R | لا | `main.gd:873`, `schemas.json` |
| `world.ready` | C2S/S2C | APK | — | C2S `{zone:string, loadMs:int}` → S2C `{zoneId,resumed,transfer,serverLoadMs}` | R/R | لا | `main.gd:673,895` |
| `world.activate` | S2C | APK | — | `{loadMs:int}` (يرفع `world_active`) | R/R | لا | `main.gd:900` |
| `env.clock` | S2C | 205 | — | `{serverTime:number, time:0..1, moonPhase:0..29, rate:0.0005}` | دخول | لا | `giris.js:44,173` |
| `world.logout` | C2S | 87 | `misc` | `{}` | R/R | **نعم** (حفظ) | `net.gd:1065` |
| `err` / `kick` | SYS | 240/241 | — | `err:{code,q?}` / `kick:{reason}` | SYNC | لا | `schemas.json`, `net.gd:705` |

### ب) الحركة والكيانات والرؤية (`Movement & Entities`)
| `t` | الاتجاه | `op` | `rateClass` | حقول `d` المؤكدة | النمط | DB | المرجع |
|---|---:|---:|---|---|---|---|---|
| `state.delta` | S2C | 133 | — | `{add:[{id,kind,modelKey,name,x,z,y,...}], upd:[...], rem:[...]}` | SYNC | لا | `main.gd:929`, `schemas.json` |
| `move.click` | C2S | 16 | `move` | `{x:number, z:number, px?:number, pz?:number}` | SYNC | **نعم** (دوري) | `net.gd:570`, `event_arena.gd:1077` |
| `move.stop` | C2S | 17 | `move` | `{px?:number, pz?:number}` | R/R | **نعم** (دوري) | `follow.gd:70`, `schemas.json` |
| `entity.move` | S2C | 134 | — | `{id:int, fx:num, fz:num, fy?:num, tx:num, tz:num, speed:num}` | SYNC | لا | `schemas.json`, `net.gd:678` |
| `entity.stop` | S2C | 135 | — | `{id:int, x:num, z:num, y?:num}` | SYNC | لا | `schemas.json` |
| `entity.teleport` | S2C | 136 | — | `{id:int, x:num, z:num, y?:num, blink?:bool}` | SYNC | **نعم** | `schemas.json` |
| `entity.hp` | S2C | 137 | — | `{id:int, hp:int, maxHp:int}` | SYNC | لا | `schemas.json` |
| `autowalk.start/stop` | C2S | APK | — | `{x, z}` / `{}` | R/R | لا | `scripts/ui/autowalk.gd:88,94` |
| `trace.start/stop` | C2S | APK | — | `{targetId:int}` / `{}` | R/R | لا | `scripts/follow.gd:68,214` |
| `view.players` | C2S | APK | — | `{n:int}` | R/R | لا | `scripts/settings_store.gd:543` |

### ج) القتال والمهارات والماستري والإحصائيات
| `t` | الاتجاه | `op` | `rateClass` | حقول `d` المؤكدة | النمط | DB | المرجع |
|---|---:|---:|---|---|---|---|---|
| `target.set` / `target.clear` | C2S | 18/19 | `move` | `{id:int}` / `{}` | R/R | لا | `main.gd:2548,2559` |
| `combat.attack` / `combat.stop` | C2S | 20/21 | `combat` | `{id:int}` / `{}` | SYNC | لا | `main.gd:2730` |
| `combat.event` | S2C | 140 | — | `{src:int, dst:int, kind:"auto"\|"skill"\|"heal"\|"dot", skillId?, statusCode?, dmg:int, mp?, imbueDmg?, imbueGroup?}` | SYNC | لا (النتيجة في `_Char`) | `schemas.json`, `net.gd:740` |
| `combat.death` | S2C | 141 | — | `{id:int, killerId:int, aid?:int}` | SYNC | **نعم** (EXP/موت) | `schemas.json` |
| `skill.cast` | C2S | 22 | `combat` | `{groupId:string, targetId?:int, gx?:num, gz?:num, stage?:1..7, aid?:int}` | R/R | لا | `main.gd:2789`, `schemas.json` |
| `cast.start` / `cast.ok` / `cast.cancel` | S2C | 138/139/196 | — | `{id,groupId,castMs,targetId?,aid?,at?,q?}` / `{groupId,readyAt}` / `{id,aid?}` | R/R | لا | `schemas.json` |
| `skill.fire` | S2C | 143 | — | `{id,skillId,targetId?,aid?,flightMs?,at?,q?}` | SYNC | لا | `schemas.json` |
| `buffs.update` / `buff.cancel` | S2C/C2S | 142/23 | `combat` | `{id,buffs:[{groupId,category,expiresAt,pool?,poolMax?,...}]}` / `{groupId}` | SYNC/R/R | جزئي | `buff_cancel.gd:21`, `schemas.json` |
| `skill.learn` / `mastery.raise` / `stats.allocate` | C2S | 34/33/32 | `progression` | `{skillId}` / `{masteryId}` / `{str:0..1000,int:0..1000}` | R/R | **نعم** | `mastery_confirm.gd:25`, `schemas.json` |
| `revive.respond` / `respawn.request` | C2S | 85/80 | `misc` | `{offerId:int, accept:bool}` / `{}` | R/R | **نعم** | `revive_prompt.gd:165`, `main.gd:2931` |
| `pvp.cape.{state,on,off,revive}` | C2S/S2C | APK | — | `{colour}` / `{choice}` (مقابل `pvp.cape` في `sistem_pvp.js`) | R/R | لا | `scripts/pvp_cape.gd:87,160,163,175` |

### د) المخزون والتجهيز والتطوير واللوت والتخزين
| `t` | الاتجاه | `op` | `rateClass` | حقول `d` المؤكدة | النمط | DB | المرجع |
|---|---:|---:|---|---|---|---|---|
| `inv.move` | C2S | 48 | `inv` | `{from:{c:"bag"\|"equip",i:0..159}, to:{c:"bag"\|"equip",i:0..159}}` | R/R | **نعم** | `main.gd:4478`, `schemas.json` |
| `inv.use` | C2S | 49 | `inv` | `{bagSlot:0..383, petTarget?:"growth"\|"mount"}` | R/R | **نعم** | `main.gd:2854`, `schemas.json` |
| `inv.split` / `inv.destroy` | C2S | 43/47 | `inv` | `{bagSlot:0..383, itemId:string, qty:1..1000}` | R/R | **نعم** | `schemas.json` |
| `inv.update` | S2C | 149 | — | `{gold:int, bag:[{itemId,qty,plus?,dur?,maxDur?,variance?,...}], ...}` | R/R | — | `schemas.json` |
| `loot.pickup` / `entity.pickup` | C2S/S2C | 50/155 | `inv` | `{id:int}` | R/R | **نعم** | `main.gd:2528`, `schemas.json` |
| `item.enhance` / `item.repair` / `stone.apply` | C2S | 53/54/39 | `inv` | التطوير/الإصلاح/إضافة الحجارة | R/R | **نعم** | `schemas.json` |
| `bank.depositGold` / `depositItem` / `withdrawItem` | C2S | 105/107/108 | `exchange` | `{npcId, amount}` / `{npcId, bagSlot, qty, slot?}` / `{npcId, bankSlot, qty}` | R/R | **نعم** | `schemas.json` |
| `chest.list` / `chest.claim` | C2S | APK | — | `{}` / `{id}` | R/R | **نعم** | `chest_window.gd:40,56` |
| `silk.redeem` | C2S | APK | — | `{bagSlot}` | R/R | **نعم** | `silk_confirm.gd:25` |

### هـ) المهام والحفلة والنقابة والاجتماعي والتجارة والمتاجر والانتقال والدردشة
| `t` | الاتجاه | `op` | `rateClass` | حقول `d` المؤكدة | النمط | DB | المرجع |
|---|---:|---:|---|---|---|---|---|
| `quest.accept` / `abandon` / `claim` | C2S | 116/117/118 | `quest` | `{questId:string}` | R/R | **نعم** | `schemas.json` |
| `quest.catalog` / `state` / `progress` | S2C | 183/184/185 | — | `{available:[...]}` / `{mine:[...]}` / `{questId,units,state}` | دخول/SYNC | قراءة | `schemas.json` |
| `party.create` / `invite` / `respond` / `leave` | C2S | 71/88/89/90 | `misc` | `{expShare,itemShare}` / `{targetId}` / `{accept}` / `{}` | R/R | لا | `ui_root.gd:884`, `schemas.json` |
| `party.update` / `party.assist` | S2C/C2S | 169/APK | — | `{partyId,leaderCharId,members:[...]}` / `{}` | SYNC | لا | `main.gd:5903`, `schemas.json` |
| `guild.create` / `manage` / `bank` / `query` / `state` | C2S/S2C | 121-124/163 | `misc`/`exchange` | `{name:3..16}` / actions / `{guild:{...}}` | R/R | **نعم** | `guild_window.gd`, `schemas.json` |
| `friend.{add,list,remove}` / `block.{add,list,remove}` | C2S | APK | — | `{name}` / `{}` | R/R | **نعم** | `social_window.gd:131-291` |
| `trade.request/respond/offerItem/setGold/confirm` | C2S | 55/56/57/59/62 | `trade` | `{targetId}` / `{accept}` / `{bagSlot,qty}` / `{gold}` / `{rev}` | R/R | **نعم** | `ui_root.gd:869`, `schemas.json` |
| `stall.open/buy/view/board` | C2S/S2C | 109/115/157/159 | `stall`/`shop` | `{title,notice,color,items}` / `{ownerId,bagSlot}` | R/R | **نعم** | `schemas.json` |
| `teleport.use` / `return.start` / `return.cancel` | C2S | 82/83/84 | `misc` | `{teleporterId,destId}` / `{}` / `{}` | R/R | **نعم** | `main.gd:2660`, `teleport_bar.gd:166` |
| `chat.send` / `chat.whisper` / `chat.recv` / `chat.pm` | C2S/S2C | 64/68/160/162 | `chat` | `{ch:"local"\|"global"\|"party"\|"guild", text:1..200}` / `{to,text}` | SYNC | لا | `main.gd:3300`, `schemas.json` |
| `pet.summon` / `gpet.summon` / `mount.use` | C2S | 65/73/69 | `inv` | `{bagSlot, settings?}` | R/R | **نعم** | `main.gd:2845`, `schemas.json` |
| `hotbar.save` / `settings.save` / `client.diag` | C2S | 31/APK/APK | — | `{v:1,page,...}` / `{v:1,data}` / `{kind,closeCode,...}` | R/R | جزئي | `ui_root.gd:1019`, `net.gd:1696,2048` |

> **إحصائية `WEBSOCKET_PROTOCOL_MATRIX.csv` (`338` صفًا):** `159` `MATCHED` + `3` `MATCHED_CORE` + `1` `MATCHED_EXT` (`pvp.cape`) + `35` `SERVER_ONLY` + `140` `APK_ONLY` (أكبر مجموعات `APK_ONLY`: `trade` القوافل `17`, `event` `12`, `market` `10`, `job` `9`, `party` `6`, `chest` `5`, `entity` `5`, `friend` `4`, `inv` `4`, `pvp` `4`, `silk` `4`, `styria` `4`, `unique` `4`).
