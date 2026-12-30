# 01 — الاستخبارات العامة عن مشروع JOBSRO (`Public Intelligence`)

> **نطاق المهمة:** `READ-ONLY` بالكامل. مصادر عامة + فحص سلبي سابق موثق في `PHASE2B_PC_INFRASTRUCTURE/` و`PHASE2D_PUBLIC_SERVER_ARTIFACTS/`. لم يُجرَ أي تجاوز مصادقة أو إرسال طلبات تغيير بيانات أو تشغيل `.exe`.  
> **ملاحظة تاريخية حاسمة:** لا يُعامل تاريخ تعديل الملفات المحلية (`mtime`) على أنه تاريخ نشر المشروع.

---

## 1. سجل المصادر العامة والمصرّح بها

| المصدر والرابط | التاريخ الموثَّق (أو `UNKNOWN`) | نوع المصدر | أصلي أم منقول؟ | الوضع القانوني للاستخدام | ما يثبته فعليًا | التصنيف |
|---|---|---|---|---|---|---|
| **البوابة الرسمية** — `https://game.job-sro.com/` | تاريخ الإطلاق الأول: `UNKNOWN` | موقع رسمي | **أصلي** | اطلاع عام فقط (دون حقوق نسخ أصول/كود) | وجود منصات Android (APK, Android 10+)، iOS (TestFlight)، Windows 10/11، وCloud/Emulators بحساب واحد؛ **لا يوجد توثيق API/Protocol أو changelog عمومي مفهرس**. | `CONFIRMED` |
| **موزّع ملفات PC/Android** — `https://151.80.142.191/downloads/JOBSRO-PC-1.1.4.zip` | `Last-Modified: 2026-11-02 17:57:36 GMT` (تاريخ رفع الملف فقط، لا تاريخ تأسيس المشروع) | ثنائي رسمي (`831,133,107 B`, `SHA-256: 4c35c3e1...`) | **أصلي** | حفظ وتحليل ساكن فقط (غير مرخص لإعادة التوزيع) | Windows `1.1.4` هو نفس عميل Godot `4.7.2` المحمول (`override.cfg`: *"The pck is the mobile game unchanged"*). | `CONFIRMED` |
| **متجر Apple App Store** — *"JOB SRO Global"* (المطوّر: `Thanh Tuan Vu`) | `UNKNOWN` (لم يُسحب تاريخ الإصدار من صفحة المتجر) | صفحة متجر عامة | **أصلي** | اطلاع عام فقط | يؤكد اللعب المشترك (`iOS/Android/PC`) ومناطق Jangan/Donwhang/Hotan/Samarkand/Constantinople ونظام Job/Caravan. | `CONFIRMED` |
| **صفحة `itch.io` (`JOB SRO MOBILE`) و`taptap.io`** | `UNKNOWN` | منصتا توزيع ألعاب | **أصلي / إدراج متجر** | اطلاع عام فقط | Cap 80 كلاسيك، عرقيات CN/EU، 3D Stalls، Alchemy (`+10`)، Fortress Wars، Caravan PvP. | `CONFIRMED` |
| **GitHub (`mohamedtahaelgabbas-spec`)** — مستودعا `jobsro-download` و`godot` | فرع `godot` `4.7` حتى `2026-09-20`؛ `jobsro-download`: `v1.3.0`, `v1.1.0`, `ios-xcode-p9h188-b5` | مستودعات عامة | **أصلي للمشروع** | `godot`: رخصة `MIT` (محرك فقط)؛ `jobsro-download`: **`license: None`** | **لا يوجد أي مستودع عام لسورس السيرفر** على الحساب الرسمي. | `CONFIRMED` |
| **Elitepvpers — موضوع `JOB SRO`** | `UNKNOWN` (إعلان سيرفر) | منتدى عام | **إعلان رسمي** | اطلاع عام فقط | إعلان سيرفر خاص فقط؛ لا ينشر كود سيرفر أو معمارية داخلية. | `CONFIRMED` |
| **Elitepvpers — `[RELEASE] Silkroad Online in your Browser`** (الناشر: `testbundle` / `reptilee`) | `UNKNOWN` من البحث *(تاريخ الملفات داخل `.rar` محليًا `Sep 2026` — لا يثبت تاريخ النشر)* | إصدار مجتمعي عام (`FORUM-SHARE.rar`, `son-server v1.0.0`) | **أصلي لخط الـUpstream** | **`UNKNOWN` — لا يوجد ملف `LICENSE` أو `COPYING`** | وجود كود Node.js (~40 وحدة) + Babylon.js + مخطط SQL Server مشتق من vSRO (`5` مناطق، `12` صفحة حقيبة، Mall، Guilds، GM/Admin panel). | `CONFIRMED` |
| **ملف `APK` المحلي** (`com.forumshare.game`, `v1.3.0`) | `VERSION="2026.09.03-d640b73"` (وسم بناء داخل الكود) | `SHA-256: 07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39` | **أصلي** | تحليل ساكن بموافقة المالك للاستخدام الداخلي فقط | إثبات النَّسَب المباشر مع `FORUM-SHARE`: `27/27` changelog SHA-256، ذكر `"D:/FORUM-SHARE/"` و`"index-DzRqDn3Z.js"` في `5` ملفات JSON، `3,256/3,256` مهارة. | `CONFIRMED` |
| **GitLab / Codeberg / npm / Docker Hub** | تم الفحص `2026-12-29` | سجلات عامة | — | — | **صفر** مستودعات/حزم/صور سيرفر لـ`JOBSRO` أو `son-server`. *(ملاحظة: Codeberg وبعض استعلامات GitHub API الأخيرة تعثرت بـrate-limit/`status=0`.)* | `CONFIRMED` (سلبي مع هامش `UNKNOWN`) |

