"use client";

import {
  AlertIcon,
  ExternalIcon,
  KeyIcon,
  LayersIcon,
  SparkIcon,
  TrashIcon,
} from "@/components/icons";
import { CopyButton } from "@/components/studio/CopyButton";
import { HlsPlayer } from "@/components/studio/HlsPlayer";
import { ObsPanel } from "@/components/studio/ObsPanel";
import { PIPELINE_STAGES, type StreamJob } from "@/lib/types";

type Props = {
  job: StreamJob;
  origin: string;
  tunnelOrigin?: string | null;
  onTunnelUpdate?: (url: string | null) => void;
  onDelete: (job: StreamJob) => void;
};

const STATUS: Record<
  StreamJob["status"],
  { label: string; className: string; dot: string }
> = {
  queued: {
    label: "في الانتظار",
    className: "border-white/12 bg-white/5 text-white/60",
    dot: "bg-white/40",
  },
  processing: {
    label: "قيد المعالجة",
    className: "border-amber-300/30 bg-amber-300/10 text-amber-200",
    dot: "bg-amber-300 animate-pulse",
  },
  ready: {
    label: "جاهز للـ OBS",
    className: "border-acid/35 bg-acid/10 text-acid",
    dot: "bg-acid live-dot",
  },
  failed: {
    label: "فشلت",
    className: "border-red-400/30 bg-red-400/10 text-red-200",
    dot: "bg-red-400",
  },
};

function timeLabel(iso: string) {
  return `${new Date(iso).toISOString().slice(11, 16)} UTC`;
}

