# GITHUB_COMPLETENESS_AUDIT — تدقيق اكتمال المستودعات الثلاثة وسياسة الحجب

> **التاريخ:** `2026-12-30` | **الحساب:** `AliAhmedElseidy` (SSH `git ls-remote` يعمل بنجاح `rc=0` على المستودعات الثلاثة).

---

## 1. جدول حالة المستودعات الثلاثة (قبل ↔ بعد Phase 23)

| المستودع | آخر Commit قبل التحديث | ملفات العمل | توافق مع الواقع | الإجراءات المنفّذة في Phase 23 |
|---|---|---:|---|---|
| **`Elsaidysro-server`** | `a2551ac` | `278` | **`same=65 diff=0`** مع `/opt/sro-mobile/app/server/` (`gh_only=7`: `guard/*` و`test_*.mjs`؛ `live_only=1`: `config.json`) | إضافة تقارير `docs/reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/*.md` (`7` ملفات) + تحديث `README.md`, `docs/PHASE_HISTORY.md`, `docs/NEXT_STEPS.md`, `docs/PROJECT_STATUS.md` |
| **`Elsaidysro-android`** | `68d7286` (`v0.9.0+9`) | `659` | الكود يعكس `v0.9.0+9` (PvP HUD + Cape Window)، لكن التوثيق كان متوقفًا عند `v8` | تحديث `README.md` + إضافة `docs/PHASE_HISTORY.md`, `docs/NEXT_STEPS.md`, `docs/GODOT_RESOURCE_INTEGRATION_STATUS.md`, `docs/ANDROID_DOWNLOAD_SYSTEM_DESIGN.md` |
| **`Elsaidysro-releases`** | `4d912f0` (`Phase 19`) | `11` | `manifest.json` مطابق للحيّ (`066f5e45...`)، لكنه **بلا `.gitignore`** ويفتقد `v9` (`0.9.0+9`)! | إضافة `.gitignore` + تحديث `README.md`, `RELEASE_HISTORY.md`, `COMPATIBILITY_MATRIX.md`, `releases/catalog.json`, `checksums/SHA256SUMS.txt` + إضافة `release-notes/v9.md` |

> **فجوة `gh` CLI:** أداة `gh` غير مثبّتة على VPS، لذا لا يمكن إنشاء GitHub Releases آليًا لرفع الملفات الثنائية من هنا — يجب تنفيذ أوامر `gh release create` من جهاز المالك أو عبر واجهة GitHub Web.

---

## 2. قائمة الملفات التي **لم تُرفع / مُنِع رفعها** والسبب الدقيق

| الملف / المجلد | الحجم التقريبي | السبب الصارم لعدم الرفع | البديل الصحيح للتخزين |
|---|---:|---|---|
| `/opt/sro-mobile/pc-client/VSRO_Client/*.pk2` + `sro_client.exe` + `*.dll` | `~3.7 GiB` | **حقوق طرف ثالث محمية (Joymax / Silkroad Online)** — لا توجد رخصة إعادة توزيع | تخزين خاص خارج GitHub + حفظ `pk2_master_index.json` الوصفي فقط |
| `/opt/sro-mobile/extracted_pk2/` (`106,433` ملفًا) | `~4.21 GiB` | **مشتقات مباشرة من PK2 محمية + حجم ضخم** | احتفاظ محلي / تخزين كائنات خاص (لا يُرفع) |
| `/opt/sro-mobile/app/client/assets/packs/` (`31` ملفًا) | `~2.54 GiB` | حزم ويب قديمة كبيرة ومشتقة من PK2 | مرشح للأرشفة/الحذف بعد التأكد لتخفيف قرص VPS (`95%`) |
| `/var/www/godot/production/*.pck` (`7` حزم) | `990.30 MiB` | أحجام كبيرة + أصول لعبة — غير ملائمة لتاريخ Git | CDN / Cloudflare R2 + تسجيل `SHA-256` و`manifest.json` في `Elsaidysro-releases` |
| `/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v5..v9.apk` | `~170 MiB` | ثنائيات إصدار APK — تُدار عبر GitHub Releases لا Git tree | رفع يدوي من المالك إلى **GitHub Releases** + حفظ البصمات في `SHA256SUMS.txt` |
| `/opt/JOBSRO_STAGING/phase22_parity/Elsaidy-JOBSRO-Parity-Test.apk` | `35.71 MiB` | APK اختباري مرحلي **غير منشور رسميًا** | مسجّل في الملاحظات فقط (ممنوع النشر في Phase 23) |
| `/opt/sro-mobile/app/server/config.json`, `.env*`, `data/accounts.json`, `*.bak` | صغير | **أسرار إنتاج وبيانات حسابات لاعبين ونسخ قواعد بيانات** | خزنة أسرار مشفّرة خارج VPS |
| `/opt/JOBSRO_BUILD/elsaidy_jobsro_test.keystore` | صغير | **مفتاح توقيع Android الخاص** | نسخ احتياطي مشفّر + GitHub Actions Secrets (`ANDROID_KEYSTORE_B64`) |
| `/opt/STFILTER_AUDIT/` | — | كود/ثنائيات طرف ثالث (STFilter) دون ترخيص إعادة توزيع | محظور رفعه بالكامل |
| `/opt/opensro/` | — | مستودع خارجي منفصل (`AGPL-3.0`) | مرجع قراءة فقط — له مستودعه الأصلي `opensro-dev/opensro` |
| `/opt/sro-mobile/unity-app/` | — | مشروع Unity منفصل وله مستودع Git خاص (`elsaidy-sro-unity`) | غير مخلوط بـGodot `JOBSRO` |

---

## 3. فجوة بيانات الأمان على الإنتاج (`gh_only=7`)
الملفات التالية موجودة ومختبرة داخل `Elsaidysro-server/server/` **ولكنها غير منشورة بعد على `/opt/sro-mobile/app/server/`**:
- `guard/admin_security_api.js`
- `guard/behavior_monitor.js`
- `guard/guard_core.js`
- `guard/security_event_logger.js`
- `test_elsaidy_guard_phase_b.mjs`, `test_opensro_parity.mjs`, `test_pvp_parity.mjs`

*(قرار صحيح: يبقى `ELSAIDY GUARD Phase B` غير مفعّل على الإنتاج حتى اعتماد `M1` ووضع المراقبة `monitor-only`.)*

---

## 4. خلاصة الحقيقة الواحدة
بعد Commit Phase 23، تصبح مستودعات `AliAhmedElseidy/Elsaidysro-{server,android,releases}` هي **المرجع الدائم الوحيد** لحالة المشروع، الكود، التقارير، الفهارس، البصمات، وخارطة الطريق — دون أي أسرار أو ملفات PK2 محمية أو ثنائيات ضخمة.
