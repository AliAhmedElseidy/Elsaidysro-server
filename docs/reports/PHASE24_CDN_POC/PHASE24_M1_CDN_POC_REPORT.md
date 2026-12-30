# PHASE24_M1_CDN_POC_REPORT — إثبات المفهوم المعزول لضغط البلوكات (`e.gz`) والتنزيل التزايدي

> **التاريخ:** `2026-12-30T16:40:55Z` | **المساحة المعزولة:** `/opt/JOBSRO_STAGING/phase24_cdn_poc/`  
> **الحالة:** **`PASS` (جميع الاختبارات `rc=0`)** — **لم يتم لمس `manifest.json` الحيّ، أو `APK v9`، أو PCK الأصلية، أو `Nginx`، أو `PM2`، أو `PROTO=10`، أو `Market`، أو `PvP`، أو `OpenSRO`.**  
> **Cloudflare R2:** لم يُستخدم في هذه المرحلة (مصدر HTTP/1.1 محلي معزول على `127.0.0.1` بـ`Accept-Ranges: bytes` وبدون `Content-Encoding`).  
> **Android (`SM-A165F`):** غير متصل (`NO_ADB` على VPS) — اختبار التشغيل تم على `Godot 4.7.2.stable.official` Linux Headless باستخدام **`content6.gd` الأصلي دون تعديل**.

---

## 1. الملفات والبصمات (قبل ↔ بعد)

| البند | الحجم (Bytes) | SHA-256 | الحالة |
|---|---:|---|---|
| **الحزمة الأصلية (`elsaidy_s6_phase9_core_assets.pck`)** | `7,999,716` (`7.63 MiB`) | `fcd52c62eef755a4bdc030e5b2f932324490d7242a55ee90f485cf65ffd2bcb7` | **دون تغيير (`GDPC v4`, `4.7.2`)** |
| **نسخة البلوكات المضغوطة (`elsaidy_s6_phase9_core_assets.pck.gz`)** | **`5,745,560`** (`5.48 MiB`) | `0d22e62c1fb8321c8a467add266349b20d109119c5b9b95ff93b9cbe611423d7` | **`8` بلوكات × `1 MiB`, gzip level `9`, `mtime=0`, `OS=255`** |
| **السكربت الأصلي المختبَر (`content6.gd`)** | — | `06078bb68ccbf0417bacc9156e2473a622b1066a8803928fc8502e8492b1730d` | **نسخة مطابقة 100% من `Elsaidysro-android`** |
| **`manifest.json` الحيّ (الإنتاج)** | `2,266` | `066f5e453c8dc7d757d1c5491eafe3669a86cfe164304877238ad678f21c5ef2` | **دون تغيير** |

---

## 2. مقارنة أداء الضغط (`e.gz` المطابق لـ`content6.gd:267-342`)

| حجم البلوك | مستوى gzip | عدد البلوكات | الحجم المضغوط (B) | نسبة التوفير | وقت الضغط (ms) |
|---:|---:|---:|---:|---:|---:|
| `4 MiB` | `6` | `2` | `5,822,984` | `27.21%` | `407.0` |
| `4 MiB` | `9` | `2` | `5,743,722` | `28.20%` | `1,827.5` |
| `1 MiB` | `6` | `8` | `5,824,377` | `27.19%` | `365.8` |
| **`1 MiB`** *(المختار)* | **`9`** | **`8`** | **`5,745,560`** | **`28.18%` (`2,254,156 B`)** | `2,074.4` *(تحقق فك Python: `51.0 ms`)* |

**الخلاصة الهندسية:** بلوك `1 MiB` بمستوى `9` يعطي نفس التوفير تقريبًا مع **نقاط استئناف أدق 4×** على شبكات الجوال (`8` نقاط استئناف بدل `2`). أما للضغط السريع في البناء الآلي فمستوى `6` أسرع `~5.6×` بتضحية `1%` فقط. *(ملاحظة: ضغط حزمة `phase9_core_assets` — التي تحوي صورًا مضغوطة مسبقًا وGLBs — وفّر `28.18%`؛ يُتوقع توفير أكبر على الحزم الغنية بـJSON/بيانات نصية.)*

---

## 3. نتائج الاختبارات الفعلية (`Godot 4.7.2 Headless` + HTTP/1.1 Range)

