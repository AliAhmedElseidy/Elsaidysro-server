# التحليل الساكن لعميل JOBSRO Windows الرسمي (`JOBSRO-PC-1.1.4.zip`)

> **الغرض:** دراسة معمارية عميل Windows الرسمي للتحقق من البروتوكول والخادم المشترك مع Android فقط (Android يبقى المنصة المستهدفة الأساسية).  
> **القيود:** تحليل ساكن بالكامل (`STATIC ONLY`) — لم يُشغّل أي `.exe` أو `.bat` أو `.dll`، ولم تُعدّل الملفات الأصلية أو خدمات الإنتاج أو قواعد البيانات.

---

## 1. مصدر التحميل الرسمي وبيانات الأرشيف

- **الصفحة الرسمية:** `https://game.job-sro.com/` (`HTTP/2 200`, بدون تسجيل دخول أو CAPTCHA أو Cloudflare).
- **موضع الرابط الرسمي داخل الصفحة:** `window.JOBSRO_LINKS.pc` + زر التنزيل `<article class="card st-win">` (معلّق بتاريخ `owner 2026-11-02: PC 1.1.4`).
- **رابط التنزيل الأصلي:** `https://151.80.142.191/downloads/JOBSRO-PC-1.1.4.zip`
- **رابط التنزيل النهائي:** `https://151.80.142.191/downloads/JOBSRO-PC-1.1.4.zip` (`HTTP/1.1 200 OK`, شهادة TLS صالحة)
- **تاريخ `Last-Modified` من الخادم:** `Mon, 02 Nov 2026 17:57:36 GMT`
- **تاريخ التنزيل (UTC):** `2026-12-29T19:30:14Z`
- **مسار النسخة الأصلية (غير معدلة):** `/opt/JOBSRO_REVERSE_ENGINEERING/original_windows_client/JOBSRO-PC-1.1.4.zip`
- **ملف البيانات الوصفية:** `/opt/JOBSRO_REVERSE_ENGINEERING/original_windows_client/DOWNLOAD_METADATA.json`
- **الحجم:** **`831,133,107` بايت (`792.63 MiB`)**
- **SHA-256 (مُعاد التحقق منه بعد الاستخراج):** `4c35c3e1a06084f2d36debb557be29c82a8dbb38b8b96770feedf71191c7377c`
- **مسار الاستخراج المنفصل (صلاحيات التنفيذ منزوعة `a-x`):** `/opt/JOBSRO_REVERSE_ENGINEERING/extracted_windows_client/JOBSRO-PC-1.1.4/`

---

## 2. الجرد الكامل لجميع الملفات داخل `JOBSRO-PC-1.1.4.zip` (`7` ملفات + مجلد)

| الملف | الحجم (بايت) | التاريخ | SHA-256 | الوصف |
|---|---:|---|---|---|
| `JOBSRO.exe` | 109,273,600 | 2026-10-10 | `795973e2e8588b27e4b89af64c9f89088630c89b407bd231fb35e8b30be8420f` | مشغّل **Godot Engine v4.7.2.stable.official** (PE32+ AMD64) |
| `JOBSRO-OLDCPU.exe` | 68,226,560 | 2026-11-02 | `fd78625b93cf472a17f053608cde587f0684c6b4ee23ca53543b3681058f78d0` | نسخة **Godot Engine v4.7.2.stable.custom_build** (PE32+ AMD64) للمعالجات الأقدم |
| `JOBSRO.pck` | 1,302,817,120 | 2026-10-10 | `6263a63d9f92c98b154f2e2f848aa6ba63e3688b82ab8708621af639ff909ffd` | حزمة اللعبة الكاملة **`GDPC v4`, `engine=4.7.2`, `flags=0x2`**, **`35,212`** ملفًا |
| `override.cfg` | 652 | 2026-09-27 | `829d46b683d66c7022c2a8d774d48177ae70d41669115883e5d1c1c7d56c0082` | إعداد Godot يضيف `PcLayer="*res://pc/pc_layer.gd"` ونافذة `1600×720` |
| `JOBSRO-OLD-PC-OpenGL.bat` | 379 | 2026-10-28 | `d057ba216b5c95daeca3ed0624bdaac8cbc1830187e7ed571e5e3769440b9c5b` | تشغيل `JOBSRO.exe --rendering-driver opengl3 --rendering-method gl_compatibility` |
| `JOBSRO-OLDCPU-OpenGL.bat` | 407 | 2026-11-02 | `69ccd63a26f9b49f3ce6790e4fde86705294a1b3096a194a2aa2c8c7a6f8fb7f` | نفس وضع OpenGL لـ`JOBSRO-OLDCPU.exe` |
| `JOBSRO_PC_CONNECTION_FIX.bat` | 4,266 | 2026-10-31 | `34773995e325abc16781421297e36af719ba0c498122c0a0d5bbdb511fd3bcf8` | تثبيت شهادتي جذر Let's Encrypt (`ISRG Root X1` و`ISRG Root X2`) عبر `certutil` |

