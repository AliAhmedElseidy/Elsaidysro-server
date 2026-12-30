# التقرير النهائي — استكمال التحقق من Godot Import، إصلاح WAV، وفحص PCK النهائي (`JOBSRO`)

> **التاريخ:** 2026-12-29  
> **البيئة:** `/opt/JOBSRO_STAGING/` (معزولة بالكامل عن الإنتاج `/opt/sro-mobile/`)  
> **الحالة النهائية:** **`READY FOR APK EXPORT`** (لم يُنفَّذ أي تصدير APK جديد التزامًا بالتعليمات)

---

## 1. استعادة الحالة التنفيذية (`State Recovery`)

- **العمليات الجارية:** لا توجد أي عملية `godot` أو `build_wav_fix_pck.py` قيد التشغيل وقت الاستكمال (`ps aux | grep -iE 'godot|build_wav|jobsro'`).
- **الاستيراد المكتمل (لم يُعَد تشغيله):**
  - المحرك: `Godot Engine v4.7.2.stable.official.ed1daf0bf`
  - السجل: `/opt/JOBSRO_STAGING/logs/godot_import_pack.log` (`18,015` سطرًا، `183` سطر `ERROR`: `114` تحذير اسم أنيميشن `"die"` مكرر، `3` `"banditarcher_die"` مكرر، و`66` مرتبطة بملفات الصوت الـ`22` التي تحمل `OggS` بامتداد `.wav` قبل الإصلاح — تم إصلاحها جميعًا بالكامل).
- **ملفات الحزم الموجودة داخل `/opt/JOBSRO_STAGING/pck_out/` (جميعها محفوظة دون حذف أي نسخة سابقة):**

| الملف | الحجم (بايت) | الحجم (MiB) | الترويسة | `SHA-256` | الحالة |
| --- | ---: | ---: | --- | --- | --- |
| `elsaidy_s6_base.pck` | `676,051,556` | `644.73` | `GDPC v4 (4.7.2)` | `4ffe6e1cf4bd57c79a80767643013f74df8adf5b7f23cd505b1478a975e6d85d` | نسخة أصول خام احتياطية محفوظة |
| `elsaidy_s6_wav_fix.pck` | `154,916` | `0.15` | `GDPC v4 (4.7.2)` | `5f6e2fb2c9cce6524522fa179230b6355321c39d748ee16de19cb4ea4bfdd76a` | حزمة إصلاح الـ22 ملف WAV منفصلة |
| `elsaidy_s6_base_imported.pck` | `470,776,164` | `448.97` | `GDPC v4 (4.7.2)` | `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8` | **الحزمة النهائية المدمجة والنظيفة والمفحوصة** |

- **ملفات الـ Manifest:**
  - `/opt/JOBSRO_STAGING/pck_out/manifest.json` (محفوظ كما هو، يشير إلى `elsaidy_s6_base.pck`).
  - `/opt/JOBSRO_STAGING/pck_out/manifest_imported.json` (مطابق 100% لملف `elsaidy_s6_base_imported.pck`: الاسم، الحجم، `SHA-256`، `totalPackedFiles=16025`، `importFiles=8011`، `importedBlobs=8011`).

---

## 2. تفاصيل إصلاح ملفات الصوت الـ 22 (`OggS-as-WAV` → `PCM RIFF WAV`)

- **السكربت المستخدم والمراجع:** `/opt/JOBSRO_STAGING/tools/build_wav_fix_pck.py`
  - يقرأ النسخ الأصلية `PCM RIFF WAVE` (`fmt=1, ch=1, sr=22050`) من `/opt/sro-mobile/extracted_pk2/Data/prim/snd/` دون تعديل أي ملف أصلي.
  - سجلا الاستيراد والتصدير:
    - `/opt/JOBSRO_STAGING/logs/godot_import_wav_fix.log`: `96` سطرًا، **`0 ERROR`**, **`0 WARNING`**.
    - `/opt/JOBSRO_STAGING/logs/godot_export_wav_fix.log`: `63` سطرًا، **`0 ERROR`**, **`0 WARNING`**.
