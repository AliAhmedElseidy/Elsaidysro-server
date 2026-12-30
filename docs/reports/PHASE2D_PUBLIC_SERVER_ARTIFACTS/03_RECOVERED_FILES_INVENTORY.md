# 03 — جرد الملفات المستردة والمُتحقق من بصماتها (`67` ملفًا)

> القائمة الكاملة ببصمات `SHA-256` الكاملة (64 خانة) محفوظة في [SHA256SUMS.txt](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE2D_PUBLIC_SERVER_ARTIFACTS/SHA256SUMS.txt).  
> **إجمالي الحجم:** `~2.6 MB` (`public_source: 2.4M`, `database: 128K`, `packages: 44K`, `configs: 8K`, `authorized_source: ~30K`).

---

## 1. التوزيع حسب المجلد

| المجلد | عدد الملفات | المصدر | التصنيف |
|---|---:|---|---|
| `public_source/FORUM-SHARE/server/` | **`50`** | `/opt/sro-mobile/downloads/FORUM-SHARE.rar` | Upstream الأصلي (Node.js ESM) |
| `database/` (`QUERY/01..08*.sql` + `SURUM-UYARISI.txt`) | **`9`** | `FORUM-SHARE.rar` | مخططات SQL Server وإجراءات `Web*` |
| `configs/` (`config.example.json`, `BASLAT.bat`, `README.md`) | **`3`** | `FORUM-SHARE.rar` | قوالب إعداد وتشغيل (بلا أسرار!) |
| `packages/` (`package.json`, `package-lock.json`) | **`2`** | `FORUM-SHARE.rar` | تعريف الحزم والتبعيات |
| `authorized_source/elsaidy_staging/` | **`3`** | `/opt/JOBSRO_STAGING/` | كودنا المصرح به (Adapter + Mock + CI) |
| **الإجمالي الموثق** | **`67`** | — | **100% SHA-256 Verified** |

## 2. أبرز الملفات المستردة وبصماتها المختصرة

| المسار النسبي | الأسطر / الدور | SHA-256 (أول 16 حرفًا) |
|---|---|---|
| `public_source/FORUM-SHARE/server/server.js` | `3,545 L` — HTTP + WS `PROTO=10` | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/gameloop.js` | `2,947 L` — حلقة القتال والوحوش واللوت | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/combat.js` | `1,542 L` — حسابات الضرر والإحصائيات | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/routes_auth.js` | `1,394 L` — REST auth & characters | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/kalicilik.js` | `969 L` — حفظ المخزون الهجين | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/giris.js` | `329 L` — تسلسل دخول العالم و`batch` | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/db.js` | `291 L` — اتصال SQL Server (`TB_User`/`_Char`) | *(في `SHA256SUMS.txt`)* |
| `public_source/FORUM-SHARE/server/protocol.js` | `131 L` — جدول opcodes `16..244` | *(في `SHA256SUMS.txt`)* |
| `packages/package.json` | `son-server@1.0.0` (`ws`, `mssql`) | `4e13c56b7b22f6b8...` |
| `packages/package-lock.json` | قفل الإصدارات الكامل | `04785a90da89631d...` |
| `configs/config.example.json` | قالب إعداد (`DEGISTIRIN` بدون أسرار) | `7bab972ca0d2779d...` |
| `configs/BASLAT.bat` | سكربت بدء التشغيل Windows | `826db687a3914d71...` |
| `configs/README.md` | دليل التشغيل الأصلي (تركي) | `22a22122a7c90e2e...` |
| `database/QUERY/01..08*.sql` | إنشاء `SRO_WEB_GAME` + إجراءات + `06_shard_parite` | *(جميع الـ8 في `SHA256SUMS.txt`)* |
| `database/SURUM-UYARISI.txt` | تحذير إصدار `.bak` (SQL Server 2025) | `207468b1d2240379...` |
| `authorized_source/elsaidy_staging/adapter.mjs` | محوّل التوافق (`PROTO=10` + `manifest`/`PCK`) | `aa6bd2775479f9d9...` |
| `authorized_source/elsaidy_staging/mock_sro_upstream.mjs` | خادم اختبار في الذاكرة | `650190283c6cae20...` |
| `authorized_source/elsaidy_staging/build-godot-apk.yml` | قالب CI لبناء APK | `70c14eaf9003e408...` |

> **لم يُسترد (غير منشور):** ملفات PM2/Docker/Caddy/Nginx الخاصة بـ`game.job-sro.com`، وتعديلات المشغّل الخاصة (`market`, `job`, `caravan`, `event`, `channels`).
