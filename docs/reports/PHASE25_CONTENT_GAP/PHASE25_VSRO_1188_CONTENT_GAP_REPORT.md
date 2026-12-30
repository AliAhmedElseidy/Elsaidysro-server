# PHASE25_VSRO_1188_CONTENT_GAP_REPORT — فحص فجوات محتوى `vSRO 1.188` مقابل الحزم السبع الإنتاجية

> **التاريخ:** `2026-12-30` | **المرجع:** `Elsaidysro-server` (`41e0cb8`) · `Elsaidysro-android` (`b4200a7`) · `Elsaidysro-releases` (`2470616`) · `pk2_master_index.json`  
> **الوضع:** **`READ-ONLY` بالكامل** — صفر إعادة استخراج PK2، صفر تعديل على الإنتاج أو `manifest.json` أو `APK v9` أو قواعد البيانات أو `OpenSRO`، وصفر إعادة لاختبارات Phase 24.  
> **قاعدة التنزيل:** إعادة استخدام **`content6.gd`** و**`e.gz`** (`L6 / 1 MiB / mtime=0 / OS=255`) دون أي تعديل في نظام التنزيل.

---

## 1. جرد الحزم الإنتاجية السبع الحالية (فحص ثنائي مباشر `GDPC v4`)

| الحزمة | `fmt / ver` | الإدخالات | حمولة خام (MiB) | حجم `.pck` (MiB) | حجم `.pck.gz` (MiB) |
|---|---|---:|---:|---:|---:|
| `elsaidy_s6_base_imported.pck` | `v4 / 4.7.2` | `16,025` | `447.09` | `448.97` | `312.27` |
| `elsaidy_s6_jangan_world.pck` | `v4 / 4.7.2` | `491` | `40.63` | `40.68` | `22.98` |
| `elsaidy_s6_visual_recovery.pck` | `v4 / 4.7.2` | `11,951` | `171.92` | `173.30` | `149.06` |
| `elsaidy_s6_phase8_integration.pck` | `v4 / 4.7.2` | `4,279` | `144.12` | `144.59` | `112.53` |
| `elsaidy_s6_phase9_core_assets.pck` | `v4 / 4.7.2` | `169` | `7.61` | `7.63` | `5.55` |
| `elsaidy_s6_phase9_provinces.pck` | `v4 / 4.7.2` | `1,368` | `175.02` | `175.13` | `82.96` |
| `elsaidy_s6_phase16_stabilization.pck` | `v4 / 4.7.2` | `6` | `0.02` | `0.02` | `0.01` |
| **الإجمالي (`Unique`)** | `v4 / 4.7.2` | **`34,242` فريد** *(`34,289` خام)* | **`986.41`** | **`990.32`** | **`685.35`** |

- **التداخل بين الطبقات (`shadowed/overlaps`):** `47` ملفًا فقط (`0.11 MiB` — نظيف تمامًا، مع عمل `replace_files=true` بشكل صحيح!).
- **أكبر فئات المحتوى الحيّ:** `.godot/imported/` (`14,923` ملفًا، `747.49 MiB`)، `zones/` (`35` ملفًا، `143.20 MiB`)، `fx/fx2/skills` (`4,318` ملفًا، `54.62 MiB`)، `assets/map` & `ground` (`1,641` ملفًا، `37.63 MiB`)، `statics` (`6,243` وصفًا/import)، `ui/icons/fonts` (`3,181`)، `items/items_eu` (`1,592`)، `models` (`1,093`).

---

## 2. التصنيف الرباعي الحقيقي للموارد (بعد إزالة أخطاء البادئات!)

### أ. موجودة ومستخدمة (`PRESENT & USED`)
| الفئة | التغطية الفعلية | ملاحظات |
|---|---|---|
| **الأسلحة والدروع والملابس (`items` + `items_eu`)** | **`426/426` + `368/368` (`100%` من المحوّل)** | `734/744` (`98.7%`) في `item_visuals.json` |
| **الشخصيات الأساسية والركوب (`characters` + `anims`)** | **`16/16` + `3/3` (`100%` من المحوّل)** | يشمل `base.glb` (`41–56` حركة) + `ride_m/w`, `avatar_fly_m` |
| **الوحوش والـNPCs والمجسمات (`models/`)** | **`375` في الحزم** *(المتبقي `1,625` مدمج تحت `assets/static/`!)* | غائب فقط `4` ملفات تجريبية (`0.40 MiB`: `stall_real`, `sample_fox`, `.gitkeep`) |
| **المقاطعات الخمس الرئيسية (`zones/`)** | **`5/5`** (`jangan`, `donwhang`, `hotan`, `samarkand`, `europe`) | + `5/5` `move.json` (Phase 16) + `100%` `statics.json` |
| **المهارات والمؤثرات (`skills`, `fx_misc`, `.efp`)** | **`976/976`** skills · **`41/41`** `fx_misc` · **`2,086/2,086`** `.efp` (`100%`) | `item_visuals` FX: **`39/40`** |
| **الواجهات والأيقونات الأساسية (`hd_ui`, `icons`)** | **`477/478`** `hd_ui.json` · **`1,561/1,562`** `icons/` · `51/51` `hd_icons.json` | `sky`: `39/39` · `water`: `30/30` |
| **الصوت والموسيقى** | **`38/38`** MD5 موسيقى فريدة (`Music.pk2`) · **`1,005/1,031`** `audio_vsro` بالـbasename | `681/681` resolver coverage سابقًا |

