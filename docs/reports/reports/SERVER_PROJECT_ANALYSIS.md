# تحليل مشروع السيرفر (`hag.elsaidy.org`)

## 1. المسار والبيئة
- **المضيف:** `vmi3571633` — Ubuntu 24.04.5 LTS (`x86_64`, Kernel `6.8.0-155-generic`)
- **المستخدم الحالي:** `root` (صلاحيات `sudo` متاحة بدون كلمة مرور)
- **الموارد:** `6` أنوية CPU، ذاكرة `11 GiB` (`7.1 GiB` مستخدم، `4.6 GiB` متاح)، Swap `8.0 GiB` (`4.8 GiB` متاح)
- **المساحة المتاحة:** `/dev/sda1` بحجم `193G` (`172G` مستخدم، **`22G` متاح**، نسبة `90%`)
- **المسار الفعلي للموقع/المشروع:**
  - إعداد Nginx: `/etc/nginx/sites-available/hag.elsaidy.org` (ومفعّل عبر `/etc/nginx/sites-enabled/hag.elsaidy.org`)
  - مسار التطبيق الفعلي: **`/opt/sro-mobile/app/`** (`server/` + `client/` + `DATABASE/`)
  - لا يوجد مجلد باسم `hag.elsaidy.org` داخل `/root` أو `/home` أو `/var/www` أو `/opt` أو `/srv`؛ الاسم مرتبط بـVirtualHost في Nginx فقط.

## 2. نوع المشروع والتقنيات
المشروع **مزيج كامل**: **Game Server + Web Client + Database Schema** (إضافةً إلى مشروع Unity منفصل في `/opt/sro-mobile/unity-app/` لا يُدار عبر Nginx كخادم لعبة).
- **الأصل البرمجي:** حزمة `FORUM-SHARE` (`package.json`: `"name": "son-server"`, `"version": "1.0.0"`, `type: "module"`).
- **خادم اللعبة:** Node.js `v20.20.2` (PM2: `sro-mobile`, `PID 14792`, `online`, `cwd=/opt/sro-mobile/app/server`)
  - الاعتماديات: `ws ^8.18.0`, `mssql ^11.0.1`
  - المنفذ الداخلي: `3000` (`http://127.0.0.1:3000` و`ws://127.0.0.1:3000/ws`)
- **عميل الويب:** Babylon.js (مجمّع عبر Vite في `/opt/sro-mobile/app/client/app/index-DzRqDn3Z.js` بحجم `20,076,039` بايت) + إضافات `mobile-hud.css` / `mobile-hud.js` / `manifest.json` / `sw.js`.
- **قاعدة البيانات:** حاوية Docker `sro-mssql` (`mcr.microsoft.com/mssql/server:2022-latest`, `Up 4 days`, مربوطة محليًا فقط على `127.0.0.1:1433`).
  - قواعد البيانات المرجعية: `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME` (وملف SQL `DATABASE/QUERY/01..08*.sql` + نسخة `03_SRO_WEB_GAME.bak` الخاصة بـSQL Server 2025 وفق `SURUM-UYARISI.txt`).
  - ملاحظة أمان: تم فحص **أسماء المفاتيح فقط** في `.env` (`MSSQL_SA_PASSWORD`, `GAME_PORT`) و`config.json` دون عرض أي كلمات مرور أو أسرار.

## 3. هيكل الملفات الأساسية (`/opt/sro-mobile/app/`)
- `server/server.js` (`182K`) — الخادم الرئيسي (HTTP + WebSocket `proto 10`، `VERSION = '1.0.0-son'`)
- `server/protocol.js` (`7.4K`) — جدول opcodes (`100` C2S: `16..126`، `89` S2C: `128..216`، `5` SYS: `240..244`)
- `server/routes_auth.js` (`79K`) — مسارات المصادقة والشخصيات (REST `/api/v1/*`)
- `server/db.js`, `kalicilik.js`, `world.js`, `combat.js`, `gameloop.js`, `nav.js`, `terrain.js`, `gm.js`, `admin*.js`
- `server/sistem_*.js` (`21` وحدة): `arayuz-durumu`, `banka-depo`, `beceri`, `binek-pet`, `borsa`, `dirilis-unique`, `donus-isinlanma`, `dukkan`, `envanter`, `gelistirme`, `gorev`, `kucuk-sistemler`, `lonca`, `meslek`, `npc-yasam`, `parti`, `pvp`, `stat-ustalik`, `tezgah`, `ticaret`, `yerinde-dirilis`.
- `server/data/`: `items.json` (`3,006` عنصر)، `skills.json` (`3,256` مهارة / `13` mastery)، `mobs.json` (`158`)، `uniques.json` (`6`)، `quests.json` (`81`)، `npcshops.json` (`38` متجرًا)، `teleporters.json` (`7` مناطق)، `spawns.json`, `drops.json`, `pets.json` (`4`)، `mounts.json` (`3`)، `growth-pets.json` (`2`)، `schemas.json`, `game-config.json`.
- `server/zones.json`: `7` مفاتيح (`jangan_province`, `donwhang_province`, `europe_province`, `hotan_province`, `samarkand_province`, `jangan_world_deprecated`, `donwhang_deprecated`).
- `client/assets/changelog/`: `26` ملف `.en.md` (`0001..0026`) + `index.json` (بالإضافة لنسخ `.de.md` و`.tr.md`).

## 4. إعدادات Nginx والحالة التشغيلية
- `hag.elsaidy.org`: توجيه `80 -> 443` مع شهادة Let's Encrypt، proxy لـ`/ws` (بدون buffering، `proxy_read_timeout 3600s`)، `no-store` لصفحة الدخول و`/download`، `no-cache` لملفات `packs.json`/`app-version.json`/`mobile-hud.*`، وكاش `immutable` لمدة سنة لملفات الأصول الثابتة والحزم `.zip`.
- لم يتم تعديل أو إيقاف أو إعادة تشغيل أي خدمة أو حاوية Docker (توجد حاويات إنتاج أخرى على نفس الـVPS مثل `frappe_docker-*`, `mailcowdockerized-*`, `kamra-*`, `kfata-web-*`, `n8n_elsaidy`, `wa-baileys` وتركت جميعها دون مساس).
