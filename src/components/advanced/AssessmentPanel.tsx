"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AlertIcon,
  CheckIcon,
  ExternalIcon,
  PlayIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import type { StoredRun } from "@/components/advanced/AdvancedTool";

type Task = {
  id: number;
  runId: number | null;
  title: string;
  severity: string;
  component: string;
  rootCause: string | null;
  remediation: string | null;
  status: string;
};

type AssessmentData = {
  fingerprint?: {
    category: string;
    protocol: string;
    container: string | null;
    transport: string;
    codecs: string[];
    encryption: string[];
    drm: string[];
    confidence: number;
    evidence: string[];
  };
  plan?: string[];
  modules?: {
    id: string;
    name: string;
    status: string;
    attempts: number;
    durationMs: number;
    detail: string;
    diagnosis: { title: string; recovery: string } | null;
  }[];
  checks?: { id: string; name: string; status: string; detail: string; evidence?: string }[];
  remediation?: { title: string; severity: string; component: string; rootCause: string; remediation: string }[];
  streams?: {
    url: string;
    kind: string;
    resolution: string | null;
    drm: string[];
    accessible: boolean | null;
    fromFrame?: string | null;
  }[];
  partial?: boolean;
  notes?: string[];
  durationMs?: number;
  retest?: { previousRunId: number; resolved: string[]; stillOpen: string[] } | null;
};

type Props = {
  initialRuns: StoredRun[];
  initialTasks: Task[];
  tokenRequired: boolean;
};

const SEVERITY_CLASS: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-200",
  high: "border-orange-400/40 bg-orange-400/10 text-orange-200",
  medium: "border-amber-300/40 bg-amber-300/10 text-amber-200",
  low: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  info: "border-white/15 bg-white/5 text-white/60",
};

const STATUS_LABEL: Record<string, string> = {
  pass: "ناجح",
  warn: "تحذير",
  fail: "فشل",
  skipped: "متخطى",
  completed: "مكتمل",
  partial: "جزئي",
  running: "قيد التنفيذ",
};

