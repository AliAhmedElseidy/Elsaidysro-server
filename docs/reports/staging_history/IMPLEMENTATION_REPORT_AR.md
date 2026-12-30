# تقرير تنفيذ المرحلة الثالثة — بيئة Staging وطبقة التوافق (`JOBSRO` ↔ `hag.elsaidy.org`)

> **تاريخ التنفيذ:** 2026-12-29  
> **الحالة:** ✅ تم بناء واختبار **Compatibility Adapter** المعزول (`10/10 PASS` ضد Mock Upstream) | ⛔ **توقّف متعمّد** عند تعديل/إعادة حزم `JOBSRO.apk` وتغيير `P163_HOSTS` لظهور عوائق قانونية وتقنية تتطلب قرار المالك.  
> **سلامة الإنتاج:** **لم يُعدَّل أي ملف داخل `/opt/sro-mobile/`**، ولم تُمسّ قاعدة بيانات الإنتاج `sro-mssql` أو Nginx أو PM2، ولم يتم الاتصال بسيرفر `game.job-sro.com`.

---

## 1. ما تم تنفيذه

1. **فحص المتطلبات وحقوق التعديل قبل التنفيذ:**
   - فحص مستودع `mohamedtahaelgabbas-spec/jobsro-download`: **`license: None`** (لا يوجد ترخيص يمنح حق تعديل التطبيق أو إعادة تسميته إلى `Elsaidy SRO` أو إعادة توزيعه).
   - الترخيص الوحيد داخل المصدر المستعاد هو `scripts/fx2/LICENSE_SroPk2Studio.txt`.
   - فحص أدوات البناء على الـVPS: **`godot` / `godot4` / `android` / `sdkmanager` / `gradle` / `apksigner` / `zipalign` غير مثبتة** (المتوفر فقط `keytool`).
   - فحص المنفذين `3010` و`3011`: متاحان.
   - فحص المساحة الحرة على `/`: **`21G` متاح (`90%` مستخدم)**.

2. **إنشاء بيئة Staging معزولة بالكامل داخل `/opt/JOBSRO_STAGING/`:**
   - `adapter/adapter.mjs` — Compatibility Adapter نظيف (`127.0.0.1:3010`) يدعم `PROTO = 10` و`{t, d, q}`:
     - `GET /api/v1/public/health` (يفحص جاهزية الـupstream ويعيد `{ok, status, proto: 10, online, adapter}`).
     - `GET /api/v1/channels` (يعيد عقد `net.gd:p18q_choose` الحقيقي: `{kanallar: [{id: 1, name: "Elsaidy (Staging)", population, full: false, kind: "normal"}], oneri: 1, partyChannel: null}`).
     - تمرير REST شفاف لجميع مسارات `/api/v1/auth/*`, `/api/v1/characters*`, `/api/v1/public/*` مع إزالة `?ch=N` تلقائيًا.
     - إعادة كتابة `wsUrl` في رد `POST /api/v1/characters/:id/enter` ليمر WebSocket عبر الـAdapter (`ws://127.0.0.1:3010/ws` أو `wss://<host>/ws` خلف HTTPS).
     - تمرير جميع رسائل `{t, d, q}` المتوافقة و`batch` دون تغيير، مع جسر **`world.ready {zone, loadMs}` → `world.ready {zoneId, resumed, transfer, serverLoadMs}` + `world.activate {loadMs}` + `zone.ready` للـupstream** (وفق `scripts/main.gd:673,895-903`).
     - تجاهل آمن مع عدّادات لرسالتَي `client.diag` و`settings.save` (`/_adapter/metrics`).
   - `server/mock_sro_upstream.mjs` — خادم اختبار **معزول 100% في الذاكرة** (`127.0.0.1:3011`) يطابق عقود `PROTO = 10` في `/opt/sro-mobile/app/server/` (صفر اتصال بقاعدة بيانات الإنتاج `sro-mssql`!).
   - `tests/test_staging_e2e.mjs` — اختبار آلي متسلسل من 10 خطوات بحساب اختبار مؤقت (`stg_bot_*`) مع إخفاء جميع التوكنات وكلمات المرور في المخرجات.
   - `start_staging.sh` / `stop_staging.sh` — سكربتا تشغيل وإيقاف نظيفين.
   - `apk/README_BLOCKED.md` — توثيق أسباب التوقف عن تعديل `JOBSRO.apk`.
   - `BASELINE_SHA256SUMS.txt` — بصمات SHA256 المرجعية للملفات الأصلية (جميعها مطابقة `OK`).

