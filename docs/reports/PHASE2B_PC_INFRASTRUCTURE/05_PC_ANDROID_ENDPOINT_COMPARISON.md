# 05 — مقارنة Endpoints الدقيقة بين Windows PC (`1.1.4`) وAndroid (`v1.3.0`)

| الفئة / المسار | Windows PC (`1.1.4`, `146` `.gd`) | Android APK (`v1.3.0`, `216` `.gd`) | الحالة |
|---|---|---|---|
| **البروتوكول (`PROTO`)** | `10` | `10` | **متطابق** |
| **الإصدار (`VERSION`)** | `"2026.09.03-d640b73"` | `"2026.09.03-d640b73"` | **متطابق** |
| **المضيف الإنتاجي** | `https://game.job-sro.com` | `https://game.job-sro.com` | **متطابق** |
| **مضيف Staging** | `https://game.job-sro.com:8443` | `https://dev.job-sro.com:8443` | تطور لاحق (PC `1.1.4` أقدم!) |
| **حارس `P163_HOSTS`** | غير موجود (يقرأ `user://server.cfg`) | موجود (`game.job-sro.com`, `dev.job-sro.com`) | أُضيف في v1.3.0 |
| **مسار WebSocket وتغليف الرسائل** | `"/ws"`, `{t, d, q}` JSON | `"/ws"`, `{t, d, q}` JSON | **متطابق 100%** |
| `GET /api/v1/public/health` | موجود | موجود | **متطابق** |
| `GET /api/v1/public/security-questions` | موجود | موجود | **متطابق** |
| `GET /api/v1/public/mall?client=godot` | موجود | موجود | **متطابق** |
| `GET /api/v1/channels` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/register` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/login` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/session` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/logout` | موجود | موجود | **متطابق** |
| `GET /api/v1/auth/me` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/forgot/question` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/forgot/reset` | موجود | موجود | **متطابق** |
| `POST /api/v1/auth/captcha` | غير موجود | **موجود** | Android أحدث |
| `POST /api/v1/auth/forgot/email` | غير موجود | **موجود** | Android أحدث |
| `POST /api/v1/auth/password/request` | غير موجود | **موجود** | Android أحدث |
| `GET/POST /api/v1/characters` | موجود | موجود | **متطابق** |
| `DELETE /api/v1/characters/%s` | موجود | موجود | **متطابق** |
| `POST /api/v1/characters/%s/enter` | موجود | موجود | **متطابق** |
| `POST /api/v1/client/crash` | موجود | موجود | **متطابق** |
| `POST /api/v1/bug-reports` | موجود | موجود | **متطابق** |
| `POST /api/v1/feature-requests` | موجود | موجود | **متطابق** |
| **مسارات PC فقط (`ONLY_IN_PC`)** | **`0` (لا يوجد)** | — | **لا يوجد خادم PC منفصل** |
| **بروتوكول Joymax الثنائي (`CBlowFish`/`15779`/`15884`)** | **`0` (غير موجود)** | **`0` (غير موجود)** | **كلاهما صفر** |

> **الخلاصة:** عميل PC وعميل Android يتصلان بـ**نفس الخدمات الخلفية حرفيًا** (ونفس `override.cfg` يصرح بأن PCK هو لعبة الجوال نفسها!).
