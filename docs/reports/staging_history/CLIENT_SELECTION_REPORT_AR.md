# تقرير اختيار العميل — المرحلة الرابعة (`Elsaidy SRO Android`)

> **القرار المعتمد:** الخيار أ (استخدام عميل نملك حق تعديله وتطويره بالكامل، مع الاستفادة من نتائج تحليل `JOBSRO` كمرجع بروتوكول وأنظمة فقط).  
> **وضع الفحص:** Read-Only بالكامل — لم يُعدَّل أي مشروع أو أصل أو خدمة، ولم تُثبَّت أي أدوات.

---

## 1. نتائج فحص Unity Client (`/opt/sro-mobile/unity-app/`)

| البند | النتيجة المثبتة |
|---|---|
| **إصدار Unity** | **`2022.3.62f3` LTS** (`96770f904ca7`) |
| **حالة المشروع** | مستقر ونشط (`12M` فقط على القرص بدون أصول ثقيلة؛ `HEAD = f94e222` — Run #49) |
| **ملفات Source** | **`27` ملف C# بإجمالي `28,192` سطرًا** (`WorldManager.cs` 4,834L، `RuntimeUI.cs` 4,643L، `SroWsClient.cs` 2,262L، `JanganWorldLoader.cs` 1,901L، وغيرها) |
| **دعم WebSocket** | **نعم** — `com.endel.nativewebsocket` مربوط مباشرةً بـ`wss://hag.elsaidy.org/ws` (`PROTO = 10`، `ticket`، `resumeToken`، `batch`) |
| **Android Build جاهز؟** | **نعم عبر CI** — Workflow جاهز في `.github/workflows/build-unity-apk.yml` (صفحة `/download` تشير إلى `Elsaidy.apk` الإصدار `0.1.48` / `versionCode: 48` على GitHub Releases؛ لا يوجد ملف `.apk` محليًا على القرص) |
| **الأنظمة الجاهزة** | Login/Register/Session Resume، Select/Create/Delete Character، عوالم `Jangan` و`Donwhang` ثلاثية الأبعاد، Movement، Target/Combat، Skills (23 أنيميشن + 7 VFX)، Inventory، Storage، Alchemy، Shops/Mall، Party، Guild، Trade، Stall، Quests، Pets/Mounts، PvP Cape & 1v1 Duel، العربية RTL (`ArabicFixer.cs`)، Touch HUD + `TouchDragController`، `AppUpdater.cs`، ومحرك `ResInfoLayoutRenderer.cs` |
| **الناقص لتكتمل المزامنة مع السيرفر** | استكمال `61` حدثًا متبقيًا في `protocol.js` (أهمها `macro.save`, `autopotion.save`, `hotbar.save`, `vitals.update`, `progress.update/levelUp`, `cast.start/ok/cancel`, `env.clock`, `world.logout`, `inv.split/destroy`, `item.repair`) + 4 مسارات REST (`forgot/question`, `forgot/reset`, `bug-reports`, `feature-requests`) — التفاصيل في [CLIENT_PROTOCOL_COMPATIBILITY.md](file:///opt/JOBSRO_STAGING/CLIENT_PROTOCOL_COMPATIBILITY.md) |

---

## 2. نتائج فحص الأصول (`/opt/sro-mobile/extracted_pk2/`) وحقوقها

التفاصيل الكاملة في [CLIENT_ASSETS_INVENTORY.csv](file:///opt/JOBSRO_STAGING/CLIENT_ASSETS_INVENTORY.csv) (`36` فئة):
- **الإجمالي المفكوك:** **`~4.7 GB`** (`Data` 2.2G، `Media` 1.4G، `Map` 920M، `Particles` 112M، `Music` 58M) + **`2.6 GB`** حزم CDN محوّلة جاهزة ومُضافة على Cloudflare (`packs.json v25`).
- **الأصناف المتوفرة:**
  - **الخرائط والـNavmesh:** `13,623` ملف خرائط (`.m/.o/.o2/.t/.ifo`)، `5,063` ملف navmesh، `639` tile2d، skybox/water/weather/sun.
  - **الشخصيات:** `128` mesh، `163` material، `6` skeletons، `713` animation.
  - **الوحوش وNPCs وCOS:** `881` mob meshes، `1,062` npc meshes، `168` cos/pet/mount meshes.
  - **الأسلحة والدروع والعناصر:** `1,624` mesh، `2,065` material، `37` avatar meshes.
  - **الأصوات والموسيقى:** `45` ملف `.ogg` في `Music/` + مؤثرات صوتية في `Data/prim/snd/`.
  - **المؤثرات:** `4,160` ملف `.efp/.ddj` في `Particles/`.
  - **واجهات المستخدم والبيانات:** `15,570` ملف `Media/interface`، `247` ملف `Media/resinfo`، `8,131` أيقونة + `850` أيقونة `64px`، `13,204` خريطة مصغّرة، `161` ملف بيانات `Media/server_dep`.
- **مصدر الأصول وحقوق استخدامها (تحذير قانوني مهم):**
  - جميع أصول `extracted_pk2/` (وحزم CDN المشتقة منها) هي **أصول Silkroad Online / vSRO 1.188 مملوكة لـJoymax/WeMade** وليست مفتوحة المصدر.
  - **لم يتم نقل أي أصل**، ويجب استمرار سياسة المستودع الحالية بعدم رفع أي أصول PK2 أو خطوط تجارية (`Media/fonts/*.ttf`) إلى GitHub العام. ولأي إطلاق تجاري/عام واسع يجب استبدال الأصول والخطوط المحمية بأصول مرخّصة أو أصلية.

---

## 3. دراسة Godot كخيار بديل (بدون تثبيت أي أدوات)
- إنشاء **Godot 4.x Client جديد وأصلي** من الصفر يعني:
  - إعادة كتابة ما يعادل **`~28,000` سطر** (الشبكة، الواجهات، الكاميرا، الـTouch HUD، الـRTL العربي، تحميل العالم والـOBB colliders، الـVFX، الـGlow، الـAuto-Updater).
  - إعادة بناء خط تحويل أصول كامل لصيغة **`.pck`** بدل حزم `.zip/.glb` الجاهزة فعلًا للـUnity CDN (`2.6 GB`).
  - الحاجة إلى **`4–8 GB`** مساحة إضافية على الـVPS (Godot + Export Templates + Android SDK/Gradle) رغم أن المتاح على القرص حاليًا **`21G` فقط (`90%` مستخدم)** — أو إعداد CI خارجي جديد من الصفر.
  - الميزة الوحيدة لـGodot هي خفّة المحرك واستقلاله الترخيصي (MIT) لو كنا نبدأ **من الصفر تمامًا** — لكن في حالتك، **Unity جاهز بنسبة كبيرة جدًا ويبني APK عبر GitHub Actions بالفعل**.

---

## 4. جدول مقارنة الخيارات

| المعيار | Unity Client الحالي (`elsaidy-sro-unity`) | Godot Client جديد (أصلي من الصفر) |
|---|---|---|
| **المدة التقديرية للوصول لتشغيل كامل ومتزن** | **1–2 أسبوع** (إكمال 15–20 رسالة ناقصة + صقل الواجهات) | **8–14 أسبوع** (بناء كامل من الصفر) |
| **متطلبات البناء** | **جاهزة بالفعل** عبر GitHub Actions CI (`build-unity-apk.yml`) — صفر تثبيت على الـVPS | تحتاج تثبيت Godot + Export Templates + Android SDK + Gradle + إعداد CI جديد |
| **الأصول المتاحة والجاهزة** | **`2.6 GB`** حزم CDN محوّلة ومجرّبة (`packs.json v25`، `Jangan` + `Donwhang`) + `4.7 GB` PK2 خام | نفس الـ`4.7 GB` PK2 خام، لكن **0** حزم `.pck` جاهزة |
| **الأنظمة الجاهزة** | **`28,192` سطر C#** — Login، CharSelect، 3D World، Combat، Skills، Inv، Storage، Alchemy، Guild، Party، Trade، Stall، Quests، Pets، PvP/Duel، Arabic RTL، Auto-Updater، **`133/194` (68.6%)** WS + `5` امتدادات PvP | **0%** (مشروع جديد فارغ) |
| **المخاطر** | منخفضة (استكمال تدريجي + CI قائم)؛ يلزم فقط ضبط ترخيص الأصول للإطلاق العام | مرتفعة جدًا (إعادة اختراع 49 Run، تأخر طويل، فجوة خط تحويل `.pck`) |
| **المساحة المطلوبة على الـVPS** | **`~0 MB` إضافية** (`12M` فقط لأن البناء على GitHub Actions) | **`4–8 GB`** محليًا (خطر على القرص الحالي `21G` متاح / `90%`) أو بناء CI خارجي |
| **ملكية الكود** | **كودك الخاص بالكامل** (تحت تحكمك الكامل وهوية `ELSAIDY`) | كودك الخاص بالكامل (ترخيص محرك MIT) |

---

## 5. التوصية النهائية الواضحة
### **نعم — نُكمل `Unity Client` الحالي (`/opt/sro-mobile/unity-app/`) فورًا ولا نبني Godot Client جديدًا.**

الأسباب الحاسمة:
1. Unity يمتلك بالفعل **`28,192` سطر C#** و**49 Run** من العمل المجرّب + **`2.6 GB`** حزم CDN حيّة + **CI آلي لبناء `Elsaidy.apk`** بصفر استهلاك لمساحة الـVPS.
2. متصل أصلًا مباشرةً بـ`hag.elsaidy.org` (`PROTO = 10`) وبنفس أسماء أحداث PvP/Duel الحالية، فلا يحتاج أي Adapter.
3. فرق الوقت **`1–2 أسبوع` مقابل `8–14 أسبوع`**.

### أول خطوة تنفيذية (عندما تأذن بالانتقال للتنفيذ)
1. **تفعيل التحقق والمزامنة الكاملة لـP1 في `SroWsClient.cs` + واجهات Unity** (بدون لمس السيرفر أو قواعد البيانات):
   - ربط **`macro.save` / `autopotion.save` / `hotbar.save`** (حفظ الإعدادات على السيرفر بدل فقدانها محليًا).
   - ربط **`vitals.update` / `progress.update` / `progress.levelUp` / `cast.start` / `cast.ok` / `cast.cancel` / `statuses.update` / `env.clock` / `world.logout` / `inv.split` / `inv.destroy` / `item.repair`**.
   - إضافة شاشة **"Forgot Password"** (`forgot/question` + `forgot/reset`) وزر **"Bug Report"**.
2. بعد استقرار P1، نستفيد من تحليل `JOBSRO` لإضافة أنظمة `Friends / Block` (`7` أحداث) ثم `Market` و`Multi-Channel` كإضافات نظيفة (Clean-Room) داخل **سيرفرك + Unity**.