### ب. موجودة على القرص / محوّلة وغير مدمجة بعد في PCK (`READY — NOT IN PCK`)
| الأولوية | المورد / المسار | العدد | الحجم الخام (MiB) | الحجم المتوقع `e.gz` (MiB) | الإجراء المقترح |
|---|---|---:|---:|---:|---|
| **P1 (مباشر)** | `app/client/assets/map/detail/` (بلاطات خريطة عالية الدقة) | **`381`** | `8.38` | `~6.8` | دمج في `Batch A` (صفر تحويل!) |
| **P1 (مباشر)** | `app/client/assets/fx/effects/` (تعريفات FX JSON) | **`2,636`** | `5.21` | `~1.3` | دمج انتقائي في `Batch A` (صفر تحويل!) |
| **P2 (مراجعة)** | `app/client/assets/vfx/sro_particles/` | **`61`** | `0.86` | `~0.5` | التحقق من استدعاء Godot قبل الدمج |
| **P2 (مراجعة بصرية)** | `app/client/assets/ui/` (`sro_ui`, `sro_resinfo`, `sro_menu`, `sro_login_v48`, `cursors`, `underbar`) | **`440`** | `4.61` | `~3.8` | **مراجعة بصرية أولًا** حتى لا تتغير هوية `JOBSRO` |
| **مؤجل / مهمل** | `app/client/assets/zones/*_deprecated` و`*_province` القديمة | `66` | `46.46` | — | **لا تُدمج** (مكررة/مهملة من عميل الويب!) |
| **مؤجل** | `app/client/assets/ground/` (`480` PNG, `220.9 MiB`) & `terrain_tiles/` (`133`) | `613` | `221.49` | — | **لا تُدمج** (مستبدلة بمصفوفات `CompressedTexture2DArray`!) |
| **مؤجل** | `app/client/assets/sounds/` (`735`) & `music/` (`15`) | `750` | `20.58` | — | **تحقق من التكرار** مع `phase8_integration` (`681/681` + `38/38`) |
| **مهمل** | `models/stall_real`, `models/sample_fox`, `manifest.json.{br,gz}` | `8` | `0.40` | — | غير مرجعية — لا تُدمج |

### ج. تحتاج تحويلًا أو معالجة (`NEEDS CONVERSION / PROCESSING`)
| الأولوية | الفئة / المصدر | العدد / الحجم | السبب / الملاحظة |
|---|---|---|---|
| **P1 (ساحات عالية القيمة)** | `3` ساحات أحداث من `JOBSRO-PC-1.1.4` (`ctf`, `survival_colosseum`, `sook_ctf`) | `21` ملفًا (`2.29 MiB` خام) | جاهزة كـassets في PC؛ تحتاج إعادة استيراد `ETC2/ASTC` لـGodot `4.7.2` Android |
| **P2 (خرائط خاصة)** | **`12` منطقة خاصة متبقية** من `zones.json` (`arena_score_8`, `arena_1v1`, `battle_arena_random`, `styria_clash`, `guild_boss_room`, `thief_village`, `zealot_hideout`, `kalia_hideout`, `charsel_create_eu`, `charsel_create_ch`, `charsel_select`, `login_roc`) | تقدير `~25–60 MiB` خام | استخراج/تحويل من `extracted_pk2/Map` & `Data` (خارج المقاطعات الخمس!) |
| **P2 (أيقونات `@2x`)** | `hd_icons.json`: **`1,738` مدخلًا** غير موجود في الحزم السبع | تقدير `~15–35 MiB` خام | متوفرة في PC `1.1.4` / `Media.pk2` — تصلح كحزمة **اختيارية** `hd_icons` |
| **P3 (ملاحة)** | `5×` `nav_p8.bin` في `JOBSRO-PC-1.1.4` | `34.5 MiB` خام | **يلزم فحص توافق `nav.gd`** قبل الدمج لتجنب تعارض حركة السيرفر |
| **P3 (حركات خارجية)** | `Data.pk2`: **`3,666` `.ban` (`135.76 MiB`)** + `811` `.bsk` (`2.95 MiB`) | `138.71 MiB` خام | **تحتاج `BSK` retargeting** — ممنوع التحويل الأعمى! |
| **مؤجل / غير مجدٍ** | `Map.pk2`: **`3,433` `.t` lightmaps (`459.65 MiB`)** | `459.65 MiB` خام | **`0/154` مبنى يملك `UV2`** — لن تظهر دون إعادة تصدير النماذج بقناة UV2 |

