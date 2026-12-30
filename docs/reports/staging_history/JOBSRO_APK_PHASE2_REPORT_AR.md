# تقرير JOBSRO APK — Phase 2 (تعديل العميل وإعادة البناء بتفويض)

> **تاريخ التقرير:** 2026-12-29  
> **النتيجة الحالية:** ⛔ **توقّف مُبرَّر عند مهمة التعديل/البناء (Blocked)** — لم يُبْنَ APK جديد ولم تُعدَّل ملفات التطبيق أو الإنتاج، وذلك لغياب متطلبات إلزامية حاسمة: (1) عدم توفّر المحرك المخصّص **`4.7.2.stable.jobsro_glesfix`** وقوالب تصديره، (2) غياب **Android SDK / Gradle / `zipalign` / `apksigner` / `adb`** على الـVPS، (3) غياب **جميع حزم الـ`.pck` الـ13 (`0 / 13`)**، (4) عدم وجود ملف تفويض مكتوب يحدّد نطاق الحزم والأصول والتوقيع والتوزيع، مع محدودية المساحة الحرة (**`21G` / `90%` مستخدم**).

---

## 1. التحقق من نطاق التفويض (Authorization Scope)
- **المسجّل من المستخدم:** أفاد المستخدم بتوفّر تفويض صريح من مالك مشروع `JOBSRO` لتعديل وإعادة بناء `JOBSRO.apk` ضمن النطاق الممنوح.
- **التحقق المستقل على الـVPS ومستودع GitHub:**
  - مستودع `mohamedtahaelgabbas-spec/jobsro-download`: لا يزال بدون ترخيص (`license: None`, `updated_at: 2026-10-10T22:37:18Z`).
  - لم يُعثر على ملف تفويض/رخصة/اتفاق مكتوب داخل `/opt/JOBSRO_STAGING/` أو `/opt/JOBSRO_REVERSE_ENGINEERING/` أو `/opt/`.
- **حالة البنود الفرعية للنطاق (لا تُفترض صلاحية لم تُؤكَّد):**

| البند | الحالة | ملاحظة |
|---|---|---|
| تعديل وإعادة بناء الكود المستعاد | مُصرَّح به بحسب إفادة المستخدم (بانتظار بيئة البناء) | لم ننفّذ التعديل قبل توفّر المحرك والحزم وتأكيد النطاق الكامل |
| حزم `.pck` الخارجية الـ13 | **غير مؤكّد / غير متاح** | لم تُقدَّم نسخة مخوّلة ولم تُسحب من `game.job-sro.com` |
| الأصول والموارد الفنية (PK2 / UI / صوت) | **غير مؤكّد** | لم يُؤكَّد نقلها أو إعادة استخدامها |
| توقيع APK معدّل | **غير مؤكّد** | لم نستخدم أو نلمس أي keystore موجود على الـVPS |
| التوزيع للاعبين | **غير مؤكّد** | يُعلَّق حتى توثيق النطاق الكامل |

## 2. بيئة البناء وإصدارات الأدوات
- **الذاكرة:** `11 GiB` إجمالي (`4.8 GiB` متاح).
- **مساحة القرص (`/`):** `193G` إجمالي، `172G` مستخدم، **`21G` متاح (`90%` مستخدم)**.
- **المحرك المطلوب في الـAPK الأصلي:** **`4.7.2.stable.jobsro_glesfix`** (`lib/arm64-v8a/libgodot_android.so` = `68M` — نسخة **مخصّصة** وليست بناء Godot رسميًا قياسيًا).
- **الأدوات المتوفرة vs المفقودة على الـVPS:**
  - متوفر: `openjdk 17.0.21.1`, `keytool`, `node v20.20.2`, `python3 3.12.3`.
  - **مفقود (`MISSING`):** `godot`, `godot4`, قوالب تصدير Godot (`/root/.local/share/godot/export_templates` غير موجود)، `adb`, `sdkmanager`, `gradle`, `apksigner`, `zipalign`, `apktool`, وأدلة Android SDK (`/root/Android`, `/opt/android-sdk`, `/usr/lib/android-sdk`).
- **القرار:** التزامًا بقاعدة *"عدم استخدام إصدار Godot مختلف دون إثبات التوافق"* وعدم تثبيت حزم ضخمة على VPS إنتاجي بنسبة `90%`، **لم تُثبَّت** أي أدوات بناء إضافية على الإنتاج.
- **مجلد المخرجات:** تم إنشاء `/opt/JOBSRO_STAGING/builds/` (فارغ حاليًا بانتظار البناء الفعلي).

