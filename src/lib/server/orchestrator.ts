import "server-only";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { AnalysisFinding, AnalysisSummary } from "@/db/schema";
import type { ReconResult } from "@/lib/server/analysis-types";
import type { CheckStatus, DeepManifest } from "@/lib/server/manifest-deep";
import { analyzeDeep } from "@/lib/server/manifest-deep";
import type { Diagnosis } from "@/lib/server/diagnostics";
import { classifyError, classifyResponse, diagnoseDrmErrors } from "@/lib/server/diagnostics";
import type { ProtocolFingerprint } from "@/lib/server/fingerprint";
import { fingerprintUrl } from "@/lib/server/fingerprint";
import { probeMedia } from "@/lib/server/media";
import { runBrowserRecon } from "@/lib/server/recon";
import { assessSecurity, type SecurityResult } from "@/lib/server/security";
import { scanFrontendSources, type SourceScanResult } from "@/lib/server/source-scan";
import { sourceHeaders } from "@/lib/server/source";
import { diagnoseDrm, type DrmDiagnostics } from "@/lib/server/drm";

export type ModuleId =
  | "fingerprint"
  | "manifest"
  | "browser"
  | "drm"
  | "security"
  | "media"
  | "source";

export type ModuleRun = {
  id: ModuleId;
  name: string;
  status: "pass" | "warn" | "fail" | "skipped";
  attempts: number;
  durationMs: number;
  detail: string;
  diagnosis: Diagnosis | null;
};

export type AssessmentResult = {
  target: string;
  finalUrl: string;
  fingerprint: ProtocolFingerprint;
  plan: ModuleId[];
  modules: ModuleRun[];
  findings: AnalysisFinding[];
  checks: { id: string; name: string; status: CheckStatus; detail: string; evidence?: string }[];
  summary: AnalysisSummary[];
  tables: { title: string; columns: string[]; rows: string[][] }[];
  remediation: { title: string; severity: string; component: string; rootCause: string; remediation: string }[];
  partial: boolean;
  notes: string[];
  evidence: {
    streams: { url: string; kind: string; resolution: string | null; drm: string[]; accessible: boolean | null; fromFrame?: string | null }[];
    manifest: DeepManifest | null;
    drm: DrmDiagnostics | null;
    security: SecurityResult | null;
    recon: ReconResult | null;
    sources: SourceScanResult | null;
    media: Awaited<ReturnType<typeof probeMedia>> | null;
  };
  startedAt: string;
  finishedAt: string;
  durationMs: number;
};

const SEVERITY_WEIGHT: Record<AnalysisFinding["severity"], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

const MODULE_LABEL: Record<ModuleId, string> = {
  fingerprint: "بصمة البروتوكول",
  manifest: "تحليل المانيفست العميق",
  browser: "الاستطلاع داخل المتصفح",
  drm: "تشخيص DRM والتشفير",
  security: "تقييم الأمان",
  media: "تحليل الوسائط",
  source: "فحص كود الواجهة",
};

function retry<T>(
  fn: () => Promise<T>,
  options: { attempts: number; timeoutMs?: number },
): Promise<{ value: T | null; error: unknown; attempts: number; ms: number }> {
  const startedAt = Date.now();
  let attempt = 0;
  return (async () => {
    let lastError: unknown = null;
    while (attempt < options.attempts) {
      attempt += 1;
      try {
        const value = await fn();
        return { value, error: null, attempts: attempt, ms: Date.now() - startedAt };
      } catch (error) {
        lastError = error;
        const diagnosis = classifyError(error);
        if (!diagnosis.retryable) break;
        if (attempt < options.attempts) {
          await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
        }
      }
    }
    return { value: null, error: lastError, attempts: attempt, ms: Date.now() - startedAt };
  })();
}

