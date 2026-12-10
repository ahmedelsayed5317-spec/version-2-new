import "server-only";

import type { AnalysisFinding, AnalysisSummary } from "@/db/schema";
import { analyzeManifest, fetchManifest } from "@/lib/server/manifest";
import { sourceHeaders } from "@/lib/server/source";

export type DrmDiagnostics = {
  url: string;
  manifestKind: "hls" | "dash" | null;
  systems: string[];
  encryption: string | null;
  keyUris: string[];
  licenseUrls: string[];
  keyIds: string[];
  live: boolean;
  durationSec: number | null;
  variants: {
    url: string;
    resolution: string | null;
    bandwidth: number | null;
    codecs: string | null;
  }[];
  licenseChecks: {
    url: string;
    reachable: boolean;
    status: number | null;
    tls: boolean;
    methods: string | null;
    note: string;
  }[];
  findings: AnalysisFinding[];
  summary: AnalysisSummary[];
  notes: string[];
};

const UUID_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function decodePssh(body: string) {
  const keyIds = new Set<string>();
  for (const match of body.matchAll(/systemID="([^"]+)"/gi)) {
    if (match[1]) keyIds.add(match[1]);
  }
  for (const match of body.matchAll(/default_KID="([^"]+)"/gi)) {
    if (match[1]) keyIds.add(match[1].replace(/-/g, "").toLowerCase());
  }
  for (const match of body.matchAll(/cenc:default_KID="([^"]+)"/gi)) {
    if (match[1]) keyIds.add(match[1]);
  }
  return [...keyIds];
}