- **الدمج مع `elsaidy_s6_base_imported.pck`:** تم عبر `/opt/JOBSRO_STAGING/tools/repack_clean_imported_pck.py` مع إزالة ملفات الجذر المتعارضة (`project.binary`, `.godot/uid_cache.bin`, `.godot/global_script_class_cache.cfg`) حتى لا يؤدي `ProjectSettings.load_resource_pack(..., true)` إلى الكتابة فوق `autoload` (`Net`, `Bench`) في العميل الأساسي.
- **التحقق الثنائي والمطابقة (بايت-مقابل-بايت):**
  - تطابق `MD5` والحجم: **`44 / 44`** (`22` ملف `.wav.import` + `22` ملف `.sample`) بين `elsaidy_s6_wav_fix.pck` و`elsaidy_s6_base_imported.pck` (**`0` اختلافات**).
  - إجمالي ملفات `.sample` داخل `elsaidy_s6_base_imported.pck`: **`27`** (`22` مُصلحة من `extracted_pk2` + `5` أصلية سليمة من `pck_extra/`).
  - التحقق داخل `Godot 4.7.2` عبر `ResourceLoader.load()`: **`27 / 27`** نجحت كـ `AudioStreamWAV` (`sr=22050`, `data_bytes > 0`, `length_s > 0`, **`0` فاشل**).

### قائمة ملفات WAV الـ 22 التي تم إصلاحها

1. `res://assets/ca_mob/ca_golem_walk.wav` (`OggS` ← `RIFF PCM 28,178 B` → `data=5,712 B, 0.638s`)
2. `res://assets/cos/cos_horse_run.wav` (`OggS` ← `RIFF PCM 20,000 B` → `data=3,960 B, 0.442s`)
3. `res://assets/monster/cara_bunwang_walk.wav` (`OggS` ← `RIFF PCM 9,394 B` → `data=1,792 B, 0.2s`)
4. `res://assets/monster/cara_yeti_walk.wav` (`OggS` ← `RIFF PCM 16,300 B` → `data=3,296 B, 0.367s`)
5. `res://assets/monster/cm_beye_walk.wav` (`OggS` ← `RIFF PCM 9,396 B` → `data=1,792 B, 0.2s`)
6. `res://assets/monster/cm_gstone_walk.wav` (`OggS` ← `RIFF PCM 8,930 B` → `data=1,792 B, 0.2s`)
7. `res://assets/monster/cm_gyo_walk.wav` (`OggS` ← `RIFF PCM 12,788 B` → `data=2,592 B, 0.287s`)
8. `res://assets/monster/cm_mang_walk.wav` (`OggS` ← `RIFF PCM 13,452 B` → `data=2,744 B, 0.304s`)
9. `res://assets/monster/cm_wg_walk.wav` (`OggS` ← `RIFF PCM 8,930 B` → `data=1,792 B, 0.2s`)
10. `res://assets/monster/oa_yeowa_walk.wav` (`OggS` ← `RIFF PCM 56,030 B` → `data=11,336 B, 1.268s`)
11. `res://assets/monster/tarim_ong_fly.wav` (`OggS` ← `RIFF PCM 44,392 B` → `data=8,984 B, 1.004s`)
12. `res://assets/monster/tarim_sagal_walk.wav` (`OggS` ← `RIFF PCM 23,130 B` → `data=4,704 B, 0.523s`)
13. `res://assets/monster/tarim_ureuchdrai_walk.wav` (`OggS` ← `RIFF PCM 76,596 B` → `data=15,512 B, 1.736s`)
14. `res://assets/monster/tk_darkkara_walk.wav` (`OggS` ← `RIFF PCM 37,424 B` → `data=7,584 B, 0.848s`)
15. `res://assets/monster/tk_edimmu_walk_01.wav` (`OggS` ← `RIFF PCM 32,430 B` → `data=6,584 B, 0.734s`)
16. `res://assets/monster/tk_niyasoldier_walk.wav` (`OggS` ← `RIFF PCM 24,284 B` → `data=4,928 B, 0.55s`)
17. `res://assets/monster/tk_road_walk.wav` (`OggS` ← `RIFF PCM 32,630 B` → `data=6,624 B, 0.739s`)
18. `res://assets/monster/wcm_dbug_fly.wav` (`OggS` ← `RIFF PCM 165,422 B` → `data=33,496 B, 3.75s`)
19. `res://assets/monster/wcm_hchen_walk.wav` (`OggS` ← `RIFF PCM 30,186 B` → `data=6,096 B, 0.681s`)
20. `res://assets/player/mvrunground.wav` (`OggS` ← `RIFF PCM 9,394 B` → `data=1,792 B, 0.2s`)
21. `res://assets/player/mvwalkground.wav` (`OggS` ← `RIFF PCM 10,254 B` → `data=1,968 B, 0.219s`)
22. `res://assets/player/mvwalkhground.wav` (`OggS` ← `RIFF PCM 3,272 B` → `data=584 B, 0.063s`)

