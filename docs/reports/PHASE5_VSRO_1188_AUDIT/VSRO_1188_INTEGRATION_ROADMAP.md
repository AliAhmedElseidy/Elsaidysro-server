# VSRO_1188_INTEGRATION_ROADMAP — خارطة التكامل الشاملة (`vSRO 1.188` ↔ `SQL` ↔ `JOBSRO Godot` ↔ `Node.js`)

> **المبادئ الملزمة:**
> 1. **عدم استبدال `JOBSRO Client`** بعميل `vSRO`، وعدم التحويل إلى بروتوكول Joymax الثنائي (`15779`/`15884`).
> 2. **الحفاظ الكامل على الهوية البصرية الحالية لـ`JOBSRO APK`** (التحسين تدريجي ومحافظ فقط، مع لقطات **Before/After** وموافقة صريحة قبل أي تغيير بصري).
> 3. **عدم تعديل الإنتاج أو قواعده أو تشغيل ملفات `.exe/.dll/.bat`.**

---

## 1. مصفوفة التوافق الرباعية الموحّدة

```mermaid
flowchart LR
    VSRO["vSRO 1.188 PK2 (106,433 files — مرجع بيانات/موارد فقط)"]
    CONV["Offline Converters (convert_sro_region.py, DDJ→PNG, BSR→GLB)"]
    CDN["Cloudflare R2 / CDN (Range 206, immutable PCKs <=150MB)"]
    GODOT["JOBSRO Godot 4.7.2 APK (Visual Baseline — PROTO=10)"]
    NODE["Node.js Backend (sro-mobile + adapter fixes merged)"]
    SQL["SQL Server 2022 Express (ACCOUNT + SHARD + WEB)"]

    VSRO -->|"Offline READ-ONLY"| CONV
    CONV -->|"Delta PCKs (no UI redesign!)"| CDN
    CONV -->|"RefData JSONs (items/skills/quests)"| NODE
    CDN -->|"HTTPS Range 206"| GODOT
    GODOT <-->|"HTTPS REST + WSS PROTO=10"| NODE
    NODE <-->|"Hybrid Persistence (MD5 TB_User + Web*)"| SQL
```

| المكوّن | يتوافق مباشرة مع... | لا يتوافق مع... | الدور المعتمد |
|---|---|---|---|
| **`vSRO 1.188 PK2`** | `SQL` (`SRO_VT_*`) وأدوات التحويل المحلية (`convert_sro_region.py`) | شبكيًا مع `JOBSRO`/`Node.js`؛ قانونيًا مع التوزيع العام غير المرخص | **مصدر مرجعي محلي (`READ-ONLY`)** لسد النواقص (`6` `.bsr`, أصوات `RIFF WAV`, بيانات خرائط/مهام) |
| **`SQL Server 2022 Express`** | `Node.js` (عبر `01..06*.sql` + `.bak`) | `03_SRO_WEB_GAME.bak` (SQL 2025)؛ لا يعمل مع `SR_GameServer` بالتوازي مع `Node` | **مخزن البيانات الدائم** (`SRO_STG_*` في Staging، ثم الإنتاج لاحقًا) |
| **`JOBSRO Godot Client`** | `Node.js` (`PROTO=10`, بعد دمج `world.ready`/`activate`/`hello.caps`/`pvp.cape.*`) | `sro_client.exe` وبروتوكول Joymax الثنائي | **العميل الأساسي والمرجع البصري الثابت (`Visual Baseline`)** |
| **`Node.js Backend`** | `JOBSRO Godot Client` + `SQL` (`TB_User` + `_Char` + `Web*`) | `SR_GameServer.exe` (`MagParam`, `InventorySize=397`, `FNV-1a` QuestID) | **الخادم الرسمي المعتمد** للبناء والتوسعة (`P0 → P3`) |

---

## 2. خارطة الطريق العملية (مراحل منخفضة المخاطر)

### المرحلة 0 — التحضير والحماية (قبل أي تنفيذ)
1. **تحرير مساحة على `/` (`13G` متاحة / `94%`)** قبل أي Restore أو تحويلات جديدة.
2. تثبيت سياسة **Before/After Screenshots** لأي تعديل يمس واجهة Godot (`HUD / Inventory / Character / Skills / Map`).
3. **مراجعة قانونية:** توثيق وضع التراخيص لأصول `vSRO`/Joymax و`FORUM-SHARE` (`license: None`) و`JOBSRO` قبل أي نشر عام للـCDN أو الـAPK.

