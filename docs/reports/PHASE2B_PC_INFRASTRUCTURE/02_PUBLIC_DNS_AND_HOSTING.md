# 02 — سجلات DNS العامة والملكية والشبكة والاستضافة (`PASSIVE`)

> **التوقيت (UTC):** `2026-12-29T19:42:30Z` | **الأدوات:** `dig` / Cloudflare DoH (`cloudflare-dns.com/dns-query`) / `socket.gethostbyaddr` / `rdap.org` / Team Cymru Origin ASN DoH.  
> **النطاق:** استعلامات سلبية عامة فقط على الأسماء المعروفة من العميل والموقع الرسمي — صفر مسح لنطاقات IP.

---

## 1. سجلات DNS العامة

| النطاق | النوع | القيمة | TTL | الملاحظة |
|---|---|---|---|---|
| `job-sro.com` | `A` | `3.33.251.168`, `15.197.225.128` | `3600` | AWS Global Accelerator (إعادة توجيه نطاق GoDaddy) |
| `job-sro.com` | `NS` | `ns13.domaincontrol.com.`, `ns14.domaincontrol.com.` | `3600` | GoDaddy DNS |
| `job-sro.com` | `TXT` | `"brevo-code:58899517340a6edaa4ba3f09b8b850be"` | `600` | تحقق ملكية **Brevo** (خدمة بريد معاملات) |
| `job-sro.com` | `AAAA`/`CNAME`/`MX` | لا يوجد | — | غير مهيأ |
| `game.job-sro.com` | `A` | **`51.195.61.88`** | `600` | خادم الإنتاج الأساسي (**IP مباشر، بدون Cloudflare**) |
| `dev.job-sro.com` | `A` | **`37.187.159.145`** | `600` | خادم التطوير/Staging (**IP مباشر، بدون Cloudflare**) |

- **فحص Certificate Transparency (`crt.sh/?q=%25.job-sro.com`):** أعاد `16` سجلًا لاسمين فقط: **`['*.job-sro.com', 'job-sro.com']`** (استخدام شهادات Wildcard يمنع تسريب نطاقات فرعية إضافية).
- **مضيف إضافي مكتشف من الصفحة الرسمية و`manifest.json`:** **`151.80.142.191`** (خادم تنزيل حزم PC وCloud APK وPatches).

---

## 2. ملكية IP وASN وRDAP والعنوان العكسي (`PTR`)

| عنوان IP | الدور | PTR (rDNS) | ASN / الشبكة | المالك / RDAP | الدولة / المنتج الظاهر | التصنيف |
|---|---|---|---|---|---|---|
| **`51.195.61.88`** | `game.job-sro.com` (الإنتاج) | `ns3181640.ip-51-195-61.eu` | **`AS16276`** (`51.195.0.0/16`) | **`OVH GmbH`** (`GAME-LIM-lim1-game-til4`) | **DE** (Limburg — نطاق مخصص لـOVH Game Dedicated) | **`CONFIRMED`** |
| **`37.187.159.145`** | `dev.job-sro.com` (Staging) | `ns331598.ip-37-187-159.eu` | **`AS16276`** (`37.187.0.0/16`) | **`OVH SAS`** (`Dedicated Servers Static IP`) | **FR** (خادم مخصص) | **`CONFIRMED`** |
| **`151.80.142.191`** | تنزيل العملاء + `/godot/production/patches/` | `vps-eab1838a.vps.ovh.net` | **`AS16276`** (`151.80.0.0/16`) | **`OVH SAS`** (`VPS Static IP`) | **FR** (OVH VPS) | **`CONFIRMED`** |
| `3.33.251.168`, `15.197.225.128` | `job-sro.com` (الجذر فقط) | `aec037177372cc6cd.awsglobalaccelerator.com` | **`AS16509`** (`AMAZON-02`) | `Amazon Technologies Inc.` | **US** (تحويل نطاق GoDaddy) | **`CONFIRMED`** |

---

## 3. هل الخادم الأصلي خلف Cloudflare؟
- **لا — مُثبت قطعيًا (`CONFIRMED`):** جميع النطاقات الثلاثة العاملة (`game.job-sro.com`, `dev.job-sro.com`, و`151.80.142.191`) تُحل مباشرة إلى عناوين **OVH (`AS16276`)** وترد مباشرةً من **Caddy** أو **Nginx** دون أي ترويسات Cloudflare (`cf-ray`, `cf-cache-status`, `server: cloudflare`).
- *ملاحظة:* وجود `ns13/14.domaincontrol.com` يعني أن إدارة DNS تتم عبر **GoDaddy**، والملفات الفعلية مستضافة على **3 عناوين OVH منفصلة** (2 خادم مخصص: ألمانيا + فرنسا، و1 VPS: فرنسا).
