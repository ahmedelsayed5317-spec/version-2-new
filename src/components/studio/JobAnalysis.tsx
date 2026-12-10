"use client";

import { useState } from "react";

import {
  AlertIcon,
  CheckIcon,
  ExternalIcon,
  KeyIcon,
  LayersIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import type { StreamAnalysis } from "@/lib/types";

const SEVERITY: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-200",
  high: "border-orange-400/40 bg-orange-400/10 text-orange-200",
  medium: "border-amber-300/40 bg-amber-300/10 text-amber-200",
  low: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  info: "border-white/15 bg-white/5 text-white/60",
};

const MODULE_STATUS: Record<string, string> = {
  pass: "text-acid",
  warn: "text-amber-200",
  fail: "text-red-300",
  skipped: "text-white/35",
};

const MODULE_AR: Record<string, string> = {
  fingerprint: "بصمة البروتوكول",
  manifest: "المانيفست",
  browser: "المتصفح",
  security: "الأمان",
  media: "الوسائط",
  source: "كود الواجهة",
  drm: "DRM",
};

export function JobAnalysis({ analysis }: { analysis: StreamAnalysis }) {
  const [tab, setTab] = useState<"streams" | "findings" | "modules" | "checks">("streams");
  const [showAllFindings, setShowAllFindings] = useState(false);

  const confirmed = analysis.findings.filter((f) => f.confidence === "confirmed").length;
  const potential = analysis.findings.filter((f) => f.confidence === "potential").length;
  const findings = showAllFindings ? analysis.findings : analysis.findings.slice(0, 6);

  const tabs: { id: typeof tab; label: string; count: number }[] = [
    { id: "streams", label: "المصادر", count: analysis.streams.length },
    { id: "findings", label: "النتائج", count: analysis.findings.length },
    { id: "modules", label: "الوحدات", count: analysis.modules.length },
    { id: "checks", label: "الفحوصات", count: analysis.checks.length },
  ];

  return (
    <div className="mt-3 rounded-xl border border-sky-400/20 bg-[#06090d]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-3 py-2">
        <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-sky-200">
          <LayersIcon className="size-4" />
          التحليل الشامل لهذا الرابط
        </p>
        <div className="flex items-center gap-1.5">
          {analysis.partial && (
            <span className="chip !border-amber-300/30 !py-0 !text-[8.5px] !text-amber-200">
              نتائج جزئية
            </span>
          )}
          <a
            href={`/api/advanced/runs/${analysis.runId}?format=json`}
            className="chip !py-0 !text-[8.5px] !text-white/55"
          >
            <ExternalIcon className="size-2.5" />
            تقرير JSON
          </a>
        </div>
      </div>

      <div className="px-3 py-2">
        {analysis.fingerprint && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="chip !border-acid/25 !py-0.5 !text-[9px] !text-acid">
              <SparkIcon className="size-2.5" />
              {analysis.fingerprint.protocol}
            </span>
            <span className="chip !py-0.5 !text-[8.5px]">
              ثقة {Math.round(analysis.fingerprint.confidence * 100)}%
            </span>
            {analysis.fingerprint.encryption.length > 0 && (
              <span className="chip !border-amber-300/25 !py-0.5 !text-[8.5px] !text-amber-200">
                تشفير: {analysis.fingerprint.encryption.join(", ")}
              </span>
            )}
            {analysis.fingerprint.drm.length > 0 && (
              <span className="chip !border-red-400/25 !py-0.5 !text-[8.5px] !text-red-200">
                DRM: {analysis.fingerprint.drm.join(", ")}
              </span>
            )}
            {analysis.security && (
              <span className="chip !py-0.5 !text-[8.5px]">
                <ShieldIcon className="size-2.5" />
                أمان {analysis.security.grade} ({analysis.security.score})
              </span>
            )}
            {analysis.drmInfo && analysis.drmInfo.systems.length > 0 && (
              <span className="chip !py-0.5 !text-[8.5px]">
                <KeyIcon className="size-2.5" />
                {analysis.drmInfo.systems.join(", ")}
              </span>
            )}
            {analysis.media?.format && (
              <span className="chip !py-0.5 !text-[8.5px]">
                {analysis.media.format.split(",")[0]} · {analysis.media.durationSec ?? "?"}s
              </span>
            )}
            {analysis.source && (
              <span className="chip !py-0.5 !text-[8.5px]">
                كود: {analysis.source.files} ملف
              </span>
            )}
            <span className="chip !py-0.5 !text-[8.5px] !border-acid/20 !text-acid/80">
              ✓ {confirmed}
            </span>
            {potential > 0 && (
              <span className="chip !py-0.5 !text-[8.5px] !border-amber-300/20 !text-amber-200/90">
                محتمل {potential}
              </span>
            )}
          </div>
        )}

        {analysis.retest && (
          <p className="mt-1.5 rounded border border-white/8 bg-black/25 px-2 py-1 text-[9.5px] text-white/45">
            إعادة اختبار #{analysis.retest.previousRunId}: تم إصلاح{" "}
            <span className="text-acid">{analysis.retest.resolved.length}</span> · ما زالت قائمة{" "}
            <span className="text-amber-200">{analysis.retest.stillOpen.length}</span>
          </p>
        )}

        <div className="mt-2 flex flex-wrap gap-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-2 py-1 text-[9.5px] font-semibold transition ${
                tab === item.id
                  ? "bg-acid/15 text-acid"
                  : "text-white/40 hover:bg-white/5 hover:text-white/70"
              }`}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>

        <div className="mt-1.5">
          {tab === "streams" && (
            <ul className="space-y-1">
              {analysis.streams.length === 0 && (
                <li className="text-[10px] text-white/30">لا توجد مصادر مكتشفة.</li>
              )}
              {analysis.streams.slice(0, 10).map((stream) => (
                <li
                  key={stream.url}
                  className="rounded border border-white/8 bg-black/30 px-2 py-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="rounded border border-white/12 bg-white/5 px-1 py-0.5 text-[8px] font-bold text-white/65">
                      {stream.kind.toUpperCase()}
                    </span>
                    {stream.resolution && (
                      <span className="chip !py-0 !text-[8px]">{stream.resolution}</span>
                    )}
                    <span
                      className={`chip !py-0 !text-[8px] ${
                        stream.accessible
                          ? "!border-acid/25 !text-acid"
                          : stream.accessible === false
                            ? "!border-red-400/25 !text-red-200"
                            : ""
                      }`}
                    >
                      {stream.accessible === null
                        ? "غير مفحوص"
                        : stream.accessible
                          ? "متاح"
                          : "غير متاح"}
                    </span>
                    {stream.drm.length > 0 && (
                      <span className="chip !border-amber-300/25 !py-0 !text-[8px] !text-amber-200">
                        {stream.drm.join(", ")}
                      </span>
                    )}
                  </div>
                  <p className="mono mt-0.5 break-all text-[8.5px] leading-relaxed text-white/40">
                    {stream.url}
                  </p>
                  {stream.fromFrame && (
                    <p className="mono truncate text-[8px] text-white/25">
                      إطار: {stream.fromFrame}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {tab === "findings" && (
            <ul className="space-y-1">
              {analysis.findings.length === 0 && (
                <li className="text-[10px] text-white/30">لا توجد ملاحظات أمنية.</li>
              )}
              {findings.map((finding) => (
                <li
                  key={finding.id}
                  className="rounded border border-white/8 bg-black/25 px-2 py-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      className={`rounded border px-1 py-0.5 text-[8px] font-bold ${
                        SEVERITY[finding.severity] ?? SEVERITY.info
                      }`}
                    >
                      {finding.severity}
                    </span>
                    <span className="text-[10.5px] font-semibold text-white/80">
                      {finding.title}
                    </span>
                    <span className="chip !py-0 !text-[7.5px]">{finding.category}</span>
                    <span className="chip !py-0 !text-[7.5px]">
                      {finding.confidence === "confirmed"
                        ? "مؤكد"
                        : finding.confidence === "potential"
                          ? "محتمل"
                          : "غير محسوم"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[9.5px] leading-relaxed text-white/45">
                    {finding.detail}
                  </p>
                  {finding.evidence && (
                    <p className="mono mt-0.5 max-h-16 overflow-auto whitespace-pre-wrap break-all rounded bg-black/40 px-1.5 py-1 text-[8px] text-white/35">
                      {finding.evidence}
                    </p>
                  )}
                  {finding.remediation && (
                    <p className="mt-0.5 text-[9px] text-acid/65">الحل: {finding.remediation}</p>
                  )}
                </li>
              ))}
              {analysis.findings.length > 6 && (
                <li>
                  <button
                    type="button"
                    onClick={() => setShowAllFindings((value) => !value)}
                    className="text-[9px] font-semibold text-acid/80 hover:text-acid"
                  >
                    {showAllFindings
                      ? "إظهار أقل"
                      : `إظهار كل النتائج (${analysis.findings.length})`}
                  </button>
                </li>
              )}
            </ul>
          )}

          {tab === "modules" && (
            <ul className="space-y-1">
              {analysis.modules.map((module) => (
                <li
                  key={`${module.id}-${module.durationMs}`}
                  className="flex items-start justify-between gap-2 rounded border border-white/8 bg-black/25 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-white/75">
                      {MODULE_AR[module.id] ?? module.name}
                    </p>
                    <p className="text-[9px] leading-relaxed text-white/35">{module.detail}</p>
                  </div>
                  <span className={`shrink-0 text-[8.5px] font-bold ${MODULE_STATUS[module.status] ?? "text-white/40"}`}>
                    {module.status === "pass"
                      ? "ناجح"
                      : module.status === "warn"
                        ? "تحذير"
                        : module.status === "fail"
                          ? "فشل"
                          : "متخطى"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {tab === "checks" && (
            <ul className="space-y-1">
              {analysis.checks.map((check) => (
                <li
                  key={`${check.name}-${check.detail}`}
                  className="flex items-start justify-between gap-2 rounded border border-white/8 bg-black/25 px-2 py-1"
                >
                  <div className="min-w-0">
                    <p className="text-[9.5px] font-semibold text-white/70">{check.name}</p>
                    <p className="text-[8.5px] leading-relaxed text-white/35">{check.detail}</p>
                  </div>
                  {check.status === "pass" ? (
                    <CheckIcon className="mt-0.5 size-3 shrink-0 text-acid" />
                  ) : check.status === "warn" ? (
                    <AlertIcon className="mt-0.5 size-3 shrink-0 text-amber-300" />
                  ) : check.status === "fail" ? (
                    <AlertIcon className="mt-0.5 size-3 shrink-0 text-red-300" />
                  ) : (
                    <WaveformIcon className="mt-0.5 size-3 shrink-0 text-white/25" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {Object.keys(analysis.inventory).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1 border-t border-white/5 pt-1.5">
            {Object.entries(analysis.inventory)
              .filter(([, value]) => value > 0)
              .map(([key, value]) => (
                <span key={key} className="chip !py-0 !text-[8px]">
                  {key === "scripts"
                    ? "سكربتات"
                    : key === "styles"
                      ? "CSS"
                      : key === "images"
                        ? "صور"
                        : key === "apis"
                          ? "API"
                          : key === "websockets"
                            ? "WS"
                            : key === "fonts"
                              ? "خطوط"
                              : "أخرى"}
                  : {value}
                </span>
              ))}
          </div>
        )}

        <a
          href="/advanced/assessment"
          className="mt-1.5 inline-block text-[9px] text-white/30 hover:text-white/60"
        >
          فتح مساحة التقييم الكاملة ←
        </a>
      </div>
    </div>
  );
}
