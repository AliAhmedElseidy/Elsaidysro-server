# 06 — قاعدة البيانات وملفات الإعداد المستردة

## 1. الإعداد (`configs/config.example.json`)
- يحتوي فقط قيمًا افتراضية (`"user": "DEGISTIRIN"`, `"password": "DEGISTIRIN"` — **صفر أسرار**).
- `http`: منفذ `3000`, `host: "::"` (مع fallback لـ`0.0.0.0`).
- `world`: `id: "world1"`, **`proto: 10`**, **`tickMs: 100` (`10 Hz`)**, `startZone: "jangan_province"`.
- `sql`: قواعد `shard: SRO_VT_SHARD`, `account: SRO_VT_ACCOUNT`, `log: SRO_VT_LOG`, `web: SRO_WEB_GAME`.

## 2. سكربتات SQL المستردة (`database/QUERY/01..08*.sql`)
| الملف | الوظيفة |
|---|---|
| `01_web_veritabani.sql` | إنشاء قاعدة `SRO_WEB_GAME` وجداول `WebAuth`, `WebSecurity`, `WebSession`, `WebLoginLog`, `WebCharStyle`, `WebSecurityQuestion` |
| `02_web_semasi.sql` | جداول `WebWallet`, `WebExchange*`, `WebStake`, `WebPremium`, `WebAuction*`, `WebCharInventory*`, `WebBank*`, `WebCharZone`, `WebCharGrowthPet`, `WebCharMarks`, `WebPartyMatch*`, `WebUniqueKill`, `WebBugReport` |
| `03_lonca_semasi.sql` | جداول `WebGuild*` (`6` جداول) |
| `04_meslek_semasi.sql` | `WebCharProfession` |
| `05_yordamlar.sql` | الإجراءات المخزنة (`WebCreateCharacter`, `WebDeleteCharacter`, ...) |
| `06_shard_parite.sql` | مواءمة `_Char.InventorySize = 397`, فتح `_Inventory` `109..239`, وkolonlar `WebCharPet`/`WebBugReport` |
| `07_bakim_CleanDB.sql` | صيانة وتصفير الحسابات التجريبية |
| `08_gm_yetki_ornekleri.sql` | أمثلة منح صلاحية GM |

- **ملاحظة `SURUM-UYARISI.txt`:** نسخة `03_SRO_WEB_GAME.bak` مأخوذة من **SQL Server 2025** ولا تُستعاد على 2022؛ لذلك تُستخدم سكربتات `QUERY/01..08*.sql` المستردة أعلاه مباشرةً على SQL Server 2022!