export function AssessmentPanel({ initialRuns, initialTasks, tokenRequired }: Props) {
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [license, setLicense] = useState("");
  const [waitMs, setWaitMs] = useState("7000");
  const [authorized, setAuthorized] = useState(false);
  const [token, setToken] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<StoredRun[]>(initialRuns);
  const [active, setActive] = useState<StoredRun | null>(initialRuns[0] ?? null);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);

  const headers = useCallback(
    () => ({
      "content-type": "application/json",
      ...(token ? { "x-advanced-token": token } : {}),
    }),
    [token],
  );

  useEffect(() => {
    setActive(runs[0] ?? null);
  }, [runs]);

  const refresh = useCallback(async () => {
    try {
      const [runsResponse, tasksResponse] = await Promise.all([
        fetch("/api/advanced/runs?kind=assessment", { cache: "no-store" }),
        fetch("/api/advanced/assessment", { cache: "no-store" }),
      ]);
      const runsData = (await runsResponse.json()) as { runs?: StoredRun[] };
      const tasksData = (await tasksResponse.json()) as { tasks?: Task[] };
      if (Array.isArray(runsData.runs)) setRuns(runsData.runs);
      if (Array.isArray(tasksData.tasks)) setTasks(tasksData.tasks);
    } catch {
      // keep current
    }
  }, []);

  async function execute(retestOf?: number) {
    if (!url.trim()) {
      setError("أدخل رابط الصفحة أولًا");
      return;
    }
    if (!authorized) {
      setError("لازم تأكد إنك مالك الهدف أو عندك تصريح باختباره");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const response = await fetch("/api/advanced/assessment", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          url: url.trim(),
          secret: secret.trim(),
          authorized: true,
          waitMs: Number(waitMs) || 7000,
          licenseEndpoint: license.trim(),
          ...(retestOf ? { retestOf } : {}),
        }),
      });
      const data = (await response.json()) as {
        run?: StoredRun;
        tasks?: Task[];
        error?: string;
      };
      if (!response.ok || !data.run) {
        setError(data.error ?? "فشل تنفيذ التقييم");
        if (data.run) setRuns((prev) => [data.run as StoredRun, ...prev]);
        return;
      }
      setRuns((prev) => [data.run as StoredRun, ...prev.filter((item) => item.id !== data.run!.id)]);
      setActive(data.run);
      if (Array.isArray(data.tasks)) setTasks(data.tasks);
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
    } finally {
      setRunning(false);
    }
  }

  async function setTaskStatus(id: number, status: string) {
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, status } : task)));
    try {
      const response = await fetch("/api/advanced/assessment", {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ id, status }),
      });
      const data = (await response.json()) as { tasks?: Task[] };
      if (Array.isArray(data.tasks)) setTasks(data.tasks);
    } catch {
      // optimistic UI already applied
    }
  }

  const data = (active?.data ?? {}) as AssessmentData;
  const modules = data.modules ?? [];
  const checks = data.checks ?? [];
  const streams = data.streams ?? [];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-3">
        <section className="panel p-3.5 sm:p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              dir="ltr"
              spellCheck={false}
              placeholder="https://your-site.com/watch/123 — رابط صفحة فقط"
              className="field mono flex-1 !text-[12.5px]"
            />
            <button
              type="button"
              onClick={() => void execute()}
              disabled={running || !url.trim()}
              className="btn-acid shrink-0 !rounded-xl"
            >
              {running ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                  جاري التقييم
                </>
              ) : (
                <>
                  <SparkIcon className="size-3.5" />
                  شغّل التقييم الشامل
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
            أُقر بأنني مالك الهدف أو أملك تصريحًا باختباره، وأن كل الفحوصات غير مدمّرة.
          </label>

          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label className="text-[10px] text-white/40">
              بيانات وصول (اختياري)
              <input
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                dir="ltr"
                type="password"
                placeholder="Cookie: … / Bearer …"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              سيرفر ترخيص اختباري
              <input
                value={license}
                onChange={(event) => setLicense(event.target.value)}
                dir="ltr"
                placeholder="https://license.test/…"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              مدة انتظار المتصفح (ms)
              <input
                value={waitMs}
                onChange={(event) => setWaitMs(event.target.value)}
                dir="ltr"
                inputMode="numeric"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
          </div>

          {tokenRequired && (
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              type="password"
              dir="ltr"
              placeholder="ADVANCED_ACCESS_TOKEN"
              className="field mono mt-2 !py-1.5 !text-[11px]"
            />
          )}

          {error && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
              <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </p>
          )}

          <p className="mt-2 text-[10px] leading-relaxed text-white/30">
            المنسّق يكتشف الصيغة أولًا (بدون الاعتماد على الامتداد) ثم يشغّل الوحدات
            المناسبة فقط: بصمة بروتوكول، مانيفست عميق، متصفح، DRM، أمان، وسائط،
            وكود الواجهة — مع الحفاظ على النتائج الجزئية لو فشلت وحدة.
          </p>
        </section>

        {!active ? (
          <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-12 text-center">
            <ShieldIcon className="mx-auto size-6 text-acid/70" />
            <p className="mt-3 text-sm font-bold text-white/75">لا يوجد تقييم بعد</p>
            <p className="mt-1 text-[11px] text-white/35">
              أدخل رابط صفحة مصرّحًا بها ليبدأ المنسّق ببناء خطة الفحص.
            </p>
          </div>
        ) : (
          <>
            <section className="panel p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="mono truncate text-[12px] text-white/80">{active.url}</p>
                  <p className="text-[10px] text-white/35">
                    #{active.id} · {new Date(active.createdAt).toLocaleString("ar-EG")} ·{" "}
                    {data.durationMs ? `${(data.durationMs / 1000).toFixed(1)}s` : "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`chip !text-[10px] ${
                      active.status === "completed"
                        ? "!border-acid/30 !text-acid"
                        : active.status === "partial"
                          ? "!border-amber-300/30 !text-amber-200"
                          : "!border-red-400/30 !text-red-200"
                    }`}
                  >
                    {STATUS_LABEL[active.status] ?? active.status}
                  </span>
                  <a
                    href={`/api/advanced/runs/${active.id}?format=json`}
                    className="btn-ghost !px-2 !py-1 !text-[10px]"
                  >
                    <ExternalIcon className="size-3" />
                    JSON
                  </a>
                  <button
                    type="button"
                    onClick={() => void execute(active.id)}
                    disabled={running}
                    className="btn-ghost !px-2 !py-1 !text-[10px]"
                  >
                    <RefreshIcon className="size-3" />
                    إعادة اختبار
                  </button>
                </div>
              </div>

              {data.fingerprint && (
                <div className="mt-2.5 rounded-lg border border-acid/20 bg-acid/[0.05] px-2.5 py-2">
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-acid">
                    <WaveformIcon className="size-3.5" />
                    {data.fingerprint.protocol}
                    <span className="rounded bg-black/30 px-1.5 py-0.5 text-[9px] font-normal text-white/60">
                      ثقة {Math.round((data.fingerprint.confidence ?? 0) * 100)}%
                    </span>
                  </p>
                  <p className="mono mt-1 break-all text-[9.5px] leading-relaxed text-white/45">
                    {data.fingerprint.transport} · {data.fingerprint.container ?? "بدون حاوية"} ·{" "}
                    {data.fingerprint.codecs.join(", ") || "كوديك غير معلن"}
                    {data.fingerprint.encryption.length > 0
                      ? ` · تشفير: ${data.fingerprint.encryption.join(", ")}`
                      : ""}
                    {data.fingerprint.drm.length > 0 ? ` · DRM: ${data.fingerprint.drm.join(", ")}` : ""}
                  </p>
                </div>
              )}

              {active.summary.length > 0 && (
                <dl className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                  {active.summary.map((item) => (
                    <div key={item.label} className="rounded-lg border border-white/8 bg-black/25 px-2 py-1.5">
                      <dd className="mono text-[13px] font-bold text-white">{item.value}</dd>
                      <dt className="text-[9.5px] text-white/40">{item.label}</dt>
                    </div>
                  ))}
                </dl>
              )}

              {data.partial && (
                <p className="mt-2 rounded-lg border border-amber-300/25 bg-amber-300/[0.06] px-2.5 py-2 text-[10.5px] text-amber-100/85">
                  بعض الوحدات لم تكتمل — تم الاحتفاظ بالنتائج الجزئية بدل فقدانها.
                </p>
              )}
            </section>

            {modules.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">حالة الوحدات</p>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {modules.map((module) => (
                    <div key={`${module.id}-${module.durationMs}`} className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-white/80">{module.name}</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[8.5px] font-bold ${
                            module.status === "pass"
                              ? "border-acid/30 bg-acid/10 text-acid"
                              : module.status === "warn"
                                ? "border-amber-300/30 bg-amber-300/10 text-amber-200"
                                : "border-red-400/30 bg-red-400/10 text-red-200"
                          }`}
                        >
                          {STATUS_LABEL[module.status] ?? module.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-white/45">{module.detail}</p>
                      {module.diagnosis && (
                        <p className="mt-0.5 text-[9.5px] text-amber-200/80">
                          {module.diagnosis.title} — {module.diagnosis.recovery}
                        </p>
                      )}
                      <p className="mono mt-0.5 text-[8.5px] text-white/25">
                        {module.durationMs}ms · محاولات {module.attempts}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {checks.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">الفحوصات</p>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-[10px]">
                    <thead>
                      <tr className="text-white/35">
                        {["الفحص", "الحالة", "التفصيل"].map((column) => (
                          <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {checks.map((check) => (
                        <tr key={check.id}>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/65">{check.name}</td>
                          <td
                            className={`border-b border-white/5 px-1.5 py-1 ${
                              check.status === "pass"
                                ? "text-acid"
                                : check.status === "warn"
                                  ? "text-amber-200"
                                  : check.status === "fail"
                                    ? "text-red-300"
                                    : "text-white/40"
                            }`}
                          >
                            {STATUS_LABEL[check.status] ?? check.status}
                          </td>
                          <td className="mono border-b border-white/5 px-1.5 py-1 text-white/45">{check.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {active.findings.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">النتائج مرتبة ومترابطة</p>
                <ul className="mt-2 space-y-1.5">
                  {active.findings.map((finding) => (
                    <li key={finding.id} className="rounded-lg border border-white/8 bg-black/20 p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                            SEVERITY_CLASS[finding.severity] ?? SEVERITY_CLASS.info
                          }`}
                        >
                          {finding.severity}
                        </span>
                        <span className="text-[11.5px] font-semibold text-white/85">{finding.title}</span>
                        <span className="chip !py-0 !text-[8.5px]">{finding.category}</span>
                        <span className="chip !py-0 !text-[8.5px]">
                          {finding.confidence === "confirmed"
                            ? "مؤكد"
                            : finding.confidence === "potential"
                              ? "محتمل"
                              : "غير محسوم"}
                        </span>
                      </div>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-white/50">{finding.detail}</p>
                      {finding.evidence && (
                        <pre className="mono mt-1 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded bg-black/50 px-2 py-1 text-[9px] text-white/45">
                          {finding.evidence}
                        </pre>
                      )}
                      {finding.remediation && (
                        <p className="mt-1 text-[10px] text-acid/70">المعالجة: {finding.remediation}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {streams.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/80">
                  <WaveformIcon className="size-4 text-acid" />
                  المصادر المكتشفة من الصفحة ({streams.length})
                </p>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-[10px]">
                    <thead>
                      <tr className="text-white/35">
                        {["النوع", "الدقة", "DRM", "الوصول", "الإطار", "الرابط"].map((column) => (
                          <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {streams.slice(0, 20).map((stream) => (
                        <tr key={stream.url}>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/70">
                            {stream.kind.toUpperCase()}
                          </td>
                          <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">
                            {stream.resolution ?? "—"}
                          </td>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                            {stream.drm.join(", ") || "—"}
                          </td>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                            {stream.accessible === null ? "—" : stream.accessible ? "متاح" : "غير متاح"}
                          </td>
                          <td className="mono max-w-[120px] truncate border-b border-white/5 px-1.5 py-1 text-white/35">
                            {stream.fromFrame ?? "—"}
                          </td>
                          <td className="mono max-w-[260px] break-all border-b border-white/5 px-1.5 py-1 text-white/40">
                            {stream.url}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {data.retest && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">
                  مقارنة إعادة الاختبار #{data.retest.previousRunId}
                </p>
                <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-acid/20 bg-acid/[0.05] px-2 py-1.5">
                    <p className="text-[10.5px] font-semibold text-acid">
                      تم إصلاحها ({data.retest.resolved.length})
                    </p>
                    <ul className="mt-0.5 space-y-0.5">
                      {data.retest.resolved.slice(0, 8).map((title) => (
                        <li key={title} className="text-[9.5px] text-white/50">· {title}</li>
                      ))}
                      {data.retest.resolved.length === 0 && (
                        <li className="text-[9.5px] text-white/30">لا شيء</li>
                      )}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.05] px-2 py-1.5">
                    <p className="text-[10.5px] font-semibold text-amber-200">
                      ما زالت قائمة ({data.retest.stillOpen.length})
                    </p>
                    <ul className="mt-0.5 space-y-0.5">
                      {data.retest.stillOpen.slice(0, 8).map((title) => (
                        <li key={title} className="text-[9.5px] text-white/50">· {title}</li>
                      ))}
                      {data.retest.stillOpen.length === 0 && (
                        <li className="text-[9.5px] text-white/30">لا شيء</li>
                      )}
                    </ul>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <aside className="space-y-3">
        <section className="panel p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-bold text-white/80">سجل التقييمات</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded p-1 text-white/40 hover:text-white"
              aria-label="تحديث"
            >
              <RefreshIcon className="size-3.5" />
            </button>
          </div>
          <ul className="mt-1.5 space-y-1">
            {runs.length === 0 && <li className="text-[10.5px] text-white/30">لا توجد تقييمات</li>}
            {runs.slice(0, 12).map((run) => (
              <li key={run.id}>
                <button
                  type="button"
                  onClick={() => setActive(run)}
                  className={`w-full rounded border px-2 py-1.5 text-right ${
                    active?.id === run.id
                      ? "border-acid/30 bg-acid/[0.07]"
                      : "border-white/8 bg-black/20 hover:border-white/15"
                  }`}
                >
                  <p className="mono truncate text-[10px] text-white/65">{run.url}</p>
                  <p className="text-[8.5px] text-white/30">
                    {STATUS_LABEL[run.status] ?? run.status} · {run.findings.length} نتيجة
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel p-3">
          <p className="text-[12px] font-bold text-white/80">مهام المعالجة</p>
          <ul className="mt-1.5 space-y-1.5">
            {tasks.length === 0 && (
              <li className="text-[10.5px] text-white/30">لا توجد مهام — ستُولّد من التقييم.</li>
            )}
            {tasks.slice(0, 12).map((task) => (
              <li key={task.id} className="rounded border border-white/8 bg-black/20 px-2 py-1.5">
                <div className="flex items-start justify-between gap-1.5">
                  <p className="text-[10px] font-semibold leading-snug text-white/75">{task.title}</p>
                  <span className="chip shrink-0 !py-0 !text-[8px]">{task.severity}</span>
                </div>
                <select
                  value={task.status}
                  onChange={(event) => void setTaskStatus(task.id, event.target.value)}
                  className="mt-1 w-full rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[9px] text-white/60"
                >
                  <option value="open">مفتوحة</option>
                  <option value="in-progress">قيد المعالجة</option>
                  <option value="fixed">تم الإصلاح</option>
                  <option value="accepted">مقبولة المخاطرة</option>
                </select>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
            <CheckIcon className="size-3.5 text-acid" />
            حدود التقييم
          </p>
          <ul className="mt-1.5 space-y-1 text-[9.5px] leading-relaxed text-white/35">
            <li>· فحوصات سلبية/محدودة فقط، بدون تجاوز حماية أو DRM.</li>
            <li>· كود السيرفر لا يُستخرج من رابط صفحة.</li>
            <li>· النطاقات مقيدة عبر ALLOWED_SOURCE_HOSTS.</li>
            <li>· كل تشغيل مسجّل في سجل التدقيق.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
