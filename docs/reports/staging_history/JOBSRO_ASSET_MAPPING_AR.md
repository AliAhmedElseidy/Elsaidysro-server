# المرحلة 4: مطابقة الأصول المحلية والتحقق من صيغ `elsaidy_s6_base.pck`

> **القاعدة المطبّقة:** لا إعادة تسمية عمياء، لا افتراض توافق لمجرد تشابه الأسماء، ولا سحب أصول من `game.job-sro.com`. كل الأرقام أدناه مُقاسة فعليًا من `/opt/sro-mobile/app/client/assets/` و`extracted_pk2/`.

## 1. التحقق من توافق الصيغ (Format Validation)
| النوع | طريقة التحميل داخل `JOBSRO` | الموجود محليًا (`/opt/sro-mobile/app/client/assets/`) | نتيجة فحص الترويسة الفعلية | التوافق |
|---|---|---|---|---|
| **مجسمات `.glb`** | `GLTFDocument` / `GLTFState` (`19` سكربتًا: `anim.gd`, `character.gd`, `entity.gd`, ...) | **`3,936`** ملف `.glb` (خارج `packs/`) | **`40 / 40` عيّنة = binary `glTF v2`** (`b'glTF', version=2`) | **متوافق صيغةً** *(يلزم اختبار عرض في Godot 4.7.2)* |
| **صوتيات `.ogg`** | `AudioStreamOggVorbis` (`8` سكربتات: `weather.gd`, `fx2_effect.gd`, ...) | **`750`** ملف `.ogg` (`735` `sounds` + `15` `music`) | **`30 / 30` عيّنة = `OggS`** | **متوافق صيغةً** |
| **صور/أنسجة `.png`/`.webp`/`.jpg`** | `Image.load_from_file` / `ImageTexture` (`19` سكربتًا) | `fx` (`3,856`), `icons` (`1,562`), `ground` (`480`), `ui` (`471`), `sky` (`39`) | ملفات قياسية | **متوافق صيغةً** *(يلزم مطابقة المسار)* |
| **تضاريس/خرائط** | `terrain.gd` (`tiles_grid.png`) + `statics.gd` | `ground/{baked,splat,tiles}` (`480` ملفًا) | **اختلاف هيكل!** (يحتاج بناء/مطابقة `tiles_grid.png` و`statics` path) | **يحتاج خريطة تحويل** |

## 2. مطابقة المسارات بين `JOBSRO` والمخزون المحلي (`10,677` ملفًا)
- **الشخصيات (`res://assets/characters/<name>/base.glb`):**
  - `chinaman_fighter/base.glb`: **موجود بالمسار الحرفي** (`1,996,440 B`)
  - `chinaman_warrior/base.glb`: **موجود بالمسار الحرفي** (`1,973,696 B`)
  - `europeman_gladiator/base.glb`: **موجود بالمسار الحرفي** (`2,567,136 B`)
  - إجمالي المجلدات: `16` شخصية محليًا.
- **مباني المحافظات الـ5 (`zone_assets.json` → `statics`):**
  - **`1,657 / 1,657` (100.0%) موجودة محليًا** — **لكن بمسار مختلف:** `scripts/statics.gd` يطلب `res://assets/static/<key>.glb` بينما الملف المحلي في `models/static/<key>.glb`! *(مثال: `bld_c_jin_cliff_l` → `models/static/bld_c_jin_cliff_l.glb`).*
- **مجسمات المحافظات الـ5 (`zone_assets.json` → `models`):**
  - **`373 / 373` (100.0%) موجودة محليًا** (`jangan` 85/85، `donwhang` 76/76، `hotan` 87/87، `samarkand` 59/59، `europe` 66/66) — في `models/<key>.glb`.
