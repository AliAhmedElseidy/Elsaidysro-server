# 01 — التحليل الساكن العميق لعميل JOBSRO Windows (`JOBSRO-PC-1.1.4`)

> **تاريخ الفحص:** `2026-12-29` (`19:30Z–19:45Z`) | **الوضع:** `READ-ONLY / STATIC ONLY` (لم يُشغَّل أي `.exe` أو `.bat` أو `.dll`).  
> **المسار الأصلي (غير معدل):** `/opt/JOBSRO_REVERSE_ENGINEERING/original_windows_client/JOBSRO-PC-1.1.4.zip` (`831,133,107` B، `SHA-256: 4c35c3e1a06084f2d36debb557be29c82a8dbb38b8b96770feedf71191c7377c`).

---

## 1. جرد الحزمة والثنائيات
- `JOBSRO.exe` (`109,273,600 B`, `PE32+ AMD64`, `WINDOWS_GUI`, `2026-08-17T01:40:38Z`) — `Godot Engine v4.7.2.stable.official`.
- `JOBSRO-OLDCPU.exe` (`68,226,560 B`, `PE32+ AMD64`, `WINDOWS_GUI`, `2026-11-02T14:23:42Z`) — `Godot Engine v4.7.2.stable.custom_build`.
- `JOBSRO.pck` (`1,302,817,120 B`, `GDPC v4`, `engine=4.7.2`, `flags=0x2`, `35,212` ملفًا).
- `override.cfg` (`652 B`): يضيف `PcLayer="*res://pc/pc_layer.gd"` وينص حرفيًا أن `JOBSRO.pck` هو نفس لعبة الجوال دون تغيير.
- `JOBSRO-OLD-PC-OpenGL.bat` و`JOBSRO-OLDCPU-OpenGL.bat`: يضيفان `--rendering-driver opengl3 --rendering-method gl_compatibility`.
- `JOBSRO_PC_CONNECTION_FIX.bat` (`4,266 B`): يثبّت شهادتي جذر Let's Encrypt (`ISRG Root X1`, `ISRG Root X2`) في مخزن المستخدم على Windows.
- **صفر ملفات `.dll`**، **صفر ملفات Filter/Proxy/DevKit**.

---

## 2. نتائج المسح الكامل لجميع الـ`146` سكربتًا في `JOBSRO.pck`
تم فك جميع ملفات `.gdc` (`141` سكربت لعبة + `3` `res://pc/` + `2` `addons/`) عبر `gdre_tools v2.7.4 --recover --scripts-only --force-bytecode-version=4.5.0-stable` (خلال ثانيتين) ثم مسحها ساكنًا وحذف النسخة المؤقتة `/tmp/pc_rec_scripts`:

- **الروابط (`URLs`):** `https://game.job-sro.com`، `https://game.job-sro.com:8443`، و`http://www.w3.org/2000/svg` (SVG محلي).
- **أسماء المضيفين (`Hosts`):** `game.job-sro.com` فقط (`dev.job-sro.com` غير موجود بعد في بناء `1.1.4`).
- **عناوين IP ثابتة داخل السكربتات:** **صفر (`0`)** (`151.80.142.191` يأتي ديناميكيًا من `manifest.json`، وليس مكتوبًا في السكربت!).
- **المنافذ غير القياسية:** **`8443` فقط** (بيئة staging القديمة `https://game.job-sro.com:8443`). صفر إشارات لـ`15779`, `15884`, `15880`, `15882`, `32000`, `1433`, `6379`.
- **مسار WebSocket:** **`"/ws"`** فقط.
- **ملفات `res://pc/` (ميزات PC فقط):**
  - `pc_layer.gd` (`390 L`): يربط `net.status` لاكتشاف `"ws connect"` فقط لتبديل ملف اختصارات الكيبورد حسب اسم الشخصية، ويدير وضع النافذة (`windowed`/`maximized`/`fullscreen`). **صفر مكالمات HTTP/WS مخصصة.**
  - `keymap_overlay.gd` (`305 L`): واجهة عرض/تعديل اختصارات المفاتيح (`0` إشارات شبكة).
  - `panel_proxy.gd` (`9 L`): عنصر UI وسيط (`0` إشارات شبكة).

---

## 3. التحديث والـManifest وملفات التشخيص والخدمات الخارجية
- **التحديث وPCK:** `scripts/boot/boot.gd` يجلب `%s/godot/%s/manifest.json?t=%d` (`SHELL_VERSION = 4`، `BASE = "https://game.job-sro.com"`). حقل `"base"` في الـmanifest الحي يوجّه تحميل الحزم فعليًا إلى **`https://151.80.142.191/godot/production/patches/`**.
- **التشخيص وتقارير الأعطال:** مسار واحد مملوك للمشغّل فقط (`POST /api/v1/client/crash`)؛ **صفر SDKs خارجية** (`sentry`, `firebase`, `crashlytics`, `analytics`, `mixpanel`, `datadog`, `amplitude`, `posthog`, `supabase`, `stripe`: `0` تطابقات).
- **بروتوكول الاتصال:** `const VERSION = "2026.09.03-d640b73"`، `const PROTO = 10` (`net.gd`, `1,506` سطرًا)، نفس الـ`17` مسار `/api/v1/*` الموجودة في Android.
- **تهيئة Endpoint ديناميكية:** يدعم `user://server.cfg` (`P19J_FILE`) بدون قيد `P163_HOSTS` في إصدار PC `1.1.4` (بخلاف Android `v1.3.0` الذي أضاف `P163_HOSTS`).
