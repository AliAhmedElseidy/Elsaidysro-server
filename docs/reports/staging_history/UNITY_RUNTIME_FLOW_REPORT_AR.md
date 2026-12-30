# تقرير فحص التشغيل الكامل لعميل Unity (`/opt/sro-mobile/unity-app/`)

> **نطاق الفحص:** قراءة وتحليل فقط (Read-Only) — لم يُعدَّل أي ملف في Unity أو السيرفر أو Nginx أو قاعدة البيانات، ولم تُعَد أي خدمة.

---

## 1. مشهد البداية (Startup Scene) وإعدادات البناء (Build Settings)
- **داخل المستودع:** `ProjectSettings/EditorBuildSettings.asset` يحتوي **`m_Scenes: []`** (فارغ)، ولا يوجد مجلد `Assets/Scenes/` محفوظ في Git.
- **عند البناء عبر CI (`Assets/Editor/BuildScript.cs:15,133-168`):** تنشئ دالة `EnsureMainScene()` تلقائيًا مشهدًا فارغًا **`Assets/Scenes/Main.unity`** (به `Main Camera` فقط)، وتضيفه كالمشهد الوحيد في `EditorBuildSettings.scenes` ثم تشغّل `BuildPipeline.BuildPlayer`.
- **إعدادات Android (`BuildScript.cs:169-189` و`ProjectSettings.asset`):**
  - المعرّف: `org.elsaidy.sro.unity` | الاسم: `Elsaidy`
  - `ScriptingBackend`: **`IL2CPP`** | المعمارية: **`ARM64`** (`OptimizeSize`)
  - `minSdkVersion`: **API 24** | الاتجاه: **Landscape Left/Right** فقط (`defaultScreenOrientation: 4`)
  - الإصدار المرجعي في الكود: `BuildInfo.cs` = `0.1.1` (ويُحدَّث تلقائيًا في CI من `github.run_number`!)
  - `OutputApkPath`: `Builds/Android/Elsaidy-Unity.apk` (يُنشر في GitHub Releases باسم `Elsaidy.apk`).
  - `Assets/Resources/` و`Assets/StreamingAssets/`: **غير موجودَين** (الحزم والرسوم كلّها تُحمَّل من الـCDN لتبقى الـAPK ~`19.2 MiB`).

## 2. أول سكربت C# يُنفّذ عند فتح تطبيق Android
- **`Assets/Scripts/Core/GameBootstrap.cs`** عبر السمة:
  ```csharp
  [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
  private static void Init()
  ```
- يضمن وجود كائن جذر دائم `"[ElsaidyApp]"` (`DontDestroyOnLoad`) حتى لو كان المشهد فارغًا تمامًا، ويضيف عليه المكونات الثمانية بالترتيب.

## 3. تسلسل الإقلاع الكامل (من فتح Android إلى شاشة Login)
1. **إقلاع Android → Unity Engine `2022.3.62f3`** → تحميل `Assets/Scenes/Main.unity` (`Main Camera`).
2. **`GameBootstrap.Init()`** → إنشاء `GameObject("[ElsaidyApp]")` → **`GameBootstrap.Awake()`**:
   - ضبط `runInBackground = true`, `sleepTimeout = NeverSleep`, `vSyncCount = 0`, `targetFrameRate = 60`.
   - ضبط خلفية `Camera.main` إلى الأزرق السماوي `(0.37, 0.49, 0.64)` قبل بدء الترقيع.
   - إنشاء `EventSystem` (`StandaloneInputModule`) إن لم يوجد.
   - إضافة المكوّنات: `SroApiClient`, `SroWsClient`, `AssetCacheManager`, `JanganWorldLoader`, `CharacterPreview3D`, `TouchControls`, `WorldManager`, `RuntimeUI`.
   - تهيئة: `JanganLoader.Initialize(Cache)` → `Preview3D.Initialize(Cache)` → `World.Initialize(Ws, Controls, Cache, JanganLoader)` → `UI.Initialize(...)`.