### د. ناقصة تمامًا من `vSRO 1.188` (`MISSING FROM SOURCE ARCHIVE`)
- **`10` أفاتارات / عتاد Cap 120** في `item_visuals.json` (غير موجودة في أرشيفات vSRO 1.188).
- **`1` ملف مؤثر نظام:** `fx/effects/system/avatar_abyss_king_body.json`.
- **`26` ملف صوت `audio_vsro.json`** (معظمها `mob_arabia/*`, `mob_jupiter/*`, `env/bell towel 3.ogg` — خارج نطاق vSRO 1.188/Cap 80!).
- **`1` أيقونة `hd_ui.json`:** `window_all__gdr_qpb_slot_6_741_71@2x.png`.
- *(القرار: **يُمنع اختراع بدائل وهمية**؛ هذه الفجوات تتطلب أرشيف عميل أحدث إن أُريد استكمالها لاحقًا.)*

---

## 3. خطة التنفيذ الموحدة بأقل وقت وتكلفة (`Additive PCKs + content6.gd + e.gz`)

**الميزة الكبرى:** بنية `shell5.packs[]` في **`APK v9` (`content6.gd`)** تسمح بإضافة حزم جديدة **دون إعادة تحميل أي بايت من الـ`685.35 MiB` الحالية**!

| الدفعة | اسم الحزمة المقترحة | المحتوى | الحجم الخام المتوقع | حجم `e.gz` المتوقع | التكلفة / الزمن |
|---|---|---|---:|---:|---|
| **Batch A** *(أولوية 1 — مباشر)* | `elsaidy_s6_p25_detail_fx.pck` | `assets/map/detail/` (`381`) + `assets/fx/effects/` (`2,636` بعد تصفية المكرر) + فحص `vfx/` (`61`) | **`~14.5 MiB`** | **`~8–10 MiB`** | **منخفض جدًا** (`~10–15` دقيقة في staging!) |
| **Batch B** *(أولوية 2 — ساحات أحداث)* | `elsaidy_s6_p25_arenas.pck` | `ctf`, `survival_colosseum`, `sook_ctf` (استيراد `ETC2/ASTC` لـGodot 4.7.2) | **`~2.3 MiB`** *(+textures)* | **`~1.5–4 MiB`** | **منخفض** (`~30` دقيقة) |
| **Batch C** *(أولوية 3 — خرائط خاصة)* | `elsaidy_s6_p25_special_zones.pck` | `charsel_*`, `login_roc`, `arena_1v1`, `arena_score_8`, `guild_boss_room`, إلخ (`12` خريطة) | **`~25–60 MiB`** | **`~15–35 MiB`** | **متوسط** (بعد تحويل `Map.pk2`) |
| **Batch D** *(اختياري — جودة `@2x`)* | `elsaidy_s6_p25_hd_icons_opt.pck` | `1,738` أيقونة `@2x` لـ`hd_icons.json` | **`~15–35 MiB`** | **`~12–28 MiB`** | **منخفض–متوسط** (مراجعة UI مطلوبة) |
| **الإجمالي (`A + B` أولًا)** | — | **أكبر عائد بأقل حجم** | **`~17–20 MiB`** | **`~10–14 MiB`** | **أسرع دفعة قابلة للاختبار!** |

**شروط بناء كل دفعة (توافق `Godot 4.7.2` + `content6.gd`):**
1. الحفاظ الصارم على المسارات (`res://assets/...`, `res://zones/...`) وحالة الأحرف (`lowercase` وفق أنظمة Linux/Android).
2. استيراد كل نسيج عبر **Godot 4.7.2 Headless** (`ETC2/ASTC`) قبل تعبئة `GDPC v4`، مع التحقق عبر `gdre_tools --list-files` و`ResourceLoader.load()`.
3. توليد `.pck.gz` بنفس إعداد Phase 24 (`gzip level 6`, `1 MiB` blocks, `mtime=0`, `OS=255`).
4. **اختبار staging معزول أولًا** (صفر مساس بـ`manifest.json` الإنتاجي أو `APK v9` أو `OpenSRO`) + أخذ نسخة احتياطية قبل أي نشر مستقبلي.
5. **ملاحظة مساحة القرص (`9.9G` متاح):** بناء الدفعات الصغيرة (`~10–35 MiB`) آمن تمامًا، ويُنصح بحذف `/opt/JOBSRO_STAGING/phase24_m3_local/cdn/` (`+686 MiB`) بعد قبول `SM-A165F` لزيادة الهامش.