---

## 2. الملفات التي تم إنشاؤها (وصفر ملفات إنتاج معدّلة)

- `/opt/JOBSRO_STAGING/BASELINE_SHA256SUMS.txt`
- `/opt/JOBSRO_STAGING/adapter/adapter.mjs`
- `/opt/JOBSRO_STAGING/server/mock_sro_upstream.mjs`
- `/opt/JOBSRO_STAGING/tests/test_staging_e2e.mjs`
- `/opt/JOBSRO_STAGING/start_staging.sh`
- `/opt/JOBSRO_STAGING/stop_staging.sh`
- `/opt/JOBSRO_STAGING/apk/README_BLOCKED.md`
- `/opt/JOBSRO_STAGING/logs/e2e_test.log` (بالإضافة لملفي سجل التشغيل `adapter.log`, `mock_upstream.log`)
- `/opt/JOBSRO_STAGING/IMPLEMENTATION_REPORT_AR.md`

---

## 3. حالة الاختبارات الـ10 (Adapter ↔ Mock Upstream المعزول)

| # | الاختبار | الحالة | النتيجة الفعلية |
|---:|---|:---:|---|
| 1 | فحص Health وChannels عبر الـAdapter | **PASS** | `health=up proto=10 channels=1 oneri=1` |
| 2 | تسجيل وتسجيل دخول حساب اختبار | **PASS** | `user=stg_bot_22b601 token=<REDACTED> session=<REDACTED>` |
| 3 | استئناف Session وفحص `/auth/me` | **PASS** | `session_ok=true account=stg_bot_22b601` |
| 4 | استعراض وإنشاء شخصية اختبار (`?ch=1`) | **PASS** | `charId=char_ac34b296aaea name=StgHero count=1` |
| 5 | اختيار الشخصية وإعادة كتابة `wsUrl` إلى الـAdapter | **PASS** | `wsUrl=ws://127.0.0.1:3010/ws ticket=<REDACTED>` |
| 6 | مصافحة WS (`hello` → `auth` → `auth.ok` + `zone.init` + `env.clock`) | **PASS** | `proto=10 auth.ok=true zone=jangan_province selfId=50000 env.clock=0.45` |
| 7 | إكمال World Init (`world.ready` → `world.activate` + تحديث `env.clock`) | **PASS** | `world.ready_ack=true world.activate.loadMs=420 env.clock_refreshed=true` |
| 8 | تأكيد ظهور الشخصية + `ping/pong` + تجاهل `client.diag` بأمان | **PASS** | `spawned=(9649.35,1645.35) pong_ok=true client.diag_ignored_safely=true` |
| 9 | اختبار الحركة (`move.click` → `entity.move`) | **PASS** | `moved=(9649.35,1645.35)->(9661.85,1649.35) speed=60` |
| 10 | اختبار المهارة والقتال التجريبي (`target.set`, `skill.cast`, `combat.attack`) | **PASS** | `cast.start=SKILL_CH_SWORD_SMASH_A skillDmg=58 autoDmg=24 adapterWorldReadyBridged=1` |

**مهم — حدود الإثبات الحالي:**
- نجح البروتوكول كاملًا (`10/10`) بين **عميل الاختبار الآلي ↔ `adapter.mjs` ↔ `mock_sro_upstream.mjs`**.
- **لم** يتحقق بعد شرط "اتصال تطبيق **Android `JOBSRO.apk`** فعليًا بالـAdapter" للأسباب الموضّحة في القسم 5 أدناه.

---

## 4. أخطاء الاتصال والبروتوكول المكتشفة أثناء الاختبار
1. **موقع حقل `q` في `cast.start` (أُصلِح في اختبار Staging):**
   - في الجولة الأولى فشل الاختبار #10 (`timeout waiting for cast.start`) لأن الاختبار كان ينتظر `m.q === 7` في المستوى الأعلى للإطار، بينما **مخطط السيرفر الحقيقي (`data/schemas.json`)** يضع `q` **داخل** الكائن `cast.start.d.q` (وليس في الجذر). تم تصحيح الاختبار ونجحت جميع الخطوات `10/10`.