3. **`RuntimeUI.Initialize()` (`RuntimeUI.cs:496-604`):**
   - بناء جميع لوحات UI برمجيًا بدون Prefabs أو LayoutGroups: `Canvas/SafeArea`, `LoginPanel`, `PatcherPanel`, `CharSelectPanel`, `CreateCharPanel`, `HudPanel`, `Modals`, `SleepOverlay`, `EnteringFadeOverlay`, `LoadingOverlay`, `ErrorOverlay`, `SocialModals`, `PvpModals`.
   - ربط أحداث `WorldManager`, `TouchControls`, `JanganWorldLoader`, `SroWsClient` (`OnAuthOk`, `OnZoneInit`, `OnPingUpdated`, `OnChatRecv`, `OnDisconnected`).
   - بدء التحميل غير المتزامن للأصول: `LoadLobbyArtAsync()`, `SilkroadTheme.LoadMediaPk2SpritesAsync(...)`, `LoadLoginV48SkinsAsync()`, `GameCatalogs.EnsureItemTooltipCatalogLoadedAsync()`, `GameCatalogs.EnsureSkillNamesCatalogLoadedAsync()`, `LoadMinimapSourceMapsAsync()`, `_world?.StartLobbyMusic()`.
   - عرض **`ScreenMode.Login`** (`ShowScreen(ScreenMode.Login)`).
   - تشغيل **`CheckServerStatus()`** (`GET /api/v1/public/status`) و**`CheckForAppUpdateAsync(false)`** (عبر `AppUpdater.cs`).

## 4. أين يُحدَّد عنوان السيرفر وWebSocket؟
- **ملف واحد مركزي:** **`Assets/Scripts/Core/ProtocolConfig.cs`**:
  - `BaseUrl = "https://hag.elsaidy.org"`
  - `DefaultWsUrl = "wss://hag.elsaidy.org/ws"`
  - `AssetsBaseUrl = "https://hag.elsaidy.org/assets"`
  - `ProtoVersion = 10` | `WorldId = "world1"`
  - المسارات: `/api/v1/public/{server-info,status,security-questions}`, `/api/v1/auth/{register,login,session,logout,me}`, `/api/v1/characters` و`/:id/enter`.
- **مصدر التحديث التلقائي (`Assets/Scripts/Core/AppUpdater.cs`):**
  - الرئيسي: `https://github.com/AliAhmedElseidy/elsaidy-sro-unity/releases/download/latest/app-version.json`
  - الاحتياطي: `https://hag.elsaidy.org/assets/downloads/app-version.json`

## 5. تتبّع التدفق: Login → Authentication → Character Selection → Enter World
1. **Login / Session (`SroApiClient.cs`):**
   - `POST /api/v1/auth/login` (`{userId, password, remember}`) → يُرجع `{token, sessionToken, account}`.
   - يُحفظ `sessionToken` في `PlayerPrefs` (`"elsaidy_session_token"`) للاستئناف التلقائي عبر `POST /api/v1/auth/session`.
   - تُرسل كل الطلبات المحمية بترويسة `Authorization: Bearer <AccessToken>`.
2. **Character Selection (`SroApiClient.cs`):**
   - `GET /api/v1/characters` → مصفوفة `characters` (`id, name, level, style, race, gender, hp, mp, gold, region, x, z, y, zone`).
   - يدعم أيضًا `POST /api/v1/characters` (إنشاء) و`DELETE /api/v1/characters/:id` (حذف).
3. **Enter World (`RuntimeUI.cs:3491-3500`):**
   - `POST /api/v1/characters/{id}/enter` → يُرجع `{wsUrl, ticket}` (مع fallback إلى `ProtocolConfig.DefaultWsUrl`).
   - يستدعي `_ws.ConnectWithTicket(enter.wsUrl, enter.ticket)` → يتحول التدفق إلى WebSocket.
4. **دخول العالم:**
   - بعد `hello` → `auth` → `auth.ok` يبثّ السيرفر تسلسل `girisAkisi()` (بما فيه `zone.init`).
   - عند `OnZoneInit`: `RuntimeUI` يعرض `ScreenMode.Hud`، و`BeginEnteringFade()`، وشريط المنطقة (`JANGAN` / `DONWHANG`)، ثم يبدأ `JanganWorldLoader` بناء/إظهار المشهد والـentities.

## 6. كيف يتصل `NativeWebSocket` بـ`wss://hag.elsaidy.org/ws`؟
- المكتبة: **`com.endel.nativewebsocket`** (في `Packages/manifest.json`) داخل **`Assets/Scripts/Net/SroWsClient.cs`**.
- **الإنشاء والاتصال (`SroWsClient.cs:1179-1255`):**
  - `_ws = new WebSocket(wsUrl);` ثم `await _ws.Connect();`.
  - يصرّف رسائل الطابور على الـMain Thread داخل `Update()` عبر **`_ws?.DispatchMessageQueue();`** (`#if !UNITY_WEBGL || UNITY_EDITOR`).
