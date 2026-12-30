# ANDROID_DOWNLOAD_SYSTEM_DESIGN — تصميم نظام تنزيل الموارد التزايدي لـAndroid (Godot 4.7.2)

> **الهدف:** تمكين اللاعب من تثبيت APK صغير (`~34 MiB`) وتنزيل موارد اللعبة المطلوبة فقط، مع **تحديث الملفات الناقصة أو المتغيرة فقط**، واستئناف التنزيل المنقطع، وحماية `PROTO=10` و`Market` و`PvP` و**التوافق العكسي الكامل مع `Shell 6` (`v7`/`v8`/`v9`)**.

---

## 1. المبادئ التصميمية المستخلصة من `OpenSRO` و`JOBSRO`

1. **إعادة استخدام ما يعمل فعليًا:** نبني فوق `boot.gd` + `content6.gd` + `early_tree.gd` (`LITE_SHELL=6`) بدل استبدالها — لوج الإنتاج أثبت `6/6 HTTP 200` على جهاز حقيقي!
2. **لا `Content-Encoding` على ملفات `.pck`/`.gz` في Nginx:** لحماية إزاحات `HTTP 206 Range` (نفس قاعدة `OpenSRO`). الضغط يتم داخل ملف `e.gz` نفسه!
3. **أسماء ملفات محكومة بالبصمة (`Content-Addressed`):** `<group>-<slot>-<sha12>.pck` (مثال: `province-jangan-d99345469bea.pck`) بحيث يُخزَّن الملف بـ`Cache-Control: public, max-age=31536000, immutable` ولا يتبدّل URL إلا بتغيّر البايتات.
4. **تخزين خارجي قابل للاستبدال (Cloudflare R2 / S3):** لتحرير VPS (`/dev/sda1` عند `95%`!) وخفض زمن الاستجابة العالمي، مع إبقاء `manifest.json` على `https://hag.elsaidy.org/godot/production/manifest.json` (`no-store`) أو R2 بمسار مضبوط.
5. **لا حزم ميتة أو `generatedAt` عشوائي:** تطبيق `jobsro_asset_ledger.json` + تخطيط `baseline-aware` يمنع تغيّر بصمة أي حزمة لم يتغير محتواها!

---

## 2. هيكل الحزم المقترح (تقسيم وظيفي بدل التراكم المرحلي)

| المجموعة | `load` | الحجم التقديري (خام → مضغوط `gz`) | متى تُنزَّل؟ | سياسة الإبقاء (`eviction`) |
|---|---|---|---|---|
| `core-base` *(UI, scripts, audio, shaders, starter chars)* | `required` | `~260–449 MiB` → **`~180–290 MiB`** *(بعد تفعيل `e.gz`!)* | أول تشغيل (قبل تسجيل الدخول) | **محمية (لا تُحذف أبدًا)** |
| `province-jangan` | `required` | `~41 MiB` → **`~28 MiB`** | أول تشغيل (أول دخول عالم) | محمية |
| `province-donwhang` / `hotan` / `samarkand` / `europe` | `on_demand` *(أو الخيار `Full`)* | `~40–55 MiB` لكل مدينة | عند اختيار المستخدم `Download All` أو قبل التليبورت (`teleport.use`)! | LRU إن امتلأت المساحة |
| `hd-visuals` *(أيقونات `@2x` + `items_eu` عالية)* | `optional` | `~145–173 MiB` | افتراضي Wi-Fi فقط / قابل للتأجيل | قابلة للحذف من الإعدادات |
| `events-arenas` *(`ctf`, `survival_colosseum`, `sook_ctf`)* | `on_demand` | `~3–15 MiB` | عند دخول حدث أو تفعيل خيار | قابلة للحذف |
| **`delta-overlay-<ver>`** *(مثل `phase16` `20.6 KB`)* | `patch` | **`20 KB – 25 MiB`** | تلقائيًا عند كل تحديث! | تُستبدل عند دمج patch لاحق |

> **التأثير الفوري المتوقع:**
> - **تثبيت جديد (الحد الأدنى لدخول `Jangan`):** ينخفض من `990.30 MiB` خام إلى **`~210–320 MiB`** (بفضل `e.gz` + فصل المدن الاختيارية)!
> - **تحديث إصدار صغير (مثل Phase 16):** **`20.6 KB` فقط** بدل إعادة تحميل `449 MiB`!
> - **توافق عكسي `100%`:** يمكن نشر `e.gz` في الحقول الإضافية **مع إبقاء `file, size, sha256`** كي تعمل نسخ `v7`/`v8`/`v9` الحالية فورًا دون إعادة بناء!