## 3. حالة حزم `BAKED_PACKS` الـ13 (**`0 / 13` متوفرة**)
- لم يتم إنشاء أي حزم `.pck` فارغة أو وهمية، ولم يتم الاتصال بـ`game.job-sro.com` لتنزيلها.
- جميع الملفات الـ13 التالية (`scripts/boot/boot.gd:21-34`) **مفقودة محليًا** وتحتاج تزويدها من مصدر مخوّل من مالك المشروع (مع أحجامها وبصمات SHA256 للتحقق):
  - `p0001-c0c0adc59a749db8b41128bff496ace271d1402b3a6c9520a2a2a056484aae12.pck` — **MISSING**
  - `p0002-445ab78674cf9dbeb2567be1a98b9caa3ee1108c45dbd1a218e26222f37f1c03.pck` — **MISSING**
  - `p0003-bd6a88d4a061ee2d9eed7e2db6410754278ce847177d5d4c0f2d900c50ec05d1.pck` — **MISSING**
  - `p0004-65d00c5b458b5787e9c2a8f6670b0569b01a5f563ee60a10eff6ea55a2797e10.pck` — **MISSING**
  - `p0005-9b37fc5120ad70ae97c4ace8914e2585d3412314c045a42ddd3d5c449405fa72.pck` — **MISSING**
  - `p0006-e1cf7221e1f68108af0eb15211547f7f37e147ca28ee58093d96fa048562aa5c.pck` — **MISSING**
  - `p0007-fb476a4ea6327e904e349aa93bb857e8e4edc0d858c50798db84ce55ece5c594.pck` — **MISSING**
  - `p0008-cedff35186826f08e3bb343ab1205d792c599dc13101390749670b9800bff760.pck` — **MISSING**
  - `p0009-b9452f120693816fae98d0d7b76e8a50493fcf6e578dac9ad5939d570bae15be.pck` — **MISSING**
  - `p0010-30caa9c9090beed8f8485dc7e4e7719bd95f28756286da82d3a5ac34e7a4fc5b.pck` — **MISSING**
  - `p0011-2316c60312a0ddacc2d1a2e86c087c83caa062b2190ad3505db1db87add5e04f.pck` — **MISSING**
  - `p0012-cd7d12b6d2a49369a2875d680fa5af7a97381e61862a919310c4d9c10e8be3f0.pck` — **MISSING**
  - `p0013-9a6e2294ae0fc1d268b60cb1ea5988405a1685af35bd2407c43beb4eff1a8f86.pck` — **MISSING**

## 4. الملفات التي تم تعديلها
- **الإنتاج (`/opt/sro-mobile/`، Nginx، PM2، Docker، DB):** **صفر تعديلات.**
- **الـAPK الأصلي (`/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk`):** **صفر تعديلات** (SHA256: `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39` — `OK`).
- **المصدر المستعاد (`recovered_godot/`):** **صفر تعديلات** (معلّق حتى وصول المحرك المخصّص وحزم `.pck` وتأكيد نطاق التفويض الكامل).
- **الإنشاء في المرحلة 2:** مجلد `/opt/JOBSRO_STAGING/builds/` وهذا التقرير `/opt/JOBSRO_STAGING/JOBSRO_APK_PHASE2_REPORT_AR.md`.

