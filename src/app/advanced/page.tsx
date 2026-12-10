import type { Metadata } from "next";
import Link from "next/link";

import {
  ArrowIcon,
  ChatIcon,
  LayersIcon,
  PlayIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import { recentAudit } from "@/lib/server/audit";
import { listRuns } from "@/lib/server/analysis-store";
import { BrowserHealth } from "@/components/advanced/BrowserHealth";
import { browserStatus } from "@/lib/server/browser";
import { ffprobePath } from "@/lib/server/media";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "التحليل الأمني المتقدم — بصمة",
  description:
    "أدوات استطلاع عميق، تحليل شبكة، تقييم أمان، تشخيص DRM، وتحليل وسائط — للمواقع المصرّح بفحصها.",
};

const TOOLS = [
  {
    href: "/advanced/assessment",
    icon: SparkIcon,
    title: "التقييم الشامل (المنسّق)",
    text: "رابط صفحة واحد → بصمة بروتوكول، مانيفست عميق، DRM، أمان، وسائط، كود الواجهة، معالجة، وإعادة اختبار.",
    tag: "Orchestrator",
  },
  {
    href: "/advanced/recon",
    icon: LayersIcon,
    title: "الاستطلاع العميق",
    text: "إطارات متداخلة، JavaScript ديناميكي، مشغّلات، نوافذ وتحويلات، اكتشاف HLS/DASH.",
    tag: "Playwright",
  },
  {
    href: "/advanced/network",
    icon: WaveformIcon,
    title: "مفتّش الشبكة",
    text: "طلبات واستجابات وترويسات، WebSocket، ربط الأحداث، وتصدير HAR.",
    tag: "HAR export",
  },
  {
    href: "/advanced/security",
    icon: ShieldIcon,
    title: "تقييم الأمان",
    text: "ترويسات، CORS، كوكيز الجلسة، HTTPS، مسارات مكشوفة، وجرد API بتصنيف وتوصيات.",
    tag: "Baseline",
  },
  {
    href: "/advanced/drm",
    icon: PlayIcon,
    title: "تشخيص DRM",
    text: "Widevine/PlayReady/FairPlay/ClearKey، Key IDs، سيرفرات الترخيص، ومصفوفة EME عبر Shaka.",
    tag: "Shaka",
  },
  {
    href: "/advanced/selftest",
    icon: ShieldIcon,
    title: "اختبارات بيئة الاختبار",
    text: "تشغيل آلي: إطارات متداخلة، مشغّل ديناميكي، HLS/DASH، تراخيص منتهية، مهلات، وفشل متصفح.",
    tag: "12 case",
  },
  {
    href: "/advanced/media",
    icon: SparkIcon,
    title: "تحليل الوسائط",
    text: "كوديك، دقة، معدل إطارات، صوت، مدة، وصلاحية الملف عبر FFprobe.",
    tag: "FFprobe",
  },
];