function dedupeFindings(findings: AnalysisFinding[]) {
  const byKey = new Map<string, AnalysisFinding>();
  for (const finding of findings) {
    const key = `${finding.category}:${finding.title}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, finding);
      continue;
    }
    // Merge: keep the more severe and richer evidence.
    const stronger =
      SEVERITY_WEIGHT[finding.severity] < SEVERITY_WEIGHT[existing.severity] ? finding : existing;
    byKey.set(key, {
      ...stronger,
      evidence: [existing.evidence, finding.evidence].filter(Boolean).join("\n").slice(0, 1500) || undefined,
      confidence: existing.confidence === "confirmed" || finding.confidence === "confirmed" ? "confirmed" : stronger.confidence,
    });
  }
  return [...byKey.values()].sort(
    (a, b) => SEVERITY_WEIGHT[a.severity] - SEVERITY_WEIGHT[b.severity],
  );
}

function remediationFrom(findings: AnalysisFinding[]) {
  return findings
    .filter((finding) => finding.remediation)
    .map((finding) => ({
      title: finding.title,
      severity: finding.severity,
      component: finding.category,
      rootCause: finding.detail,
      remediation: finding.remediation as string,
    }))
    .slice(0, 40);
}

export async function runAssessment(options: {
  url: string;
  secret?: string | null;
  waitMs?: number;
  licenseEndpoint?: string | null;
  verifySegments?: boolean;
  modules?: ModuleId[];
}): Promise<AssessmentResult> {
  const startedAt = new Date();
  const modules: ModuleRun[] = [];
  const notes: string[] = [];
  const checks: AssessmentResult["checks"] = [];
  const findings: AnalysisFinding[] = [];
  let partial = false;

  // 1) Fingerprint first: this decides the plan (never the file extension alone).
  const fingerprintStart = Date.now();
  const fpRun = await retry(
    () => fingerprintUrl(options.url, sourceHeaders(options.secret, options.url)),
    { attempts: 2 },
  );
  const fingerprint: ProtocolFingerprint =
    fpRun.value ?? {
      category: "unknown",
      protocol: "غير قابل للوصول",
      container: null,
      transport: "unknown",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0,
      evidence: [],
      contentType: null,
    };

  const fpDiagnosis = fpRun.error ? classifyError(fpRun.error) : null;
  modules.push({
    id: "fingerprint",
    name: MODULE_LABEL.fingerprint,
    status: fpRun.error ? "fail" : fpRun.value && fpRun.value.confidence >= 0.5 ? "pass" : "warn",
    attempts: fpRun.attempts,
    durationMs: Date.now() - fingerprintStart,
    detail: `${fingerprint.protocol} · ثقة ${Math.round(fingerprint.confidence * 100)}% · ${fingerprint.transport}`,
    diagnosis: fpDiagnosis,
  });
  if (fpDiagnosis) findings.push(diagnosisFinding(fpDiagnosis));
  checks.push({
    id: "fingerprint",
    name: "بصمة البروتوكول والحاوية",
    status: fingerprint.confidence >= 0.7 ? "pass" : fingerprint.confidence > 0 ? "warn" : "fail",
    detail: `${fingerprint.protocol} · ${fingerprint.container ?? "بدون حاوية"} · ${fingerprint.codecs.join(", ") || "كوديك غير معلن"}`,
    evidence: fingerprint.evidence.join(" · "),
  });

  const isManifest = fingerprint.isManifest;
  const plan: ModuleId[] = [];
  if (isManifest) {
    plan.push("manifest", "drm");
    if (fingerprint.category.includes("hls") || fingerprint.category === "dash") plan.push("media");
  } else if (fingerprint.category === "page" || fingerprint.category === "unknown") {
    plan.push("browser", "security", "source");
  } else {
    plan.push("drm", "media");
  }
  if (options.modules && options.modules.length > 0) {
    for (const requested of options.modules) {
      if (!plan.includes(requested)) plan.push(requested);
    }
  }

  let manifest: DeepManifest | null = null;
  let recon: ReconResult | null = null;
  let drmResult: DrmDiagnostics | null = null;
  let securityResult: SecurityResult | null = null;
  let sourceResult: SourceScanResult | null = null;
  let mediaResult: Awaited<ReturnType<typeof probeMedia>> | null = null;
  const streams: AssessmentResult["evidence"]["streams"] = [];

  for (const moduleId of plan) {
    const label = MODULE_LABEL[moduleId];
    const moduleStart = Date.now();
    const context = (detail: string, status: ModuleRun["status"] = "pass", diagnosis: Diagnosis | null = null) => {
      modules.push({
        id: moduleId,
        name: label,
        status,
        attempts: 1,
        durationMs: Date.now() - moduleStart,
        detail,
        diagnosis,
      });
    };

    try {
      if (moduleId === "manifest") {
        const outcome = await retry(
          () => analyzeDeep(options.url, options.secret, options.verifySegments !== false),
          { attempts: 2 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          findings.push(diagnosisFinding(diagnosis));
          partial = true;
          continue;
        }
        manifest = outcome.value;
        checks.push(...manifest.checks);
        const failures = manifest.checks.filter((check) => check.status === "fail").length;
        context(
          `${manifest.kind.toUpperCase()} · ${manifest.variants.length} مسار · ${manifest.segments.length} مقطع · ${manifest.encryption.join(", ") || "بدون تشفير"}`,
          failures > 0 ? "warn" : "pass",
        );
        if (manifest.drm.length > 0) {
          findings.push({
            id: "assessment-drm",
            title: `محتوى محمي: ${manifest.drm.join(", ")}`,
            severity: "low",
            category: "drm",
            detail: "المانيفست يعلن حماية DRM — التشغيل يحتاج ترخيصًا مشروعًا.",
            evidence: manifest.keyUris.slice(0, 2).join("\n") || undefined,
            remediation: "تحقق من تفويض الترخيص على محتوى اختباري مملوك.",
            confidence: "confirmed",
          });
        }
        if (manifest.segmentChecks.some((check) => !check.status || check.status >= 400)) {
          findings.push({
            id: "segment-unreachable",
            title: "مقاطع غير متاحة",
            severity: "medium",
            category: "stream-integrity",
            detail: "بعض المقاطع لم تُرجع استجابة صالحة أثناء التحقق.",
            evidence: manifest.segmentChecks
              .filter((check) => !check.status || check.status >= 400)
              .map((check) => `${check.url} → ${check.status ?? "فشل"}`)
              .join("\n")
              .slice(0, 600),
            remediation: "راجع صلاحية المقاطع أو توقيع الروابط.",
            confidence: "confirmed",
          });
        }
        if (manifest.encryption.length > 0 && manifest.kind === "hls" && manifest.keyUris.length > 0) {
          findings.push({
            id: "key-endpoint-public",
            title: "نقطة مفتاح HLS متاحة",
            severity: "medium",
            category: "drm",
            detail: "مفتاح AES-128 يُقدَّم من رابط؛ تحقق من حماية النقطة بالمصادقة.",
            evidence: manifest.keyUris[0],
            remediation: "حمِّ نقطة المفتاح بالتوثيق وحدود معدل الطلبات.",
            confidence: "potential",
          });
        }
      }

      if (moduleId === "browser") {
        const outcome = await retry(
          () => runBrowserRecon({ url: options.url, secret: options.secret, waitMs: options.waitMs ?? 7000 }),
          { attempts: 2 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          findings.push(diagnosisFinding(diagnosis));
          partial = true;
          continue;
        }
        recon = outcome.value;
        findings.push(...recon.findings);
        checks.push(
          ...recon.tables.map((table, index) => ({
            id: `recon-table-${index}`,
            name: table.title,
            status: "info" as CheckStatus,
            detail: `${table.rows.length} صف`,
          })),
        );
        streams.push(
          ...recon.streams.map((stream) => ({
            url: stream.url,
            kind: stream.kind,
            resolution: stream.resolution,
            drm: stream.drm,
            accessible: stream.accessible,
            fromFrame: stream.fromFrame ?? null,
          })),
        );
        context(
          `${recon.streams.length} مسار · ${recon.network.length} طلب · ${recon.eme?.systems.filter((system) => system.supported).length ?? 0} نظام EME`,
          recon.engine === "playwright-chromium" ? "pass" : "warn",
        );

        // Feed the discovered media into the deeper modules.
        const best = recon.streams.find((stream) => stream.kind === "hls" && stream.accessible !== false)
          ?? recon.streams.find((stream) => stream.kind === "dash")
          ?? recon.streams[0];
        if (best && !manifest) {
          const manifestOutcome = await retry(() => analyzeDeep(best.url, options.secret, true), { attempts: 1 });
          if (manifestOutcome.value) {
            manifest = manifestOutcome.value;
            checks.push(...manifest.checks);
            modules.push({
              id: "manifest",
              name: MODULE_LABEL.manifest,
              status: manifest.checks.some((check) => check.status === "fail") ? "warn" : "pass",
              attempts: 1,
              durationMs: 0,
              detail: `من المسار المكتشف: ${manifest.kind.toUpperCase()} · ${manifest.variants.length} مسار`,
              diagnosis: null,
            });
          }
        }
      }

      if (moduleId === "drm") {
        const target = isManifest
          ? options.url
          : streams.find((stream) => stream.kind === "hls" || stream.kind === "dash")?.url ?? options.url;
        const outcome = await retry(
          () => diagnoseDrm({ url: target, secret: options.secret, licenseEndpoint: options.licenseEndpoint }),
          { attempts: 1 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          partial = true;
          continue;
        }
        drmResult = outcome.value;
        findings.push(...drmResult.findings);
        checks.push({
          id: "drm-summary",
          name: "حماية المحتوى",
          status: drmResult.systems.length > 0 ? "info" : "pass",
          detail: `${drmResult.systems.join(", ") || "بدون DRM"} · ${drmResult.keyIds.length} Key ID · ${drmResult.licenseChecks.length} سيرفر ترخيص`,
        });
        if (drmResult.licenseChecks.length > 0) {
          checks.push({
            id: "license-reachability",
            name: "سيرفر الترخيص",
            status: drmResult.licenseChecks.every((check) => check.reachable) ? "pass" : "warn",
            detail: drmResult.licenseChecks
              .map((check) => `${check.url.split("?")[0]} → ${check.status ?? "لا استجابة"}`)
              .join(" · "),
          });
        }
        context(
          `${drmResult.systems.join(", ") || "بدون DRM"} · ${drmResult.variants.length} مسار جودة`,
          "pass",
        );
      }

      if (moduleId === "security") {
        const outcome = await retry(
          () => assessSecurity({
            url: options.url,
            secret: options.secret,
            recon,
            licenseEndpoints: options.licenseEndpoint
              ? [options.licenseEndpoint, ...(drmResult?.licenseUrls ?? [])]
              : drmResult?.licenseUrls ?? [],
          }),
          { attempts: 1 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          findings.push(diagnosisFinding(diagnosis));
          partial = true;
          continue;
        }
        securityResult = outcome.value;
        findings.push(...securityResult.findings);
        checks.push({
          id: "security-grade",
          name: "تقييم الأمان",
          status: securityResult.score >= 75 ? "pass" : securityResult.score >= 50 ? "warn" : "fail",
          detail: `الدرجة ${securityResult.grade} (${securityResult.score}) · ${securityResult.findings.length} ملاحظة`,
        });
        context(
          `الدرجة ${securityResult.grade} · ${securityResult.findings.length} ملاحظة · ${securityResult.endpointChecks.length} مسار مفحوص`,
          securityResult.score >= 60 ? "pass" : "warn",
        );
      }

      if (moduleId === "media") {
        const target = isManifest
          ? options.url
          : streams.find((stream) => stream.kind === "hls")?.url
            ?? streams.find((stream) => stream.kind === "file")?.url
            ?? options.url;
        const outcome = await retry(
          () => probeMedia({ url: target, headers: sourceHeaders(options.secret, target) }),
          { attempts: 2 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          partial = true;
          continue;
        }
        mediaResult = outcome.value;
        const video = mediaResult.streams.find((stream) => stream.type === "video");
        checks.push({
          id: "media-probe",
          name: "تحليل تقني للوسائط",
          status: mediaResult.validateOnly.valid ? "pass" : "fail",
          detail: video
            ? `${video.codec} ${video.width}x${video.height} · ${mediaResult.format ?? "صيغة غير معروفة"} · ${mediaResult.durationSec ?? "?"}s`
            : `بدون مسار فيديو · ${mediaResult.validateOnly.error ?? "صيغة غير معروفة"}`,
        });
        if (!mediaResult.validateOnly.valid) {
          findings.push({
            id: "media-invalid",
            title: "تعذّر التحقق من الوسائط",
            severity: "medium",
            category: "media",
            detail: mediaResult.validateOnly.error ?? "ffprobe لم يتمكن من قراءة المصدر",
            remediation: "راجع صيغة المصدر أو حالة التشفير.",
            confidence: "confirmed",
          });
        }
        context(
          mediaResult.validateOnly.valid
            ? `${mediaResult.format ?? "—"} · ${mediaResult.streams.length} مسار`
            : "تعذّر قراءة الوسائط",
          mediaResult.validateOnly.valid ? "pass" : "fail",
        );
      }

      if (moduleId === "source") {
        const scripts = recon?.inventory.scripts ?? [];
        const outcome = await retry(() => scanFrontendSources(options.url, scripts, options.secret), {
          attempts: 1,
        });
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          partial = true;
          continue;
        }
        sourceResult = outcome.value;
        findings.push(...sourceResult.findings);
        checks.push({
          id: "source-scan",
          name: "فحص كود الواجهة",
          status: sourceResult.findings.length > 0 ? "warn" : "pass",
          detail: `${sourceResult.files.length} ملف · ${sourceResult.findings.length} نمطًا`,
          evidence: sourceResult.files.map((file) => file.url).slice(0, 4).join("\n"),
        });
        context(
          `${sourceResult.files.length} ملف · ${sourceResult.findings.length} نمط خطر`,
          "pass",
        );
      }
    } catch (error) {
      const diagnosis = classifyError(error);
      context(diagnosis.title, "fail", diagnosis);
      findings.push(diagnosisFinding(diagnosis));
      partial = true;
    }
  }

  // DRM/player runtime errors from the browser module enrich the DRM picture.
  if (recon) {
    for (const diagnosis of diagnoseDrmErrors([...(recon.playbackErrors ?? []), ...recon.consoleErrors])) {
      findings.push({
        id: `drm-runtime-${findings.length}`,
        title: diagnosis.title,
        severity: diagnosis.severity,
        category: "drm",
        detail: diagnosis.detail,
        evidence: diagnosis.evidence,
        remediation: diagnosis.recovery,
        confidence: "potential",
      });
    }
  }

  if (fingerprint.isManifest && streams.length === 0) {
    streams.push({
      url: fingerprint.evidence[0]?.startsWith("http") ? fingerprint.evidence[0] : options.url,
      kind: fingerprint.category === "dash" ? "dash" : "hls",
      resolution: manifest?.variants[0]?.resolution ?? null,
      drm: fingerprint.drm,
      accessible: true,
      fromFrame: null,
    });
  }

  const correlated = dedupeFindings(findings);
  const summary: AnalysisSummary[] = [
    { label: "الصيغة", value: fingerprint.protocol },
    { label: "المسارات", value: streams.length },
    { label: "أنظمة DRM", value: fingerprint.drm.length || drmResult?.systems.length || 0 },
    { label: "الملاحظات", value: correlated.length },
    { label: "وحدات نُفّذت", value: modules.filter((module) => module.status !== "skipped").length },
  ];

  const tables: AssessmentResult["tables"] = [
    {
      title: "حالة الوحدات",
      columns: ["الوحدة", "الحالة", "المدة", "التفصيل"],
      rows: modules.map((module) => [
        module.name,
        module.status === "pass" ? "ناجح" : module.status === "warn" ? "تحذير" : module.status === "fail" ? "فشل" : "متخطى",
        `${module.durationMs}ms`,
        module.detail,
      ]),
    },
    {
      title: "المصادر المكتشفة",
      columns: ["النوع", "الدقة", "DRM", "الوصول", "الإطار", "الرابط"],
      rows: streams.slice(0, 20).map((stream) => [
        stream.kind.toUpperCase(),
        stream.resolution ?? "—",
        stream.drm.join(", ") || "—",
        stream.accessible === null ? "غير مفحوص" : stream.accessible ? "متاح" : "غير متاح",
        stream.fromFrame ?? "—",
        stream.url,
      ]),
    },
  ];

  if (manifest) {
    tables.push({
      title: "فحوصات المانيفست",
      columns: ["الفحص", "الحالة", "التفصيل"],
      rows: manifest.checks.map((check) => [
        check.name,
        check.status === "pass" ? "ناجح" : check.status === "warn" ? "تحذير" : check.status === "fail" ? "فشل" : "معلومة",
        check.detail,
      ]),
    });
  }

  const confirmed = correlated.filter((finding) => finding.confidence === "confirmed").length;
  const potential = correlated.filter((finding) => finding.confidence === "potential").length;

  notes.push(`تم تنسيق ${modules.length} وحدة; ${confirmed} نتيجة مؤكدة و${potential} محتملة.`);
  if (partial) notes.push("بعض الوحدات لم تكتمل — النتائج الجزئية محفوظة كما هي.");
  if (!isManifest) notes.push("تم اكتشاف المصادر من الصفحة نفسها: لم يتم طلب رابط وسائط مباشر.");

  const finishedAt = new Date();

  return {
    target: options.url,
    finalUrl: securityResult?.url ?? recon?.finalUrl ?? manifest?.url ?? options.url,
    fingerprint,
    plan,
    modules,
    findings: correlated,
    checks,
    summary,
    tables,
    remediation: remediationFrom(correlated),
    partial,
    notes,
    evidence: { streams, manifest, drm: drmResult, security: securityResult, recon, sources: sourceResult, media: mediaResult },
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
  };
}

function diagnosisFinding(diagnosis: Diagnosis): AnalysisFinding {
  return {
    id: `diagnosis-${diagnosis.kind}`,
    title: diagnosis.title,
    severity: diagnosis.severity,
    category: "diagnostics",
    detail: diagnosis.detail,
    evidence: diagnosis.evidence,
    remediation: diagnosis.recovery,
    confidence: "confirmed",
  };
}

/** Small helper used by the health endpoint: writable temp dir check. */
export function workspaceWritable() {
  try {
    const probe = path.join(os.tmpdir(), `basma-health-${Date.now()}.tmp`);
    fs.writeFileSync(probe, "ok");
    fs.rmSync(probe, { force: true });
    return true;
  } catch {
    return false;
  }
}
