# بَصمة — دليل تسليم المشروع كامل

هذا المشروع هو تطبيق Next.js + Drizzle/PostgreSQL قائم بالفعل. الملفات كلها موجودة في `FULL_PROJECT_SOURCE.md` على شكل كتل كود باسم الملف، كما أُنشئت أرشيفة مصدر نظيفة `basma-project-source.tar.gz`.

## ما يتضمنه المشروع
- استوديو سحب البث: `src/app/page.tsx` + `src/components/studio/*`
- محرك الاستخراج والتحويل المستمر: `src/lib/server/source.ts`, `pipeline.ts`, `ffmpeg.ts`, `stream-supervisor.ts`, `ytdlp.ts`, `manifest*.ts`
- رابط OBS العام المستقر: `src/lib/server/tunnel.ts`, `src/app/api/tunnel/route.ts`
- محركات التحليل المتقدم: `src/lib/server/orchestrator.ts`, `recon.ts`, `security.ts`, `drm.ts`, `drm-lab.ts`, `browser.ts`
- واجهة التقارير والشات: `src/app/reports/page.tsx`, `src/app/chat/page.tsx`
- قاعدة البيانات: `src/db/schema.ts` + `drizzle.config.json`

## بناء المشروع في بيئة جديدة
```bash
# 1) فك الأرشيف أو انسخ محتوى FULL_PROJECT_SOURCE.md إلى ملفاته
tar -xzf basma-project-source.tar.gz -C my-project
cd my-project

# 2) تثبيت الحزم
npm install

# 3) إعداد البيئة
cp .env.example .env
# عدّل DATABASE_URL داخل .env

# 4) تهيئة جداول PostgreSQL
npx drizzle-kit push

# 5) استعادة الأدوات الخارجية (cloudflared / yt-dlp / Chromium)
bash scripts/restore-vendor.sh

# 6) تشغيل الإنتاج
npm run build
npm run start
```

## ملاحظات مهمة
- لم يتم تضمين `.env` الحقيقي ولا أي مفاتيح أو أسرار.
- لم يتم تضمين `node_modules` أو `.next` أو `.data` أو ملفات `vendor` الضخمة. سكربت `restore-vendor.sh` يعيد جلبها.
- إذا كنت على Windows Server استخدم `YTDLP_PATH=C:\Tools\yt-dlp.exe` في `.env` كما هو موضح في الكود.
- لا يحتوي المشروع على أي كسر DRM أو استخراج مفاتيح إنتاجية؛ محرك الـ DRM مخصص لتقييم الإعدادات بمفاتيح اختبار مصرح بها فقط.

## أوامر التحقق
```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
curl http://127.0.0.1:3000/api/health
```
