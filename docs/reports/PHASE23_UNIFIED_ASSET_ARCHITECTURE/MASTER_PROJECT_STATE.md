# MASTER_PROJECT_STATE — الخريطة الموحدة لمشروع JOBSRO / ELSAIDY SRO

> **التاريخ:** `2026-12-30` | **المرحلة:** `Phase 23 — Unified Asset Architecture & GitHub Single Source of Truth`  
> **السياسة:** استكمال مباشر من نتائج المراحل السابقة (**صفر إعادة استخراج PK2**، **صفر إعادة تحليل من الصفر**، **صفر نشر APK جديد**، **صفر مساس بـ`OpenSRO` أو `sro-mobile` الحيّ أو `PROTO=10` أو `Market` أو `PvP`**).

---

## 1. الخريطة الموحدة للطبقات الست

```mermaid
flowchart TB
    PK2["vSRO 1.188 PK2\n(5 archives, 3,758.39 MiB)\n/opt/sro-mobile/pc-client/VSRO_Client/"]
    EXT["Extracted PK2 (0 failures)\n86,657 raw + 19,776 PNG = 106,433 files\n4,312.98 MiB + pk2_master_index.json"]
    CONV["Converted Assets (Web/Tools)\n/opt/sro-mobile/app/client/assets/\n13,714 files, 4,003.52 MiB"]
    CDN["Live CDN PCKs (/var/www/godot/production/)\n7 immutable PCKs = 1,038,424,880 B (990.30 MiB)\nmanifest.json SHA-256: 066f5e45..."]
    APK["Android Client (Godot 4.7.2, PROTO=10)\nElsaidysro-android (v0.9.0+9, 659 files)\nJOBSRO_ELSAIDY_TEST_v9.apk (33.99 MiB)"]
    SRV["Live Node.js Backend (PID 3324546)\nsame=65, diff=0 vs Elsaidysro-server\nPROTO=10 + Market + PvP + Parity + SQL 2022"]
    GH["GitHub (Single Permanent Source of Truth)\nElsaidysro-server | Elsaidysro-android | Elsaidysro-releases\n(NO PK2 / APK / PCK / Secrets)"]
    OSRO["OpenSRO v1.150 (AGPL-3.0, READ-ONLY Ref)\n/opt/opensro/repo/ (NEVER touched)"]

    PK2 -->|"Done 2026-12-26 (do NOT repeat)"| EXT
    EXT -->|"Offline conversion"| CONV
    CONV -->|"Godot 4.7.2 import & pack"| CDN
    CDN -->|"HTTPS Range 206 + SHA-256"| APK
    APK <-->|"HTTPS REST + WSS PROTO=10"| SRV
    SRV -.->|"Sanitized code + docs"| GH
    APK -.->|"Editable Godot source"| GH
    CDN -.->|"Manifest + SHA-256 ledger only"| GH
    OSRO -.->|"Engineering patterns only"| CDN
```

---

## 2. الحالة الفعلية لكل طبقة

