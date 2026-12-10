"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
} from "@/components/icons";
import type { InspectReport } from "@/lib/types";

type Props = {
  url: string;
  secret: string;
  onPick: (candidateUrl: string) => void;
  onClose: () => void;
};

const KIND_STYLE: Record<string, { label: string; className: string }> = {
  hls: { label: "HLS", className: "border-acid/40 bg-acid/10 text-acid" },
  dash: { label: "DASH", className: "border-sky-400/30 bg-sky-400/10 text-sky-200" },
  file: { label: "FILE", className: "border-white/15 bg-white/5 text-white/70" },
  embed: { label: "PLAYER", className: "border-amber-300/30 bg-amber-300/10 text-amber-200" },
};

export function PageInspector({ url, secret, onPick, onClose }: Props) {
  const [report, setReport] = useState<InspectReport | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const scan = useCallback(
    async (target: string) => {
      if (!target.trim()) {
        setError("اكتب رابط الصفحة الأول");
        return;
      }
      setScanning(true);
      setError(null);
      setReport(null);
      try {
        const response = await fetch("/api/inspect", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: target.trim(), secret: secret.trim() }),
        });
        const data = (await response.json()) as {
          report?: InspectReport;
          error?: string;
        };
        if (!response.ok || !data.report) {
          setError(data.error ?? "تعذّر فحص الصفحة");
          return;
        }
        setReport(data.report);
      } catch {
        setError("تعذّر الاتصال بالسيرفر");
      } finally {
        setScanning(false);
      }
    },
    [secret],
  );

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (url.trim()) void scan(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usable = report?.candidates.filter((item) => item.kind !== "embed") ?? [];
  const embeds = report?.candidates.filter((item) => item.kind === "embed") ?? [];

  return (
    <div className="mt-3 rounded-xl border border-acid/20 bg-[#080d07] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-[12px] font-bold text-acid">
            <LayersIcon className="size-4" />
            فاحص الصفحة
          </p>
          <p className="mt-1 max-w-lg text-[10.5px] leading-relaxed text-white/40">
            يفتح الصفحة ويقرأ ملفات الموقع والـ iframes وملفات التشغيل وواجهات
            البيانات ويفك ترميز الروابط المشفّرة (base64 / escapes / obfuscation)
            لحد ما يوصل لرابط البث.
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

      {!report && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void scan(url)}
            disabled={scanning}
            className="btn-acid !rounded-lg !px-3.5 !py-2 !text-[12px]"
          >
            {scanning ? (
              <>
                <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                جاري تحليل الصفحة وملفاتها…
              </>
            ) : (
              <>
                <SparkIcon className="size-4" />
                ابدأ فحص الصفحة
              </>
            )}
          </button>
          <span className="text-[10.5px] text-white/30">
            {url.trim() ? "سيتم فحص الرابط الموجود في الخانة" : "اكتب رابط الصفحة في الخانة فوق الأول"}
          </span>
        </div>
      )}

      {error && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
          <AlertIcon className="size-3.5 shrink-0" />
          {error}
        </p>
      )}

      {scanning && (
        <ul className="mt-3 space-y-1.5">
          {[
            "فتح الصفحة الأصلية ومتابعة التحويلات",
            "قراءة ملفات الموقع والـ iframes",
            "فك ترميز النصوص المشفّرة في ملفات التشغيل",
            "فحص واجهات البيانات المحتملة",
            "ترتيب الروابط حسب الأولوية",
          ].map((step, index) => (
            <li
              key={step}
              className="flex items-center gap-2 text-[10.5px] text-white/45"
            >
              <span
                className="size-1.5 animate-pulse rounded-full bg-acid"
                style={{ animationDelay: `${index * 120}ms` }}
              />
              {step}
            </li>
          ))}
        </ul>
      )}

      {report && (
        <div className="mt-3 space-y-3">
          <div className="rounded-lg border border-white/8 bg-black/30 px-2.5 py-2">
            <p className="truncate text-[11px] font-semibold text-white/75">
              {report.title ?? "صفحة بدون عنوان"}
            </p>
            <p className="mono mt-0.5 truncate text-[9.5px] text-white/35">
              {report.finalUrl}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="chip !text-[9px] !py-0.5">
                HTTP {report.status}
              </span>
              <span className="chip !text-[9px] !py-0.5">
                {report.resources.length} ملف مقروء
              </span>
              <span className="chip !text-[9px] !py-0.5">
                {report.candidates.length} رابط
              </span>
              <span className="chip !text-[9px] !py-0.5">
                {(report.tookMs / 1000).toFixed(1)} ث
              </span>
              {report.needsLogin && (
                <span className="chip !border-amber-300/30 !text-[9px] !py-0.5 !text-amber-200">
                  يحتاج تسجيل دخول
                </span>
              )}
            </div>
          </div>

          {report.warnings.length > 0 && (
            <ul className="space-y-1.5">
              {report.warnings.map((warning) => (
                <li
                  key={warning}
                  className="flex items-start gap-1.5 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-100/85"
                >
                  <ShieldIcon className="mt-0.5 size-3.5 shrink-0" />
                  {warning}
                </li>
              ))}
            </ul>
          )}

          {usable.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10.5px] font-bold text-white/55">
                روابط قابلة للسحب
              </p>
              <ul className="space-y-1.5">
                {usable.slice(0, 8).map((candidate) => {
                  const style = KIND_STYLE[candidate.kind] ?? KIND_STYLE.file;
                  return (
                    <li
                      key={candidate.url}
                      className="rounded-lg border border-white/8 bg-black/30 p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[9px] font-bold ${style.className}`}
                          >
                            {style.label}
                          </span>
                          <p className="mono mt-1 break-all text-[9.5px] leading-relaxed text-white/60">
                            {candidate.url}
                          </p>
                          <p className="mt-0.5 text-[9px] text-white/30">
                            موجود في: {candidate.foundIn}
                            {candidate.note ? ` · ${candidate.note}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPick(candidate.url)}
                          className="btn-acid !rounded-lg !px-2.5 !py-1.5 !text-[11px]"
                        >
                          <ArrowIcon className="size-3.5" />
                          استخدم وابدأ المعالجة
                        </button>
                        <a
                          href={candidate.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-ghost !px-2 !py-1.5 !text-[10px]"
                        >
                          <ExternalIcon className="size-3.5" />
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {embeds.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10.5px] font-bold text-white/55">
                مشغّلات مضمّنة (مش روابط بث مباشرة)
              </p>
              <ul className="space-y-1">
                {embeds.map((embed) => (
                  <li
                    key={embed.url}
                    className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-1.5 text-[10px] leading-relaxed text-white/45"
                  >
                    <span className="mono break-all">{embed.url}</span>
                    <span className="block text-[9.5px] text-white/30">
                      {embed.note}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.notes.length > 0 && (
            <ul className="space-y-1">
              {report.notes.slice(0, 5).map((note) => (
                <li key={note} className="text-[9.5px] text-white/30">
                  · {note}
                </li>
              ))}
            </ul>
          )}

          {report.resources.length > 0 && (
            <details className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
              <summary className="cursor-pointer list-none text-[10px] text-white/40 hover:text-white/70">
                الملفات التي تمت قراءتها ({report.resources.length})
              </summary>
              <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto border-t border-white/5 pt-1.5">
                {report.resources.map((resource) => (
                  <li
                    key={resource.url}
                    className="mono flex items-center justify-between gap-2 text-[9px] text-white/35"
                  >
                    <span className="truncate">{resource.url}</span>
                    <span className="shrink-0 text-white/20">
                      {resource.status} · {Math.round(resource.bytes / 1024)}KB
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => void scan(url)}
              disabled={scanning}
              className="btn-ghost !text-[10.5px]"
            >
              <RefreshIcon className="size-3.5" />
              فحص مرة أخرى
            </button>
            <span className="self-center text-[9.5px] text-white/25">
              الفحص بيقرأ المحتوى المتاح للعامة أو بحسابك — مش بيكسر كلمات
              المرور ولا DRM.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
