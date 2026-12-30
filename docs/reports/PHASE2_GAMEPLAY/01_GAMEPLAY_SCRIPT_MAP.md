# 01 — خريطة سكربتات اللعب (`JOBSRO Android v1.3.0` مقابل `Windows 1.1.4`)

> **النطاق:** `READ-ONLY` — يعتمد على السكربتات المستعادة مسبقًا من `JOBSRO.apk v1.3.0` (`216` ملف `.gd` داخل `scripts/` بإجمالي `124,960` سطرًا + `2` إضافة داخل `addons/` = `218` ملفًا) ومقارنتها مع الجرد الانتقائي لـ`JOBSRO.pck 1.1.4` (`136` ملف `.gdc` داخل `scripts/` + `3` ملفات `res://pc/`). لم يُستخرج كامل `JOBSRO.pck` (`35,212` ملفًا) حفاظًا على مساحة القرص (`13G` حرة).

---

## 1. ملخص مقارنة Android وWindows

| البُعد | Android `JOBSRO.apk v1.3.0` | Windows `JOBSRO.pck 1.1.4` | النتيجة |
|---|---:|---:|---|
| سكربتات `scripts/` | `216` (`.gd`, `124,960` سطرًا) | `136` (`.gdc`) | **`only_win = 0`** — جميع سكربتات Windows الـ136 موجودة بالكامل داخل نسخة Android! |
| سكربتات حصرية بـAndroid `v1.3.0` | `80` | `0` | إضافات وتحديثات أحدث من بناء PC (`2026-10-10`) |
| سكربتات `res://pc/` | `0` | `3` (`pc_layer.gdc`, `keymap_overlay.gdc`, `panel_proxy.gdc`) | طبقة تحويل لوحة المفاتيح → لمسات جوال فقط (`JOY_FINGER = 21`) |
| إضافات `addons/` | `2` (`sro_display`, `sro_overlay`) | `2` (نفسهما، غير مفعّلين على Windows) | اختيارية (`Engine.has_singleton`) |

---

## 2. خريطة السكربتات حسب مجال اللعب