- **الصوتيات (`audio.json`):** **`708 / 752` (94.1%)** موجودة محليًا (مع اختلاف مسار: `assets/audio/...` مقابل `sounds/` و`music/`).
- **المراجع الثابتة الـ`412` داخل الـ218 سكربت:**
  - `312` متوفرة داخل `recovered_godot/` (`75.7%`).
  - `7` مطابقة بالمسار الحرفي في `app/client/assets/` + `6` مطابقة بالاسم (`cj_store.glb`, `select_02..04.png`, `tw_hp*.png`).
  - **`87` غير مطابقة مباشرة** (تنقسم إلى 4 فئات):
    1. **بادئات مجلدات ديناميكية (ليست ملفات مفردة ناقصة):** `assets/anims/{avatar_nasrun_,avatar_wing_,hit_reactions_,loco/attacks_,loco/loco_}`, `assets/icons/adv_seal_anim*`, `assets/ui/{arena_score,atk,chest,ctf_timer,market,pvp,vip}`, `assets/sky/moon`, `assets/water/water`.
    2. **ملفات موجود خامها في `extracted_pk2/` وتحتاج تحويلًا محليًا:** `assets/charsel/{box,interface_idol_china,interface_idol_europe,interface_lizard}.glb`, `euro_streetstall01.glb`, `rain1.ogg`, `getflag.glb`, `assets/ui/tw_orig/*.png`, `assets/ui/menu/*.png`, `assets/ui/hud/*.webp`, `assets/ui/screens/logo.webp`, `assets/map/{dungeon,parchment_*,ui/*}`, `assets/fx/hit_flash.png`, `mirage_texture_hwan.png`, `assets/terrain/tiles_grid.png`.
    3. **ملفات بيانات صغيرة يجب إعادة توليدها:** `data/buff_families.json`, `data/jangan_lightmap_statics.json`, `data/ios_gfx_prep.json`.
    4. **خاصة بـPC/x86_64 فقط (لا تلزم Android ARM64):** `pc/pc_devguard.gd`, `pc/pc_dualgpu.gd`, `native/efpnative.android.x86_64.so.bin`, `native/efpnative.windows.x86_64.dll.bin`.

## 3. تصميم `elsaidy_s6_base.pck` و`manifest.json` (`v: 1` وفق `content6.gd:29-42`)
تم التحقق مباشرة من `scripts/boot/content6.gd`؛ يقبل `content6.view(full)` البنية التالية حرفيًا:

```json
{
  "v": 1,
  "version": "elsaidy-s6-0.1.0",
  "base": "https://hag.elsaidy.org/godot/production/",
  "shell6": {
    "base": {
      "file": "elsaidy_s6_base.pck",
      "size": 0,
      "sha256": "<SHA256_HEX>"
    }
  },
  "shell5": {
    "version": "elsaidy-s6-0.1.0",
    "base": "https://hag.elsaidy.org/godot/production/",
    "packs": []
  }
}
```
- **شرط التحقق في `content6.gd:44-55`:** اسم الملف بدون `/`, `\`, `..`، ويجب تطابق **`size`** و**`sha256`** (يكتب التطبيق علامة `<file>.ok` بعد التحقق، ويحفظ هامش أمان `64 MiB` لمساحة التخزين).
- **بناء الحزمة (عند الموافقة فقط):** إنشاء **Mapping JSON صريح** يضع كل ملف محوّل في مساره الدقيق `res://assets/...` (مثل `models/static/*.glb` → `res://assets/static/*.glb`)، ثم تعبئته باستخدام أداة `Godot 4.7.2` أو `--pck-create` (`GDRE Tools`) مع اختبار تحميل كل نوع (`.glb`/`.ogg`/`.png`) داخل Godot نفسه!
- **تحذير الحقوق:** جميع ملفات `extracted_pk2/` و`app/client/assets/` أصول Silkroad مملوكة لـJoymax/WeMade؛ تبقى خارج مستودعات Git العامة ولا تُوزَّع إلا ضمن النطاق المصرح به.