2. **صفر أخطاء بروتوكول** في `health`, `channels`, `auth`, `session`, `characters`, `zone.init`, `env.clock`, `world.ready`, `world.activate`, `move.click/entity.move`, `combat.event`.

---

## 5. العوائق التي تمنع دخول العالم من تطبيق Android فعليًا (توقّف بانتظار قرارك)
1. **الحقوق والترخيص (قرار قانوني منك أولًا):** مستودع `JOBSRO.apk` لا يحتوي ترخيصًا (`license: None`)، لذا **لم** نعدّل `net.gd`/`boot.gd`/`project.binary`، ولم نفكّ قفل `P163_HOSTS`، ولم نعد بناء أو توقيع أو إعادة تسمية APK طرف ثالث.
2. **قفل نطاق الاتصال (`P163_HOSTS`):** `scripts/net.gd:2636-2648` يرفض أي نطاق غير `game.job-sro.com` أو `dev.job-sro.com` في `user://server.cfg` (والـ`localhost` محصور بوضع `editor`).
3. **غياب `13` حزمة `.pck` خارجية:** الخرائط والمجسمات والصوت (`BAKED_PACKS` في `boot.gd:21-34`) غير موجودة داخل الـAPK ولا على سيرفرك، ولم ننزّلها من `game.job-sro.com`.
4. **غياب أدوات بناء Godot/Android على الـVPS:** لا يوجد `godot 4.7.2` (المخصص `jobsro_glesfix`) ولا `Android SDK` / `gradle` / `apksigner` / `zipalign`.
5. **غياب قاعدة بيانات SQL Staging منفصلة:** لا توجد سوى `sro-mssql` الإنتاجية، والتزامًا بشرطك لم نكتب أي بيانات اختبار عليها.

### خياراتك للخطوة القادمة
- **الخيار أ (الموصى به قانونيًا وتقنيًا):** استخدام **`/opt/JOBSRO_STAGING/adapter/adapter.mjs`** كمرجع نظيف للبروتوكول (`PROTO = 10` + `channels` + `world.ready/activate`)، والاستمرار على عميلك الأصلي (`/opt/sro-mobile/unity-app/`) أو إنشاء عميل **Godot جديد أصلي خاص بك** بأصولك من `/opt/sro-mobile/extracted_pk2/` وهوية `Elsaidy SRO`.
- **الخيار ب:** إذا حصلت على إذن صريح/خطي من صاحب مستودع `JOBSRO` لتعديل الكود واستخدام الحزم، يمكنني حينها التخطيط لبناء بيئة Godot + Android SDK + DB Staging مستقلة (بعد توسيع القرص المتاح `21G`).

---

## 6. طريقة تشغيل وإيقاف بيئة الاختبار
- **تشغيل (مع Mock Upstream المعزول — الافتراضي الآمن):**
  ```bash
  /opt/JOBSRO_STAGING/start_staging.sh
  ```
- **إعادة تشغيل الاختبارات الآلية الـ10:**
  ```bash
  node /opt/JOBSRO_STAGING/tests/test_staging_e2e.mjs
  ```
- **إيقاف بيئة الاختبار:**
  ```bash
  /opt/JOBSRO_STAGING/stop_staging.sh
  ```
- *(ملاحظة: أوقفنا خدمات Staging فور انتهاء الاختبارات؛ فقط خدمات الإنتاج المعتادة تعمل حاليًا: `sro-mobile` `PID 14792` و`sro-mssql`.)*
- *(اختياري — اختبار قراءة فقط للـHealth/Status ضد السيرفر المحلي دون كتابة DB):* يمكن تمرير `UPSTREAM_HTTP=http://127.0.0.1:3000` للـAdapter **بإذنك فقط**.

---

## 7. طريقة الرجوع عن التعديلات (Rollback)
بما أن **صفر ملفات إنتاج** تم تعديلها، يكفي أمر واحد لإزالة بيئة الاختبار بالكامل دون أي أثر على السيرفر:
```bash
/opt/JOBSRO_STAGING/stop_staging.sh && rm -rf /opt/JOBSRO_STAGING
```
