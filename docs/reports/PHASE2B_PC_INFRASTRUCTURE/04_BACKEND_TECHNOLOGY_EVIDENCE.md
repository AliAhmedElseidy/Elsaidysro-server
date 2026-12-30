# 04 — أدلة تقنيات الخادم الخلفي (`Evidence & Classification`)

> **تنبيه منهجي:** ترويسات HTTP العامة وحدها لا تُثبت لغة البرمجة أو نظام التشغيل للخادم الخلفي خلف Proxy. كل بند أدناه مصنّف بدقة: `CONFIRMED` | `STRONG INDICATOR` | `WEAK INDICATOR` | `UNKNOWN`.

| المكوّن / التقنية | التصنيف | الأدلة الفعلية الموثّقة |
|---|---|---|
| **Reverse Proxy على `game.job-sro.com` و`dev.job-sro.com`: Caddy** | **`CONFIRMED`** | `via: 1.1 Caddy` في جميع ردود HTTP/2 و`server: Caddy` في ترقية WebSocket `101` و`alt-svc: h3` القياسي في Caddy. |
| **Web Server على VPS التنزيل `151.80.142.191`: Nginx `1.18.0` على Ubuntu** | **`CONFIRMED`** *(لهذا الـVPS فقط)* | ترويسة `Server: nginx/1.18.0 (Ubuntu)` في ردود `JOBSRO-PC-1.1.4.zip` و`r4p0001-...pck`. **(لا يُثبت نظام تشغيل `game.job-sro.com`!)** |
| **مضيف التوزيع والاستضافة: OVH (`AS16276`)** | **`CONFIRMED`** | RDAP وPTR وASN لكل من `51.195.61.88` (OVH GmbH DE)، `37.187.159.145` (OVH SAS FR)، و`151.80.142.191` (OVH SAS FR). |
| **إدارة DNS: GoDaddy + إعادة توجيه الجذر عبر AWS** | **`CONFIRMED`** | `ns13/14.domaincontrol.com` + `awsglobalaccelerator.com` (`301` → `game.job-sro.com`). |
| **خدمة بريد المعاملات: Brevo** | **`STRONG INDICATOR`** | سجل TXT الرسمي `brevo-code:58899517340a6edaa4ba3f09b8b850be` على `job-sro.com` + مسار `/api/v1/auth/forgot/email` في Android. |
| **لغة/إطار الخادم الخلفي (`game.job-sro.com`): Node.js (`FORUM-SHARE` / `son-server` + `ws`)** | **`STRONG INDICATOR`** *(ليس `CONFIRMED` من الخارج!)* | (1) تطابق `/api/v1/public/status` (`{"online":...,"status":"up"}`) و`hello` (`{"worldId":"world1","proto":10,...}`) حرفيًا مع `server.js`! (2) تطابق `27/27` changelog SHA256 و`3,256/3,256` مهارة و`159/194` رسالة WS مع `FORUM-SHARE`. (3) وجود `bu`, `kilit`, `kanallar`, `canli`, `oneri` (التركية نفسها المستخدمة في `son-server`). |
| **نمط `ETag: "1a1f-1a2b8a2ff5d"` على `manifest.json`** | **`WEAK INDICATOR`** | `0x1a1f` = `6687` بايت، و`0x1a2b8a2ff5d` = `2026-12-27T17:53:39.677Z` (ms). يختلف عن صيغة Caddy الافتراضية وعن MD5 الموجود في `server.js` المحلي لدينا، لكنه شائع في Node (`serve-static`/handler مخصص) وكذلك في أطر أخرى. |
| **ASP.NET / IIS / Kestrel / Go / Java / Spring / Python** | **`UNKNOWN` (صفر أدلة)** | لا توجد أي ترويسات `Server`/`X-Powered-By`/`.aspx`/cookies (`JSESSIONID`, `.AspNetCore`) ولا مسارات مميزة. |
| **نظام تشغيل الخادم الخلفي `51.195.61.88` و`37.187.159.145`** | **`UNKNOWN`** | `Caddy` يعمل على Linux وWindows. *(التشغيل الفعلي لـCaddy + OVH Game Dedicated يرجّح Linux لكنه غير مثبت خارجيًا.)* |
| **قاعدة البيانات (`SQL Server` / Postgres / Redis / Brokers)** | **`UNKNOWN` (للخادم الحي)** | لا تظهر أي إشارات خارجية. *(احتمال `SQL Server` مشتق فقط من أصل `FORUM-SHARE` غير مؤكد على `game.job-sro.com` الحي!)* |
| **وجود `vSRO 1.188` حي خلف `game.job-sro.com`** | **`NOT FOUND` (صفر أدلة)** | صفر منافذ `15779`/`15884`، صفر Blowfish/opcodes، `worldId: "world1"` و`proto: 10` و`16` قناة `Activity/Trader/Mob Spots/Classic`. |