| الاختبار | النتيجة | HTTP / Range | الزمن | الذاكرة | تحقق `SHA-256` |
|---|---|---|---:|---:|---|
| **Bounded Range (`0-15`)** | **`PASS`** | `HTTP 206`, `len=16`, magic `1f8b`, **`Content-Encoding: NONE`** | — | — | — |
| **Open-ended Range (`719561-`)** | **`PASS`** | `HTTP 206`, `len=5,025,999`, magic `1f8b` | — | — | — |
| **`[clean]` تحميل نظيف عبر `content6.fetch_blocking()`** | **`PASS` (`rc=0`)** | `HTTP 200`, `5,745,560 B` | `155.7 ms` *(wall `798.4 ms`)* | `MEMORY_STATIC = 23.90 MiB` | **`fcd52c62...bcb7` ✅** |
| **`[resume]` قطع وسط البلوك `1,172,032 B` (`block 0 + 123,456 B`)** | **`PASS` (`rc=0`)** | **`HTTP 206 Range: bytes=719561-` (`5,025,999 B` فقط!)** | `144.4 ms` *(wall `764.8 ms`)* | — | **`fcd52c62...bcb7` ✅** |
| **`[range_ignored]` اختبار سلبي (السيرفر يرد `200` على `Range`)** | **`PASS` (`rc=0`)** | `HTTP 200` → خطأ نظيف `"net: range ignored"` | `wall 551.9 ms` | — | `pck_exists = false` ✅ |
| **`[restart_mount]` إعادة تشغيل + تحميل أصول فعلية** | **`PASS` (`rc=0`)** | **`0` طلبات HTTP!** (`is_ok=true`, `mount_list=1`) | **`mount = 1.3 ms`** *(wall `593.8 ms`)* | `STATIC_MAX = 25.68 MiB` · **Peak RSS `108.97 MiB`** | `5/5` أصول محمّلة ✅ |

**الأصول الحقيقية التي تم تحميلها بنجاح من الـPCK المفكوك والمركَّب داخل Godot:**
1. `res://assets/static/bld_euro_esteuro_fountain01.glb` → `PackedScene`
2. `res://assets/static/bld_euro_esteuro_fountain01_0.png` → `CompressedTexture2D`
3. `res://assets/static/bld_euro_esteuro_fountain01_1.png` → `CompressedTexture2D`
4. `res://assets/static/bld_euro_esteuro_fountain01_2.png` → `CompressedTexture2D`
5. `res://assets/static/bld_euro_esteuro_fountain01_3.png` → `CompressedTexture2D`

*(كما اكتُشفت `40+` عينة صالحة داخل الحزمة منها `bld_oas_hot_portal.glb` وخرائطها.)*

---

## 4. جاهزية Android ARM64 والتخزين والذاكرة
- **كود العميل الحالي (`APK v9` / `Shell 6`):** يدعم `e.gz` بالكامل **دون أي تعديل في الكود أو إعادة بناء APK** (`content6.gd:267-342` مُثبت حرفيًا!).
- **الذاكرة المطلوبة:** `content6.gd` يفك بلوكًا واحدًا في كل مرة (`1 MiB`) مع `f.flush()`؛ الزيادة الحقيقية في الذاكرة ثابتة وصغيرة (`~24–26 MiB MEMORY_STATIC`, `~109 MiB` ذروة RSS شاملة المحرك).
- **مساحة التخزين:** يحتاج الحجم المفكوك النهائي + `64 MiB` هامش أمان (`SPACE_MARGIN`)؛ لا يُخزّن ملف `.gz` على القرص، بل يُفك مباشرة إلى `.part` أثناء البث.
- **حالة الاختبار على `SM-A165F`:** غير منفّذ بعد (`NO_ADB` على VPS)؛ يجب التحقق الفعلي على الهاتف عند ربط R2 أو مسار Nginx اختباري.

---

## 5. التنظيف والتراجع (Rollback) والخطوة التالية
- **التنظيف:** تم حذف نسخة `user://` المؤقتة وكاش `.godot/` ونسخة `content6.gd` المؤقتة. تبقّى فقط `/opt/JOBSRO_STAGING/phase24_cdn_poc/` (`5.5 MiB`: `.pck.gz`, `manifest_poc.json`, `phase24_poc_report.json`, `run_phase24_poc.py`).
- **حالة الإنتاج:** قرص VPS `12G` متاح (`95%`)، `PM2 sro-mobile` PID `3324546` لم يُمسَّ، `manifest.json` و`elsaidy_s6_phase9_core_assets.pck` الأصلية لم تتغير.
- **Rollback:** مجرد حذف `/opt/JOBSRO_STAGING/phase24_cdn_poc/` — لم يُعدَّل أي ملف إنتاجي!
- **بانتظار موافقتك قبل أي خطوة تالية:** تجهيز Bucket وRemote `rclone` لـ**Cloudflare R2** ثم نقل الحزم السبع بشكل تزايدي مع الحفاظ الكامل على النسخ الأصلية.
