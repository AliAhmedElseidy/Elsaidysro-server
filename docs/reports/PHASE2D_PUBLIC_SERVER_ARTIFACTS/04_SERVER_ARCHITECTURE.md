# 04 — معمارية الخادم المسترد (`FORUM-SHARE / son-server`)

- **النمط:** خادم Node.js ESM (`"type": "module"`) بعملية واحدة تخدم HTTP REST (`/api/v1/*`) + WebSocket (`/ws`, `PROTO=10`, `{t, d, q}`) + الملفات الثابتة (`../client`) من منفذ واحد (`3000`).
- **التقسيم الداخلي (`50` وحدة):**
  - **النواة:** `server.js` (موجّه HTTP/WS + rate limiter بـ`13` فئة + حلقة حفظ `100ms` عبر `ilerlemeImzasi` + `batch` envelope كل `tickMs=100ms`), `protocol.js`, `giris.js`, `db.js`, `kalicilik.js`, `routes_auth.js`, `charcreate.js`.
  - **المحاكاة:** `gameloop.js`, `combat.js`, `world.js`, `nav.js`, `gezinme.js`, `bolge.js`, `durumlar.js`, `esya.js`.
  - **وحدات الأنظمة (`21` ملفًا):** `sistem_arayuz-durumu`, `banka-depo`, `beceri`, `binek-pet`, `borsa`, `dirilis-unique`, `donus-isinlanma`, `dukkan`, `envanter`, `gelistirme`, `gorev`, `kucuk-sistemler`, `lonca`, `meslek`, `npc-yasam`, `parti`, `stat-ustalik`, `tezgah`, `ticaret`, `yerinde-dirilis`, (+ `sistem_pvp.js` في فرع Elsaidy فقط!).
  - **الإدارة والأدوات:** `admin*.js` (`6`), `gm.js`, `gen_*.mjs` (`5`).
- **ملاحظة معمارية حاسمة:** يوجّه `README.md` إلى إبقاء `server/` و`client/` مجلدين شقيقين. لا يحتوي الأرشيف الأصلي ملفات `Dockerfile` أو `nginx.conf` أو `Caddyfile` أو `ecosystem.config.js` (الاستضافة في `game.job-sro.com` أضافت **Caddy** وخادم أصول **Nginx** منفصل لاحقًا!).
