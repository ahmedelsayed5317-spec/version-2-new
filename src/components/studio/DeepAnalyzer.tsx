"use client";

import { useCallback, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  PlayIcon,
  ShieldIcon,
  SparkIcon,
} from "@/components/icons";
import type { StreamJob } from "@/lib/types";

type Candidate = {
  url: string;
  kind: string;
  resolution: string | null;
  bandwidth: number | null;
  accessible: boolean | null;
  drm: string[];
  fromFrame?: string | null;
};

type RunSummary = {
  id: number;
  engine: string;
  status: string;
  summary: { label: string; value: string | number }[];
};

type Props = {
  url: string;
  secret: string;
  onJob: (job: StreamJob) => void;
  onClose: () => void;
};

const STEPS = [
  "فتح الصفحة داخل Chromium حقيقي",
  "تحليل الإطارات المتداخلة وتنفيذ JavaScript",
  "الاستماع لكل طلبات الشبكة والتحويلات",
  "محاولة تشغيل الفيديو لاكتشاف المسارات الديناميكية",
  "استخراج HLS/DASH والتحقق من الوصول",
  "بدء عملية الترميز بالبصمات الثلاث تلقائيًا",
];

export function DeepAnalyzer({ url, secret, onJob, onClose }: Props) {
  const [authorized, setAuthorized] = useState(false);
  const [waitMs, setWaitMs] = useState("7000");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [run, setRun] = useState<RunSummary | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [startedJob, setStartedJob] = useState<StreamJob | null>(null);

  const runDeep = useCallback(
    async (options: { auto: boolean }) => {
      if (!url.trim()) {
        setError("اكتب رابط الصفحة في الخانة الأول");
        return;
      }
      if (!authorized) {
        setError("أكد إنك مالك الصفحة أو عندك تصريح بفحصها");
        return;
      }
      setRunning(true);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/studio/deep", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url: url.trim(),
            secret: secret.trim(),
            authorized: true,
            waitMs: Number(waitMs) || 7000,
            auto: options.auto,
          }),
        });
        const data = (await response.json()) as {
          run?: RunSummary;
          candidates?: Candidate[];
          chosenUrl?: string | null;
          job?: StreamJob | null;
          error?: string;
        };
        if (data.run) {
          setRun(data.run);
          if (data.run.status === "failed" && !data.error) {
            setError("التحليل لم يكتمل");
          }
        }
        if (Array.isArray(data.candidates)) setCandidates(data.candidates);
        if (!response.ok) {
          setError(data.error ?? "تعذّر إكمال التحليل المتقدم");
          return;
        }
        if (data.job) {
          setStartedJob(data.job);
          onJob(data.job);
          setNotice("تم استخراج المسار وبدأت عملية الترميز — تابعها في قائمة العمليات");
        } else if (data.chosenUrl) {
          setNotice("تم استخراج المسار. اضغط «ابدأ المعالجة» على الرابط المطلوب.");
        }
      } catch {
        setError("تعذّر الاتصال بالسيرفر");
      } finally {
        setRunning(false);
      }
    },
    [authorized, onJob, secret, url, waitMs],
  );

  const startSelected = useCallback(
    async (targetUrl: string) => {
      setRunning(true);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/studio/deep", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: url.trim(), secret: secret.trim(), authorized: true, targetUrl }),
        });
        const data = (await response.json()) as { job?: StreamJob; error?: string };
        if (!response.ok || !data.job) {
          setError(data.error ?? "تعذّر بدء عملية الترميز");
          return;
        }
        setStartedJob(data.job);
        onJob(data.job);
        setNotice("بدأت عملية الترميز على المسار المحدد");
      } catch {
        setError("تعذّر الاتصال بالسيرفر");
      } finally {
        setRunning(false);
      }
    },
    [onJob, secret, url],
  );

  const best = candidates[0] ?? null;

  return (
    <div className="mt-3 rounded-xl border border-sky-400/25 bg-[#070b10] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-[12px] font-bold text-sky-200">
            <LayersIcon className="size-4" />
            التحليل الأمني المتقدم — استخراج المسار
          </p>
          <p className="mt-1 max-w-lg text-[10.5px] leading-relaxed text-white/40">
            يشغّل الاستطلاع العميق على الصفحة (إطارات متداخلة، JavaScript، شبكة،
            مشغّلات)، يستخرج مسار HLS/DASH، ثم يبدأ عملية الترميز بالبصمات الثلاث
            تلقائيًا.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1 text-[11px] text-white/40 hover:bg-white/5 hover:text-white"
        >
          إغلاق
        </button>
      </div>

      <label className="mt-2.5 flex items-start gap-2 rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2 text-[10.5px] leading-relaxed text-white/55">
        <input
          type="checkbox"
          checked={authorized}
          onChange={(event) => setAuthorized(event.target.checked)}
          className="mt-0.5 size-3.5 accent-[#c9f76f]"
        />
        أُقر بأنني مالك هذه الصفحة أو أملك تصريحًا بفحصها، وأن الاستخدام لأغراض
        مشروعة فقط.
      </label>

      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="text-[10px] text-white/40">
          مدة الانتظار (مللي ثانية)
          <input
            value={waitMs}
            onChange={(event) => setWaitMs(event.target.value)}
            dir="ltr"
            inputMode="numeric"
            className="field mono mt-1 !w-28 !py-1.5 !text-[11px]"
          />
        </label>
        <button
          type="button"
          onClick={() => void runDeep({ auto: true })}
          disabled={running || !url.trim()}
          className="btn-acid !rounded-lg !px-3.5 !py-2 !text-[12px]"
        >
          {running ? (
            <>
              <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
              جاري التحليل والاستخراج…
            </>
          ) : (
            <>
              <SparkIcon className="size-4" />
              تحليل متقدم + ابدأ العملية
            </>
          )}
        </button>
      </div>

      {running && (
        <ul className="mt-2.5 grid gap-1 sm:grid-cols-2">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-1.5 text-[10px] text-white/40">
              <span
                className="size-1.5 animate-pulse rounded-full bg-sky-300"
                style={{ animationDelay: `${index * 110}ms` }}
              />
              {step}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
          <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      )}

      {notice && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-acid/25 bg-acid/[0.07] px-2.5 py-2 text-[11px] text-acid">
          <ShieldIcon className="size-3.5 shrink-0" />
          {notice}
        </p>
      )}

      {startedJob && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-acid/20 bg-black/30 px-2.5 py-2">
          <p className="text-[10.5px] text-white/60">
            عملية #{startedJob.id} — {startedJob.label}
          </p>
          <a
            href={startedJob.playbackPath}
            target="_blank"
            rel="noreferrer"
            className="mono flex items-center gap-1 truncate text-[9.5px] text-acid/80"
          >
            <ExternalIcon className="size-3" />
            {startedJob.playbackPath}
          </a>
        </div>
      )}

      {run && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip !text-[9px]">{run.engine}</span>
          {run.summary.map((item) => (
            <span key={item.label} className="chip !text-[9px]">
              {item.label}: {item.value}
            </span>
          ))}
          <a
            href={`/api/advanced/runs/${run.id}?format=json`}
            className="chip !border-sky-400/30 !text-[9px] !text-sky-200"
          >
            تقرير JSON
          </a>
          <a
            href="/advanced/recon"
            className="chip !border-white/15 !text-[9px] !text-white/60"
          >
            صفحة الأداة
          </a>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="mt-2.5">
          <p className="mb-1.5 text-[10.5px] font-bold text-white/55">
            المسارات المكتشفة ({candidates.length})
          </p>
          <ul className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
            {candidates.map((candidate, index) => (
              <li
                key={candidate.url}
                className={`rounded-lg border p-2 ${
                  index === 0
                    ? "border-acid/30 bg-acid/[0.06]"
                    : "border-white/8 bg-black/25"
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-bold text-white/70">
                    {candidate.kind.toUpperCase()}
                  </span>
                  {candidate.resolution && (
                    <span className="chip !py-0 !text-[8.5px]">{candidate.resolution}</span>
                  )}
                  {candidate.bandwidth ? (
                    <span className="chip !py-0 !text-[8.5px]">
                      {Math.round(candidate.bandwidth / 1000)}k
                    </span>
                  ) : null}
                  <span
                    className={`chip !py-0 !text-[8.5px] ${
                      candidate.accessible
                        ? "!border-acid/30 !text-acid"
                        : candidate.accessible === false
                          ? "!border-red-400/30 !text-red-200"
                          : ""
                    }`}
                  >
                    {candidate.accessible === null
                      ? "غير مفحوص"
                      : candidate.accessible
                        ? "متاح"
                        : "غير متاح"}
                  </span>
                  {candidate.drm.length > 0 && (
                    <span className="chip !border-amber-300/30 !py-0 !text-[8.5px] !text-amber-200">
                      {candidate.drm.join(", ")}
                    </span>
                  )}
                  {index === 0 && (
                    <span className="chip !border-acid/40 !py-0 !text-[8.5px] !text-acid">
                      الأفضل
                    </span>
                  )}
                </div>
                <p className="mono mt-1 break-all text-[9px] leading-relaxed text-white/50">
                  {candidate.url}
                </p>
                {candidate.fromFrame && (
                  <p className="mono mt-0.5 truncate text-[8.5px] text-white/30">
                    المصدر: إطار {candidate.fromFrame}
                  </p>
                )}
                <div className="mt-1.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void startSelected(candidate.url)}
                    disabled={running}
                    className="btn-acid !rounded-lg !px-2.5 !py-1 !text-[10.5px]"
                  >
                    <PlayIcon className="size-3" />
                    ابدأ المعالجة
                  </button>
                  <a
                    href={candidate.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost !px-2 !py-1 !text-[10px]"
                  >
                    <ExternalIcon className="size-3" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[9px] text-white/25">
            «ابدأ المعالجة» يشغّل الترميز فورًا على المسار المحدد بدون إعادة
            التحليل.
          </p>
        </div>
      )}

      {best && !startedJob && (
        <button
          type="button"
          onClick={() => void startSelected(best.url)}
          disabled={running}
          className="btn-ghost mt-2 w-full justify-center !text-[10.5px]"
        >
          ابدأ بالأفضل: {best.kind.toUpperCase()} {best.resolution ?? ""}
          <ArrowIcon className="size-3" />
        </button>
      )}
    </div>
  );
}
