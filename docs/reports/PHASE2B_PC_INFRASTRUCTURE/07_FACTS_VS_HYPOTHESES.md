# 07 — فصل الحقائق عن الفرضيات (`Facts vs Hypotheses`)

## أ) حقائق مؤكّدة بالأدلة المباشرة (`CONFIRMED`)
1. `game.job-sro.com` (`51.195.61.88`) و`dev.job-sro.com` (`37.187.159.145`) وVPS التنزيلات (`151.80.142.191`) كلها داخل شبكة **OVH (`AS16276`)** وليست خلف Cloudflare.
2. الـReverse Proxy على `game.job-sro.com:443` و`dev.job-sro.com:8443` هو **Caddy**، يدعم `TLSv1.3` و`HTTP/2` ويعلن `HTTP/3`.
3. خادم التنزيلات والباتشات `151.80.142.191:443` يعمل بـ**`nginx/1.18.0 (Ubuntu)`** ويستخدم شهادة Let's Encrypt **IP** قصيرة العمر (7 أيام)، ويخدم حزم `.pck` (`521.7 MiB`) ومثبّت PC (`792.6 MiB`).
4. DNS النطاق يدار على **GoDaddy**، وجذر `job-sro.com` يوجّه عبر **AWS Global Accelerator** بـ`301` إلى `https://game.job-sro.com`.
5. `wss://game.job-sro.com/ws` يرد بـ`101 Switching Protocols` ويبعث أول إطار: `{"t":"hello","d":{"worldId":"world1","proto":10,"serverTime":...,"caps":["worldActivate"]}}`.
6. `/api/v1/channels` يعرّف **`16` قناة حية** (`1..9`, `11..17`) بأدوار `Activity`, `Trader`, `Mob Spots`, `Classic` ومفاتيح تركية (`bu`, `kilit`, `kanallar`, `canli`, `oneri`).
7. **PC (`1.1.4`) وAndroid (`v1.3.0`)** كلاهما **Godot 4.7.2** ويستخدمان نفس `PROTO=10` و`/ws` و`/api/v1/*` (`0` مسارات PC حصرية، `0` بروتوكول Joymax).
8. لم يُجرَ أي رصد تشغيلي لجلسة لعب PC (`Runtime observation NOT performed`) لعدم توفر حساب اختبار مصرح به وللالتزام بعدم تشغيل ملفات `.exe`.

## ب) مؤشرات قوية (`STRONG INDICATOR` — ليست إثباتًا مطلقًا)
1. **الخادم الخلفي مبني على Node.js (`FORUM-SHARE` / `son-server`):** مدعوم بتطابق `worldId: "world1"`, `proto: 10`, `/api/v1/public/status` (`{"online":...,"players":...,"status":"up"}`), المفاتيح التركية (`bu`, `kilit`, `kanallar`, `canli`, `oneri`), و`27/27` changelog SHA256.
2. **استخدام Brevo للبريد المعاملاتي:** وجود TXT `brevo-code:...` مع `/api/v1/auth/forgot/email`.
3. **توفر HTTP/3 فعليًا:** معلَن عبر `alt-svc: h3=":443"`/`":8443"` (ولم يُختبر QUIC/UDP).

## ج) مؤشرات ضعيفة (`WEAK INDICATOR`)
1. `etag: "1a1f-1a2b8a2ff5d"` (`hexSize-hexMtimeMs`) على `manifest.json` — يختلف عن صيغة Caddy الافتراضية وعن MD5 المحلي لدينا؛ يشبه معالجات Node مخصصة لكنه لا يُثبت اللغة.

## د) غير معروف ولا يمكن إثباته خارجيًا (`UNKNOWN`)
- لغة التشغيل الفعلية (لو أُعيدت كتابة بعض الخدمات)، إصدار Node.js أو Go أو غيره، نظام التشغيل على `51.195.61.88` و`37.187.159.145`، مواصفات الـCPU/RAM/Disk، محرك قاعدة البيانات وإصداره، وجود Redis أو Kafka أو Message Brokers، وهل القنوات الـ`16` على جهاز واحد أم موزعة داخليًا (vRack).
