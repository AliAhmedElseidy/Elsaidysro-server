# سجل أخطاء وتحذيرات الاستعادة (`JOBSRO.apk`)

- **إجمالي أخطاء السكربت (`logs/extract_errors.log`):** **`0`**
- **إجمالي ملفات `.gdc` الفاشلة في فك التجميع:** **`0 / 218`**
- **إجمالي محاولات الاستعادة الاحتياطية (`--decompile`):** `0` (لم تكن مطلوبة بعد نجاح `--recover` بنسبة 100%)
- **تحذيرات غير حرجة من GDRE Tools v2.7.4 (`gdre_export.log`):**
  1. `WARNING: Started the engine as root/superuser` — تحذير بيئي طبيعي عند التشغيل كمستخدم `root` (تم إسكاته عبر `GODOT_SILENCE_ROOT_WARNING=1` أثناء التشغيل).
  2. `Verified 636 files, 4 files skipped (MD5 hash entry was empty)` — 4 ملفات داخل حزمة PCK لا تملك قيمة MD5 مخزّنة في فهرس الحزمة نفسه، واستُخرجت رغم ذلك (`Extracted 640 files, no errors detected!`).
  3. `Lossy: 11` / `Rewrote metadata: 11` — إعادة تحويل 11 نسيجًا مضغوطًا بصيغة `.etc2.ctex` إلى صور `.png`/`.webp` عادية تُعدّ lossy تقنيًا بسبب الضغط الأصلي في الـAPK، لكن `Failed conversions: 0` و`Not converted: 0` و`Non-importable conversions: 0`.
  4. **ملفات ليست في الـAPK بطبيعتها:** حزم الموديلات ثلاثية الأبعاد والخرائط والصوت (`.pck` في `BAKED_PACKS` وعددها `13`) تُنزّل من الخادم `https://game.job-sro.com` وقت التشغيل، لذا لا توجد داخل ملف `JOBSRO.apk`.
  5. **أداة `strings` غير مثبتة** على الـVPS (تم استخدام `python3` بديلًا عنها دون التأثير على أي مرحلة، ولم نثبت حزمًا إضافية غير ضرورية).