export function JobCard({ job, origin, tunnelOrigin, onTunnelUpdate, onDelete }: Props) {
  const status = STATUS[job.status];
  const currentStage = PIPELINE_STAGES[Math.min(job.stage, PIPELINE_STAGES.length - 1)];
  const showProgress = job.status === "queued" || job.status === "processing";

  return (
    <article className="panel relative overflow-hidden p-4 sm:p-5">
      {showProgress && (
        <span className="absolute inset-x-0 top-0 h-0.5 bg-white/5">
          <span
            className="progress-sweep relative block h-full bg-acid transition-[width] duration-500"
            style={{ width: `${Math.max(job.progress, 4)}%` }}
          />
        </span>
      )}

      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${status.className}`}
            >
              <span className={`size-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
            <span className="chip !text-[10px]">عملية #{job.id}</span>
            <span className="chip mono !border-acid/25 !text-[10px] !text-acid/90">
              obs-{job.uniqueSlug}.m3u8
            </span>
            <span className="chip mono !text-[10px] !text-white/75">
              {job.targetHeight}p · {job.targetFps} FPS
            </span>
            {job.analysisRunId && (
              <a
                href={`/reports?run=${job.analysisRunId}`}
                className="chip !text-[10px] !text-sky-200/80"
              >
                تقرير الأدوات
              </a>
            )}
            {job.isLive && (
              <span className="chip !text-[10px] !border-red-400/30 !text-red-200">
                <span className="live-dot size-1.5 rounded-full bg-red-400" />
                مباشر
              </span>
            )}
          {job.durationSec ? (
            <span className="chip !text-[10px]">
              {Math.floor(job.durationSec / 60)}:
              {String(job.durationSec % 60).padStart(2, "0")}
            </span>
          ) : null}
          </div>
          <h3 className="mt-2 truncate text-[15px] font-bold text-white">
            {job.label}
          </h3>
          <p className="mono mt-0.5 truncate text-[10.5px] text-white/35">
            {job.sourceHost}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="mono text-[10px] text-white/30">
            {timeLabel(job.createdAt)}
          </span>
          <button
            type="button"
            onClick={() => onDelete(job)}
            title="حذف العملية"
            aria-label="حذف العملية"
            className="rounded-lg border border-transparent p-1.5 text-white/30 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-300"
          >
            <TrashIcon className="size-4" />
          </button>
        </div>
      </header>

      {job.status === "failed" && (
        <div className="mt-4 rounded-xl border border-red-400/25 bg-red-400/5 p-3">
          <p className="flex items-center gap-2 text-xs font-bold text-red-200">
            <AlertIcon className="size-4" />
            توقفت المعالجة
          </p>
          <p className="mt-1 text-[11.5px] text-red-100/70">
            {job.error ?? job.message ?? "خطأ غير معروف"}
          </p>
        </div>
      )}

      {job.status === "queued" && (
        <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-3">
          <p className="text-[11.5px] text-white/50">
            {job.message ?? "في قائمة الانتظار"} — سيبدأ خط المعالجة تلقائيًا.
          </p>
        </div>
      )}

      {job.status === "processing" && (
        <div className="mt-4">
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold text-white/75">
                {currentStage.title}
              </p>
              <span className="mono text-[10px] text-acid">
                {job.progress}%
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-white/40">
              {job.message ?? currentStage.detail}
            </p>
          </div>

          <ol className="mt-3 grid gap-1.5">
            {PIPELINE_STAGES.map((stage, index) => {
              const done = index < job.stage;
              const active = index === job.stage;
              return (
                <li
                  key={stage.key}
                  className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-[11px] ${
                    active ? "bg-acid/[0.06] text-white" : "text-white/35"
                  }`}
                >
                  <span
                    className={`mt-1 size-1.5 shrink-0 rounded-full ${
                      done
                        ? "bg-acid"
                        : active
                          ? "bg-acid/70 animate-pulse"
                          : "bg-white/15"
                    }`}
                  />
                  <span className={done ? "text-white/50" : ""}>{stage.title}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {job.status === "ready" && (
        <div className="mt-4 space-y-3">
          <HlsPlayer
            key={job.token}
            src={job.playbackPath}
            kind={job.source?.kind ?? null}
            isLive={job.isLive}
            uniqueSlug={job.uniqueSlug}
          />

          <ObsPanel
            key={`obs-${job.token}`}
            jobId={job.id}
            obsPath={job.obsPath}
            encryptedObsPath={job.encryptedObsPath}
            uniqueSlug={job.uniqueSlug}
            obsSpecs={job.obsSpecs}
            isLive={job.isLive}
            origin={origin}
            tunnelOrigin={tunnelOrigin}
            onTunnelUpdate={onTunnelUpdate}
          />

          {job.videoProfile && (
            <p className="mono text-[9.5px] text-white/35">{job.videoProfile}</p>
          )}

          <div className="grid gap-1.5 sm:grid-cols-3">
            {[
              {
                icon: LayersIcon,
                label: "البصمة الإطارية",
                value: job.frameFingerprint,
              },
              {
                icon: SparkIcon,
                label: "البصمة التقنية",
                value: job.technicalFingerprint,
              },
              {
                icon: KeyIcon,
                label: "البصمة التشفيرية",
                value: job.cryptoFingerprint,
                extra: job.encryptionKeyId,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2"
                >
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold text-white/50">
                    <Icon className="size-3.5 text-acid/80" />
                    {item.label}
                  </p>
                  <p className="mono mt-1 break-all text-[9.5px] leading-relaxed text-white/65">
                    {item.value ?? "—"}
                  </p>
                  {item.extra && (
                    <p className="mono mt-0.5 truncate text-[9px] text-acid/60">
                      {item.extra}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {job.source?.note && (
        <p className="mt-2.5 text-[10.5px] leading-relaxed text-white/35">
          <span className="text-white/50">تحليل الصفحة:</span> {job.source.note}
          {job.source.discovered.length > 0 && (
            <span className="text-white/25">
              {" "}
              · {job.source.discovered.length} رابط مكتشف
            </span>
          )}
        </p>
      )}

      {job.source && job.source.discovered.length > 0 && (
        <details className="group mt-2 rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10.5px] text-white/40 transition hover:text-white/70">
            <span>الروابط المكتشفة داخل المصدر</span>
            <span className="mono text-[9.5px] text-white/25">
              {job.source.discovered.length}
            </span>
          </summary>
          <ul className="mt-2 space-y-1.5 border-t border-white/5 pt-2">
            {job.source.discovered.slice(0, 8).map((url, index) => (
              <li key={`${url}-${index}`} className="flex items-start gap-2">
                <span
                  className={`mt-1.5 size-1 shrink-0 rounded-full ${
                    job.source?.resolved === url ? "bg-acid" : "bg-white/20"
                  }`}
                />
                <code className="mono break-all text-[9px] leading-relaxed text-white/45">
                  {url}
                </code>
              </li>
            ))}
          </ul>
          {job.source.resolved && (
            <p className="mono mt-1.5 break-all border-t border-white/5 pt-1.5 text-[9px] text-acid/70">
              المستخدم: {job.source.resolved}
            </p>
          )}
        </details>
      )}

      <details className="group mt-2.5 rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10.5px] text-white/40 transition hover:text-white/70">
          <span>سجل المعالجة</span>
          <span className="mono text-[9.5px] text-white/25">
            {job.logs.length} خطوة
          </span>
        </summary>
        <ul className="mt-2 space-y-1.5 border-t border-white/5 pt-2">
          {job.logs.map((log, index) => (
            <li
              key={`${log.at}-${index}`}
              className="flex gap-2 text-[10px] leading-relaxed text-white/45"
            >
              <span className="mono shrink-0 text-white/25">
                {log.at.slice(11, 19)}
              </span>
              <span>{log.text}</span>
            </li>
          ))}
          {job.logs.length === 0 && (
            <li className="text-[10px] text-white/30">لا توجد أحداث بعد</li>
          )}
        </ul>
      </details>
    </article>
  );
}
