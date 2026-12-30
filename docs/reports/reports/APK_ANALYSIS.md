# تحليل تطبيق `JOBSRO.apk`

## 1. المصدر وسلامة الملف
- لم يكن `JOBSRO.apk` موجودًا مسبقًا على السيرفر، فتم تنزيله من رابط الإصدار الرسمي المرسل من المستخدم (`https://github.com/mohamedtahaelgabbas-spec/jobsro-download/releases/latest/download/JOBSRO.apk` -> الإصدار `v1.3.0`) إلى مجلد معزول خارج المشروع العامل:
  - النسخة الأصلية (دون تعديل): `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk`
  - نسخة العمل: `/opt/JOBSRO_REVERSE_ENGINEERING/apk_work/JOBSRO.apk`
  - الحجم: `37,619,286` بايت (`35.88 MiB`)، الحجم غير المضغوط داخل الأرشيف: `103,275,294` بايت (`753` ملفًا)
  - SHA256: `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39`
- **لم يتم تشغيل الـAPK** ولم يتم الاتصال بخدمات اللعبة الخارجية.

## 2. الهوية التقنية والمحرك
- **اسم الحزمة (Package):** `com.forumshare.game` (مع إشارات `com.forumshare.game.staging` داخل سكربتي `main.gd` و`settings_store.gd`)
- **اسم التطبيق في `project.godot`:** `JOB SRO NATIVE TRIAL` (`config_version=5`, `_custom_features="lite"`)
- **المحرك:** **Godot Engine `4.7.2.stable.jobsro_glesfix`** (نسخة مخصصة من 4.7.2 مع إصلاح GLES في `lib/arm64-v8a/libgodot_android.so`)
- **صيغة Bytecode المكتشفة:** `4.5.0-stable (ebc36a7)` — **GDSC v101**
- **المكوّنات الأصلية (Native / Plugins):**
  - `com.jobsro.display.SroDisplayPlugin` (`addons/sro_display/`)
  - `SroOverlay` (`addons/sro_overlay/`, يربط WebKit `androidx.webkit:webkit:1.11.0`)
  - الأذونات في `AndroidManifest.xml`: `INTERNET`, `ACCESS_NETWORK_STATE`, `DUMP`
  - Android Gradle Plugin `8.6.1`
- **إعدادات العرض والأداء:** `1600×720` (`canvas_items`, `expand`, `orientation=4`)، `renderer/rendering_method="mobile"`، `scaling_3d/scale=0.5`، `etc2_astc=true`، `fallback_to_opengl3=false` (و`true` لميزة `cloud`).

## 3. توافق GDRE Tools ونتائج الاستعادة
- **الأداة:** `GDRETools/gdsdecomp` الإصدار الرسمي **`v2.7.4`** (Linux headless)
- **نتيجة التوافق:** متوافق بالكامل مع حزمة Godot `4.7.2.stable` / GDSC v101 (`ebc36a7`) رغم أن قائمة `--list-bytecode-versions` تعرض آخر اسم إصدار `4.5.0-stable` (نفس إصدار البايتكود `101`).
- **نتائج الاستخراج الكامل (`extracted_apk/`):** `753` ملفًا عبر `unzip` دون أخطاء.
- **حفظ ملفات GDC الأصلية (`gdc_originals/`):** `436` ملفًا (`218` `.gdc` + `218` `.gd.remap`).
- **نتائج `gdre_tools --recover` (`recovered_godot/`, إجمالي `900` ملفًا):**
  - **السكربتات المستعادة (`.gd`):** **`218 / 218` (100.0%)** — `0` فشل، `0` ملفات فارغة أو موسومة بخطأ فك.
  - **المشاهد (`.tscn`):** **`2 / 2` (100.0%)** (`scenes/boot.tscn`, `scenes/main.tscn`).
  - **الموارد المستوردة:** `231 / 231` محوّلة (`11` lossy مع إعادة كتابة metadata، `0` فشل).
  - **تحقق MD5 داخل PCK:** `636` ملفًا تم التحقق منها، `4` ملفات متخطاة بسبب حقل MD5 فارغ.
  - **الاستخراج الاحتياطي (`--decompile`):** لم يُحتَج إليه (`attempted: 0`).
- **ملفات بقيت بصيغتها الثنائية داخل `recovered_godot/` (إلى جانب النسخ النصية/المفكوكة):** `.gdc` (`218` نسخة)، `.scn` (`2`)، `.ctex` (`11`)، `.bin` (`2`).
- **ملفات الـ3D والخرائط والصوت:** ليست داخل الـAPK (`36 MiB`)؛ يتم تنزيلها عند التشغيل من `https://game.job-sro.com` (`boot.gd`: `SHELL_VERSION = 4`، **`13`** حزمة `.pck` في `BAKED_PACKS`).

## 4. حالة السكربتات العشرة الأساسية
| السكربت | حجم `.gdc` | حجم `.gd` المستعاد | الأسطر | الدوال | الحالة |
|---|---:|---:|---:|---:|---|
| `scripts/main.gd` | 353,187 B | 384,576 B | 11,336 | 488 | RECOVERED |
| `scripts/macro.gd` | 185,857 B | 199,162 B | 6,421 | 377 | RECOVERED |
| `scripts/net.gd` | 68,271 B | 82,281 B | 2,790 | 157 | RECOVERED |
| `scripts/ui/ui_root.gd` | 63,627 B | 76,876 B | 2,328 | 120 | RECOVERED |
| `scripts/entity.gd` | 46,968 B | 51,918 B | 1,993 | 96 | RECOVERED |
| `scripts/character.gd` | 39,452 B | 45,541 B | 1,476 | 48 | RECOVERED |
| `scripts/trade/trade_client.gd` | 32,551 B | 34,748 B | 1,103 | 86 | RECOVERED |
| `scripts/ui/login/login_flow.gd` | 26,492 B | 28,469 B | 913 | 47 | RECOVERED |
| `scripts/boot/boot.gd` | 23,425 B | 24,530 B | 701 | 21 | RECOVERED |
| `scripts/jobs/job_client.gd` | 17,793 B | 19,109 B | 605 | 46 | RECOVERED |

## 5. توزيع الملفات والـJSON
- **`assets/data/`:** `123` ملف JSON صالحًا (`124` إجمالًا مع `kotlin-tooling-metadata.json`، `0` أخطاء قراءة)، أبرزها: `item_defs.json` (`3,069` عنصرًا)، `macro_skills.json` (`3,256` مهارة / `437` مجموعة)، `skill_tree/` (`13` mastery)، `zones.json` (`20` منطقة)، `shop_data.json` (`30` NPC)، `mall_catalog.json` (`39` تعريفًا / `5` تبويبات)، `alchemy_data.json` (`maxPlus: 10`, `416` خيارًا)، `trade_data.json` (`12` بضاعة / `4` وسائل نقل)، `job_suits.json` (`12` زيًا)، `pet_data.json` (`12` pet / `4` mount / `16` growthPet)، `chat_i18n_en.json` (`374` مفتاحًا).
- **توزيع الـ`.gd` (218 ملفًا):** `scripts/ui` (`108`)، `scripts` (`43`)، `scripts/fx` (`14`)، `scripts/ui/login` (`12`)، `scripts/env` (`8`)، `scripts/fx2` (`8`)، `scripts/boot` (`6`)، `scripts/events` (`5`)، `scripts/movement` (`3`)، `scripts/jobs` (`2`)، `scripts/net` (`2`)، `scripts/post` (`2`)، `scripts/audio` (`1`)، `scripts/kit` (`1`)، `scripts/trade` (`1`)، `addons/*` (`2`).
