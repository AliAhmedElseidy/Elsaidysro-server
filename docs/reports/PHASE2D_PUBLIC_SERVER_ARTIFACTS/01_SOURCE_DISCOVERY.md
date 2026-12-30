# 01 — اكتشاف المصادر العامة والمصرح بها (`Phase 2D`)

> **تاريخ الفحص:** `2026-12-29` | **الوضع:** `READ-ONLY` على الإنتاج وبيئة `/opt/sro-mobile/`. لم يُجرَ أي تجاوز مصادقة أو وصول غير مصرح به.

---

## 1. نتائج البحث العام على المنصات والسجلات

| المنصة | الاستعلامات | النتيجة | التفاصيل |
|---|---|---|---|
| **GitHub (المستخدم الرسمي `mohamedtahaelgabbas-spec`)** | `/users/mohamedtahaelgabbas-spec/repos` | **`2` مستودعان عامان فقط (لا يوجد سورس سيرفر!)** | (1) `jobsro-download` (فروع: `main`, `forum`؛ إصدارات: `v1.3.0` `JOBSRO.apk`, `v1.1.0`, `ios-xcode-p9h188-b5`) — بلا ترخيص. (2) `godot` (fork من `godotengine/godot`, رخصة MIT، فرع `4.7` حتى `2026-09-20`). |
| **GitHub Search** | `son-server silkroad`, `FORUM-SHARE silkroad`, `jobsro`, `job-sro`, `KAYIT_UCUSTA`, `sistem_beceri`, `sistem_lonca`, `worldActivate` | **صفر مستودعات سيرفر JOBSRO** | `jobsro` أعاد `14` مستودعًا غير مرتبط (`Jobsrozana`, `jobsrozi`, إلخ). `job-sro` أعاد `jobsro-download` فقط. *(ملاحظة: بعض الاستعلامات الأخيرة عادت `status=0` بسبب rate-limit API العام.)* |
| **GitLab** | `jobsro`, `son-server`, `forum-share`, `kayit_ucusta` | **صفر** | نتائج `son-server` كلها تطابقات فرعية لـ`json-server`. |
| **Codeberg** | `jobsro`, `son-server`, `forum-share` | **صفر** (أو تعذر استعلام API العام `status=0`) | لم تُعثر على مستودعات عامة. |
| **npm Registry** | `son-server`, `jobsro`, `forum-share silkroad` | **صفر حزم مطابقة** | لا توجد حزمة `son-server` أو `jobsro`. |
| **Docker Hub** | `jobsro`, `son-server`, `forum-share` | **صفر صور خادم مطابقة** | النتائج الوحيدة تطابقات عامة (`jobsrobson/pergunta-que-respondo`, `code-server`, `picoshare`). |
| **Elitepvpers / الويب** | `FORUM-SHARE`, `Silkroad Online in your Browser`, `JOB SRO`, `5376128` | **مؤكد للأصل فقط (ليس سورس JOBSRO الخاص)** | تم التحقق من وجود موضوع الإصدار العام **`[RELEASE] Silkroad Online in your Browser — Full Client + Node.js Server + Database`** (Babylon.js + Node.js ~40 وحدة + SQL Server، وهو نفس `FORUM-SHARE.rar`). أما موضوع **`JOB SRO`** فهو إعلان سيرفر خاص فقط بدون سورس. |

---

## 2. نتائج البحث في الوصول والمصادر المحلية المصرح بها

| المصدر المحلي | الحالة | ما تم استرداده |
|---|---|---|
| `~/.ssh/config` و`~/.git-credentials` | لا توجد مضيفات SSH لـJOBSRO ولا `git-credentials` | لا يوجد وصول لسيرفر `game.job-sro.com` (`51.195.61.88`) |
| مستودعات Git على الـVPS | مستودعات `AliAhmedElseidy/*` + `opensro` + `frappe` + `mailcow` فقط | لا يوجد مستودع خاص بـJOBSRO operator |
| **`/opt/sro-mobile/downloads/FORUM-SHARE.rar`** (`1.07 GB`) | **أرشيف المصدر العام الأصلي (`upstream`) موجود محليًا** | **تم استرداد `64` ملفًا حقيقيًا (JS/MJS/SQL/JSON/BAT/MD)** والتحقق من بصماتها (`2.6 MB` بدون `node_modules`!) |
| **`/opt/JOBSRO_STAGING/`** (تطويرنا المصرح به) | موجود محليًا | نسخنا `3` ملفات staging الخاصة بنا إلى `authorized_source/elsaidy_staging/` (مميَّزة بوضوح عن كود مشغّل JOBSRO) |

## 3. ما المفقود ويتطلب موافقة المالك مباشرةً
- سورس السيرفر المعدّل الحي على `game.job-sro.com` (إضافات الـ`16` قناة، `job.*`/Caravan Trade، `market.*`، `event.*`/`arena.*`، `chest.*`، `friend.*`/`block.*`، `pvp.cape.*`، `captcha`/`forgot/email`) **غير منشور في أي مصدر عام**؛ ولا يمكن الحصول عليه إلا بتسليم رسمي مباشر من مالك `JOBSRO`.