---

## 2. ما هو متاح علنًا عن الأنظمة المعمارية المطلوبة؟

| المجال | هل يوجد توثيق عام من مشغّل `JOBSRO`؟ | ما الدليل المتوفر فعلًا؟ | التصنيف |
|---|---|---|---|
| Server Architecture | **لا** | بصمة سلبية: OVH (`AS16276`) بدون Cloudflare، **Caddy** على `51.195.61.88:443` (`game`) و`37.187.159.145:8443` (`dev`)، و**Nginx `1.18.0` (Ubuntu)** على `151.80.142.191:443` (خادم باتشات منفصل). | `CONFIRMED` (الشبكة) / `STRONG INDICATOR` (Node.js) |
| World Management & Channels | **لا** | `GET /api/v1/channels` أعاد `16` قناة (`1..9, 11..17` متخطيًا `10`: `Activity`, `Trader`, `Mob Spots`, `Classic`) بمفاتيح تركية (`bu`, `kilit`, `kanallar`, `canli`, `oneri`). | `CONFIRMED` |
| Character Persistence / Game Loop / Combat / Skills / Inventory / Quest / Guild / Party / Trading / Unique | **لا يوجد توثيق رسمي من JOBSRO** | موثقة بالكامل في كود الـUpstream العام `FORUM-SHARE / son-server` (`server.js`, `gameloop.js`, `combat.js`, `kalicilik.js`, `sistem_*.js`) وفي سكربتات عميل Godot. | `CONFIRMED` (في Upstream) / `INFERRED` (تطابق النواة في JOBSRO) |
| Job / Caravan / Market / Events / Arena / Chest / Friends / Block | إعلانات تسويقية فقط (Caravan 5-star، CTF، Arena) | أسماء رسائل C2S/S2C مستخرجة من `recovered_godot/` (`30` `job/trade/caravan/cargo` + `22` `event/arena/styria/guildboss/tdefend` + `10` `market` + `5` `chest` + `7` `friend/block`). | `CONFIRMED` (وجودها في العميل) / `UNKNOWN` (تنفيذ السيرفر المغلق) |
| Authentication | **لا يوجد توثيق رسمي** | مسارات REST مستخرجة من `net.gd` + `login_flow.gd` + TXT `brevo-code` (مؤشر قوي لاستخدام **Brevo** في `forgot/email`). | `CONFIRMED` (المسارات) / `STRONG INDICATOR` (Brevo) |

---

## 3. بصمة `SHA-256` للملفات المرجعية الأساسية

| الملف | `SHA-256` |
|---|---|
| `JOBSRO.apk` (`apk_original` / `apk_work`) | `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39` |
| `JOBSRO-PC-1.1.4.zip` | `4c35c3e1a06084f2d36debb557be29c82a8dbb38b8b96770feedf71191c7377c` |
| `server.js` (`sro-mobile`) | `696511d796700d1c49e4e8eac3370cfa637d6ac1a179e3b90485e9fa6afceb17` |
| `gameloop.js` (`sro-mobile`) | `833df096897cbd31bf2aad8796d12e05ad2460cc72c82f0da027c792c5ef4487` |
| `routes_auth.js` (`sro-mobile`) | `874c571d6a2c6cc06d077c899e2279ad11cea98bbc86ee50f572480706499ef5` |
| `adapter.mjs` (`/opt/JOBSRO_STAGING/adapter/` = `PHASE2D/...`) | `aa6bd2775479f9d98b0564b4d176dfeaf67370f03c4f41b0b2bf92a31bfceb13` |
| `data/schemas.json` (`sro-mobile`) | `fdc1752f2b919a6fa40eb28a8a49754812fe20a138991746d1b73011ede9db19` |
| `backups/SRO_VT_ACCOUNT.bak` | `01edd63cb372f17516775c4ba616508b105ffc385c96872b6fc7b1d2bda561ce` |
| `backups/SRO_VT_SHARD.bak` | `b4d85a043ebce36c8704768dce0dfa63ff9418c8489241d8441b7902e28fa37a` |

*(ملاحظة مسار: تم التحقق أن `PHASE2E_UPSTREAM_STAGING/authorized_source/elsaidy_staging/adapter.mjs` غير موجود؛ النسختان المتطابقتان بايت-ببايت توجدان في [adapter.mjs](file:///opt/JOBSRO_STAGING/adapter/adapter.mjs) و[PHASE2D/.../adapter.mjs](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/authorized_source/elsaidy_staging/adapter.mjs).)*
