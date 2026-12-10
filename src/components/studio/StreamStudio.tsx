"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import { JobCard } from "@/components/studio/JobCard";
import { SystemMonitor } from "@/components/studio/SystemMonitor";
import {
  FPS_OPTIONS,
  QUALITY_OPTIONS,
  type StreamJob,
} from "@/lib/types";

type Props = {
  initialJobs: StreamJob[];
  allowedHosts?: string[];
};

export function StreamStudio({ initialJobs }: Props) {
  const [jobs, setJobs] = useState<StreamJob[]>(initialJobs);
  const [url, setUrl] = useState("");
  const [quality, setQuality] = useState<number>(720);
  const [fps, setFps] = useState<number>(30);
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [tunnelOrigin, setTunnelOrigin] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    void (async () => {
      try {
        const res = await fetch("/api/tunnel", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { active?: boolean; url?: string | null };
        if (data.active && data.url) setTunnelOrigin(data.url);
      } catch {
        // non-fatal
      }
    })();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/streams", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { jobs?: StreamJob[] };
      if (Array.isArray(data.jobs)) setJobs(data.jobs);
    } catch {
      // Keep the last known jobs on a transient refresh failure.
    }
  }, []);

  const activeCount = jobs.filter(
    (job) => job.status === "queued" || job.status === "processing",
  ).length;

  useEffect(() => {
    if (activeCount === 0) return;
    const timer = setInterval(() => void refresh(), 1600);
    return () => clearInterval(timer);
  }, [activeCount, refresh]);

  useEffect(() => {
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = url.trim();
    if (!value || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/streams", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          url: value,
          secret: secret.trim(),
          quality,
          fps,
        }),
      });
      const data = (await response.json()) as { job?: StreamJob; error?: string };
      if (!response.ok || !data.job) {
        setError(data.error ?? "تعذّر بدء سحب البث");
        return;
      }
      setJobs((previous) => [
        data.job as StreamJob,
        ...previous.filter((job) => job.id !== data.job!.id),
      ]);
      setUrl("");
      setNotice("بدأ السحب — المشغّل ورابط OBS هيظهروا هنا لما المخرج يجهز");
      inputRef.current?.focus();
    } catch {
      setError("تعذّر الاتصال بالسيرفر، حاول مرة أخرى");
    } finally {
      setSubmitting(false);
    }
  }

  const handleDelete = useCallback(async (job: StreamJob) => {
    if (!window.confirm(`حذف العملية "${job.label}"؟ سيتوقف رابطها ومشغلها.`)) return;
    setJobs((previous) => previous.filter((item) => item.id !== job.id));
    try {
      await fetch(`/api/streams/${job.id}`, { method: "DELETE" });
      setNotice("تم حذف العملية");
    } catch {
      setNotice("تعذّر حذف العملية من السيرفر");
    }
  }, []);

  const readyCount = jobs.filter((job) => job.status === "ready").length;

  return (
    <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-20">
      <section className="relative overflow-hidden pt-10 sm:pt-14">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="relative">
          <span className="chip !border-acid/25 !bg-acid/[0.07] !text-acid/90">
            <span className="size-1.5 rounded-full bg-acid" />
            سحب فعلي بالفيديو · مشغّل · رابط OBS
          </span>

          <h1 className="mt-4 max-w-3xl text-[clamp(1.9rem,4.4vw,3.1rem)] font-extrabold leading-[1.18] tracking-tight text-white">
            رابط الصفحة يدخل،
            <br className="hidden sm:block" />{" "}
            <span className="text-acid">البث يتسحب ويشتغل</span> من جديد.
          </h1>

          <p className="mt-3.5 max-w-2xl text-[13.5px] leading-relaxed text-white/50 sm:text-sm">
            yt-dlp يسحب الفيديو من الصفحة أو المصدر، وFFmpeg يعيد ترميزه ويغيّر
            بصماته ويشفّره بمفتاح AES-128 جديد، ثم يظهر لك مشغّل داخل الموقع
            ورابط M3U8 مستقل للـ OBS.
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="chip">
              <SparkIcon className="size-3.5 text-acid/80" />
              MP4 · HLS · DASH · صفحات فيديو
            </span>
            <span className="chip">
              <ShieldIcon className="size-3.5 text-acid/80" />
              مفتاح تشفير جديد لكل عملية
            </span>
            <span className="chip">
              <WaveformIcon className="size-3.5 text-acid/80" />
              HLS v3 متوافق مع OBS
            </span>
          </div>

          <form onSubmit={handleSubmit} className="panel mt-6 p-3.5 sm:p-4">
            <label htmlFor="stream-url" className="flex items-center gap-2 text-[12px] font-bold text-white/70">
              رابط الصفحة أو البث
              <span className="text-[10px] font-normal text-white/30">
                مش محتاج تستخرج M3U8 بنفسك
              </span>
            </label>
            <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
              <input
                id="stream-url"
                ref={inputRef}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://example.com/watch/123 أو https://example.com/live.m3u8"
                className="field mono flex-1 !text-[12.5px] sm:!text-[13px]"
                disabled={submitting}
              />
              <button
                type="submit"
                disabled={submitting || !url.trim()}
                className="btn-acid shrink-0 !rounded-xl"
              >
                {submitting ? (
                  <>
                    <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                    جاري بدء السحب
                  </>
                ) : (
                  <>
                    اسحب وابدأ التشغيل
                    <ArrowIcon className="size-4" />
                  </>
                )}
              </button>
            </div>

            {/* Quality & FPS Selectors */}
            <div className="mt-3 grid gap-2.5 rounded-xl border border-white/8 bg-black/30 p-2.5 sm:grid-cols-2">
              <div>
                <p className="text-[10.5px] font-bold text-white/65">
                  الجودة المطلوبة للمخرج
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUALITY_OPTIONS.map((opt) => {
                    const active = quality === opt.height;
                    return (
                      <button
                        key={opt.height}
                        type="button"
                        disabled={submitting}
                        onClick={() => setQuality(opt.height)}
                        className={`mono rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "border-acid bg-acid text-[#08120a]"
                            : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-bold text-white/65">
                  عدد الفريمات (FPS)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {FPS_OPTIONS.map((opt) => {
                    const active = fps === opt.fps;
                    return (
                      <button
                        key={opt.fps}
                        type="button"
                        disabled={submitting}
                        onClick={() => setFps(opt.fps)}
                        className={`mono rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "border-acid bg-acid text-[#08120a]"
                            : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => setShowSecret((value) => !value)}
                className="text-[10.5px] font-semibold text-white/40 underline decoration-dotted underline-offset-4 transition hover:text-white/70"
              >
                {showSecret ? "إخفاء بيانات الوصول" : "المصدر محمي؟ أضف الكوكي / التوكن بتاعك"}
              </button>

              {showSecret && (
                <div className="mt-2">
                  <label htmlFor="stream-secret" className="text-[10.5px] text-white/45">
                    بيانات وصول مصرّح بها — Basic auth أو Bearer أو Cookie
                  </label>
                  <input
                    id="stream-secret"
                    value={secret}
                    onChange={(event) => setSecret(event.target.value)}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    type="password"
                    placeholder="user:pass أو token أو Cookie: session=..."
                    className="field mono mt-1 !py-2.5 !text-[12px]"
                    disabled={submitting}
                  />
                </div>
              )}
            </div>

            {error && (
              <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-red-300">
                <AlertIcon className="size-3.5" />
                {error}
              </p>
            )}

            <p className="mt-2 text-[10.5px] leading-relaxed text-white/30">
              كل عملية لها مشغّلها ورابط OBS ومفتاحها الخاص. للاستخدام في OBS:
              Media Source → ألغِ Local File → الصق رابط M3U8 الظاهر في الكارت.
            </p>
          </form>

          <SystemMonitor operationCount={jobs.length} />

          <dl className="mt-4 grid grid-cols-3 divide-x divide-x-reverse divide-white/8 overflow-hidden rounded-xl border border-white/8 bg-white/[0.02]">
            {[
              { label: "كل العمليات", value: jobs.length },
              { label: "جاهزة للتشغيل", value: readyCount },
              { label: "قيد السحب", value: activeCount },
            ].map((stat) => (
              <div key={stat.label} className="px-3 py-2.5">
                <dd className="mono text-lg font-bold leading-none text-white">
                  {String(stat.value).padStart(2, "0")}
                </dd>
                <dt className="mt-1 text-[10.5px] text-white/40">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white sm:text-lg">البثوث والمشغّلات</h2>
            <p className="mt-0.5 text-[11px] text-white/35">
              {jobs.length > 0
                ? "اضغط تشغيل المعاينة، أو انسخ رابط OBS الخاص بكل عملية"
                : "أضف رابط صفحة لتبدأ أول عملية"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="btn-ghost !px-2.5"
            title="تحديث القائمة"
            aria-label="تحديث القائمة"
          >
            <RefreshIcon className={`size-4 ${activeCount > 0 ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">تحديث</span>
          </button>
        </div>

        {jobs.length === 0 ? (
          <div className="mt-3 grid place-items-center rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-acid/70">
              <WaveformIcon className="size-6" />
            </span>
            <p className="mt-3 text-sm font-bold text-white/80">لا توجد عمليات بعد</p>
            <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-white/35">
              الصق رابط الصفحة بالأعلى واضغط «اسحب وابدأ التشغيل». المشغّل ورابط
              OBS سيظهران هنا تلقائيًا.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid items-start gap-3.5 xl:grid-cols-2">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                origin={origin}
                tunnelOrigin={tunnelOrigin}
                onTunnelUpdate={setTunnelOrigin}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </section>

      {notice && (
        <div className="fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
          <p className="rise rounded-full border border-acid/30 bg-[#0b1208]/95 px-4 py-2 text-[12px] font-semibold text-acid shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur">
            {notice}
          </p>
        </div>
      )}
    </main>
  );
}
