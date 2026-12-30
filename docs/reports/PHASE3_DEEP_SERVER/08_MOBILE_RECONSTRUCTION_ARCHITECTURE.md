# 08 — معمارية إعادة البناء الموجهة للجوال (`Mobile-First Reconstruction Architecture`)

> **المبدأ الحاكم:** عميل Android Godot `4.7.2` يتحدث **`PROTO=10` JSON عبر HTTPS/WSS** — **لا يوجد أي مبرر تقني للتحويل إلى بروتوكول Joymax/vSRO الثنائي (`15779`/`15884`)**. أقصر وأسلم طريق هو إكمال **خادم Node.js (`sro-mobile`)** تدريجيًا مع **فصل خادم الأصول الثابتة** وإلغاء الحاجة إلى Adapter منفصل في الإنتاج (بعد دمج جسوره مباشرةً في `server.js`).

---

## 1. مخطط المعمارية المقترحة لـElsaidy Mobile

```mermaid
flowchart LR
    APK["Android Godot APK (ARM64, PROTO=10)"]
    CDN["Asset / Patch Host (Nginx or CDN, HTTP Range 206, immutable)"]
    RP["Reverse Proxy (Nginx/Caddy, TLS 1.2/1.3, h2, WSS)"]

    subgraph Backend["Elsaidy Game Server (Node.js ESM)"]
        REST["REST API (/api/v1/* + health + channels + mall + crash)"]
        AUTH["Auth & Rate Limit (extractClientIp CIDR + 429 + WebSession)"]
        WSGW["WS Gateway (/ws, hello.caps, world.ready/activate, hizKapisi ENFORCED)"]
        WORLD["Game World (zones Map, entityId, spatial AoI, state.delta)"]
        LOOP["Game Loop (10 Hz tick, batch envelope, bacak movement, aggro/AI)"]
        SYS["Gameplay Systems (21 upstream + sistem_pvp + P1/P2 modules)"]
        SAVE["Persistence Coordinator (dirty tracker + awaited close + dead flag)"]
    end

    subgraph Data["SQL Server 2022 Express (or Standard when scaling)"]
        ACC["ACCOUNT (TB_User MD5)"]
        SHARD["SHARD (_Char, _Items, _Inventory 0..239, _CharSkill, _CharQuest)"]
        WEB["WEB (WebAuth scrypt, WebSession, WebCharInventory 227+, WebGuild*, WebWallet)"]
    end

    APK -->|"Download PCK / Manifest"| CDN
    APK -->|"HTTPS REST + WSS /ws"| RP
    RP --> REST
    RP --> WSGW
    REST --> AUTH
    AUTH --> ACC
    AUTH --> WEB
    WSGW --> WORLD
    WORLD --> LOOP
    LOOP --> SYS
    SYS --> SAVE
    SAVE --> SHARD
    SAVE --> WEB
    SYS --> WEB
    SYS --> SHARD
```

---

## 2. حدود كل مكوّن ومسؤولياته الصريحة

| المكوّن | المسؤولية | ما **لا** يجب أن يفعله |
|---|---|---|
| **Android Godot APK** | العرض ثلاثي الأبعاد، واجهات اللعب، التنبؤ البصري المحلي (`p46_gate`, `moveCircle`), تخزين `sessionToken` و`resumeToken`, تحميل `.pck` عبر `Range 206`. | **لا** يحسب الضرر أو اللوت أو الأرصدة، ولا يثق بنتيجة محلية قبل تأكيد السيرفر. |
| **Asset / Patch Host (منفصل)** | تقديم `manifest_imported.json` و`elsaidy_s6_base_imported.pck` (`448.97 MB`) وتحديثات الباتش مع `Accept-Ranges: bytes` و`Cache-Control: immutable` (نفس نمط `151.80.142.191`). | **لا** يمرّر ترافيك الألعاب ولا يُحجِّم CPU خادم WebSocket! |
| **Reverse Proxy (Nginx / Caddy)** | إنهاء TLS، تمرير `/ws` بـ`Upgrade` وtimeouts سخية، حقن `X-Real-IP` الموثوق، حجب `/_adapter/metrics` أو أي مسار داخلي. | **لا** يعكس `X-Forwarded-For` غير الموثوق، ولا يلمس منطق اللعب. |
| **REST API + Auth** | `register/login/session/logout/forgot`, `characters`, `enter`, `health`, `channels`, `public/mall`, `client/crash`, `admin/*` (بـ`gmTazele`). | لا يستخدم `Db.register()` الميتة؛ لا يقبل كلمات مرور `<8` في التسجيل/الاستعادة. |
| **WS Gateway** | `hello` (مع `caps:["worldActivate"]`), `auth`, `world.ready/activate`, **تفعيل `hizKapisi` فعليًا (`gozlem: false`)**, `q` echo موحّد + **idempotency cache للعمليات الحساسة** (`inv.use`, `trade.confirm`, `loot.pickup`), `batch` كل `100ms`. | لا يسمح بتنفيذ رسائل لعب قبل `isAuthed=true`. |
| **Game World + Loop (`10 Hz`)** | إدارة الكيانات/اللاعبين/الوحوش في `zones`, الحركة المزلجة `bacak`, القتال `combat.js`, اللوت, إعادة الإحياء. | لا يخلط `entityId` (مؤقت) بـ`CharID` (دائم). |
| **Gameplay Systems** | **موجودة (P0/جاهزة):** Combat, Skills (`3,256`), Inventory, Bank, Quests, Party (أساسي), Guild, P2P Trade, Stalls, Pets/Mounts, Teleport, Chat, Uniques, PvP Cape/Duel. **مؤجلة منظمًا:** P1 (`inv.autostack/drop/sell`, `party.assist/resync`, `autowalk`, `trace`), P2 (`friend/block`, `chest`, `market`, `captcha/email`), P3 (`job/caravan`, `events/arena`, `multi-channel`). | لا تكتب كل وحدة استعلامات SQL عشوائية على حلقة الـ`100ms` بدون dirty tracking. |
| **Persistence Coordinator** | توحيد الحفظ في طبقة واحدة: (أ) قفل لكل `charId` يمنع تداخل `close` مع autosave؛ (ب) توسيع `ilerlemeImzasi` بـ`y, zone, dead`؛ (ج) حفظ `dead` فعليًا وعدم قص `HP` إلى `1` عند الموت؛ (د) فصل وتيرة حفظ `x/z` (`1–2s`) عن التغيرات الحرجة (ذهب/مخزون/مستوى). | لا يرمي وعود `saveCharProgress` بلا `await` عند الخروج أو الإغلاق النظيف (`SIGTERM`). |

---

## 3. لماذا `Adapter` مؤقت فقط؟
- في **Staging:** يبقى `adapter.mjs` أداة عزل آمنة لترجمة العقود الناقصة ومراقبة `unhandledEvents` دون المساس بالإنتاج.
- في **Production النهائي:** تُنقل الـ`6` نقاط الصغيرة (`health`, `channels`, `public/mall`, `client/crash`, `hello.caps` + `world.ready/activate`, وتوحيد `pvp.cape.*`) **مباشرةً داخل `server.js` و`sistem_pvp.js`** لإزالة قفزة شبكة إضافية وخطر تباين `CF-Connecting-IP` وحالة `selfCape`!