### أ. ما هو موجود على السيرفر الحي (`/opt/sro-mobile/` & `/var/www/`)
| المكوّن | المسار | الحالة المُتحقَّق منها | ملاحظات |
|---|---|---|---|
| **خدمة Node.js (`sro-mobile`)** | `/opt/sro-mobile/app/server/` | `online` (PM2 PID `3324546`, RSS `~859 MiB`, `restarts=16`) | `same=65 diff=0` مقارنةً بـ`Elsaidysro-server/server/`؛ يتضمن `sistem_market.js` (`27,150 B`)، `sistem_opensro_parity.js` (`21,568 B`)، و`sistem_pvp.js` (مربوطة في `server.js:53,2484-2485`). |
| **إعدادات الإنتاج السرية** | `/opt/sro-mobile/app/server/config.json` | `live_only` | **محظور رفعها إلى GitHub.** |
| **قاعدة البيانات** | Docker `sro-mssql` (`SQL Server 2022 Express`) | `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME` | `SRO_CERTIFICATION` و`SRO_VT_LOG` غير مستعادتين؛ `_Shard=0`. |
| **موارد CDN الحيّة** | `/var/www/godot/production/` | **`7` PCKs** (`1,038,424,880 B` ≈ `990.30 MiB`) + `manifest.json` (`2,266 B`, SHA-256 `066f5e453c8dc7d757d1c5491eafe3669a86cfe164304877238ad678f21c5ef2`) | تشمل `elsaidy_s6_phase16_stabilization.pck` (`20,612 B`). |
| **APKs المنشورة للاختبار** | `/var/www/jobsro-downloads/` | `v5`..`v9` (`v9` = `35,642,710 B`, SHA-256 `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b`) | + نسخة تجريبية غير منشورة `/opt/JOBSRO_STAGING/phase22_parity/Elsaidy-JOBSRO-Parity-Test.apk` (`37,441,172 B`, SHA-256 `0bbbe71a...`). |
| **مساحة القرص** | `/dev/sda1` | `193G` (`182G` مستخدم، **`12G` متاح — `95%`**) | **خطر تشغيلي** يتطلب نقل النسخ الاحتياطية وتقليل ملفات staging القديمة. |
| **OpenSRO v1.150** | `/opt/opensro/` | **منفصل تمامًا، لم يُمسَّ** | مرجع هندسي قراءة فقط (`AGPL-3.0`). |

### ب. ما هو موجود على GitHub (`git@github.com:AliAhmedElseidy/`)
| المستودع | آخر Commit قبل Phase 23 | عدد الملفات (دون `.git`) | المحتوى الأساسي | فجوات مكتشفة (تُعالج الآن) |
|---|---|---:|---|---|
| **`Elsaidysro-server`** | `a2551ac` (`fix(market): wrap buy/cancel in atomic SQL transactions...`) | `278` (`149` `.md`) | السيرفر + `DATABASE/QUERY` + `guard/*` (`gh_only=7` لم يُفعّل على الإنتاج بعد!) + `test_*.mjs` + تقارير `PHASE1..20` | `PHASE_HISTORY.md` و`PROJECT_STATUS.md` و`NEXT_STEPS.md` متوقفة عند Phase 19 ولا تذكر Phase 21–23 أو `v9` أو `OpenSRO` pipeline |
| **`Elsaidysro-android`** | `68d7286` (`Add visible PvP HUD/menu buttons and functional PvP cape window (v0.9.0)`) | `659` (`30` `.md`) | مشروع Godot `4.7.2` قابل للتعديل بالكامل (`scripts/`, `scenes/`, `data/`, `addons/`, `native/efpnative.android.arm64.so.bin`) | `README.md` ما زال يصف `v8`؛ لا توجد `docs/PHASE_HISTORY.md` أو `NEXT_STEPS.md` أو توثيق مصمَّم لنظام التنزيل |
| **`Elsaidysro-releases`** | `4d912f0` (`Phase 19`) | `11` (`5` `.md`) | `manifest.json` (مطابق للحيّ!) + `catalog.json` + `SHA256SUMS.txt` + `COMPATIBILITY_MATRIX.md` + `release-notes/v7,v8.md` | **ينقصه `.gitignore`**، ولا يسجّل `v9` (`0.9.0+9`) ولا يشير إلى `Elsaidy-JOBSRO-Parity-Test.apk` (غير منشور) |

