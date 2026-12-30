# المرحلة 2: المعمارية الموحدة لمنظومة `ELSAIDY SRO`

```text
Web Client (Babylon.js + mobile-hud.js) ──┐
Capacitor Shell (org.elsaidy.sro) ────────┤
Unity Android APK (org.elsaidy.sro.unity)─┼── Nginx (hag.elsaidy.org:443) ── Node.js server.js (:3000) ── Docker sro-mssql (127.0.0.1:1433)
JOBSRO Godot APK (مقترح + Adapter :3010) ─┘                                   ├── SRO_VT_ACCOUNT
                                                                               ├── SRO_VT_SHARD
                                                                               └── SRO_WEB_GAME
```

## 1. ملخص المكونات الخمسة
1. **Web Client (`/opt/sro-mobile/app/client/`):** Babylon.js مجمّع عبر Vite (`app/index-DzRqDn3Z.js`, `20,074,176 B`) + طبقة `mobile-hud.css`/`mobile-hud.js?v=3` + `manifest.json` + `sw.js`، ومعه غلاف Capacitor (`/opt/sro-mobile/android-app/`, `org.elsaidy.sro`, يحمّل `https://hag.elsaidy.org` مباشرة).
2. **Unity Android APK (`/opt/sro-mobile/unity-app/`):** Unity `2022.3.62f3` LTS (`org.elsaidy.sro.unity`, `27` ملف C# = `28,192` سطرًا)، إصدار منشور `v0.1.54` (`19.2 MiB`)، يستهلك `534.55 MB` حزم CDN (`packs.json v25`)، ويتصل بـ`wss://hag.elsaidy.org/ws` عبر `NativeWebSocket` (`PROTO=10`).
3. **JOBSRO Godot Client (`/opt/JOBSRO_REVERSE_ENGINEERING/recovered_godot/`):** Godot `4.7.2` (`com.forumshare.game`, `218` ملف `.gd` = **`125,083` سطرًا**، `16` shader، `124` JSON)، مبني من نفس أصل **`D:/FORUM-SHARE/`** (`index-DzRqDn3Z.js`)، `PROTO=10` `{t, d, q}` + `batch`.
4. **Node.js Backend (`/opt/sro-mobile/app/server/`):** `server.js` (`3,602L`)، `routes_auth.js` (`1,674L`)، `giris.js` (`329L`)، `db.js` (`291L`)، `protocol.js` (`131L`، `194` رسالة)، + `21` وحدة `sistem_*.js` (`11` مستوردة/مشار إليها مباشرة و`10` عبر التسجيل الداخلي).
5. **SQL Server (`sro-mssql`, `2022-latest`):** `3` قواعد بيانات (`SRO_VT_ACCOUNT.dbo.TB_User`، `SRO_VT_SHARD.dbo._Char`/`_User`، `SRO_WEB_GAME` لجداول `Web*` والإجراءات المخزّنة `WebGetAuth`, `WebRegisterAccount`, `WebCreateSession`, `WebResolveSession`, `WebDropSession`, `WebListCharacters`, `WebCreateCharacter`, `WebDeleteCharacter`, `WebSaveCharPos`, `WebGetSecurityQuestion/Answer`, `WebResetPassword`). **لا يتصل أي عميل (Web / Unity / Godot) بـSQL مباشرة.**

## 2. مصفوفة التوافق الموحدة عبر العملاء الأربعة والـBackend

| النظام | Web (`index-DzRqDn3Z.js`) | Unity (`28,192L` C#) | JOBSRO (`125,083L` GDScript) | Backend (`server.js` + SQL) | مركزي أم خاص بالعميل؟ |
|---|---|---|---|---|---|
| **Authentication** | `/api/v1/auth/*` (كامل) | `register/login/logout/me/session` (ينقص `forgot/*`) | نفسه + `captcha`, `forgot/email`, `password/request` | `routes_auth.js` + `SRO_VT_ACCOUNT`/`SRO_WEB_GAME` (Rate Limit `429`) | **مركزي** (Captcha/email إضافتان في JOBSRO) |
| **Sessions** | `sessionToken` + `resumeToken` | `PlayerPrefs` + `resumeToken` | `user://session.json` + `resumeToken` + `user://last_channel.cfg` | `WebCreate/Resolve/DropSession` + `resumeJetonlari` | **مركزي** (Channels غير موجودة بالسيرفر) |
| **Character list** | `GET /api/v1/characters` | مدعوم | مدعوم (`?ch=N`) | `WebListCharacters` | **مركزي** |
| **Character creation** | `POST /api/v1/characters` | مدعوم | مدعوم (`52` preset) | `charcreate.js` + `WebCreateCharacter` | **مركزي** |
| **World entry** | `POST /:id/enter` + `girisAkisi()` (`zone.ready` اختياري) | نفسه + `OnZoneInit` | نفسه + **`world.ready` → `world.activate`** | `server.js` + `giris.js` (`batch`) — لا يملك `world.ready/activate` | **فجوة صغيرة يحلّها Adapter** |
| **WebSocket** | `PROTO=10` `{t,d,q}` + `batch` | `NativeWebSocket` `PROTO=10` + `batch` | `WebSocketPeer` `PROTO=10` + `batch` + `SroOverlay` اختياري | `ws ^8.18.0` `PROTO=10` + `batch` | **متطابق جوهريًا** |
| **Movement** | `move.click/stop`, `entity.*` | مدعوم | نفسه + `autowalk.*`, `trace.*`, `view.players` | `gameloop.js`, `nav.js`, `terrain.js` | أساسي مركزي / إضافات في JOBSRO |
| **Combat** | `target.*`, `combat.*`, `skill.cast` | مدعوم + `pvp.cape`/`duel.*` | نفسه + `hwan.*`, `devil.*`, `ammo.low`, `pvp.cape.*` | `combat.js`, `sistem_pvp.js` | أساسي مركزي / أسماء PvP مختلفة قليلًا |
| **Inventory** | `inv.*`, `item.*`, `bank.*`, `stone.*` | `inv.move/use`, `loot`, `enhance`, `bank` (ناقص `split/destroy/repair`) | نفسه + `inv.autostack/drop/loadout/sell`, `alchemy.rates`, `loadout.*` | `sistem_envanter.js`, `sistem_gelistirme.js`, `sistem_banka-depo.js` | **مركزي** + إضافات JOBSRO |
| **Skills** | `3,256` مهارة (`skills.json`) | كتالوج محوّل + `skill.cast/learn`, `mastery.raise` | **`3,256/3,256`** مطابقة (`13` mastery) | `sistem_beceri.js` + `sistem_stat-ustalik.js` | **مركزي 100%** |
| **NPCs** | `npcshops.json` (`38`) | مدعوم | `shop_data.json` (`30`) + `shop.info` | `sistem_dukkan.js`, `sistem_npc-yasam.js` | **مركزي** |
| **Quests** | `quests.json` (`81`) | مدعوم | `6/6` رسائل مطابقة | `sistem_gorev.js` | **مركزي 100%** |
| **Guild** | `guild.*` (`10`) | مدعوم | نفسه + `guild.applications` | `sistem_lonca.js` + `sistem_lonca_sema.sql` | **مركزي 90%** |
| **Pets** | `pet.*`, `gpet.*`, `mount.*` | مدعوم | نفسه + `cos.cargo` (كتالوج أوسع) | `sistem_binek-pet.js` | **مركزي 85%** |

## 3. لماذا طبقة Staging Adapter أفضل من تعديل `server.js`؟
- Web وUnity يعملان مباشرةً على `server.js` دون انقطاع.
- `adapter.mjs` يعالج الفجوات الصغيرة (`health`, `channels`, `world.ready/activate`, تجاهل `client.diag`/`settings.save`, وإعادة كتابة `wsUrl`) **دون أي لمس لإنتاج `server.js` أو قواعد البيانات**.
