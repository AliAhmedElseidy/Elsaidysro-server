# UPDATED_MASTER_ROADMAP — خارطة الطريق المحدّثة (`Phase 23 → Launch`)

> **الثوابت المحمية في كل المراحل:**
> 1. **الحفاظ على `PROTO=10`** (`JSON {t,d,q}` عبر `HTTPS REST` + `WSS /ws`).
> 2. **الحفاظ على `Market` (`sistem_market.js` الذرّي) و`PvP` (`sistem_pvp.js` + `pvp_window.gd`).**
> 3. **عدم لمس `OpenSRO` وإنتاجه (`READ-ONLY`).**
> 4. **عدم إعادة استخراج `vSRO 1.188 PK2` (مكتمل `100%`) وعدم رفع أي أصول محمية إلى GitHub.**
> 5. **`GitHub` هو المرجع الدائم الوحيد** لكل قرار وتقرير وتغيير كود.

---

## 1. ملخص ما أُنجز فعليًا حتى `2026-12-30`

- ✅ **Phases 1–4:** هندسة عكسية كاملة لـ`JOBSRO.apk` (`218` سكربت)، إثبات عدم التوافق الشبكي مع vSRO 1.188، تدقيق السيرفر وSQL.
- ✅ **Phases 5–9:** استخراج vSRO 1.188 بالكامل (`106,433` ملفًا، `0` فشل)، بناء APK صغير (`Shell 6`)، استعادة `5/5` مقاطعات رئيسية + `734/744` عتاد + `681/681` صوت + `38/38` موسيقى + `2,086` `.efp` (`990.28 MiB`).
- ✅ **Phases 10–16:** استقرار شامل، `move.json` مطابقة للسيرفر (صفر ثلج، `+20.6 KB` PCK)، `51/51` `hd_icons.json`، `pvp.cape.*`، SQL transactions، Nginx `no-cache` للـchangelog.
- ✅ **Phases 17–22:** ترقية `iBallo` Lv 80 EU Wizard/Cleric (مع VIP loadout موثق)، `ELSAIDY GUARD Phase B` (موجود في Git)، استيراد GitHub الكامل + CI، **صفّ OpenSRO Parity (Market escrow ذرّي، Hwan، Loadout، Chest، Trace، Autowalk)**، **PvP parity** عبر `combat.hesaplaPvpHasari`، وبناء **`JOBSRO_ELSAIDY_TEST_v9.apk` (`0.9.0+9`)**.
- ✅ **Phase 23 (الحالية):** توحيد الخريطة المعمارية + دراسة `OpenSRO v1.150` + تصميم نظام التنزيل التزايدي + تحديث المستودعات الثلاثة (صفر APK جديد، صفر مساس بالإنتاج).

---

## 2. خارطة المراحل القادمة (مرتّبة بالأثر وتقليل المخاطر)

| المرحلة | الأولوية | الهدف التنفيذي | شرط القبول (Gate) | يتطلب APK جديدًا؟ |
|---|---|---|---|---|
| **M0 — إجراءات المالك وتأمين القرص** | **عاجلة جدًا** | (1) نسخ احتياطي مشفّر خارج VPS لـ`keystore` + `config.json` + `.bak`؛ (2) تخفيف قرص VPS (`95%` → `<75%`) عبر أرشفة `app/client/assets/packs/` القديمة (`2.54 GiB`) وتنظيف staging بعد التحقق؛ (3) رفع `v7/v8/v9` APKs إلى GitHub Releases عبر `gh`؛ (4) تفعيل Branch Protection وActions Secrets. | المساحة الحرة > `30 GiB` + Releases مكتملة | لا |
| **M1 — قبول الهاتف الحقيقي `SM-A165F` (`v9`)** | **عاجلة جدًا** | اختبار `v9` + `phase16` PCK + `iBallo`: الدخول، التنقل بين المدن الـ`5` (`hot-swap`)، الماء/الجليد، `PvP Cape` Window، `Market`، `friend/block`، `pause/resume`، واستهلاك الذاكرة/FPS. | صفر Crash + نجاح قتال/PvP/Market حقيقي | لا |
| **M2 — تفعيل `ELSAIDY GUARD Phase B` (مراقبة فقط)** | عالية | نشر `guard/*` (`gh_only=7`) في وضع `monitor-only` + ضبط عتبات `hizSiniri` من بيانات `M1` الحقيقية + فحص `safe-areas.json`. | صفر حظر كاذب (`false positive`) لمدة 7 أيام | لا |
| **M3 — ترقية خط الأصول والتنزيل التزايدي (Phase 24)** | عالية | (1) إنشاء `jobsro_asset_ledger.json` + `codeStamp` + `fileHashCache`؛ (2) تفعيل ضغط **`e.gz` بلوكات (`4 MiB`)** المدعوم في `content6.gd:267`؛ (3) نقل PCKs إلى **Cloudflare R2**؛ (4) اختبار CI لمنع `Content-Encoding` على `.pck`/`.bgz`. | تنزيل نظيف ≤ `350 MiB` (`core` + `jangan`) + `Range 206` خارجي | لا (توافق كامل مع `Shell 6`!) |
| **M4 — زر ترميم الملفات وتقسيم المدن عند الطلب** | متوسطة | إضافة `Verify / Repair Game Files` داخل الإعدادات (يعيد فحص SHA-256 الحقيقي ويصلح الملف التالف فقط) + تنزيل `on_demand` للمقاطعات الاختيارية وساحات `ctf` / `survival_colosseum` / `sook_ctf`. | تعافٍ تلقائي من PCK تالف + صفر تحميل غير مطلوب | نعم (`v10` / `Shell 7` اختياري) |
| **M5 — إغلاق فجوات `PROTO=10` و`Parity`** | متوسطة | استكمال ربط `Hwan` بالسرعة والضرر داخل `gameloop.js`/`combat.js`، نقل `sistem_borsa.js` من RAM إلى SQL، إكمال ما تبقى من `44` رسالة مؤجلة حسب الأولوية (`Job/Caravan`, `Events/CTF`, `Auto-Walk/Trace`). | اجتياز `test_opensro_parity.mjs` و`test_pvp_parity.mjs` + اختبار حيّ | جزئيًا حسب الواجهات |
| **M6 — تحسين المحتوى والتوسع** | منخفضة | معالجة `nav_p8.bin` بعد مطابقتها مع `nav.gd`، فحص `15` خريطة خاصة، تقييم إعادة استهداف `.ban`→`BSK` لمجموعات مختارة، وتوحيد مصدر بيانات `items/skills/zones` بين السيرفر والعميل. | `diff gate` في CI يثبت التطابق `100%` | حسب الحاجة |

---

## 3. ما يجب عدم فعله الآن
- ❌ إعادة استخراج أرشيفات `vSRO 1.188 PK2` (مكتملة ومفهرسة).
- ❌ دمج كود `AGPL-3.0` من `OpenSRO` أو المساس بخدمات `OpenSRO`.
- ❌ تغيير `PROTO=10` أو محاولة توصيل `JOBSRO` مباشرةً بـ`GatewayServer.exe`/`AgentServer.exe` (مُثبت عدم توافقهما!).
- ❌ رفع ملفات `.pk2` أو `.apk` أو `.pck` أو الأسرار إلى Git.
- ❌ نشر APK جديد قبل إنهاء اختبار `v9` الفعلي على `SM-A165F` (`M1`).