- **ملفات `.dll`:** **`0`** (لا يوجد أي DLL خاص بـvSRO أو Filter أو Proxy أو DevKit).
- **ملفات سجلات أو Manifests خارجية:** **`0`** داخل الأرشيف.

---

## 3. التحليل الساكن للملفات التنفيذية (`PE32+` — بدون تشغيل)

| الخاصية | `JOBSRO.exe` | `JOBSRO-OLDCPU.exe` |
|---|---|---|
| الصيغة / المعمارية | `PE32+` / `x86_64 (AMD64)` | `PE32+` / `x86_64 (AMD64)` |
| Subsystem | `WINDOWS_GUI` | `WINDOWS_GUI` |
| PE Timestamp (UTC) | `2026-08-17T01:40:38+00:00` | `2026-11-02T14:23:42+00:00` |
| سلسلة محرك Godot | `Godot Engine v4.7.2.stable.official` | `Godot Engine v4.7.2.stable.custom_build` |
| embedded PCK trailer (`GDPC`) | `False` (يقرأ `JOBSRO.pck` الخارجي) | `False` (يقرأ `JOBSRO.pck` الخارجي) |
| RFC 6455 WebSocket GUID | **موجود** (`258EAFA5-E914-47DA-95CA-C5AB0DC85B11`) | **موجود** |
| `jobsro_glesfix` | غير موجود (`0`) | غير موجود (`0`) |
| `CBlowFish` / `GatewayServer` / `AgentServer` / `SR_GameServer` / `DIVISIONINFO` | **صفر (`0`)** | **صفر (`0`)** |
| `game.job-sro.com` داخل الـEXE | غير موجود (`0`) — موجود داخل `JOBSRO.pck` | غير موجود (`0`) |

---

## 4. التحليل الساكن لـ`override.cfg` و`JOBSRO.pck` (`35,212` ملفًا)

### أ) الدليل الصريح في `override.cfg`
> `; The pck is the mobile game unchanged; this file only adds the thin key-map layer (res://pc/, which the Android export excludes) and the desktop window. Never shipped in the APK.`

هذا يؤكد حرفيًا أن **عميل Windows هو نفس لعبة الجوال (Godot) دون تغيير**، مع إضافة طبقة تحويل مفاتيح لوحة المفاتيح إلى لمسات شاشة (`res://pc/pc_layer.gd`).

