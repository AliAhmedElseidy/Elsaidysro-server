# VSRO_JOBSRO_FEATURE_COMPARISON — مقارنة بيانات وأنظمة `vSRO 1.188` مع `JOBSRO` و`Node.js`

## 1. مقارنة أعداد البيانات المرجعية (`CONFIRMED`)

| الفئة | `vSRO 1.188` (`Media/textdata/`) | `Node.js` (`/opt/sro-mobile/app/server/data/`) | `JOBSRO APK` (`recovered_godot/data/`) | ملاحظات الفجوة |
|---|---:|---:|---:|---|
| **العناصر (`Items`)** | **`11,914`** (`itemdata_*.txt`, IDs) | **`3,006`** (`2,860` مربوطة في `itemmap-tam.json`) | **`3,069`** (`item_defs.json`) | `JOBSRO` يزيد بـ`~63–64` عنصرًا عن `Node` (`devil_spirit_*`, `arena_coin`, `arrow_01`, `bolt_01`)؛ بينما `vSRO` يشمل جميع الدرجات `D1–D11+` والأحداث. |
| **المهارات (`Skills`)** | **`29,327`** صف مستوى (`skilldata_*.txt` غير enc) | **`3,256`** مهارة (`skills.json`) | **`437`** مجموعة مهارات / `13` mastery (`skill_tree/*.json`) | تضم `vSRO` مهارات الوحوش وCap 110+ بينما يركز `Node`/`JOBSRO` على Cap 80/الأساسي. |
| **الشخصيات / الوحوش / NPCs** | **`13,704`** (`characterdata_*.txt`, IDs) | **`158`** وحشًا (`mobs.json`) | `433` نموذجًا (`modelmap.json`) | فجوة ضخمة للوحوش والـNPCs خارج المناطق الـ`5` الرئيسية إن أُريد التوسع لـAlexandria/Jupiter. |
| **المهام (`Quests`)** | **`712`** صفًا (`questdata.txt`) | **`81`** مهمة (`quests.json`) | *(عبر السيرفر)* | يمكن لاحقًا توليد مهام إضافية من `vSRO` (مع الحفاظ على بروتوكول `quest.*`). |
| **المتاجر (`NPC Shops`)** | `1,726` package / `2,293` shopgoods | **`38`** متجرًا (`npcshops.json`) | **`30`** NPC / `2,696` سعرًا (`shop_data.json`) | متقارب للغاية في النواة. |
| **البوابات والانتقال** | `199` tp / `59` bldg / `238` link | **`7`** مناطق (`teleporters.json`) | **`8`** مناطق (`teleporters.json`) | فارق منطقة واحدة للمطابقة في `P1`. |
| **الخيارات السحرية (`Magic Opt`)** | **`465`** (`magicoption*.txt`) | `magic-opts.json` (`193 KB`) | **`416`** (`item_defs.json`) | تطابق ممتاز (`391/416` مطابق حرفيًا كما يوثق `kalicilik.js:38`). |
| **المناطق (`Zones`)** | `84` قطاع Z (`3,442` `.m`) | **`5`** مناطق كبرى (Jangan, Donwhang, Hotan, Samarkand, Constantinople) | **`20`** منطقة (`zones.json` تشمل غرف الأحداث/الأرينا) | `JOBSRO` أضاف خرائط مخصصة/أحداث (`sook_ctf`, `zealot_zone`, `kalia_hideout`, `arena_1v1`, `arena_score_8`). |
| **الحيوانات والدواب** | ضمن `characterdata` + `itemdata` | `4` pets, `2` gpets, `3` mounts | **`12` pets, `16` gpets, `4` mounts** | كتالوج `JOBSRO` أوسع! يمكن تغذيته من نماذج `Data.pk2`. |
| **الزعماء الفريدون** | جميع زعماء vSRO | `6` uniques (`uniques.json`) | `solo_unique` + `guild_boss` + `zealot` (`3` bosses) | `JOBSRO` توسع إلى غرف فردية/نقابية. |
| **الأصوات والموسيقى** | `2,159` WAV + `45` OGG BGM | جزء محوّل (`music/` `14M`, `sounds/` `8.7M`) | `708` متطابق محليًا + **`37` مفقود** (`Jupiter`/`Arabia` غير موجودين بـ1.188!) | `vSRO 1.188` لا يحتوي أصوات وحوش Post-1.188. |

---

## 2. الأنظمة الأصلية في `vSRO 1.188` غير الموجودة أو غير المكتملة في `JOBSRO APK v1.3.0`
*(استنادًا إلى ملفات `Media/server_dep/silkroad/textdata/` و`recovered_godot/scripts/`)*:
1. **Fortress War / Siege (`siegefortress*.txt` — `5` ملفات، `3,685` صفًا، `refsiegeblessbuff.txt`):** **غائب تمامًا (`0` نتائج)** من `JOBSRO APK v1.3.0` رغم الإعلان عنه تسويقيًا على `itch.io`/`taptap`.
2. **Magic Pop / Gacha (`gachaitemset.txt`, `gachanpcmap.txt`, `refgachatreeforclientuidata.txt`):** غير موجود في `Node.js` (وليس جزءًا من `JOBSRO` الأساسي المرصود).
3. **Academy / Honor Rank / Training Camp:** غير ظاهر في `Node.js` (`sistem_*`).
4. **Dungeons / Forgotten World (`dungeoninfo.txt`, `refsiegedungeon.txt`):** غير مكتمل في `Node.js`.
5. **المحتوى الكامل `D9–D11` / مناطق Alexandria / Roc Mountain:** متوفر خامًا في `Data.pk2`/`Map.pk2` لكن غير محوّل في مناطق `sro-mobile` الخمس.
6. **أصلي vSRO PK / Murderer / Botting الرسمي / Consignment:** في `JOBSRO` يوجد بدائل حديثة (`market.*`, `macro.gd`, `pvp_cape.gd`) تختلف عن آلية vSRO الأصلية.

## 3. الأنظمة الموجودة في `JOBSRO APK` وغير الموجودة في `vSRO 1.188`
- `market.*` (سوق حديث)، `arena_1v1`/`arena_score_8`/`styria_clash`/`sook_ctf`/`zealot_hideout`/`solo_unique`/`guild_boss`، `chest.*`، `giftsilk.*`، `friend.*`/`block.*`، `autowalk.*`، `trace.*`، `loadout.*`، `pvp.cape.*`، `16` قناة منطقية، `macro.gd` المدمج، وتقارير الأعطال `/api/v1/client/crash`.
