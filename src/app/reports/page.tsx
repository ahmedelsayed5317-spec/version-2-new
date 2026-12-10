import type { Metadata } from "next";
import Link from "next/link";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  ShieldIcon,
} from "@/components/icons";
import { listRuns } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تقارير الأدوات — بصمة",
  description: "تقارير التحليل الأمني وتشغيل الأدوات، منفصلة عن استوديو سحب البث.",
};

const STATUS: Record<string, string> = {
  completed: "مكتمل",
  partial: "جزئي",
  failed: "فشل",
  running: "قيد التنفيذ",
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  const { run: selected } = await searchParams;
  let runs: Awaited<ReturnType<typeof listRuns>> = [];
  try {
    runs = await listRuns(undefined, 60);
  } catch {
    runs = [];
  }

  const selectedId = Number(selected);

  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 pb-16 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="chip !border-sky-400/25 !text-sky-200">
            <LayersIcon className="size-3.5" />
            منفصل عن صفحة سحب البث
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-white">تقارير الأدوات والتحليل</h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-white/45">
            كل نتائج الفحص والاستطلاع وتقييم الأمان وDRM والوسائط موجودة هنا فقط،
            حتى تفضل صفحة الاستوديو مخصصة للسحب والمشغّل ورابط OBS.
          </p>
        </div>
        <Link href="/advanced" className="btn-ghost !text-[11px]">
          <ShieldIcon className="size-3.5" />
          كل أدوات التحليل
          <ArrowIcon className="size-3.5" />
        </Link>
      </div>

      {runs.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-14 text-center">
          <LayersIcon className="mx-auto size-6 text-acid/70" />
          <p className="mt-3 text-sm font-bold text-white/80">لا توجد تقارير بعد</p>
          <p className="mt-1 text-[11px] text-white/35">
            شغّل أي أداة من صفحة التحليل، وستجد تقريرها هنا تلقائيًا.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {runs.map((run) => {
            const data = run.data as {
              modules?: { id: string; name: string; status: string; detail: string }[];
              partial?: boolean;
            };
            const modules = data.modules ?? [];
            const expanded = selectedId === run.id;

            return (
              <article key={run.id} className="panel overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 p-3.5 sm:p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`chip !py-0.5 !text-[9px] ${
                          run.status === "completed"
                            ? "!border-acid/30 !text-acid"
                            : run.status === "partial"
                              ? "!border-amber-300/30 !text-amber-200"
                              : "!border-red-400/30 !text-red-200"
                        }`}
                      >
                        {STATUS[run.status] ?? run.status}
                      </span>
                      <span className="chip !py-0.5 !text-[9px]">{run.kind}</span>
                      <span className="chip !py-0.5 !text-[9px]">{run.engine}</span>
                      <span className="chip !py-0.5 !text-[9px]">#{run.id}</span>
                    </div>
                    <p className="mono mt-2 break-all text-[11px] text-white/75">{run.url}</p>
                    <p className="mt-1 text-[9.5px] text-white/30">
                      {new Date(run.createdAt).toLocaleString("ar-EG")} · {run.findings.length} نتيجة
                    </p>
                  </div>
                  <a
                    href={`/api/advanced/runs/${run.id}?format=json`}
                    className="btn-ghost shrink-0 !px-2.5 !py-1.5 !text-[10px]"
                  >
                    <ExternalIcon className="size-3" />
                    JSON
                  </a>
                </div>

                {run.summary.length > 0 && (
                  <dl className="grid grid-cols-2 gap-1.5 border-t border-white/8 px-3.5 py-3 sm:grid-cols-5 sm:px-4">
                    {run.summary.slice(0, 5).map((item) => (
                      <div key={item.label} className="rounded-lg bg-black/25 px-2 py-1.5">
                        <dd className="mono text-[12px] font-bold text-white/85">{item.value}</dd>
                        <dt className="text-[9px] text-white/35">{item.label}</dt>
                      </div>
                    ))}
                  </dl>
                )}

                {run.error && (
                  <p className="mx-3.5 mb-3 flex items-start gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[10.5px] text-red-200 sm:mx-4">
                    <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
                    {run.error}
                  </p>
                )}

                {modules.length > 0 && (
                  <div className="flex flex-wrap gap-1 border-t border-white/8 px-3.5 py-2.5 sm:px-4">
                    {modules.map((module, index) => (
                      <span
                        key={`${module.id}-${index}`}
                        title={module.detail}
                        className={`chip !py-0.5 !text-[8.5px] ${
                          module.status === "pass"
                            ? "!border-acid/20 !text-acid/80"
                            : module.status === "warn"
                              ? "!border-amber-300/20 !text-amber-200"
                              : "!border-red-400/20 !text-red-200"
                        }`}
                      >
                        {module.name}: {module.status === "pass" ? "ناجح" : module.status === "warn" ? "تحذير" : "فشل"}
                      </span>
                    ))}
                  </div>
                )}

                {run.findings.length > 0 && (
                  <details open={expanded} className="border-t border-white/8 px-3.5 py-2.5 sm:px-4">
                    <summary className="cursor-pointer list-none text-[10.5px] font-semibold text-white/50 hover:text-white/80">
                      عرض النتائج والأدلة ({run.findings.length})
                    </summary>
                    <ul className="mt-2 space-y-1.5">
                      {run.findings.map((finding) => (
                        <li key={finding.id} className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
                          <p className="text-[10.5px] font-semibold text-white/75">
                            <span className="ml-1.5 rounded bg-white/5 px-1 py-0.5 text-[8px] text-white/50">
                              {finding.severity}
                            </span>
                            {finding.title}
                          </p>
                          <p className="mt-0.5 text-[9.5px] leading-relaxed text-white/40">{finding.detail}</p>
                          {finding.evidence && (
                            <pre className="mono mt-1 max-h-20 overflow-auto whitespace-pre-wrap break-all rounded bg-black/40 px-2 py-1 text-[8px] text-white/35">
                              {finding.evidence}
                            </pre>
                          )}
                          {finding.remediation && (
                            <p className="mt-0.5 text-[9px] text-acid/65">المعالجة: {finding.remediation}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