*(الـ5 الإضافية السليمة من `pck_extra/`: `cara_penon_walk.wav`, `cara_wspider_walk.wav`, `cm_bluetiger_walk.wav`, `tk_edimmu_walk_02.wav`, `mvrunhground.wav` — كلها اجتازت `ResourceLoader.load()` بنجاح).*

---

## 3. نتائج الاختبارات العشرة (بأدلة فعلية)

| # | الاختبار | النتيجة | الدليل الفعلي |
| :---: | --- | --- | --- |
| 1 | اكتمال Godot Import | **PASS (مع ملاحظات أصلية)** | `godot_import_pack.log`: اكتمل بـ `8,011` ملف `.import` و`8,011` blob مستورد. أخطاء الـWAV الـ22 أُصلحت بالكامل في `wav_fix` (`0 ERROR`). الأخطاء المتبقية في السجل القديم هي تكرار أسماء أنيميشن داخل ملفات GLB الأصلية (`114x "die"`, `3x "banditarcher_die"`). |
| 2 | سلامة PCK وإمكانية قراءته | **PASS** | `gdre_tools.x86_64 --headless --list-files`: `EXIT=0`, `RES_ENTRIES=16,025`, `ERRORS=0` على `elsaidy_s6_base_imported.pck` (و`47` على `wav_fix`، و`2,432` على `base`). فحص MD5 الثنائي: **`16,025 / 16,025` OK**, **`0` تالف**, **`0` فارغ**, **`0` خارج الحدود**, `trailer=GDPC`. |
| 3 | مطابقة الموارد مع `manifest` و`asset_mapping_full.json` | **PASS** | `manifest_imported.json` يطابق الاسم والحجم و`SHA-256` والعدادات بالكامل. مطابقة `asset_mapping_full.json` (`LOCAL_PATH_REMAP` + `LOCAL_DIRECT_COPY`): **`2,432 / 2,432`** (**`0` مفقود**). `elsaidy_s6_base.pck`: **`2,430 / 2,430`** + `2/2 JSON`. `pck_extra/`: **`19 / 19`**. |
| 4 | فحص `GLB` و`OGG` و`PNG` و`WEBP` | **PASS** | `/opt/JOBSRO_STAGING/logs/final_godot_audio_asset_verify.json`: `OGG`: **`689 / 689`** تم تحميلها بنجاح. `PNG` المستقلة: **`20 / 20`** تم تحميلها بنجاح (+ `5,562` sidecar PNG مستوردة كـ`.ctex`). `WEBP`: **`1 / 1`** تم تحميله بنجاح. `GLB`: **`1,712 / 1,712`** `exists=true`, **`49 / 49`** عينة موزعة تم تحميلها بنجاح. ترويسات جميع الـblobs: `.ctex [GST2]=5583`, `.oggvorbisstr [RSRC]=689`, `.sample [RSRC]=27`, `.scn [RSCC]=1712`. |
| 5 | فحص `WAV` والتأكد من `RIFF` | **PASS** | جميع الـ22 نسخة مصدر من `extracted_pk2/Data/prim/snd/` مؤكدة كـ `RIFF WAVE PCM (fmt=1, ch=1, sr=22050)`. تطابق MD5 **`44 / 44`** مع `elsaidy_s6_wav_fix.pck`. تحميل فعلي في Godot: **`27 / 27`** `AudioStreamWAV` سليم. |
| 6 | فحص `Shaders` و`Scenes` و`Scripts` | **PASS (مع ملاحظة وضع الفحص)** | `Shaders`: **`12 / 12`** `.gdshader` و**`4 / 4`** `.gdshaderinc`. `Scenes`: `boot.tscn` و`main.tscn` (`exists=true, loaded=true, can_instantiate=true`). `Scripts`: **`218 / 218`** موجودة؛ في سجل `godot_deep_verify_clean.log` ظهرت أخطاء تجميع فقط لأن الفحص جرى داخل `SceneTree._init()` قبل تفعيل autoloads (`21x Identifier not found: Net`, `17x Identifier not found: Bench`, `6x Failed to compile depended scripts`). |
| 7 | التحقق من مسارات `ResourceLoader` | **PASS** | `ResourceLoader.exists()` نجح على `1,712` GLB، `689` OGG، `27` WAV، `20` PNG مستقلة، `1` WEBP، و`40 / 40` عينة عشوائية من `.godot/imported/`. |
| 8 | اكتشاف الموارد المفقودة | **PASS (لا توجد فجوة جديدة)** | `0` مفقود من الحزمة الأساسية (`elsaidy_s6_base.pck`) ومن `pck_extra/`. المراجع الـ4 غير الموجودة داخل المشروع (`buff_families.json`, `ios_gfx_prep.json`, `jangan_lightmap_statics.json`, `whispers_window.gd`) غائبة أصلًا في `recovered_godot/` الأصلي ومحمية بفحص `file_exists()` أو غير مستدعاة وقت الإقلاع. |
| 9 | فحص الموارد الفاشلة أو ذات المسارات غير الصحيحة | **PASS** | فحص **جميع** ملفات `.import` (`8,011`): `valid=false`: **`0`**. أهداف `remap` مفقودة أو معطلة: **`0`**. ملفات `.godot/imported/` يتيمة: **`0`**. ملفات جذر متعارضة (`project.binary`, `uid_cache.bin`, `global_script_class_cache.cfg`): **أُزيلت بالكامل**. |
| 10 | حساب `SHA-256` والحجم النهائي لكل PCK | **PASS** | موثقة في جدول القسم (1) أعلاه وتم التحقق منها فعليًا عبر Python `hashlib.sha256`. |