---

## 3. صيغة `manifest.json` v2 (متوافقة عكسيًا مع `Shell 6`)

```json
{
  "v": 2,
  "version": "elsaidy-s6-2026.12.31",
  "minShell": 6,
  "baseUrl": "https://cdn.elsaidy.org/godot/production/",
  "fallbackBaseUrl": "https://hag.elsaidy.org/godot/production/",
  "shell6": {
    "base": {
      "file": "elsaidy_s6_base_imported.pck",
      "size": 470776164,
      "sha256": "2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8",
      "group": "core-base",
      "load": "required",
      "gz": {
        "file": "elsaidy_s6_base_imported.pck.bgz",
        "size": 0,
        "block": 4194304,
        "gzs": []
      }
    }
  },
  "shell5": {
    "version": "elsaidy-s6-2026.12.31",
    "packs": [
      {
        "file": "elsaidy_s6_phase16_stabilization.pck",
        "size": 20612,
        "sha256": "7408af6a35ae08a6f6365cfbe7ef49e7bccd33fc4e578889b9de1d8ede19cde5",
        "group": "delta-overlay",
        "load": "patch",
        "priority": 100
      }
    ]
  }
}
```
*(ملاحظة: يقرأ `content6.gd:28-43` حقلي `shell6.base` و`shell5.packs[]` بالفعل، وحقل `gz` يطابق دالة `blocks_of(e)` و`_get_blocks()` في `content6.gd:89,267`! يجب إبقاء `gz` بقيم حقيقية فقط بعد بناء `.bgz`.)*

---

## 4. دورة التحقق والتنزيل والتحديث والترميم

```mermaid
flowchart TD
    A["1. App Start (early_tree.gd)"] --> B["Mount cached packs listed in mount6.json\n(+ optional quick-CRC / repair flag)"]
    B --> C["2. Fetch manifest.json?t=<ts>\n(no-store, 2 attempts, fallback current.json)"]
    C --> D{"minShell <= localShell?"}
    D -- No --> E["Block cleanly: prompt APK update"]
    D -- Yes --> F["3. Diff against local user://packs/*.ok\nSkip packs with exact (size + sha256)"]
    F --> G{"Missing or changed packs?"}
    G -- None --> H["Launch main.tscn immediately (0 B downloaded!)"]
    G -- Some --> I["4. Check free space = sum(need) + 64 MiB margin"]
    I --> J["5. Sequential/2-parallel Range 206 download\nto <file>.part (bgz blocks if present, else raw)"]
    J --> K["6. Stream SHA-256 verify"]
    K -- Match --> L["Atomic rename .part -> .pck & write .ok\nUpdate mount6.json + current.json"]
    K -- Mismatch --> M["Delete .part, retry (max 3), fallback URL,\nthen show Retry button"]
    L --> N["7. Prune obsolete packs not in manifest\n(keep current.json, mount6.json, restart.txt)"]
    N --> H
```

---

## 5. تحسينات مقترحة في مرحلة تنفيذ لاحقة (ليست منفذة الآن)
1. **تفعيل `e.gz` (`_get_blocks`)** مع أداة بناء Python تولّد `<pck>.bgz` ببلوكات `4 MiB` (`zlib` بمستوى 9 و`os=255`).
2. **زر `Verify / Repair Game Files` داخل الإعدادات:** يعيد حساب SHA-256 الحقيقي لكل `.pck` في `user://packs/`، يحذف التالف فقط مع `.ok` الخاص به، ويعيد تنزيله تلقائيًا (يعالج ثغرة `early_tree.gd` دون إبطاء الإقلاع اليومي!).
3. **تنزيل عند الطلب للمناطق (`zoneReady` gating):** منع التليبورت قبل التحقق من تثبيت حزمة المقاطعة المستهدفة، مع إشعار شريط تقدم صغير في `teleport_window`.
4. **بوابة أمان ضد `Content-Encoding`:** اختبار CI يفحص `HEAD/GET Range: bytes=0-15` ويتأكد من عدم وجود `Content-Encoding: gzip/br` ووجود `HTTP 206` و`Accept-Ranges: bytes`.
5. **عدم دمج التغيير مع `v9` الآن:** تنفيذها فقط في `Phase 24+` كـmanifest additive (ثم تحسينات `Shell 7` لاحقًا عند الحاجة لإعادة بناء APK).
