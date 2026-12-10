"use client";

import { useState } from "react";

import { AlertIcon, CheckIcon, ExternalIcon, RefreshIcon } from "@/components/icons";
import { CopyButton } from "@/components/studio/CopyButton";
import type { ObsSpecs } from "@/lib/types";

type Check = { id: string; name: string; status: "pass" | "fail" | "warn"; detail: string };
type Diagnose = {
  ok: boolean;
  passed: number;
  failed: number;
  checks: Check[];
  localObsUrl: string;
  tunnelObsUrl?: string | null;
  localMediaUrl: string;
};

type Props = {
  jobId: number;
  obsPath: string;
  encryptedObsPath: string;
  uniqueSlug: string;
  obsSpecs: ObsSpecs;
  isLive: boolean;
  origin: string;
  tunnelOrigin?: string | null;
  onTunnelUpdate?: (url: string | null) => void;
};

export function ObsPanel({
  jobId,
  obsPath,
  encryptedObsPath,
  uniqueSlug,
  obsSpecs,
  isLive,
  origin,
  tunnelOrigin,
  onTunnelUpdate,
}: Props) {
  const [report, setReport] = useState<Diagnose | null>(null);
  const [loading, setLoading] = useState(false);
  const [tunnelLoading, setTunnelLoading] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(true);

  const previewUrl = origin ? `${origin}${obsPath}` : obsPath;
  const openObsUrl = tunnelOrigin ? `${tunnelOrigin}${obsPath}` : previewUrl;
  const port =
    typeof window !== "undefined" && window.location.port
      ? window.location.port
      : "3000";
  const rdpLocalUrl = `http://127.0.0.1:${port}${obsPath}`;
  const encryptedUrl = tunnelOrigin
    ? `${tunnelOrigin}${encryptedObsPath}`
    : origin
      ? `${origin}${encryptedObsPath}`
      : encryptedObsPath;

  const fullGuideText = [
    `=== رابط البث الفريد للعملية (#${jobId} · obs-${uniqueSlug}.m3u8) ===`,
    `رابط OBS المباشر: ${openObsUrl}`,
    `رابط OBS من داخل نفس سيرفر RDP: ${rdpLocalUrl}`,
    "",
    "--- [1] إعدادات إضافة المصدر في OBS (Sources -> + -> Media Source) ---",
    "• Local File (ملف محلي): غير مفعّل (ألغِ العلامة ❌)",
    `• Input (الرابط): ${openObsUrl}`,
    `• Input Format (صيغة الإدخال): ${obsSpecs.inputFormat}`,
    `• Network Buffering (التخزين المؤقت): ${obsSpecs.networkBufferingMB} MB`,
    `• Reconnect Delay (مهلة إعادة الاتصال): ${obsSpecs.reconnectDelaySec}s`,
    "• Restart playback when source becomes active: مفعّل (✅)",
    "• Close file when inactive: غير مفعّل (❌)",
    `• Loop (تكرار التشغيل): ${isLive ? "غير مطلوب للبث الحي" : "مفعّل (✅) لاستمرار البث"}`,
    "",
    "--- [2] إعدادات خرج البث في OBS لليوتيوب (Settings -> Output & Video) ---",
    `• Base / Output Resolution (الدقة): ${obsSpecs.resolution}`,
    `• Common FPS Values (الإطارات): ${obsSpecs.fps} FPS`,
    `• Rate Control (التحكم بمعدل البت): ${obsSpecs.rateControl}`,
    `• Video Bitrate (بتريت الفيديو): ${obsSpecs.videoBitrateKbps} Kbps`,
    `• Keyframe Interval (فاصل الإطارات المفتاحية): ${obsSpecs.keyframeIntervalSec}s (GOP=${obsSpecs.gop})`,
    `• Profile (البروفايل): ${obsSpecs.profile} (Level ${obsSpecs.level})`,
    `• Audio (الصوت): ${obsSpecs.audioSampleRate / 1000} kHz · Stereo · ${obsSpecs.audioBitrateKbps} Kbps AAC`,
  ].join("\n");

  async function diagnose() {
    setLoading(true);
    setDiagOpen(true);
    try {
      const response = await fetch(`/api/streams/${jobId}/diagnose`, { cache: "no-store" });
      const data = (await response.json()) as Diagnose & { error?: string };
      if (response.ok) {
        setReport(data);
        if (data.tunnelObsUrl && onTunnelUpdate) {
          try {
            onTunnelUpdate(new URL(data.tunnelObsUrl).origin);
          } catch {
            // ignore
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function refreshTunnel() {
    setTunnelLoading(true);
    try {
      const res = await fetch("/api/tunnel", { method: "POST", cache: "no-store" });
      const data = (await res.json()) as { active?: boolean; url?: string | null };
      if (data.active && data.url && onTunnelUpdate) {
        onTunnelUpdate(data.url);
      }
    } finally {
      setTunnelLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-acid/30 bg-acid/[0.055] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-extrabold text-acid">
            رابط M3U8 المستقل للـ OBS
          </span>
          <span className="mono rounded-md border border-acid/30 bg-black/50 px-2 py-0.5 text-[10px] font-bold text-acid">
            obs-{uniqueSlug}.m3u8
          </span>
        </div>
        <span className="chip !py-1 !text-[9px] !text-acid/85 !border-acid/25">
          {isLive ? "HLS LIVE · رابط منفرد" : "HLS VOD · رابط منفرد"}
        </span>
      </div>

      <div className="mt-2.5 space-y-2">
        <div className="rounded-lg border border-white/10 bg-black/45 p-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-white/80">
              {tunnelOrigin
                ? "الرابط العام المفتوح للـ OBS من جهازك (بدون حظر البوابة):"
                : "الرابط الأساسي للـ OBS (خاص بالعملية فقط):"}
            </span>
            <div className="flex items-center gap-2">
              {tunnelOrigin && (
                <span className="rounded bg-acid/15 px-1.5 py-0.5 text-[8.5px] font-bold text-acid">
                  نفق مباشر شغّال
                </span>
              )}
              <a
                href={openObsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[9.5px] text-acid/80 hover:text-acid"
                title="فتح ملف M3U8"
              >
                فتح الملف
                <ExternalIcon className="size-3" />
              </a>
            </div>
          </div>

          <code
            title={openObsUrl}
            className="mono mt-1 block break-all rounded bg-black/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-acid"
          >
            {openObsUrl}
          </code>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CopyButton
              value={openObsUrl}
              label={`نسخ رابط OBS (obs-${uniqueSlug}.m3u8)`}
              copiedLabel="تم نسخ رابط OBS الفريد"
              variant="acid"
              className="flex-1"
            />
            <button
              type="button"
              onClick={() => void refreshTunnel()}
              disabled={tunnelLoading}
              title="تجديد/فتح رابط النفق العام للـ OBS"
              className="btn-ghost !px-2.5 !py-2 !text-[10px]"
            >
              <RefreshIcon className={`size-3.5 ${tunnelLoading ? "animate-spin" : ""}`} />
              <span>{tunnelOrigin ? "تجديد النفق" : "فتح رابط OBS مباشر"}</span>
            </button>
          </div>
        </div>

        <details className="rounded-lg border border-white/8 bg-black/30 px-2.5 py-1.5">
          <summary className="cursor-pointer list-none text-[10px] font-semibold text-white/55 hover:text-white/85">
            روابط إضافية (رابط RDP المحلي + رابط AES-128 + رابط المعاينة)
          </summary>
          <div className="mt-2 space-y-2 border-t border-white/8 pt-2">
            <div>
              <p className="text-[9.5px] text-white/45">
                رابط السيرفر المحلي المباشر (عند تشغيل OBS على نفس جهاز الـ RDP):
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <code className="mono flex-1 break-all rounded bg-black/50 px-2 py-1 text-[10px] text-sky-200">
                  {rdpLocalUrl}
                </code>
                <CopyButton value={rdpLocalUrl} label="نسخ RDP" copiedLabel="نُسخ" />
              </div>
            </div>
            <div>
              <p className="text-[9.5px] text-white/45">
                رابط HLS مشفّر بـ AES-128 كاملًا:
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <code className="mono flex-1 break-all rounded bg-black/50 px-2 py-1 text-[10px] text-white/60">
                  {encryptedUrl}
                </code>
                <CopyButton value={encryptedUrl} label="نسخ AES" copiedLabel="نُسخ" />
              </div>
            </div>
            {tunnelOrigin && previewUrl !== openObsUrl && (
              <div>
                <p className="text-[9.5px] text-white/45">
                  رابط بوابة المعاينة الداخلية (للمتصفح فقط):
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <code className="mono flex-1 break-all rounded bg-black/50 px-2 py-1 text-[10px] text-white/40">
                    {previewUrl}
                  </code>
                  <CopyButton value={previewUrl} label="نسخ" copiedLabel="نُسخ" />
                </div>
              </div>
            )}
          </div>
        </details>

        <div className="rounded-lg border border-white/10 bg-black/40 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSpecsOpen((v) => !v)}
              className="flex items-center gap-1.5 text-right text-[11px] font-bold text-white/90"
            >
              <span>⚙️ مواصفات وإعدادات الـ OBS المطلوبة لهذا الرابط</span>
              <span className="text-[9.5px] font-normal text-acid/80">
                {specsOpen ? "(إخفاء)" : "(عرض الإعدادات)"}
              </span>
            </button>
            <CopyButton
              value={fullGuideText}
              label="نسخ الإعدادات + الرابط"
              copiedLabel="تم نسخ الإعدادات"
              className="!py-1 !px-2 !text-[10px]"
            />
          </div>

          {specsOpen && (
            <div className="mt-2.5 space-y-2.5 border-t border-white/8 pt-2.5">
              <div>
                <p className="text-[10px] font-bold text-acid/90">
                  أولًا: إعدادات إضافة الرابط في OBS (Sources ← + ← Media Source)
                </p>
                <div className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {[
                    { k: "Local File (ملف محلي)", v: "ألغِ العلامة (غير مفعّل ❌)" },
                    { k: "Input Format (صيغة الإدخال)", v: obsSpecs.inputFormat },
                    { k: "Network Buffering", v: `${obsSpecs.networkBufferingMB} MB` },
                    { k: "Reconnect Delay", v: `${obsSpecs.reconnectDelaySec} ثانية` },
                    { k: "Restart playback when active", v: "مفعّل ✅" },
                    {
                      k: "Loop (تكرار الفيديو)",
                      v: isLive ? "غير مفعّل (بث مباشر)" : "مفعّل ✅ (لاستمرار البث)",
                    },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="flex items-center justify-between gap-2 rounded border border-white/6 bg-black/35 px-2 py-1 text-[10px]"
                    >
                      <span className="text-white/50">{item.k}</span>
                      <span className="mono font-semibold text-white/85">{item.v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold text-sky-200/90">
                  ثانيًا: إعدادات البث لليوتيوب داخل OBS (Settings ← Output & Video)
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {[
                    { k: "Output Resolution", v: obsSpecs.resolution },
                    { k: "FPS (معدل الإطارات)", v: `${obsSpecs.fps} FPS` },
                    { k: "Rate Control", v: obsSpecs.rateControl },
                    { k: "Video Bitrate", v: `${obsSpecs.videoBitrateKbps} Kbps` },
                    { k: "Keyframe Interval", v: `${obsSpecs.keyframeIntervalSec}s (GOP ${obsSpecs.gop})` },
                    { k: "Profile / Level", v: `${obsSpecs.profile} @ ${obsSpecs.level}` },
                    { k: "Audio Sample Rate", v: `${obsSpecs.audioSampleRate / 1000} kHz Stereo` },
                    { k: "Audio Bitrate", v: `${obsSpecs.audioBitrateKbps} Kbps AAC` },
                    { k: "MPEG-TS Service ID", v: `#${obsSpecs.serviceId}` },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="rounded border border-white/6 bg-black/35 px-2 py-1 text-[9.5px]"
                    >
                      <span className="block text-white/40">{item.k}</span>
                      <span className="mono font-bold text-white/85">{item.v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void diagnose()}
          disabled={loading}
          className="btn-ghost w-full !py-1.5 !text-[10.5px]"
        >
          <RefreshIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "جاري فحص الرابط والنفق الخارجي…" : "اختبار صلاحية رابط الـ OBS فعليًا (داخليًا وخارجيًا)"}
        </button>

        {diagOpen && report && (
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-black/45 p-2.5">
            <p className="flex items-center justify-between text-[10.5px] font-bold">
              <span className={report.failed === 0 ? "text-acid" : "text-amber-200"}>
                {report.failed === 0
                  ? "✅ الرابط والنفق متاحان مباشرةً لـ OBS على جهازك"
                  : `${report.failed} فحص يحتاج مراجعة`}
              </span>
              <span className="mono text-[9px] text-white/35">
                {report.passed}/{report.checks.length} ناجح
              </span>
            </p>
            <ul className="space-y-1">
              {report.checks.map((check) => (
                <li key={check.id} className="flex items-start gap-1.5 text-[9.5px] leading-relaxed">
                  {check.status === "pass" ? (
                    <CheckIcon className="mt-0.5 size-3 shrink-0 text-acid" />
                  ) : (
                    <AlertIcon
                      className={`mt-0.5 size-3 shrink-0 ${
                        check.status === "fail" ? "text-red-300" : "text-amber-300"
                      }`}
                    />
                  )}
                  <span>
                    <span className="font-semibold text-white/70">{check.name}: </span>
                    <span className="text-white/40">{check.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