- **التغليف والمعالجة (`{t, d, q}`):**
  - `OnMessage`: يحوّل UTF-8 → يقيس زمن `pong` RTT → `HandleRawMessage(json)` → `TryExtractEnvelope(json, out msgType, out dJson)` (محلل JSON خفيف بدون تبعيات).
  - **المصافحة:** عند وصول `"hello"` يرسل تلقائيًا `"auth"` مع `{ticket, proto: 10}` (أو `{resumeToken, proto: 10}` عند إعادة الاتصال التلقائي).
  - عند `"auth.ok"`: يفعّل `IsAuthenticated = true`، يحفظ `_resumeToken`، ويبثّ `OnAuthOk`.
  - عند الانقطاع غير المقصود (مع وجود `_resumeToken`): يعرض `RuntimeUI` إعادة اتصال تلقائية (`BeginAutoReconnect`) بدل الطرد لشاشة الدخول.
  - يرسل `ping` كل `3` ثوانٍ ويحدّث مؤشر Ping على الشاشة.
  - أكواد الإغلاق الخاصة: `4001` (`ERR_AUTH`), `4007` (`ERR_VERSION`).

## 7. كيف تصل بيانات SQL إلى عميل Unity عبر Backend؟
Unity **لا يتصل بـSQL Server أبدًا**؛ جميع البيانات تمر عبر `sro-mobile` (`Node.js`, `:3000`) المتصل بحاوية Docker `sro-mssql` (`127.0.0.1:1433`):
- **قواعد البيانات (`server/db.js`, `routes_auth.js`, `kalicilik.js`):**
  - `SRO_VT_ACCOUNT` (الحسابات عبر `WebGetAuth` / `WebRegisterAccount`)
  - `SRO_VT_SHARD` (الشخصيات والمخزون والمهارات والتجهيز)
  - `SRO_WEB_GAME` (الجلسات `WebCreateSession`/`WebResolveSession`/`WebDropSession`، الشخصيات `WebListCharacters`/`WebCreateCharacter`/`WebDeleteCharacter`، الموقع `WebSaveCharPos`، استعادة كلمة المرور `WebGetSecurityQuestion`/`WebGetSecurityAnswer`/`WebResetPassword`)
- **التدفق:** `SQL Server` → Stored Procedures (`Web*`) في `routes_auth.js`/`kalicilik.js` →
  - REST JSON (`/api/v1/auth/*`, `/api/v1/characters*`) لشاشات الدخول والشخصيات.
  - WS JSON (`girisAkisi()` → `zone.init`, `state.delta`, `inv.update`, `skills.update`, `vitals.update`, إلخ) أثناء اللعب.

## 8. جميع أصول اللعبة المطلوبة وكيفية تحميلها
- **مسار الكاش المحلي:** `Application.persistentDataPath/sro_cache/` عبر **`AssetCacheManager.cs`**.
- **الفهرس المركزي:** `https://hag.elsaidy.org/assets/packs/packs.json` (**`version: 25`**) — يحمّل الحزم المطلوبة (`required: true`) بملفات stamp `.done`، ويفك ضغط `.zip` في خيط خلفي (`Task.Run`)، ويلجأ لتحميل الملف المفرد كاحتياط من `https://hag.elsaidy.org/assets/...`.
- **الإجمالي الإلزامي للتحميل الأول (`required: true`):** **`534.55 MB`** موزّعة كالتالي:
  - **الحزمة الأساسية (`jangan_full_v5`):** `366.99 MB` (`2,877` ملفًا — عالم Jangan ثلاثي الأبعاد، واجهات v27، أصوات، مؤثرات).
  - **التحديثات الإلزامية (`15` Delta Patches):**
    - `vsro_cap80_assets_v39` (`106.06 MB`, `338` ملفًا — أسلحة/أفاتارات/Donwhang)
    - `vsro_full_particles_v40` (`49.51 MB`, `4,263` ملفًا — مؤثرات Particles.pk2)
    - `authentic_vsro_complete_v36` (`5.28 MB`) + `authentic_vsro_fix_v36b` (`2.46 MB`)
    - باقي الباتشات الصغيرة (`ui_patch_v31`, `elsaidy_master_patch_v32`, `pc_ui_overhaul_v34`, `authentic_vsro_v35`, `vsro_master_ui_v38`, `vsro_combat_vfx_donwhang_v41`, `vsro_core_systems_v42`, `vsro_resinfo_ui_v43`, `vsro_resinfo_ui_v45`, `vsro_lightmap_sg_v47`, `vsro_login_ui_v48`, `vsro_resinfo_engine_v49`) — مجموعها ≈ `4.25 MB`.
  - **آخر stamp متوقع في `JanganWorldLoader.cs:450`:** `vsro_resinfo_engine_v49.done`.
  - **حزم اختيارية (`required: false`):** `jangan_core_v3` (`64.91 MB`), `vsro_clean_media_p1_v40b` (`390.96 MB`), `vsro_clean_media_p2_v40b` (`269.09 MB`).
