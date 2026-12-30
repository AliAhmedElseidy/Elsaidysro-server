# المرحلة 1: جرد بيئة Linux والأدوات المثبتة

> **نطاق الفحص:** قراءة فقط (Read-Only) — لم يُثبَّت أو يُحذَف أي برنامج ولم تتأثر أي خدمة.

## 1. مواصفات السيرفر والموارد
| البند | القيمة المقاسة فعليًا |
|---|---|
| اسم المضيف / النظام | `vmi3571633` — `Ubuntu 24.04.5 LTS` (`x86_64`, Kernel `6.8.0-155-generic`) |
| المنطقة الزمنية الفعلية | **`Europe/Berlin (CET, +0100)`** *(ملاحظة: ليست `Asia/Riyadh` كما ورد بالفرضية)* |
| المعالج | `6` CPU cores |
| الذاكرة (RAM) | `11 GiB` إجمالي (`6.8 GiB` مستخدم، **`4.8 GiB` متاح**) |
| Swap | `8.0 GiB` إجمالي (`3.2 GiB` مستخدم، **`4.8 GiB` متاح**) |
| القرص `/` (`/dev/sda1`) | `193G` إجمالي، `172G` مستخدم، **`21G` متاح (`90%` مستخدم)** |

## 2. توزيع المساحة تحت `/opt/`
| المسار | الحجم | الوصف |
|---|---:|---|
| `/opt/sro-mobile/` | **`15G`** | الإنتاج (`app/` + `extracted_pk2/` + `pc-client/` + `unity-app/` + `android-app/` + `tools/`) |
| `/opt/opensro/` | **`14G`** | مشروع منفصل يحتوي **`/opt/opensro/twa/android-sdk/`** (`609M`) |
| `/opt/kfata-web/` | `445M` | مشروع ويب إنتاجي آخر |
| `/opt/JOBSRO_REVERSE_ENGINEERING/` | `333M` | APK الأصلي + GDRE v2.7.4 + المصدر المسترجَع + التقارير |
| `/opt/mailcow-dockerized/` | `104M` | البريد الإنتاجي |
| `/opt/kamra/` | `1.6M` | خدمة أخرى |
| `/opt/JOBSRO_STAGING/` | `~1M` | بيئة Staging + `adapter.mjs` + التقارير |

## 3. جرد الأدوات والإصدارات
| الأداة | الحالة | الإصدار / المسار |
|---|:---:|---|
| `node` | **OK** | `v20.20.2` |
| `npm` | **OK** | `10.8.2` |
| `pnpm` | MISSING | غير مثبتة |
| `python3` | **OK** | `Python 3.12.3` |
| `pip3` | MISSING | غير مثبتة |
| `java` / `javac` | **OK** | `openjdk 17.0.21.1` / `javac 17.0.21.1` (مع `keytool`) |
| `git` | **OK** | `2.43.0` |
| `docker` | **OK** | `29.1.3` (**`41` حاوية عاملة** على نفس الـVPS) |
| `pm2` | **OK** | `7.1.4` (`sro-mobile`: `online`, `PID 14792`, RAM `659MB`) |
| `nginx` | **OK** | `1.24.0` (`nginx -t` سليم) |
| `curl` / `jq` / `7z` / `unzip` | **OK** | `curl 8.5.0`, `jq-1.7`, `7z`, `UnZip 6.00` |
| **Android SDK** | **OK (موجود مسبقًا!)** | `/opt/opensro/twa/android-sdk/` (`609M`): `cmdline-tools`, `build-tools/34.0.0`, `build-tools/35.0.0`, `platforms/android-35`, `platform-tools` |
| `apksigner` / `zipalign` / `aapt2` / `adb` | **OK (موجود داخل SDK)** | `/opt/opensro/twa/android-sdk/build-tools/35.0.0/` و`platform-tools/adb` *(ليست في `$PATH` الافتراضي)* |
| Android **NDK** | MISSING | غير مثبت (غير مطلوب لتصدير Godot إذا لم يُعَد تجميع C++) |
| `godot` / `godot4` | MISSING | غير مثبتة |
| Godot Export Templates | MISSING | غير مثبتة (`/root/.local/share/godot/export_templates` غير موجود) |
| `gradle` | MISSING | غير مثبت مستقلًا (ينزّله Godot عند البناء بـGradle wrapper) |
| `apktool` | MISSING | غير مثبتة |

## 4. مسارات CI/CD الموجودة
- `/opt/sro-mobile/unity-app/.github/workflows/build-unity-apk.yml` — بناء `Elsaidy.apk` (Unity `2022.3.62f3` IL2CPP ARM64 → GitHub Releases `latest` = `v0.1.54`).
- `/opt/sro-mobile/android-app/.github/workflows/build-apk.yml` — غلاف Capacitor (`org.elsaidy.sro`) لموقع `https://hag.elsaidy.org`.

## 5. حالة خدمات الإنتاج
- `pm2 sro-mobile`: **`online`** (`PID 14792`, `659 MB` RSS).
- `docker sro-mssql`: **`Up 4 days`** (`127.0.0.1:1433->1433/tcp`).
- **تخطيط التخزين قبل أي بناء Godot:** لا توجد سوى **`21G` حرة (`90%`)**؛ تثبيت `Godot 4.7.2-stable` (`78MB` مضغوط / `~150MB` مفكوك) + `export_templates` (`1.28GB` / `~2.5–3GB` مفكوك) + كاش Gradle (`~2–4GB`) + حزمة `.pck` محلية (`~0.8–1.5GB`) يحتاج **`~6–9 GB`**، ما يُبقي هامشًا حرجًا (`~12–15 GB`) على VPS مشترك يشغّل `41` حاوية. **الأفضل** استخدام CI runner خارجي أو تحرير مساحة (بموافقتك فقط) مع إعادة استخدام `/opt/opensro/twa/android-sdk/`.
