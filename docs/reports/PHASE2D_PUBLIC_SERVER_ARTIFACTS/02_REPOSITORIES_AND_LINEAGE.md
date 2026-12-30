# 02 — المستودعات وسلسلة النَسَب (`Lineage Verification`)

## 1. سلسلة النَسَب المثبتة بالأدلة البرمجية والبصمات

```text
[1] Upstream Public Release: FORUM-SHARE ("son-server" v1.0.0)
    (Elitepvpers: "[RELEASE] Silkroad Online in your Browser — Node.js + Babylon.js + MSSQL")
    الأرشيف المحلي: /opt/sro-mobile/downloads/FORUM-SHARE.rar
           │
           ├──► [2A] فرع Elsaidy (/opt/sro-mobile/app/server/)
           │         • 41/50 ملفًا مطابقًا بايت-ببايت (SHA-256 IDENTICAL)
           │         • 9 ملفات معدّلة (v40/v42/v44/v48_sec)
           │         • 2 ملفان مضافان فقط (sistem_pvp.js, test_auth_security.mjs)
           │
           └──► [2B] فرع JOB SRO (game.job-sro.com — مغلق المصدر)
                     • الدليل: PROTO=10, worldId="world1",
                       27/27 changelog .en.md SHA-256 IDENTICAL,
                       5 JSONs داخل APK تذكر "D:/FORUM-SHARE/" و"index-DzRqDn3Z.js",
                       3,256/3,256 مهارة, 3,005/3,006 عنصر,
                       مفاتيح تركية مطابقة ($kaynak, oneri, kanallar, bu, kilit, canli)
```

## 2. تصنيف المستودعات المفحوصة

| المصدر / المستودع | التصنيف | العلاقة بـJOBSRO |
|---|---|---|
| `FORUM-SHARE.rar` (`son-server v1.0.0`) | **Upstream الأصلي العام** | **مرتبط يقينًا** — أصل كل من `sro-mobile` و`JOBSRO` |
| `mohamedtahaelgabbas-spec/jobsro-download` | مستودع توزيع ثنائيات فقط (`license: None`) | رسمي لتوزيع `JOBSRO.apk` و`iOS Xcode` (بدون سورس سيرفر) |
| `mohamedtahaelgabbas-spec/godot` | Fork من `godotengine/godot` (`MIT`, `4.7`) | مرتبط بمحرك العميل (وليس السيرفر) |
| `opensro-dev/opensro` (`/opt/opensro/repo/`) | مشروع مفتوح المصدر مستقل (`AGPL-3.0`, Go/WebGPU v1.150) | **غير مرتبط بـJOBSRO** (مرجع هندسي منفصل فقط) |
| `/opt/JOBSRO_STAGING/adapter/adapter.mjs` | كودنا النظيف (Clean-room Staging) | متوافق مع `PROTO=10` (ليس كود مشغّل JOBSRO) |
