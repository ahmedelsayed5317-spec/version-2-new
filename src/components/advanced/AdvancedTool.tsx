"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  PlayIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  TrashIcon,
  WaveformIcon,
} from "@/components/icons";

export type ToolKind = "recon" | "network" | "security" | "drm" | "media";
export type RunKind = ToolKind | "selftest" | "assessment";

export type StoredRun = {
  id: number;
  kind: RunKind;
  url: string;
  host: string;
  engine: string;
  status: string;
  authorized: boolean;
  error: string | null;
  summary: { label: string; value: string | number }[];
  findings: {
    id: string;
    title: string;
    severity: "critical" | "high" | "medium" | "low" | "info";
    category: string;
    detail: string;
    evidence?: string;
    remediation?: string;
    confidence?: "confirmed" | "potential" | "inconclusive";
  }[];
  data: Record<string, unknown>;
  createdAt: string;
  finishedAt: string | null;
};

type ToolConfig = {
  kind: ToolKind;
  title: string;
  subtitle: string;
  endpoint: string;
  action: string;
  supportsWait?: boolean;
  supportsLicense?: boolean;
  placeholder: string;
  steps: string[];
  engineTag: string;
};

export const TOOL_CONFIG: Record<ToolKind, ToolConfig> = {
  recon: {
    kind: "recon",
    title: "الاستطلاع العميق للموقع",
    subtitle:
      "متصفح Chromium حقيقي: إطارات متداخلة، تنفيذ JavaScript، نوافذ منبثقة، تحويلات، حركة الشبكة، واكتشاف HLS/DASH.",
    endpoint: "/api/advanced/recon",
    action: "ابدأ الاستطلاع",
    supportsWait: true,
    placeholder: "https://your-site.com/watch/123",
    steps: [
      "تشغيل صفحة داخل Chromium والتقاط كل الطلبات",
      "تحليل الإطارات المتداخلة والمستندات المحمّلة",
      "تحديد المشغّلات ومحاولة تشغيل الفيديو",
      "استخراج مسارات HLS/DASH والتحقق من الوصول",
      "بناء جرد كامل للموارد والواجهات",
    ],
    engineTag: "Playwright + Chromium",
  },
  network: {
    kind: "network",
    title: "مفتّش الشبكة",
    subtitle:
      "تحليل طلبات/استجابات HTTP وHTTPS، الترويسات، WebSocket، وربط الأحداث بالمصادر مع تصدير HAR.",
    endpoint: "/api/advanced/network",
    action: "ابدأ تسجيل الشبكة",
    supportsWait: true,
    placeholder: "https://your-site.com",
    steps: [
      "تسجيل كل طلب واستجابة داخل الجلسة",
      "الترويسات وأنواع المحتوى وحالات HTTP",
      "رصد اتصالات WebSocket والتحويلات",
      "تجميع الاستخدام حسب الدومين",
      "تصدير تقرير HAR قابل للفتح في أدوات المطوّر",
    ],
    engineTag: "Recorder + HAR",
  },
  security: {
    kind: "security",
    title: "تقييم أمان الموقع",
    subtitle:
      "فحص أساسي (Baseline) للترويسات، CORS، الكوكيز، HTTPS، المسارات المكشوفة، وجرد واجهات API مع تصنيف وتوصيات.",
    endpoint: "/api/advanced/security",
    action: "ابدأ التقييم",
    supportsLicense: true,
    placeholder: "https://your-site.com",
    steps: [
      "فحص ترويسات الأمان وHSTS وCSP",
      "تحليل CORS وأعلام الكوكيز والجلسة",
      "كشف بصمة السيرفر والمسارات الحسّاسة",
      "اختبار التحكم في الوصول وواجهات API",
      "تقييم أمان سيرفر الترخيص وكشف الأسرار",
      "تصنيف الشدة مع أدلة ومعالجة",
    ],
    engineTag: "Baseline scanner",
  },
  drm: {
    kind: "drm",
    title: "تشخيص حماية DRM",
    subtitle:
      "تعريف Widevine/PlayReady/FairPlay/ClearKey، Key IDs، سيرفرات الترخيص، ومصفوفة دعم EME عبر Shaka Player.",
    endpoint: "/api/advanced/drm",
    action: "ابدأ التشخيص",
    supportsLicense: true,
    placeholder: "https://your-site.com/manifest.mpd",
    steps: [
      "قراءة ContentProtection وEXT-X-KEY من المانيفست",
      "استخراج Key IDs ومسارات الترخيص",
      "اختبار إمكانية الوصول لسيرفر الترخيص (بدون مفاتيح)",
      "فحص دعم EME في المتصفح باستخدام Shaka",
      "تقرير تشخيصي لمحتوى اختباري مملوك لك",
    ],
    engineTag: "Shaka + manifest",
  },
  media: {
    kind: "media",
    title: "تحليل الوسائط",
    subtitle:
      "فحص تقني عبر FFprobe: الكوديك، الدقة، معدل الإطارات، الصوت، المدة، وصلاحية الملف.",
    endpoint: "/api/advanced/media",
    action: "حلّل الوسائط",
    placeholder: "https://your-site.com/video.mp4 أو manifest.m3u8",
    steps: [
      "تنزيل نافذة صغيرة من المصدر",
      "تشغيل ffprobe وقراءة المسارات",
      "استخراج الكوديك والدقة ومعدل البت",
      "التحقق من صلاحية الملف",
      "تقرير مواصفات تقنية",
    ],
    engineTag: "FFprobe",
  },
};