## 5. خريطة تغييرات الدومين ونقاط النهاية (جاهزة للتطبيق فور رفع العوائق)
| الملف | الموضع الحالي | التغيير المستهدف (ضمن التفويض بعد اكتمال المتطلبات) |
|---|---|---|
| `project.godot` → `assets/project.binary` | `L59-60`: `https://game.job-sro.com` / `:8443` | توجيه إلى `https://hag.elsaidy.org` (وإعداد Staging منفصل إن وجد) |
| `scripts/net.gd` | `L13` (`BASE`), `L929` (`dev`), `L2636` (`P163_HOSTS`) | تحديث `BASE` و`P163_HOSTS` إلى `["hag.elsaidy.org"]` (مع إبقاء `TLSOptions.client()` فعّالًا و`wss://hag.elsaidy.org/ws`) |
| `scripts/boot/boot.gd` | `L36` (`BASE`) | تحديث عنوان Manifest/CDN إلى مصدر الحزم المخوّل على `hag.elsaidy.org` دون الرجوع الصامت إلى `game.job-sro.com` |
| `scripts/ui/changelog_window.gd` | `L39` (`BASE_URL`) | توجيه إلى `https://hag.elsaidy.org` |
| `scripts/ui/mall_window.gd` | `L57` (`BASE_URL`) | توجيه إلى `https://hag.elsaidy.org` |
| `scripts/ui/settings_window.gd` | `L679,909` | تحديث رابط التحديث وصفحة الحساب إلى `https://hag.elsaidy.org` |
| `data/mall_catalog.json` | `L860` (`$source` تعليق فقط) | تحديث/توثيق المصدر عند تجديد الكتالوج |
| `scripts/net/tls_trust.gd` | `TLSOptions.client()` على Android | **إبقاء التحقق من شهادات HTTPS مفعّلًا كما هو** (يدعم Let's Encrypt تلقائيًا) |

## 6. نتائج توافق البروتوكول (مفصولة بوضوح حسب نوع الاختبار)

| التدفق | Mock Test (`adapter.mjs` ↔ `mock_sro_upstream.mjs`) | Live Server Test (GET Read-Only عبر `adapter :3012 → :3000`) | Real Android Device Test |
|---|:---:|:---:|:---:|
| Health & Channels | **PASS** | **PASS** (`health` & `channels` تُرجعا `200` بدل `404` الحيّ) | **NOT RUN** |
| Register / Login | **PASS** | **NOT RUN** (ممنوع كتابة DB إنتاج) | **NOT RUN** |
| Session resume | **PASS** | **NOT RUN** | **NOT RUN** |
| Character selection | **PASS** | **NOT RUN** | **NOT RUN** |
| World initialization (`world.ready` → `world.activate`) | **PASS** | **NOT RUN** | **NOT RUN** |
| Movement | **PASS** | **NOT RUN** | **NOT RUN** |
| Skills & combat | **PASS** | **NOT RUN** | **NOT RUN** |
| Inventory (`inv.move`/`use`) | **PASS** | **NOT RUN** | **NOT RUN** |
| Pets (`pet.*`, `gpet.*`) | **PASS** | **NOT RUN** | **NOT RUN** |
| Guild (`guild.query/state`) | **PASS** | **NOT RUN** | **NOT RUN** |
| WebSocket reconnect (`resumeToken`) | **PASS** | **NOT RUN** | **NOT RUN** |

*(مرجع الاختبار: `logs/phase1_test.log` — **`10/10 PASS`** ضد Mock Upstream معزول؛ لا توجد أي اختبارات كتابة على السيرفر الحي أو على جهاز Android.)*

## 7. نتيجة بناء APK
- **لم يتم بناء APK** — لا يوجد ملف في `/opt/JOBSRO_STAGING/builds/`.
- لم تُستخدم أي أدوات ترقيع عشوائية لتعديل APK ثنائي ولم يُنتَج أي توقيع غير صالح.

## 8. التحقق من التوقيع والمحاذاة (`apksigner` / `zipalign`)
- **غير منطبق / لم يُنفَّذ** لعدم وجود APK جديد ولغياب `apksigner` و`zipalign` على الـVPS.

## 9. التثبيت والاختبار على جهاز Android حقيقي
- **لم يُنفَّذ** (`adb: MISSING`، لا يوجد جهاز/محاكي متصل، ولا يوجد APK معدّل مبني).

## 10. العوائق المتبقية (المطلوب منك لفكّ الحظر وتنفيذ البناء الحقيقي)
1. **تأكيد مكتوب/ملف لنطاق التفويض:** يشمل صراحةً (أ) الـ13 حزمة `.pck`، (ب) الأصول والموارد، (ج) التوقيع بمفتاحنا، (د) التوزيع للاعبين.
2. **تزويد المحرك المخصّص وقوالب التصدير:** `4.7.2.stable.jobsro_glesfix` (Linux editor + Android export templates) أو موافقة مالك `JOBSRO` على بناء المصدر بـGodot قياسي بعد التحقق من التوافق.
3. **تزويد حزم الـ`.pck` الـ13 الأصلية** (أو رابط نسخ احتياطي مخوّل) مع أحجامها وبصمات SHA256.
4. **بيئة بناء منفصلة (خارج هذا الـVPS الإنتاجي ذي `21G` متاح):** آلة بناء أو GitHub Actions runner يحتوي Godot + Android SDK + Gradle + `zipalign` + `apksigner` + مفتاح توقيع جديد خاص بالتطبيق.
5. **قاعدة بيانات SQL Staging منفصلة** لاختبار Register/Login/World Entry الحقيقية مع `adapter.mjs` دون لمس قاعدة بيانات الإنتاج `sro-mssql`.
6. **جهاز Android حقيقي** (أو محاكي) لتثبيت الـAPK الاختباري والتحقق من الوصول إلى `https://hag.elsaidy.org` ودخول العالم فعليًا.

---
**حالة الإنتاج الحالية:** `pm2 sro-mobile` (`online`, `PID 14792`) و`sro-mssql` (`Up 4 days`) يعملان دون أي تعديل أو إعادة تشغيل، وجميع بصمات `BASELINE_SHA256SUMS.txt` سليمة (`OK`).