async function checkLicenseEndpoint(
  url: string,
  headers: Record<string, string>,
): Promise<DrmDiagnostics["licenseChecks"][number]> {
  const tls = /^https:/i.test(url);
  try {
    // Reachability only: we never send a challenge or request keys.
    const response = await fetch(url, {
      method: "OPTIONS",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    return {
      url,
      reachable: response.status < 500,
      status: response.status,
      tls,
      methods: response.headers.get("allow"),
      note:
        response.status < 500
          ? "السيرفر يستجيب — الترخيص الفعلي يحتاج حسابك المسجّل لدى مزوّد DRM."
          : "السيرفر رجّع خطأ 5xx.",
    };
  } catch (error) {
    return {
      url,
      reachable: false,
      status: null,
      tls,
      methods: null,
      note: error instanceof Error ? error.message : "تعذّر الوصول",
    };
  }
}

/**
 * Authorized DRM diagnostics: identify protection metadata, key IDs and license
 * endpoints. It never extracts or brute-forces content keys.
 */
export async function diagnoseDrm(options: {
  url: string;
  secret?: string | null;
  licenseEndpoint?: string | null;
}): Promise<DrmDiagnostics> {
  const headers = sourceHeaders(options.secret, options.url);
  const findings: AnalysisFinding[] = [];
  const notes: string[] = [];

  const response = await fetch(options.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw new Error(`تعذّر تحميل المانيفست — HTTP ${response.status}`);
  }

  const body = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  const finalUrl = response.url || options.url;
  const isDash =
    /\.mpd(\?|#|$)/i.test(finalUrl) || contentType.includes("dash+xml") || body.includes("<MPD");

  const analysis = analyzeManifest(body, finalUrl);
  const systems = new Set<string>(analysis?.drm ?? []);
  const keyIds = new Set<string>(decodePssh(body));

  for (const match of body.matchAll(UUID_PATTERN)) {
    if (/edef8ba9|9a04f079|94ce86fb|1077efec/i.test(match[0])) keyIds.add(match[0]);
  }

  const licenseUrls = new Set<string>(analysis?.licenseUrls ?? []);
  for (const match of body.matchAll(/https?:\/\/[^\s"'<>]+(?:license|widevine|playready|fairplay|keydelivery)[^\s"'<>]*/gi)) {
    licenseUrls.add(match[0]);
  }

  const hlsKeyUris = analysis?.keyUris ?? [];
  if (/SAMPLE-AES|skd:\/\//i.test(body)) systems.add("FairPlay / Sample-AES");
  if (hlsKeyUris.length > 0 && systems.size === 0) {
    systems.add("AES-128 (مفتاح عادي)");
  }

  if (systems.size === 0) {
    findings.push({
      id: "no-drm",
      title: "لا توجد حماية DRM ظاهرة",
      severity: "info",
      category: "drm",
      detail: "المانيفست مفيهوش ContentProtection أو مفاتيح SAMPLE-AES — قد يكون مشفّرًا بمفتاح AES عادي أو غير مشفّر.",
      evidence: analysis?.encryption ? `طريقة المفتاح: ${analysis.encryption}` : undefined,
    });
  } else {
    findings.push({
      id: "drm-systems",
      title: `أنظمة DRM: ${[...systems].join(", ")}`,
      severity: "info",
      category: "drm",
      detail: "تم التعرف على أنظمة الحماية من المانيفست. التشغيل يحتاج ترخيص مشروع من مالك المحتوى.",
      evidence: keyIds.size > 0 ? `Key IDs: ${[...keyIds].slice(0, 4).join(", ")}` : undefined,
    });
  }

  const licenseChecks: DrmDiagnostics["licenseChecks"] = [];
  const candidateLicenses = [
    options.licenseEndpoint?.trim() || null,
    ...licenseUrls,
    ...(hlsKeyUris.length > 0 && !/^skd:/i.test(hlsKeyUris[0]) ? [hlsKeyUris[0]] : []),
  ].filter((value): value is string => Boolean(value));

  for (const license of [...new Set(candidateLicenses)].slice(0, 3)) {
    const check = await checkLicenseEndpoint(license, headers);
    licenseChecks.push(check);
    findings.push({
      id: `license-${licenseChecks.length}`,
      title: check.reachable
        ? "سيرفر الترخيص/المفتاح يستجيب"
        : "سيرفر الترخيص/المفتاح غير متاح",
      severity: check.reachable ? (check.tls ? "low" : "medium") : "medium",
      category: "license",
      detail: check.note,
      evidence: `${license} → ${check.status ?? "لا استجابة"}`,
      remediation: check.tls
        ? "تحقق من أن سيرفر الترخيص يرفض الطلبات بدون جلسة مصادقة صحيحة (401/403)."
        : "استخدم HTTPS لسيرفر الترخيص.",
    });
  }

  if (analysis?.encryption && /^AES-128$/i.test(analysis.encryption) && hlsKeyUris.length > 0) {
    findings.push({
      id: "clear-key-exposed",
      title: "مفتاح HLS متاح عبر رابط",
      severity: "medium",
      category: "drm",
      detail: "المفتاح يُقدّم من نفس الدومين بدون مصادقة ظاهرة. ده يقلل حماية المحتوى.",
      evidence: hlsKeyUris[0],
      remediation: "حمِّ نقطة المفتاح بالمصادقة/التوكن وحدّد صلاحيات المشاهدة.",
    });
  }

  if (!isDash && !analysis) {
    notes.push("الرابط مش مانيفست HLS/DASH صالح — تأكد إنه ملف m3u8 أو mpd.");
  }

  const summary: AnalysisSummary[] = [
    { label: "النوع", value: isDash ? "DASH" : "HLS" },
    { label: "أنظمة الحماية", value: systems.size || "بدون" },
    { label: "Key IDs", value: keyIds.size },
    { label: "سيرفرات ترخيص", value: licenseChecks.length },
    { label: "مسارات الجودة", value: analysis?.variants.length ?? 0 },
  ];

  notes.push(
    "الفحص ده تعريف/تشخيص فقط: مش بيطلب مفاتيح محتوى ولا بيفك حماية طرف ثالث. استخدم محتوى اختباري ومفاتيح تجريبية تخص شركتك.",
  );

  return {
    url: finalUrl,
    manifestKind: isDash ? "dash" : "hls",
    systems: [...systems],
    encryption: analysis?.encryption ?? null,
    keyUris: analysis?.keyUris ?? [],
    licenseUrls: [...licenseUrls].slice(0, 6),
    keyIds: [...keyIds].slice(0, 8),
    live: analysis?.live ?? false,
    durationSec: analysis?.durationSec ?? null,
    variants: analysis?.variants ?? [],
    licenseChecks,
    findings,
    summary,
    notes,
  };
}

/** Re-exported helper so the API can analyse manifests without a full run. */
export async function inspectManifest(url: string, secret?: string | null) {
  const headers = sourceHeaders(secret, url);
  return fetchManifest(url, headers);
}
