# 05 — تبعيات Node.js (`packages/package.json`)

ملف `packages/package.json` المسترد حرفيًا من `FORUM-SHARE.rar`:
```json
{
  "name": "son-server",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "Tarayici MMO sunucusu - protokol opcode 16..244",
  "main": "server.js",
  "scripts": { "start": "node server.js" },
  "dependencies": { "ws": "^8.18.0", "mssql": "^11.0.1" }
}
```
- **البساطة القصوى:** تبعيتان فقط (`ws` لـWebSocket و`mssql` لـSQL Server) — صفر Express أو Fastify أو Redis أو ORM ثقيل!
- **متطلبات التشغيل:** Node.js `18+` (يعمل لدينا على `v20.20.2`), وقفل الإصدارات الكامل محفوظ في `packages/package-lock.json`.
- **تبعيات ناقصة مقابل `JOBSRO` الحي (إذا أُضيفت لاحقًا):** مكتبة بريد (Brevo API / SMTP لـ`forgot/email`)، ومحرك Captcha، ومكوّن إدارة القنوات الـ`16` إن أُريد تشغيل أكثر من عملية Node.