### ب) جرد محتوى `JOBSRO.pck` (مُوثَّق في `JOBSRO_pck_files.txt`)
- **الإجمالي:** `35,212` ملفًا (`assets`: `18,775`, `.godot`: `15,988`, `scripts`: `285`, `data`: `77`, `zones`: `61`, `rc_assets`: `13`, `pc`: `6`, `addons`: `4`, `scenes`: `2`, `project.binary`: `1`).
- **الامتدادات الأهم:** `.import` (`15,984`)، `.ctex` (`11,085` — بصيغة سطح مكتب `s3tc.ctex`)، `.scn` (`3,893`)، `.webp` (`2,005`)، `.oggvorbisstr` (`1,001`)، `.json` (`860`)، `.gdc` (`141`)، `.gdshader` (`12`)، `.gdshaderinc` (`4`)، `.md` (`26`).
- **ملفات `res://pc/` (`3` سكربتات فقط):** `pc_layer.gd` (يحول `WASD`/الأسهم إلى `JOY_FINGER = 21`، و`1-8`/`F1-F4`/`Space`/`Enter`/`M` إلى نقرات الأزرار اللمسية)، `keymap_overlay.gdc`، `panel_proxy.gdc`.
- **المناطق (`res://zones/`):** `ctf`, `donwhang`, `europe`, `hotan`, `jangan`, `samarkand`, `sook_ctf`, `survival_colosseum` (`8` مناطق).
- **ملفات `.dll` / `.exe` / `.so` / Filter / Proxy / DevKit داخل `JOBSRO.pck`:** **`0`** (ملاحظة: `wall_cj_graveyard_gateway.glb` مجرد جدار ثلاثي الأبعاد، و`panel_proxy.gdc` مجرد عنصر UI).

### ج) مقارنة بروتوكول الاتصال (`project.binary` + `scripts/net.gd` + `scripts/boot/boot.gd`)
*(استخراج انتقائي `3.1 MB` فقط إلى `extracted_windows_client/static_scripts/` — لم يُستخرج كامل `1.3 GB` حفاظًا على مساحة القرص `13G` الحرة.)*

| البُعد | Windows `JOBSRO-PC-1.1.4` (`2026-10-10`) | Android `JOBSRO.apk v1.3.0` |
|---|---|---|
| `const BASE` | `"https://game.job-sro.com"` | `"https://game.job-sro.com"` |
| `const VERSION` | `"2026.09.03-d640b73"` | `"2026.09.03-d640b73"` (**متطابق**) |
| `const PROTO` | `10` | `10` (**متطابق**) |
| `SHELL_VERSION` / `manifest.json` | `4` / `%s/godot/%s/manifest.json` | `4` (`lite` → `6`) / نفس المسار |
| مسارات REST | `/api/v1/auth/login`, `/api/v1/auth/session`, `/api/v1/characters`, `/api/v1/characters/%s/enter`, `/api/v1/public/health`, `/api/v1/channels` | **نفس المسارات تمامًا** |
| منافذ vSRO (`15779` / `15884`) في `project.binary` | `False / False` | `False / False` |
| تطابقات vSRO/Blowfish في `net.gd` | **`0`** (`1,506` سطرًا) | **`0`** (`2,790` سطرًا) |
| قيد `P163_HOSTS` | غير موجود بعد في إصدار `1.1.4` (يقرأ `user://server.cfg` عبر `P19J_FILE`) | أُضيف في `v1.3.0` (`game.job-sro.com`, `dev.job-sro.com`) |

---

## 5. الخلاصة المؤكدة لربط التحقيق بالمرحلة 12

1. **إثبات نهائي 100%:** عميل JOBSRO على Windows هو **نفس عميل Android (Godot 4.7.2)** ولا يستخدم `sro_client.exe` ولا أي Filter/Proxy/DLL فوق vSRO 1.188.
2. **الخادم المشترك:** كل من Android وWindows يتصلان بنفس خادم **HTTPS REST + WSS JSON (`PROTO=10`, `https://game.job-sro.com`)**، حتى إن `JOBSRO_PC_CONNECTION_FIX.bat` مخصص فقط لتثبيت شهادتي جذر Let's Encrypt للاتصال بـHTTPS/WSS!
3. **لا توجد أي أداة وسيطة (`Filter`/`Gateway`/`Bridge`) مخفية في حزمة PC** يمكن إعادة استخدامها للاتصال بـ`SR_GameServer.exe`.
4. **ملاحظة مساحة القرص:** بعد التنزيل والاستخراج المتبقي على `/` هو **`13G` (`94%` استخدام)**.