### المرحلة 1 — تشغيل نواة اللعب الجماعي في Staging (`P0`)
1. إنشاء قواعد **`SRO_STG_ACCOUNT` / `SRO_STG_SHARD` / `SRO_STG_WEB`** من `.bak` + `01..06` (تخطّي `07_bakim_CleanDB.sql` تمامًا!).
2. إصلاح عيوب `adapter.mjs` الثلاثة (`pvp.cape.revive`, `CF-Connecting-IP` CIDR, `manifest_imported.json`) + حقن `hello.caps: ["worldActivate"]` + تتبع `wasResumed`/`isAuthed`.
3. إصلاح عيوب `Node.js` الحرجة في فرع Staging: `hizSiniri` (`gozlem: false`), حفظ `ch.dead` (عدم قص `HP` إلى `1`), قفل `konumuKaydet` عند `close`, إكمال `ilerlemeImzasi` (`y/zone/dead`), وإضافة `q` idempotency cache.
4. تنفيذ اختبارات القبول الـ`16` (`PHASE3/09_STAGING_E2E_TEST_PLAN.md`) على جهازي Android.

### المرحلة 2 — إكمال الأصول الناقصة عبر `vSRO 1.188` دون تغيير الهوية البصرية (`P1`)
1. تحويل الـ**`6` نماذج `.bsr`** الناقصة في `remaining_assets_report.json` (`box`, `idol_china`, `idol_europe`, `lizard`, `getflag`, إلخ) + الـ`7` أصوات `RIFF WAV` → `.ogg` (تجنبًا لمشكلة `OggS`-as-`.wav`!) وإضافتها في **Delta PCK صغير** (مثل `patch_missing_v1.pck`).
2. التحسين المحافظ فقط للواجهات الحالية: وضوح الأيقونات (`Media/icon/` `PNG` جاهزة!), تصحيح المحاذاة، أهداف اللمس `>=48px`، مع مقارنة Before/After.
3. دمج `+64` عنصرًا ناقصًا في `data/items.json` وإضافة `inv.autostack/drop/sell`, `party.resync/assist`, `autowalk`, `trace`, `loadout.get`.
4. نشر الحزم عبر **Cloudflare R2** بشرائح `<=150 MB` + `Range 206` + `manifest.json` (`no-cache`) + `immutable`.

### المرحلة 3 — الأنظمة الاجتماعية والتجارية (`P2`)
1. بناء وحدات clean-room نظيفة داخل `Node.js`: `friend.*`/`block.*`, `chest.*`, `silk.*`, `market.*` (غلاف حديث فوق `borsa`/`WebExchange*` أو جدول escrow جديد)، و`captcha`/`forgot/email`.
2. توسيع `quests.json` (اختياريًا) من `vSRO questdata.txt` (`712` صفًا) و`mobs.json` من `characterdata_*.txt` مع الحفاظ على توازن Cap 80.

### المرحلة 4 — الأنظمة الكبرى (`P3` بعد استقرار الإطلاق)
1. **Job / Caravan System** (`job.*`, `caravan.*`, `trade.*` — `30` رسالة) بالاستعانة بتفاصيل `job_suits.json` و`trade_data.json` من العميل.
2. **Events / Arenas / Channel 10** (`CTF`, `Styria`, `Solo Unique`, `Guild Boss`) و**multi-channel** (إضافة قنوات منطقية فقط عند تجاوز سعة قناة واحدة).
3. **Fortress War / Magic Pop / Academy** (من بيانات `vSRO 1.188` المرجعية فقط — لأنها غير موجودة حتى في `JOBSRO APK v1.3.0`).

---

## 3. قائمة تحقق سريعة لما يُنقل مباشرةً مقابل ما يُحوَّل أو يُعاد بناؤه
- **يُنقل مباشرة (مع فحص قانوني):** `Music.pk2/*.ogg` (`45`), `Media/*.png` (`18,908`), `Particles/textures/*.png` (`868`), `Data/prim/snd/*.wav` الحقيقية (`RIFF`).
- **يُحوَّل بالأدوات القائمة:** `Map.pk2` (`convert_sro_region.py`), `Data.pk2` (`BSR/BMS/BMT/BAN → GLB`), `.nvm` (`nav.bin` / OBB).
- **يُعاد بناؤه clean-room:** `.efp` FX2 particles (أو ربطها بـ`efpnative`), شيدرز GLES3، منطق `market`/`caravan`/`events`/`friends`/`chest` في `Node.js`، وخطوط مرخّصة حرة.
- **ممنوع نقله أو تشغيله:** `sro_client.exe`, `GFXFileManager.dll`, `Pk2Writer.dll`, `xtrap.dat`, الخط التجاري `영문서체.ttf`, وبروتوكول Joymax الثنائي.