const SEVERITY: Record<string, { label: string; className: string }> = {
  critical: { label: "حرجة", className: "border-red-500/40 bg-red-500/10 text-red-200" },
  high: { label: "عالية", className: "border-orange-400/40 bg-orange-400/10 text-orange-200" },
  medium: { label: "متوسطة", className: "border-amber-300/40 bg-amber-300/10 text-amber-200" },
  low: { label: "منخفضة", className: "border-sky-400/30 bg-sky-400/10 text-sky-200" },
  info: { label: "معلومة", className: "border-white/15 bg-white/5 text-white/60" },
};

type Props = {
  kind: ToolKind;
  allowedHosts: string[];
  tokenRequired: boolean;
  initialRuns: StoredRun[];
};

export function AdvancedTool({ kind, allowedHosts, tokenRequired, initialRuns }: Props) {
  const config = TOOL_CONFIG[kind];
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [license, setLicense] = useState("");
  const [waitMs, setWaitMs] = useState("6000");
  const [authorized, setAuthorized] = useState(false);
  const [token, setToken] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<StoredRun[]>(initialRuns);
  const [active, setActive] = useState<StoredRun | null>(initialRuns[0] ?? null);

  useEffect(() => {
    setActive(runs[0] ?? null);
  }, [runs]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/advanced/runs?kind=${kind}`, {
        cache: "no-store",
        headers: token ? { "x-advanced-token": token } : undefined,
      });
      if (!response.ok) return;
      const data = (await response.json()) as { runs?: StoredRun[] };
      if (Array.isArray(data.runs)) setRuns(data.runs);
    } catch {
      // keep current list
    }
  }, [kind, token]);

  async function submit() {
    if (!url.trim() || running) return;
    if (!authorized) {
      setError("لازم تأكد إنك مالك الموقع أو عندك تصريح بفحصه.");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { "x-advanced-token": token } : {}),
        },
        body: JSON.stringify({
          url: url.trim(),
          secret: secret.trim(),
          authorized: true,
          ...(config.supportsWait ? { waitMs: Number(waitMs) || 6000 } : {}),
          ...(config.supportsLicense ? { licenseEndpoint: license.trim() } : {}),
        }),
      });
      const data = (await response.json()) as { run?: StoredRun; error?: string };
      if (!response.ok || !data.run) {
        setError(data.error ?? "فشل تشغيل الأداة");
        if (data.run) setRuns((prev) => [data.run as StoredRun, ...prev]);
        return;
      }
      setRuns((prev) => [data.run as StoredRun, ...prev.filter((r) => r.id !== data.run!.id)]);
      setActive(data.run);
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
    } finally {
      setRunning(false);
    }
  }

  async function removeRun(run: StoredRun) {
    setRuns((prev) => prev.filter((item) => item.id !== run.id));
    if (active?.id === run.id) setActive(null);
    try {
      await fetch(`/api/advanced/runs/${run.id}`, {
        method: "DELETE",
        headers: token ? { "x-advanced-token": token } : undefined,
      });
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white sm:text-2xl">{config.title}</h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-white/45">
            {config.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip !border-acid/25 !text-acid/90">
            <SparkIcon className="size-3.5" />
            {config.engineTag}
          </span>
          {allowedHosts.length > 0 ? (
            <span className="chip !border-sky-400/25 !text-sky-200">
              <ShieldIcon className="size-3.5" />
              نطاقات مصرّح بها: {allowedHosts.length}
            </span>
          ) : (
            <span className="chip">
              <ShieldIcon className="size-3.5" />
              بدون قائمة نطاقات (مفتوح للمصرّح به)
            </span>
          )}
        </div>
      </div>

      <section className="panel mt-4 p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            dir="ltr"
            spellCheck={false}
            placeholder={config.placeholder}
            className="field mono flex-1 !text-[12.5px]"
          />
          <button
            type="button"
            onClick={() => void submit()}
            disabled={running || !url.trim()}
            className="btn-acid shrink-0 !rounded-xl"
          >
            {running ? (
              <>
                <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                جاري التنفيذ
              </>
            ) : (
              <>
                <PlayIcon className="size-3.5" />
                {config.action}
              </>
            )}
          </button>
        </div>

        <label className="mt-2.5 flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
          <input
            type="checkbox"
            checked={authorized}
            onChange={(event) => setAuthorized(event.target.checked)}
            className="mt-0.5 size-3.5 accent-[#c9f76f]"
          />
          أُقر بأنني مالك هذا الموقع أو أملك تصريحًا كتابيًا بفحصه، وأن الفحص لأغراض
          أمنية مشروعة فقط.
        </label>

        <button
          type="button"
          onClick={() => setShowAdvanced((value) => !value)}
          className="mt-2 text-[10.5px] font-semibold text-white/40 underline decoration-dotted underline-offset-4 hover:text-white/70"
        >
          {showAdvanced ? "إخفاء الخيارات المتقدمة" : "خيارات متقدمة (بيانات وصول / ترخيص / مدة)"}
        </button>

        {showAdvanced && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-[10.5px] text-white/45">
              بيانات وصول للجلسة (اختياري)
              <input
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                dir="ltr"
                type="password"
                placeholder="Cookie: session=… أو Bearer token"
                className="field mono mt-1 !py-2 !text-[11.5px]"
              />
            </label>

            {config.supportsWait && (
              <label className="text-[10.5px] text-white/45">
                مدة الانتظار بعد التحميل (مللي ثانية)
                <input
                  value={waitMs}
                  onChange={(event) => setWaitMs(event.target.value)}
                  dir="ltr"
                  inputMode="numeric"
                  className="field mono mt-1 !py-2 !text-[11.5px]"
                />
              </label>
            )}

            {config.supportsLicense && (
              <label className="text-[10.5px] text-white/45">
                سيرفر ترخيص اختباري (اختياري)
                <input
                  value={license}
                  onChange={(event) => setLicense(event.target.value)}
                  dir="ltr"
                  placeholder="https://license.your-company.com/…"
                  className="field mono mt-1 !py-2 !text-[11.5px]"
                />
              </label>
            )}

            {tokenRequired && (
              <label className="text-[10.5px] text-white/45">
                رمز الوصول للقسم
                <input
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  dir="ltr"
                  type="password"
                  placeholder="ADVANCED_ACCESS_TOKEN"
                  className="field mono mt-1 !py-2 !text-[11.5px]"
                />
              </label>
            )}
          </div>
        )}

        {error && (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
            <AlertIcon className="size-3.5 shrink-0" />
            {error}
          </p>
        )}

        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
          {config.steps.map((step) => (
            <li key={step} className="text-[10px] text-white/30">
              · {step}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {active ? <RunReport run={active} kind={kind} token={token} /> : (
            <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-12 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-acid/70">
                <LayersIcon className="size-5" />
              </span>
              <p className="mt-3 text-sm font-bold text-white/75">لا يوجد تقرير بعد</p>
              <p className="mt-1 text-[11px] text-white/35">
                أدخل رابطًا مصرّحًا به وشغّل الأداة ليظهر التقرير الكامل هنا.
              </p>
            </div>
          )}
        </div>

        <aside className="panel p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-bold text-white/80">التقارير السابقة</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded-lg p-1.5 text-white/40 hover:bg-white/5 hover:text-white"
              aria-label="تحديث"
            >
              <RefreshIcon className="size-3.5" />
            </button>
          </div>
          <ul className="mt-2 space-y-1.5">
            {runs.length === 0 && (
              <li className="text-[11px] text-white/30">لا توجد تقارير محفوظة</li>
            )}
            {runs.slice(0, 20).map((run) => (
              <li key={run.id}>
                <div
                  className={`group flex items-start justify-between gap-1.5 rounded-lg border px-2 py-1.5 ${
                    active?.id === run.id
                      ? "border-acid/30 bg-acid/[0.07]"
                      : "border-white/8 bg-black/20"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActive(run)}
                    className="min-w-0 flex-1 text-right"
                  >
                    <p className="mono truncate text-[10.5px] text-white/70">{run.host}</p>
                    <p className="truncate text-[9px] text-white/30">
                      {run.status === "failed" ? "فشل" : "مكتمل"} ·{" "}
                      {new Date(run.createdAt).toLocaleString("ar-EG", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <a
                      href={`/api/advanced/runs/${run.id}?format=json`}
                      className="rounded p-1 text-white/30 hover:text-acid"
                      title="تصدير JSON"
                    >
                      <ExternalIcon className="size-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void removeRun(run)}
                      className="rounded p-1 text-white/25 hover:text-red-300"
                      title="حذف"
                    >
                      <TrashIcon className="size-3" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}

function RunReport({ run, kind, token }: { run: StoredRun; kind: RunKind; token: string }) {
  const data = run.data as Record<string, unknown>;
  const streams =
    (data.streams as
      | {
          url: string;
          kind: string;
          resolution: string | null;
          bandwidth: number | null;
          codecs: string | null;
          encryption: string | null;
          drm: string[];
          accessible: boolean | null;
          status: number | null;
        }[]
      | undefined) ?? [];
  const network =
    (data.network as
      | {
          id: number;
          url: string;
          method: string;
          status: number | null;
          resourceType: string;
          contentType: string | null;
          host: string;
          websocket: boolean;
        }[]
      | undefined) ?? [];
  const inventory = (data.inventory as Record<string, string[]> | undefined) ?? undefined;
  const engineNote = (data.engineNote as string | undefined) ?? "";
  const warnings = (data.warnings as string[] | undefined) ?? [];
  const notes = (data.notes as string[] | undefined) ?? [];

  return (
    <div className="space-y-3">
      <div className="panel p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-white/85">
              {(data.title as string) || run.host}
            </p>
            <p className="mono truncate text-[10px] text-white/35">
              {(data.finalUrl as string) || run.url}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`chip !text-[10px] ${
                run.status === "failed"
                  ? "!border-red-400/30 !text-red-200"
                  : "!border-acid/30 !text-acid"
              }`}
            >
              {run.status === "failed" ? "فشل" : "مكتمل"}
            </span>
            <span className="chip !text-[10px]">{run.engine}</span>
            <a
              href={`/api/advanced/runs/${run.id}?format=json`}
              className="btn-ghost !px-2 !py-1 !text-[10px]"
            >
              <ExternalIcon className="size-3" />
              JSON
            </a>
            {kind === "network" && (
              <a
                href={`/api/advanced/runs/${run.id}?format=har`}
                className="btn-ghost !px-2 !py-1 !text-[10px]"
              >
                <ExternalIcon className="size-3" />
                HAR
              </a>
            )}
          </div>
        </div>

        {run.error && (
          <p className="mt-2 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
            {run.error}
          </p>
        )}

        {run.summary.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
            {run.summary.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-white/8 bg-black/25 px-2 py-1.5"
              >
                <dd className="mono text-[13px] font-bold text-white">{item.value}</dd>
                <dt className="text-[9.5px] text-white/40">{item.label}</dt>
              </div>
            ))}
          </dl>
        )}

        {engineNote && (
          <p className="mt-2 text-[10.5px] leading-relaxed text-white/35">{engineNote}</p>
        )}

        {kind === "drm" && <DrmEmePanel token={token} />}

        {warnings.map((warning) => (
          <p
            key={warning}
            className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-100/85"
          >
            <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
            {warning}
          </p>
        ))}
      </div>

      {run.findings.length > 0 && (
        <div className="panel p-3.5 sm:p-4">
          <p className="text-[12px] font-bold text-white/80">الملاحظات والتصنيف</p>
          <ul className="mt-2 space-y-1.5">
            {run.findings.map((finding) => {
              const severity = SEVERITY[finding.severity] ?? SEVERITY.info;
              return (
                <li
                  key={finding.id}
                  className="rounded-lg border border-white/8 bg-black/20 p-2.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${severity.className}`}
                    >
                      {severity.label}
                    </span>
                    <span className="text-[11.5px] font-semibold text-white/85">
                      {finding.title}
                    </span>
                    <span className="chip !py-0.5 !text-[8.5px]">{finding.category}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-white/50">
                    {finding.detail}
                  </p>
                  {finding.evidence && (
                    <pre className="mono mt-1 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded bg-black/50 px-2 py-1 text-[9px] text-white/45">
                      {finding.evidence}
                    </pre>
                  )}
                  {finding.remediation && (
                    <p className="mt-1 text-[10px] text-acid/70">
                      المعالجة: {finding.remediation}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {streams.length > 0 && (
        <div className="panel p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/80">
            <WaveformIcon className="size-4 text-acid" />
            المصادر الإعلامية المكتشفة ({streams.length})
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-[10px]">
              <thead>
                <tr className="text-white/35">
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">النوع</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الدقة</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">البتريت</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الحماية</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الوصول</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الرابط</th>
                </tr>
              </thead>
              <tbody>
                {streams.slice(0, 25).map((stream) => (
                  <tr key={stream.url} className="align-top">
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/70">
                      {stream.kind.toUpperCase()}
                    </td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.resolution ?? "—"}
                    </td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.bandwidth ? `${Math.round(stream.bandwidth / 1000)}k` : "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.drm.length > 0
                        ? stream.drm.join(", ")
                        : stream.encryption ?? "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.accessible === null ? "—" : stream.accessible ? "متاح" : "غير متاح"}
                    </td>
                    <td className="mono max-w-[260px] break-all border-b border-white/5 px-1.5 py-1 text-white/40">
                      {stream.url}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {network.length > 0 && (
        <div className="panel p-3.5 sm:p-4">
          <p className="text-[12px] font-bold text-white/80">
            حركة الشبكة ({network.length} طلب)
          </p>
          <div className="mt-2 max-h-80 overflow-auto">
            <table className="w-full min-w-[560px] border-collapse text-[10px]">
              <thead className="sticky top-0 bg-[#0a0e12]">
                <tr className="text-white/35">
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">#</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">Method</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">Status</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">Type</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">URL</th>
                </tr>
              </thead>
              <tbody>
                {network.slice(-150).map((event) => (
                  <tr key={`${event.id}-${event.url}`}>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/25">{event.id}</td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/60">
                      {event.method}
                    </td>
                    <td
                      className={`mono border-b border-white/5 px-1.5 py-1 ${
                        event.status && event.status >= 400 ? "text-red-300" : "text-white/60"
                      }`}
                    >
                      {event.status ?? "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/45">
                      {event.websocket ? "websocket" : event.resourceType}
                    </td>
                    <td className="mono max-w-[320px] break-all border-b border-white/5 px-1.5 py-1 text-white/40">
                      {event.url}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {inventory && (
        <div className="panel p-3.5 sm:p-4">
          <p className="text-[12px] font-bold text-white/80">جرد الموارد والواجهات</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(inventory)
              .filter(([, items]) => items.length > 0)
              .map(([key, items]) => (
                <details
                  key={key}
                  className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-2"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[10.5px] text-white/55">
                    <span>
                      {key === "scripts"
                        ? "سكربتات"
                        : key === "styles"
                          ? "أنماط CSS"
                          : key === "images"
                            ? "صور"
                            : key === "apis"
                              ? "واجهات API"
                              : key === "websockets"
                                ? "WebSocket"
                                : key === "fonts"
                                  ? "خطوط"
                                  : "أخرى"}
                    </span>
                    <span className="mono text-white/30">{items.length}</span>
                  </summary>
                  <ul className="mt-1.5 max-h-40 space-y-1 overflow-auto border-t border-white/5 pt-1.5">
                    {items.slice(0, 30).map((item) => (
                      <li key={item} className="mono break-all text-[8.5px] leading-relaxed text-white/35">
                        {item}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
          </div>
        </div>
      )}

      {Array.isArray((data as { tables?: unknown }).tables) &&
        ((data as { tables: { title: string; columns: string[]; rows: string[][] }[] }).tables).map(
          (table) => (
            <div key={table.title} className="panel p-3.5 sm:p-4">
              <p className="text-[12px] font-bold text-white/80">{table.title}</p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-[10px]">
                  <thead>
                    <tr className="text-white/35">
                      {table.columns.map((column) => (
                        <th
                          key={column}
                          className="border-b border-white/10 px-1.5 py-1 text-right font-normal"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.slice(0, 40).map((row, rowIndex) => (
                      <tr key={`${table.title}-${rowIndex}`}>
                        {row.map((cell, cellIndex) => (
                          <td
                            key={`${table.title}-${rowIndex}-${cellIndex}`}
                            className="mono max-w-[280px] break-all border-b border-white/5 px-1.5 py-1 text-white/50"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ),
        )}

      {notes.length > 0 && (
        <div className="panel p-3.5">
          <p className="text-[11.5px] font-bold text-white/70">ملاحظات</p>
          <ul className="mt-1.5 space-y-1">
            {notes.map((note) => (
              <li key={note} className="text-[10px] leading-relaxed text-white/35">
                · {note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2 text-[10px] text-white/25">
        <Link href="/advanced" className="flex items-center gap-1 hover:text-white/60">
          <ArrowIcon className="size-3" />
          كل الأدوات
        </Link>
      </div>
    </div>
  );
}

function DrmEmePanel({ token }: { token: string }) {
  const [support, setSupport] = useState<Record<string, string[]> | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function probe() {
    setState("loading");
    try {
      const mod = await import("shaka-player/dist/shaka-player.compiled.js");
      const shaka = mod.default;
      shaka.polyfill.installAll();
      const result = await shaka.media.DrmEngine.probeSupport();
      setSupport(result as Record<string, string[]>);
      setState("idle");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-white/8 bg-black/25 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold text-white/70">
          مصفوفة دعم EME في متصفحك (Shaka Player)
        </p>
        <button
          type="button"
          onClick={() => void probe()}
          className="btn-ghost !px-2 !py-1 !text-[10px]"
          disabled={state === "loading"}
        >
          {state === "loading" ? "جاري الفحص" : "افحص دعم المتصفح"}
          <span className="sr-only">{token ? "token" : ""}</span>
        </button>
      </div>
      {state === "error" && (
        <p className="mt-1 text-[10px] text-red-300">تعذّر تحميل Shaka أو فحص EME.</p>
      )}
      {support && (
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {(["video/mp4; codecs=\"avc1.42E01E\"", "video/webm; codecs=\"vp9\""] as const).map((mime) => {
            const systems = support[mime] ?? [];
            return (
              <div key={mime} className="rounded border border-white/8 bg-black/30 px-2 py-1.5">
                <p className="mono text-[9px] text-white/40">{mime}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {systems.length === 0 ? (
                    <span className="text-[9.5px] text-white/30">لا يوجد دعم</span>
                  ) : (
                    systems.map((system) => (
                      <span
                        key={system}
                        className="rounded bg-acid/10 px-1.5 py-0.5 text-[9px] text-acid"
                      >
                        {system.replace("com.widevine.alpha", "Widevine")
                          .replace("com.microsoft.playready", "PlayReady")
                          .replace("com.apple.fps", "FairPlay")
                          .replace("org.w3.clearkey", "ClearKey")}
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-1.5 text-[9.5px] leading-relaxed text-white/30">
        الفحص ده بيقرأ قدرات المتصفح فقط — مفيش طلب مفاتيح ولا فك حماية.
      </p>
    </div>
  );
}
