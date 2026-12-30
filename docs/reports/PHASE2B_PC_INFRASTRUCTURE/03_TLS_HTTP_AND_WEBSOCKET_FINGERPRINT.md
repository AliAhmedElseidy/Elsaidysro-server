# 03 — بصمة TLS وHTTP وHTTP/2/3 وWebSocket (فحص سلبي)

> **التوقيت (UTC):** `2026-12-29T19:43:09Z–19:44:14Z`.  
> تم اختبار المنافذ الموثّقة فقط (`443`، و`8443` المذكور صراحةً في `project.godot:60` و`net.gd:929`) بطلبات `GET`/`HEAD` عادية بدون مصادقة واتصال WebSocket واحد فقط لقراءة إطار `hello` ثم الإغلاق.

---

## 1. شهادات TLS وإصدارات البروتوكول وALPN

| المضيف:المنفذ | TLS / التشفير | ALPN | CN / SANs | المُصدر (Issuer) | الصلاحية |
|---|---|---|---|---|---|
| `game.job-sro.com:443` | `TLSv1.3` (`TLS_AES_128_GCM_SHA256`) + **`TLSv1.2`** (`ECDHE-ECDSA-AES128-GCM-SHA256`) | `h2` | `game.job-sro.com` | Let's Encrypt `YE2` | `2026-11-20` → `2027-02-18` |
| `game.job-sro.com:8443` | *Timeout* (غير متاح) | — | — | — | — |
| `dev.job-sro.com:443` | *Timeout* (غير متاح) | — | — | — | — |
| `dev.job-sro.com:8443` | `TLSv1.3` | `h2` | `dev.job-sro.com` | Let's Encrypt `YE1` | `2026-12-26` → `2027-03-26` |
| `151.80.142.191:443` | `TLSv1.3` (`TLS_AES_256_GCM_SHA384`) + **`TLSv1.2`** (`ECDHE-ECDSA-AES256-GCM-SHA384`) | `http/1.1` | SAN=`IP:151.80.142.191` | Let's Encrypt `YE2` *(شهادة IP قصيرة: ~7 أيام)* | `2026-12-26` → `2027-01-02` |
| `job-sro.com:443` | `TLSv1.3` | `http/1.1` | `job-sro.com` | GoDaddy TLS CA DV - R1v1 | `2026-10-27` → `2027-05-13` |

---

## 2. ترويسات HTTP والردود الموثقة

| الرابط | الحالة | HTTP | الترويسات المميزة | ملخص الرد (بدون بيانات شخصية) |
|---|---|---:|---|---|
| `GET http://job-sro.com/` | `301` | `1.1` | `Server: ip-100-74-4-59.eu-west-2.compute.internal`, `X-Request-Id` | إعادة توجيه إلى `https://game.job-sro.com` |
| `GET https://game.job-sro.com/api/v1/public/health` | `200` | `2` | `via: 1.1 Caddy`, `alt-svc: h3=":443"; ma=2592000`, `access-control-allow-origin: *` | `{"status":"ok","flags":{"langSelect":1}}` |
| `GET https://game.job-sro.com/api/v1/public/status` | `200` | `2` | `via: 1.1 Caddy` | `{"online":127,"players":5536,"status":"up"}` |
| `GET https://game.job-sro.com/api/v1/channels` | `200` | `2` | `via: 1.1 Caddy` | `16` قناة (`bu:1, kilit:true, oneri:6, partyChannel, funChannel`; قنوات `1..9, 11..17` — متخطيًا `10`) |
| `GET https://game.job-sro.com/api/v1/public/mall?client=godot` | `200` | `2` | `via: 1.1 Caddy` | كتالوج JSON بحجم `39,645` B |
| `GET https://game.job-sro.com/godot/production/manifest.json` | `200` | `2` | `via: 1.1 Caddy`, `etag: "1a1f-1a2b8a2ff5d"`, `accept-ranges: bytes` | `version: "2026.10.29-p9h440"`, `base: "https://151.80.142.191/godot/production/patches/"` |
| `HEAD https://151.80.142.191/godot/production/patches/r4p0001-...pck` | `200` | `1.1` | **`Server: nginx/1.18.0 (Ubuntu)`**, `ETag: "6adaaf1c-209b7e60"`, `Cache-Control: immutable`, `Accept-Ranges: bytes` | حجم الملف `547,061,344` B (`521.7 MiB`) |
| `GET https://dev.job-sro.com:8443/api/v1/public/health` | `200` | `2` | `via: 1.1 Caddy`, `alt-svc: h3=":8443"; ma=2592000` | `{"status":"ok","flags":{"langSelect":1}}` |

---

## 3. توفر HTTP/2 وHTTP/3
- **`game.job-sro.com:443` و`dev.job-sro.com:8443`:** يدعمان **`HTTP/2`** فعليًا (`ALPN=h2`, `HTTP_VER=2`) ويعلنان **`HTTP/3`** عبر `alt-svc: h3=":443"` / `":8443"`. *(لم يُجرَّب QUIC/UDP فعليًا، فالإعلان `CONFIRMED` والتشغيل الفعلي `STRONG INDICATOR`.)*
- **`151.80.142.191:443`:** يتفاوض على `HTTP/1.1` فقط (Nginx دون تفعيل `h2`/`h3`).

---

## 4. مصافحة WebSocket العادية (`wss://game.job-sro.com/ws`)
- **الحالة:** `101 Switching Protocols`
- **الترويسات:** `{"alt-svc":"h3=\":443\"; ma=2592000","connection":"Upgrade","server":"Caddy","upgrade":"websocket","date":"Tue, 29 Dec 2026 19:43:14 GMT"}`
- **أول إطار (`hello` فقط ثم إغلاق نظيف `1000` دون أي محاولة مصادقة):**
  ```json
  {"t":"hello","d":{"worldId":"world1","proto":10,"serverTime":1798573394574,"caps":["worldActivate"]}}
  ```
- **الملاحظة:** غياب أي ترويسات `X-Powered-By` أو `Server` من التطبيق الخلفي (يظهر فقط `Caddy`).