- **عرض المجسمات والضغط:** `com.unity.cloud.gltfast` (`6.10.1`) لتحميل `.glb` مع `AndroidSafeMaterialGenerator`، و`com.unity.cloud.ktx` (`3.5.0`)؛ ويُثبّت `BuildScript.cs` قائمة شيدرز خفيفة (`AlwaysIncludedShaders` + `Elsaidy/SroTerrainDetail`).

## 9. هل يوجد Artifact `Elsaidy.apk` الإصدار `0.1.48` في GitHub Actions؟
**نعم — وموجود أيضًا إصدار أحدث منه (`0.1.54`)!** (التحقق مباشرة من GitHub API):
- **الإصدار `0.1.48` (Run #48, `id=51961539737`, commit `dfb5f92` — `Run #43`):**
  - الحالة: `completed / success` (`2026-12-26T14:35:40Z`)
  - الـArtifact: **`Elsaidy-Unity-APK`** (`id=17917283385`, **`19,816,240` بايت**, **`expired: False`**).
- **أحدث إصدار منشور حاليًا على Release `latest` (Run #54, `id=51994597813`, commit `f94e222` — `Run #49`):**
  - **`Elsaidy.apk` = `0.1.54` (`versionCode: 54`)**, الحجم **`20,146,488` بايت (`19.2 MiB`)**, `2026-12-26T19:12:17Z`, **`expired: False`**, **`download_count: 1`** (الـArtifact `id=17930825742`).
- **تنبيه تطابق (ملف قديم على الـVPS):**
  - `https://hag.elsaidy.org/assets/downloads/app-version.json` (مرآة الـVPS الاحتياطية) ما زالت تحمل **`0.1.48`** (`versionCode: 48`)، بينما GitHub Release `latest/app-version.json` يحمل **`0.1.54`** (`versionCode: 54`).

## 10. هل تم التحقق فعليًا من تثبيت Android ودخول العالم سابقًا؟
**نعم — مثبت بسجلات Nginx الفعلية (`hag-access.log.3.gz` و`.4.gz`)!** *(دون عرض أي IP أو بيانات مستخدمين)*:

| السجل | التاريخ | طلبات `UnityPlayer/2022.3.62f3` | WS `101` | `/assets/packs/*` `200` | `login` `200` | `session` `200` | `characters` `200` | `/enter` `200` |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `hag-access.log.4.gz` | 24–25 Dec 2026 | **1,519** | **77** | **102** | **40** | **13** | **72** | **56** |
| `hag-access.log.3.gz` | 26 Dec 2026 | **501** | **40** | **116** | **30** | 0 | **31** | **31** |
| `.2.gz` / `.1` / الحالي | 27–29 Dec 2026 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- **إثبات وصول آخر بناء (`Run #54` / `v0.1.54`):**
  - تم تنزيل `Elsaidy.apk` من Release `latest` (`download_count: 1`).
  - سُجّل تحميل **`/assets/data/resinfo_layouts_v49.json`** (`1` hit) ثم في **`2026-12-26 20:17`**: `POST /api/v1/auth/login` (`200`) → `GET /api/v1/characters` (`200`) → **`POST /api/v1/characters/2/enter` (`200`)**.
- **حدّ التحقق الدقيق:** ترويسة User-Agent القياسية في Unity هي `"UnityPlayer/2022.3.62f3 (UnityWebRequest/1.0, libcurl/8.10.1-DEV)"` ولا تميّز نظام Android في السطر نفسه؛ لكن **اكتمال تسلسل Login → Characters → Enter → WebSocket `101` → Packs `200`** مثبت قطعًا في سجلات الخادم، كما يطابق ما هو موثّق في سجل التطوير عن اختبارات Android الفعلية (`40160.mp4`..`41238.mp4`).
- *(ملاحظة إضافية من سجلات PM2: توجد طلبات بوتات/فحص آلي عادية مثل `/wp-login.php` و`/.env.local` ترجع `404` بأمان، والـRSS طبيعي `660 MB`.)*