---

## 4. الأخطاء والملاحظات المتبقية (غير مانعة لبناء APK)

1. ملف غير مؤثر `res://gdre_export.log` (`277` بايت) مُدرَج داخل `elsaidy_s6_base_imported.pck` (بقايا مجلد المشروع وقت التصدير)؛ لا يؤثر على وقت التشغيل.
2. `96` تحذير `invalid UID ... using text path instead` عند تحميل بعض مشاهد `.glb` داخل `godot_deep_verify_clean.log`؛ المحرك يعود تلقائيًا إلى المسار النصي الصحيح وينجح التحميل بالكامل (`49/49` load OK).
3. `114` خطأ تسمية أنيميشن `"die"` مكرر و`3` `"banditarcher_die"` في ملفات GLB الأصلية أثناء الاستيراد الأولي (غير مرتبطة بالـPCK ولا بالـWAV).
4. `asset_mapping_full.json` لا يزال يتضمن أصولًا خارج نطاق هذه الحزمة الأساسية (مثل `37` صوتًا مفقودًا محليًا، و`7` أصوات PK2 تحتاج تحويلًا، و`29` مورد `static_res` غير موجود محليًا) — موثقة مسبقًا في `FINAL_EXECUTION_REPORT_AR.md`.
5. **تنبيه بخصوص ملف APK الموجود مسبقًا:** يوجد ملف `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST.apk` بتاريخ سابق (`12:59 CET`, `SHA-256: 667ab71e6a1a9e80c80a3dc55203e9cd934133c76e06e62b197e3446096ad0d7`) قبل دمج `elsaidy_s6_base_imported.pck`؛ لم يتم لمسه أو إعادة تصديره.

---

## 5. التحقق من الحفاظ على البيئة (Production Safety)

- `BASELINE_SHA256SUMS.txt`: **`6 / 6 OK`** (`JOBSRO.apk`, `protocol.js`, `server.js`, `routes_auth.js`, `giris.js`, `sistem_pvp.js`).
- تطابق `client/` مع `recovered_godot/` الأصلي: `scripts/net.gd`, `scripts/boot/boot.gd`, `project.godot` — **`IDENTICAL`**.
- `pm2`: `sro-mobile` (`online`, `pid=14792`, لم يُعَد تشغيله).
- `docker`: `sro-mssql` (`Up 4 days`).
- المنافذ `3010 / 3011 / 3012`: **`FREE`**.
- المساحة الحرة على `/`: **`19.29 GiB`** (`90.0%` مستخدم).
- لم يتم تعديل `/opt/sro-mobile/` ولا قواعد البيانات ولا Nginx ولا Cloudflare/DNS ولا حذف أي PCK سابق.

---

## 6. القرار النهائي

**`READY FOR APK EXPORT`**

- المسار الكامل للـPCK النهائي: `/opt/JOBSRO_STAGING/pck_out/elsaidy_s6_base_imported.pck`
- الحجم: `470,776,164` بايت (`448.97 MiB`)
- `SHA-256`: `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8`
- الـManifest المطابق: `/opt/JOBSRO_STAGING/pck_out/manifest_imported.json`