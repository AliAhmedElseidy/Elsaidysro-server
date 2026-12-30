# 06 — مخطط معمارية الخدمات العامة المرصودة

```text
                       [ DNS: GoDaddy (ns13/14.domaincontrol.com) ]
                        ├── TXT: brevo-code (Brevo Email — STRONG INDICATOR)
                        ├── job-sro.com ──► AWS Global Accelerator (3.33.251.168 / 15.197.225.128)
                        │                       └─► 301 Redirect ──► https://game.job-sro.com
                        ├── game.job-sro.com ──► 51.195.61.88 (OVH GmbH DE, AS16276, GAME-LIM)
                        └── dev.job-sro.com  ──► 37.187.159.145 (OVH SAS FR, AS16276, Dedicated)

  ┌─────────────────────┐          ┌─────────────────────────┐
  │ JOBSRO Android APK  │          │ JOBSRO Windows 1.1.4    │
  │ Godot 4.7.2 (ARM64) │          │ Godot 4.7.2 (AMD64)     │
  └──────────┬──────────┘          └────────────┬────────────┘
             │ HTTPS / HTTP/2 / WSS (PROTO=10)  │
             └────────────────┬─────────────────┘
                              ▼
       ┌──────────────────────────────────────────────┐
       │ Caddy Reverse Proxy (TLS 1.2/1.3, h2, h3 alt)│  ◄── game.job-sro.com:443 (51.195.61.88)
       │  • /api/v1/*  (REST: auth, chars, channels,  │      (Staging منفصل: dev.job-sro.com:8443)
       │                mall, health, status, crash)  │
       │  • /godot/production/manifest.json           │
       │  • /ws (101 Upgrade, hello world1/proto 10)  │
       └──────────────────────┬───────────────────────┘
                              │ Internal (غير مرئي خارجيًا)
                              ▼
       ┌──────────────────────────────────────────────┐
       │ Game/API Backend (STRONG INDICATOR: Node.js  │
       │ مشتق من FORUM-SHARE، 16 قناة: 1..9, 11..17) │
       └──────────────────────┬───────────────────────┘
                              │ Internal (UNKNOWN خارجيًا)
                              ▼
       ┌──────────────────────────────────────────────┐
       │ DB / State / Queue / Optional Email (Brevo)  │  ◄── غير مرصودة من الخارج (UNKNOWN)
       └──────────────────────────────────────────────┘

  ┌───────────────────────────────────────────────────┐
  │ SEPARATE Asset / Download VPS (CONFIRMED)         │
  │ 151.80.142.191:443 (OVH SAS FR, AS16276)          │
  │ Nginx 1.18.0 (Ubuntu), TLS 1.2/1.3 IP cert (7d)   │
  │  • /downloads/JOBSRO-PC-1.1.4.zip (792.6 MiB)     │
  │  • /downloads/jobsro-cloud-1.2.0.apk              │
  │  • /godot/production/patches/*.pck (521.7 MiB+)   │
  └───────────────────────────────────────────────────┘
```

## تحليل فصل الخدمات (بناءً على الأدلة فقط)
- **فصل مؤكّد (`CONFIRMED`):**
  1. **خادم الإنتاج (`51.195.61.88:443`)** منفصل عن **خادم التطوير (`37.187.159.145:8443`)**.
  2. **خادم التوزيع والملفات الكبيرة (`151.80.142.191:443`, Nginx)** منفصل عن **خادم اللعبة والـAPI (`51.195.61.88:443`, Caddy)**.
- **غير مثبت (`UNKNOWN`):** هل تعمل القنوات الـ`16` (`1..9, 11..17`) وواجهات REST وWebSocket كعملية واحدة أو عدة عمليات/حاويات داخل `51.195.61.88` أو خلف شبكة OVH داخلية (vRack)؟ لا يمكن الجزم من الخارج بوجود خوادم Login/World/Channel منفصلة لمجرد اختلاف المسارات (`/api/v1/*` و`/ws`).
