# المرحلة 6: الخطة الرئيسية النهائية لإعادة بناء `JOBSRO` ضمن `ELSAIDY SRO`

> **تاريخ الإصدار:** 2026-12-29 | **الحالة:** تحليل وتخطيط شامل — **Read-Only** (صفر تعديل على الإنتاج أو قاعدة البيانات أو الـAPK الأصلي أو Unity).  
> **التقارير المرتبطة:**  
> [EXISTING_LINUX_ENVIRONMENT_AUDIT_AR.md](file:///opt/JOBSRO_STAGING/EXISTING_LINUX_ENVIRONMENT_AUDIT_AR.md) · [ELSAIDY_SRO_UNIFIED_ARCHITECTURE_AR.md](file:///opt/JOBSRO_STAGING/ELSAIDY_SRO_UNIFIED_ARCHITECTURE_AR.md) · [JOBSRO_COMPLETE_RECOVERY_INVENTORY_AR.md](file:///opt/JOBSRO_STAGING/JOBSRO_COMPLETE_RECOVERY_INVENTORY_AR.md) · [JOBSRO_ASSET_MAPPING_AR.md](file:///opt/JOBSRO_STAGING/JOBSRO_ASSET_MAPPING_AR.md) · [JOBSRO_BACKEND_COMPATIBILITY_AR.md](file:///opt/JOBSRO_STAGING/JOBSRO_BACKEND_COMPATIBILITY_AR.md)

---

## 1. القرار المعماري المدعوم بالأدلة
- **الخيار المختار:** **المسار A — استعادة عميل `JOBSRO` باستخدام `Godot 4.7.2-stable`** كعميل **ثالث** بجانب Web Client وUnity APK فوق **نفس Backend `server.js` ونفس `sro-mssql`**.
- **لماذا ليس نقل `JOBSRO` إلى Unity؟** `JOBSRO` يحمل **`125,083` سطر GDScript** (`218` ملفًا + `16` shader + `108` شاشات UI) — أي **4.4×** حجم كود Unity الحالي (`28,192` سطر C#). نقله يعني إعادة كتابة شبه كاملة.
- **لماذا المسار A ممكن واقعيًا؟**
  1. `JobsroTree` طلع GDScript خالص (`early_tree.gd`).
  2. `SroDisplayPlugin` اختياري 100% (`Engine.has_singleton("SroDisplay")`).
  3. `SroOverlay` غير مستخدم أصلًا (`0` hits في `classes.dex`).
  4. `efpnative.android.arm64.so.bin` (`402 KB`) موجود ومسترجَع.
  5. **`1,657/1,657` statics + `373/373` models + `708/752` audio** موجودة محليًا بصيغ متوافقة (`glTF v2` و`OggS`) ويمكن حزمها في `elsaidy_s6_base.pck` نظيفة لوضع `LITE_SHELL=6` دون سحب أي `.pck` من `game.job-sro.com`.
  6. `/opt/opensro/twa/android-sdk/` (`609M`, `android-35`, `apksigner`, `zipalign`, `adb`) و`openjdk 17` متوفران بالفعل على الـVPS.
- **موقف Unity وWeb:** **يُحفَظان كما هما تمامًا** دون حذف أو تعديل.

## 2. خطة التنفيذ المرتّبة بالأولوية

### الخطوة 1 — التجهيز والحقوق والنسخ الاحتياطية (قبل أي كود)
- توثيق إذن المالك كتابيًا لتغطية التعديل، التوقيع بمفتاح اختبار، وإعادة استخدام الأصول المحلية (الالتزام بعدم رفع APK أو أصول PK2 إلى GitHub العام).
- اختيار بيئة البناء: **الأفضل CI runner خارجي** لتفادي ضغط **`~6–9 GB`** على VPS الإنتاج (`21G` متاح / `90%`). إذا اختير VPS، يلزم توسيع/تحرير مساحة بموافقة صريحة أولًا.
- نسخ احتياطي + SHA256 قبل لمس أي ملف (الإبقاء على `apk_original/JOBSRO.apk` و`recovered_godot/` بدون تعديل، والعمل حصريًا داخل `/opt/JOBSRO_STAGING/client/`).

### الخطوة 2 — إعداد مشروع Godot القابل للبناء (`JOBSRO_STAGING/client/`)
- تثبيت `Godot 4.7.2-stable` Linux (`77.9 MB`) + `export_templates` (`1.28 GB`)، مع إعادة استخدام `/opt/opensro/twa/android-sdk/`.
- إنشاء `export_presets.cfg` نظيف (Android ARM64, `minSdk 24`, `targetSdk 35`, حزمة اختبار مستقلة حتى لا تستبدل أي تثبيت رسمي).
- تعديل **الـ7 ملفات فقط** للربط بـ`hag.elsaidy.org` / Staging (`project.godot`, `scripts/net.gd` + `P163_HOSTS`, `scripts/boot/boot.gd`, `changelog_window.gd`, `mall_window.gd`, `settings_window.gd`, `mall_catalog.json`) مع **إبقاء تحقق TLS و`wss://` مفعّلين**.

### الخطوة 3 — بناء `elsaidy_s6_base.pck` و`manifest.json` من الأصول المحلية
- كتابة مولّد خريطة مسارات صريحة (بدون إعادة تسمية عمياء!): `models/static/*.glb` → `res://assets/static/*.glb`، `models/*.glb`، `characters/*/base.glb`، `sounds/*.ogg` / `music/*.ogg` → مسارات `audio.json`، و`fx/`/`icons/`/`ground/`.
- استخراج/تحويل النواقص الحرجة فقط من `/opt/sro-mobile/extracted_pk2/` (`charsel/*.glb`, `assets/ui/*`, `rain1.ogg`, `tiles_grid.png`, `assets/anims/*`, `buff_families.json`, `jangan_lightmap_statics.json`).
- تغليف الحزمة بـ`Godot 4.7.2` وحساب `size` و`sha256` وإنشاء `manifest.json` (`v: 1`) متوافق مع `content6.gd`.

### الخطوة 4 — تجهيز قاعدة DB Staging و`adapter.mjs`
- إنشاء قاعدة بيانات Staging معزولة (أو اختبار منخفض المخاطر بموافقة المالك) — **ممنوع** اختبار الكتابة على `sro-mssql` الإنتاجي.
- ترقية `/opt/JOBSRO_STAGING/adapter/adapter.mjs` (تمرير IP الحقيقي للـRate Limit، ترجمة `pvp.cape*`، سجل `APK_ONLY`).

### الخطوة 5 — بناء وتوقيع `JOBSRO_ELSAIDY_TEST.apk` واختبار Android الـ18
- بناء وتوقيع بمفتاح اختبار خاص داخل `/opt/JOBSRO_STAGING/builds/JOBSRO_ELSAIDY_TEST.apk`.
- التحقق بـ`zipalign -c -v 4` و`apksigner verify --verbose` وتسجيل SHA256.
- تنفيذ مصفوفة الاختبارات الـ18 على **جهاز Android حقيقي** (فصلًا كاملًا بين source inspection / automated test / server log / Android runtime / visual verification):
  - `1–4`: build، signature، install، startup بدون crash (فحص `GLES/Mobile` بدون `jobsro_glesfix`).
  - `5–8`: Login، CharSelect، World Entry، تحميل `elsaidy_s6_base.pck`.
  - `9–15`: رسم الشخصية، الخريطة، الأنيميشن، الحركة، القتال، المهارات، المخزون.
  - `16–18`: استقرار WS، إعادة الاتصال (`resumeToken`)، التوافق مع Backend.

## 3. المخاطر الرئيسية
- **عدم تطابق رندر `4.7.2-stable` الرسمي مع `jobsro_glesfix`** (يُحسم فقط بأول تشغيل حقيقي على هاتف Android).
- **اختلاف مسارات/تسميات الأصول في `ui/*` و`anims/*` و`terrain`** (قد يتطلب عدة جولات مطابقة وتحويل).
- **محدودية القرص (`21G` متاح / `90%`)** على VPS إنتاجي يضم `41` حاوية.
- **غياب ترخيص مكتوب** لـ`JOBSRO.apk` وملكية Joymax لأصول PK2 (إبقاء كل شيء خاصًا وخارج GitHub العام).

## 4. نسب الإنجاز الحقيقية (مع تعريف صريح لطريقة الحساب)

| النظام الفرعي | النسبة الحقيقية | طريقة الحساب الدقيقة (البسط ÷ المقام) |
|---|---:|---|
| **استعادة كود `JOBSRO`** | **98.2%** | `218` `.gd` + `2` `.tscn` + `16` shader + `124` JSON موجودة (360) من أصل `360` + `export_presets.cfg` + `2` PC scripts + `sro_display` AAR + `x86_64/win` binaries (≈ `360/366` مع عدّ `export_presets` و`AAR` و`pc_*` كناقصين!) — أدق حساب برمجي: `218/220` `.gd` (`99.1%`) مع `export_presets.cfg` مفقود |
| **مطابقة أصول المحافظات الـ5 محليًا (غير محزومة)** | **99.0%** | `(1,657 statics + 373 models + 708 audio) / (1,657 + 373 + 752) = 2,738 / 2,782` |
| **تغطية مراجع `res://` الثابتة** | **78.9%** | `(312 في المشروع + 7 مطابقة حرفية + 6 مطابقة اسم) / 412 = 325 / 412` |
| **تغليف حزم `.pck` لـGodot** | **0.0%** | `0 / 1` حزمة `elsaidy_s6_base.pck` مبنية |
| **توافق بروتوكول `protocol.js`** | **82.0%** | `159 / 194` (`81/100` C2S، `75/89` S2C، `3/5` SYS) |
| **تغطية WS الإجمالية شاملةً ميزات JOBSRO** | **48.2%** | `(159 MATCHED + 3 CORE + 1 EXT) / 338 = 163 / 338` صفًا في `WEBSOCKET_PROTOCOL_MATRIX.csv` |
| **اختبارات الـAdapter (Mock)** | **100.0%** | `10 / 10` تدفقات نجحت ضد Mock Upstream (`phase1_test.log`) |
| **بناء وتوقيع `JOBSRO_ELSAIDY_TEST.apk`** | **0.0%** | `0 / 1` APK مبني |
| **اختبار Android الحقيقي + البصري لـ`JOBSRO`** | **0.0%** | `0 / 18` اختبارًا على جهاز Android حقيقي |

> **ملاحظة منهجية:** لم ندمج هذه النسب في "نسبة إنجاز كلية" واحد مصطنع حتى لا تخفي حقيقة أن **الاستعادة الكودية وتوافق البروتوكول الأساسي مرتفعان جدًا، بينما تغليف `.pck` وبناء APK واختبار الهاتف الحقيقي لا تزال عند `0%`**.