### ج. ما هو موجود في Android Client (`Elsaidysro-android`, `v0.9.0+9`)
- **الهوية:** `org.elsaidy.sro.jobsro.test`, `versionCode=9`, `versionName=0.9.0`, `arm64-v8a` فقط، `PROTO=10` (`scripts/net.gd:15`)، `BASE="https://hag.elsaidy.org"` (`scripts/net.gd:13`), `P163_HOSTS=["hag.elsaidy.org"]` (`scripts/net.gd:2636`).
- **الأصول المضمّنة في APK:** الكود وUI والبيانات الخفيفة و`efpnative.android.arm64.so.bin` (`402,632 B`, محاكي جزيئات FX2 فقط — **صفر** كود شبكي/تشفير Joymax).
- **طريقة تحميل الموارد:** **`0` إشارات لقراءة PK2 مباشرة**؛ **`31` إشارة لتحميل PCK خارجي** عبر `boot.gd` + `content6.gd` (`Range: bytes=`, SHA-256) + `early_tree.gd` (`load_resource_packs`).
- **آخر تحديث كود (Commit `68d7286`):** أزرار PvP مرئية في HUD والقائمة ونافذة `pvp_window.gd` (`326` سطرًا) متصلة بـ`pvp_cape.gd`.

### د. ما تم استخراجه من vSRO 1.188 وما تم تحويله وما لم يُدمج في Godot
| المرحلة | العدد | الحجم | الموقع | الحالة |
|---|---:|---:|---|---|
| **أرشيفات PK2 الأصلية** | `5` أرشيفات | `3,758.39 MiB` | `/opt/sro-mobile/pc-client/VSRO_Client/` | محفوظة (`READ-ONLY`) — **ممنوع رفعها إلى GitHub** |
| **الاستخراج الكامل (`pk2_master_index.json`)** | `86,657` خام + `19,776` DDJ→PNG = **`106,433`** ملفًا | `4,312.98 MiB` | `/opt/sro-mobile/extracted_pk2/` | **مكتمل 100% (`0` فشل، `0` فشل DDJ)** — لا تعِد الاستخراج! |
| **الأصول المحوّلة (ويب/مشترك)** | `13,714` ملفًا | `4,003.52 MiB` | `/opt/sro-mobile/app/client/assets/` | تشمل `packs/` القديمة (`2,598.66 MiB`) + `models/` (`664.12 MiB`) + `ground/` (`220.90 MiB`) + `zones/` (`174.42 MiB`) |
| **المدمج فعليًا في Godot Android** | `34,877` مسارًا فريدًا (`v8+6 PCKs`) + `6` ملفات (`Phase 16 PCK`) | **`990.30 MiB`** PCKs + `33.99 MiB` APK (`v9`) | `/var/www/godot/production/` | `5/5` مقاطعات رئيسية + `734/744` عتاد + `681/681` صوت + `38/38` موسيقى + `2,086` `.efp` + `5/5` `move.json` |
| **غير مدمج بعد في Godot** | تفصيل كامل في `GODOT_RESOURCE_INTEGRATION_STATUS.md` | — | `extracted_pk2/` & `JOBSRO-PC-1.1.4` | `nav_p8.bin` (`5` ملفات/`34.5 MiB`)، `3` ساحات أحداث (`ctf`, `survival_colosseum`, `sook_ctf`)، `15` خريطة خاصة، `3,562` `.ban`، `981` lightmap، `1,740` `@2x` HD icons، وأصول Cap 120 غير الموجودة أصلًا في vSRO 1.188 |

---

## 3. مراجع المرحلة
- `VSRO_1188_ASSET_STATUS.md` — حالة أرشيفات vSRO 1.188 وفهرس `pk2_master_index.json`
- `OPENSRO_ASSET_PIPELINE_COMPARISON.md` — المقارنة الهندسية مع `OpenSRO v1.150`
- `GODOT_RESOURCE_INTEGRATION_STATUS.md` — إثبات عدم قراءة PK2 وحالة دمج الموارد
- `ANDROID_DOWNLOAD_SYSTEM_DESIGN.md` — تصميم نظام التنزيل التزايدي (`Delta + Block-Gzip + Stable Layout`)
- `GITHUB_COMPLETENESS_AUDIT.md` — تدقيق المستودعات الثلاثة وما لا يُرفع
- `UPDATED_MASTER_ROADMAP.md` — خارطة الطريق المحدّثة مع الحفاظ على `PROTO=10` و`Market` و`PvP`