| مجال اللعب | السكربتات الأساسية (`recovered_godot/`) | الأسطر (تقريبي/فعلي) | الدور الفعلي |
|---|---|---:|---|
| **النواة والإقلاع والتحديث** | `scripts/boot/early_tree.gd`, `scripts/boot/boot.gd`, `scripts/boot/content6.gd`, `scripts/boot/cache_repair.gd`, `scripts/boot/p24b_safe_boot.gd` | ~1,300 | تركيب `user://packs/` (`Shell 6` / `manifest.json`) قبل الـautoloads |
| **الشبكة والمصادقة وإعادة الاتصال** | `scripts/net.gd`, `scripts/net/tls_trust.gd`, `scripts/p20zf_crash_report.gd`, `scripts/bench.gd` | `net.gd`: `2,789` | REST + WebSocket `{t, d, q}` `PROTO=10`, `ping` كل `2.0s`, `PROBE_IDLE_MS=5000`, `resumeToken`, `P163_HOSTS` |
| **الدخول واختيار/إنشاء الشخصية** | `scripts/ui/login/login_flow.gd`, `char_select.gd`, `char_create.gd`, `char_preview.gd`, `char_stage.gd`, `char_stage_orig.gd`, `preset_body.gd` | `login_flow.gd`: `913` | `login`/`register`/`forgot`, جلب `characters`, اختيار `preset`, `POST /characters/:id/enter` |
| **تهيئة العالم والـZones والحركة** | `scripts/main.gd`, `scripts/nav.gd`, `scripts/statics.gd`, `scripts/follow.gd`, `scripts/movement/*`, `scripts/ui/autowalk.gd`, `scripts/ui/teleport_bar.gd` | `main.gd`: `11,335`, `nav.gd`: `1,359`, `statics.gd`: `1,120` | `zone.init`, `world.ready`, `world.activate`, `state.delta`, `move.click/stop`, `trace.*`, `autowalk.*`, `teleport.use` |
| **مزامنة اللاعبين والوحوش والـNPCs** | `scripts/entity.gd`, `scripts/character.gd`, `scripts/anim.gd`, `scripts/crowd.gd`, `scripts/town_life.gd`, `scripts/nameplates.gd`, `scripts/name_colours.gd` | `entity.gd`: `1,992`, `character.gd`: `1,475`, `anim.gd`: `1,671` | إنشاء وتحديث الكيانات، حركة Interpolation، `appearance.update`, `view.players`, `pvp.cape` |
| **القتال والضرر والـBuffs والمهارات** | `scripts/main.gd`, `scripts/macro.gd`, `scripts/ui/skills_window.gd`, `scripts/ui/skills_bot_panel.gd`, `scripts/ui/mastery_confirm.gd`, `scripts/ui/buff_cancel.gd`, `scripts/ui/hwan_gauge.gd`, `scripts/devil.gd`, `scripts/pvp_cape.gd`, `scripts/ui/revive_prompt.gd` | `macro.gd`: `6,420`, `skills_window.gd`: `1,576` | `target.*`, `combat.*`, `skill.cast/learn`, `mastery.raise`, `stats.allocate`, `cast.*`, `buffs.update`, `pvp.cape.*`, `revive.respond` |
| **المخزون والتجهيز والكيمياء واللوت** | `scripts/ui/inventory_window.gd`, `scripts/ui/item_detail.gd`, `scripts/ui/item_db.gd`, `scripts/ui/alchemy_window.gd`, `scripts/ui/storage_window.gd`, `scripts/ui/chest_window.gd` | `inventory`: `2,132`, `alchemy`: `2,080`, `item_detail`: `1,595` | `inv.move/use/split/destroy/update`, `loot.pickup`, `item.enhance/repair/reset`, `stone.apply`, `bank.*` |
| **المهام (`Quests`)** | `scripts/ui/quest_window.gd` (وضمن `scripts/ui/ui_root.gd`) | ضمن `ui_root.gd`: `2,327` | `quest.accept/abandon/claim/catalog/state/progress` |
| **الحفلة والنقابة والاجتماعي** | `scripts/ui/party_window.gd`, `party_overlay.gd`, `guild_window.gd`, `guild_prompt.gd`, `social_window.gd` | `guild_window.gd`: `1,333` | `party.*`, `guild.*`, `friend.*`, `block.*` |
| **التجارة والمتاجر والسوق والمول** | `scripts/trade/trade_client.gd`, `scripts/jobs/job_client.gd`, `scripts/ui/trade_window.gd`, `stall_window.gd`, `market_window.gd`, `mall_window.gd` | `mall`: `2,120`, `market`: `1,866`, `trade_client`: `1,102` | `trade.*` (P2P + قوافل), `stall.*`, `market.*`, `mall.buy`, `silk.redeem` |
| **الدردشة والواجهة الرئيسية** | `scripts/ui/ui_root.gd`, `scripts/ui/chat_window.gd`, `scripts/ui/top_hud.gd`, `scripts/hud.gd`, `scripts/ui/minimap.gd`, `world_map.gd`, `settings_store.gd` | `ui_root`: `2,327`, `chat`: `1,144`, `hud`: `1,406` | `chat.send/whisper/recv/pm`, `hotbar.save`, `settings.save`, `world.logout` |
| **الأحداث والـUniques والـFX والصوت** | `scripts/event_ctf.gd`, `scripts/event_arena.gd`, `scripts/ui/event_window.gd`, `unique_marks.gd`, `scripts/fx/*`, `scripts/fx2/*`, `scripts/audio/sro_audio.gd` | `skill_fx`: `2,537`, `fx_instance`: `1,906`, `fx2_effect`: `1,667` | `unique.*`, `event.*`, `arena.*`, `guildboss.*` + عرض المؤثرات والصوت |

---

## 3. أبرز السكربتات التي تحكم الاتصال والحالة (أعلى 10)
`main.gd` (`11,335 L`), `macro.gd` (`6,420 L`), `net.gd` (`2,789 L`), `ui_root.gd` (`2,327 L`), `inventory_window.gd` (`2,132 L`), `mall_window.gd` (`2,120 L`), `alchemy_window.gd` (`2,080 L`), `entity.gd` (`1,992 L`), `market_window.gd` (`1,866 L`), `anim.gd` (`1,671 L`).