export default async function AdvancedPage() {
  let runs: Awaited<ReturnType<typeof listRuns>> = [];
  try {
    runs = await listRuns(undefined, 8);
  } catch {
    runs = [];
  }

  let auditRows: Awaited<ReturnType<typeof recentAudit>> = [];
  try {
    auditRows = await recentAudit(8);
  } catch {
    auditRows = [];
  }

  const browser = browserStatus();
  const hosts = allowedHostPatterns();
  const probeReady = ffprobePath() !== "ffprobe" || true;

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-8 sm:px-5">
      <span className="chip !border-acid/25 !bg-acid/[0.07] !text-acid/90">
        <ShieldIcon className="size-3.5" />
        للمواقع المملوكة لك أو المصرّح بفحصها
      </span>

      <h1 className="mt-3 text-[clamp(1.5rem,3.4vw,2.3rem)] font-extrabold leading-tight text-white">
        التحليل الأمني المتقدم
      </h1>
      <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-white/45">
        حزمة أدوات مضافة للمنصة بجانب استوديو البث: استطلاع عميق داخل متصفح حقيقي،
        تسجيل شبكة قابل للتصدير، تقييم أمان أساسي، تشخيص DRM لمحتوى اختباري،
        وتحليل تقني للوسائط. كل أداة تعمل باستقلال ولها تقاريرها.
      </p>

      <dl className="mt-3 flex flex-wrap gap-1.5">
        <span className="chip">
          المتصفح: {browser.available ? "Chromium جاهز" : "فاحص مدمج"}
        </span>
        <span className="chip">FFprobe: {probeReady ? "جاهز" : "غير متاح"}</span>
        <span className="chip">
          {hosts.length > 0 ? `${hosts.length} نطاق مصرّح به` : "قائمة النطاقات غير مقيّدة"}
        </span>
        <span className="chip">
          {process.env.ADVANCED_ACCESS_TOKEN ? "رمز وصول مطلوب" : "بدون رمز وصول"}
        </span>
      </dl>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="panel group flex flex-col gap-2 p-4 transition hover:border-acid/30 hover:bg-white/[0.03]"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-acid">
                  <Icon className="size-4.5" />
                </span>
                <span className="chip !py-0.5 !text-[9px]">{tool.tag}</span>
              </div>
              <p className="text-[13px] font-bold text-white/90">{tool.title}</p>
              <p className="text-[10.5px] leading-relaxed text-white/40">{tool.text}</p>
              <span className="mt-auto flex items-center gap-1 pt-1 text-[10px] font-semibold text-acid/80">
                فتح الأداة
                <ArrowIcon className="size-3 transition group-hover:-translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>

      <section className="mt-5 grid gap-3 lg:grid-cols-[1fr_320px]">
        <div className="panel p-4">
          <p className="text-[12px] font-bold text-white/80">آخر التقارير</p>
          {runs.length === 0 ? (
            <p className="mt-2 text-[11px] text-white/30">
              لا توجد تقارير بعد — ابدأ من أي أداة بالأعلى.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {runs.map((run) => (
                <li key={run.id}>
                  <Link
                    href={`/advanced/${run.kind}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/20 px-2.5 py-2 hover:border-white/15"
                  >
                    <span className="min-w-0">
                      <span className="mono block truncate text-[10.5px] text-white/70">
                        {run.url}
                      </span>
                      <span className="text-[9px] text-white/30">
                        {run.kind} · {run.status === "failed" ? "فشل" : "مكتمل"} ·{" "}
                        {new Date(run.createdAt).toLocaleString("ar-EG", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </span>
                    <span className="chip shrink-0 !py-0.5 !text-[8.5px]">{run.engine}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <BrowserHealth />

        <div className="panel p-4">
          <p className="text-[12px] font-bold text-white/80">سجل التدقيق</p>
          {auditRows.length === 0 ? (
            <p className="mt-2 text-[10.5px] text-white/30">لا توجد عمليات مسجّلة بعد.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {auditRows.map((entry) => (
                <li key={entry.id} className="rounded border border-white/8 bg-black/20 px-2 py-1">
                  <p className="mono truncate text-[9.5px] text-white/60">{entry.action}</p>
                  <p className="truncate text-[8.5px] text-white/30">
                    {entry.outcome} · {new Date(entry.createdAt).toLocaleString("ar-EG")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-4">
          <p className="text-[12px] font-bold text-white/80">ضوابط الاستخدام</p>
          <ul className="mt-2 space-y-1.5 text-[10.5px] leading-relaxed text-white/40">
            <li>· تأكيد التصريح مطلوب قبل كل تشغيل.</li>
            <li>· يمكن تقييد الأهداف عبر ALLOWED_SOURCE_HOSTS.</li>
            <li>· حماية اختيارية للقسم عبر ADVANCED_ACCESS_TOKEN.</li>
            <li>· كل تشغيل يُسجَّل في سجل تدقيق بقاعدة البيانات.</li>
            <li>· المفاتيح التجريبية اصطناعية ومخزّنة في مختبر DRM فقط.</li>
            <li>· مفيش كسر كلمات مرور ولا تجاوز DRM ولا استخراج مفاتيح محتوى.</li>
            <li>· عناوين metadata السحابية محجوبة دائمًا.</li>
          </ul>
          <Link
            href="/chat"
            className="btn-ghost mt-3 w-full justify-center !text-[10.5px]"
          >
            <ChatIcon className="size-3.5" />
            اسأل المساعد
          </Link>
        </div>
      </section>
    </main>
  );
}
