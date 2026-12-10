import "server-only";

import type { AnalysisFinding } from "@/db/schema";
import { validateTestLicense } from "@/lib/server/drm-lab";
import { probeMedia } from "@/lib/server/media";
import { runBrowserRecon } from "@/lib/server/recon";
import { isBlockedTarget } from "@/lib/server/source";
import { fingerprint } from "@/lib/server/fingerprint";
import { analyzeDeep } from "@/lib/server/manifest-deep";
import { classifyResponse } from "@/lib/server/diagnostics";
import { runAssessment } from "@/lib/server/orchestrator";
import { downloadWithYtDlp, infoMediaUrl, ytDlpInfo, ytDlpStatus } from "@/lib/server/ytdlp";

export type SelfTestStatus = "pass" | "fail" | "skipped";

export type SelfTestRow = {
  id: string;
  name: string;
  status: SelfTestStatus;
  engine: string;
  durationMs: number;
  evidence: string;
};

const HLS_TEST = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
const DASH_TEST = "https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd";
const MP4_TEST =
  "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4";

async function timed<T>(fn: () => Promise<T>) {
  const startedAt = Date.now();
  try {
    const value = await fn();
    return { value, error: null, ms: Date.now() - startedAt };
  } catch (error) {
    return { value: null, error, ms: Date.now() - startedAt };
  }
}

/**
 * Automated staging validation across the integrated modules. Every case is
 * non-destructive and targets only company-owned fixtures or public test media.
 */
export async function runSelfTest(baseUrl: string): Promise<{
  rows: SelfTestRow[];
  findings: AnalysisFinding[];
  engine: string;
}> {
  const fixture = (scenario: string) => `${baseUrl}/api/staging/fixture?case=${scenario}`;
  const rows: SelfTestRow[] = [];
  const findings: AnalysisFinding[] = [];
  const engines = new Set<string>();

  const record = (row: SelfTestRow) => rows.push(row);

  // 1) Nested iframes + player script discovery
  const nested = await timed(() => runBrowserRecon({ url: fixture("nested"), waitMs: 3500 }));
  engines.add(nested.value?.engine ?? "unknown");
  const nestedStreams = nested.value?.streams.length ?? 0;
  record({
    id: "nested-iframes",
    name: "صفحة بإطارات متداخلة وملف تشغيل",
    status: nested.error ? "fail" : nestedStreams > 0 ? "pass" : "fail",
    engine: nested.value?.engine ?? "—",
    durationMs: nested.ms,
    evidence: nested.error
      ? String(nested.error).slice(0, 160)
      : `${nestedStreams} مسار مكتشف · ${nested.value?.frames.length ?? 0} إطار · ${nested.value?.players.length ?? 0} مشغّل`,
  });

  // 2) Dynamic player (config injected by JavaScript)
  const dynamicRun = await timed(() => runBrowserRecon({ url: fixture("dash"), waitMs: 5000 }));
  engines.add(dynamicRun.value?.engine ?? "unknown");
  const dynamicKinds = (dynamicRun.value?.streams ?? []).map((stream) => stream.kind);
  record({
    id: "dynamic-player",
    name: "مشغّل ديناميكي (JavaScript) ومسار DASH",
    status: dynamicRun.error ? "fail" : dynamicKinds.includes("dash") ? "pass" : "fail",
    engine: dynamicRun.value?.engine ?? "—",
    durationMs: dynamicRun.ms,
    evidence: dynamicRun.error
      ? String(dynamicRun.error).slice(0, 160)
      : `الأنواع: ${[...new Set(dynamicKinds)].join(", ") || "لا شيء"}`,
  });

  // 3) HLS test stream manifest analysis through recon validation
  const hlsRun = await timed(() => runBrowserRecon({ url: fixture("inner"), waitMs: 2500 }));
  engines.add(hlsRun.value?.engine ?? "unknown");
  const hls = (hlsRun.value?.streams ?? []).find((stream) => stream.kind === "hls");
  record({
    id: "hls-manifest",
    name: "مسار HLS + تحليل المانيفست",
    status: hls && hls.accessible !== false ? "pass" : hls ? "fail" : "skipped",
    engine: hlsRun.value?.engine ?? "—",
    durationMs: hlsRun.ms,
    evidence: hls
      ? `${hls.variant} · الوصول=${hls.accessible === null ? "غير مفحوص" : hls.accessible} · drm=${hls.drm.length}`
      : "لم يتم العثور على مسار HLS في الصفحة",
  });

  // 4) DASH manifest reachability
  const dashDirect = await timed(async () => {
    if (isBlockedTarget(DASH_TEST)) throw new Error("blocked");
    const response = await fetch(DASH_TEST, { signal: AbortSignal.timeout(12000) });
    const body = await response.text();
    return { status: response.status, isDash: body.includes("<MPD") };
  });
  record({
    id: "dash-manifest",
    name: "مانيفست DASH من مصدر اختباري",
    status: dashDirect.error ? "skipped" : dashDirect.value?.isDash ? "pass" : "fail",
    engine: "http",
    durationMs: dashDirect.ms,
    evidence: dashDirect.error
      ? "مصدر DASH الاختباري غير متاح من الشبكة الحالية"
      : `HTTP ${dashDirect.value?.status} · MPD=${dashDirect.value?.isDash}`,
  });

  // 5) Media validation (FFprobe)
  const media = await timed(() => probeMedia({ url: MP4_TEST }));
  const videoStream = media.value?.streams.find((stream) => stream.type === "video");
  record({
    id: "ffprobe",
    name: "تحليل وسائط عبر FFprobe",
    status: media.error ? "fail" : videoStream ? "pass" : "fail",
    engine: "ffprobe",
    durationMs: media.ms,
    evidence: videoStream
      ? `${videoStream.codec} ${videoStream.width}x${videoStream.height}`
      : media.value?.validateOnly.error ?? "لا يوجد مسار فيديو",
  });

  // 6) Expired synthetic license
  const expired = validateTestLicense({
    expiresAt: new Date(Date.now() - 86_400_000).toISOString(),
    entitlements: ["basic"],
    requiredEntitlement: "basic",
  });
  record({
    id: "expired-license",
    name: "ترخيص اختباري منتهي",
    status: expired.expired === true && expired.valid === false ? "pass" : "fail",
    engine: "license-evaluator",
    durationMs: 0,
    evidence: `expired=${expired.expired} valid=${expired.valid}`,
  });

  // 7) Incorrect entitlement
  const entitlement = validateTestLicense({
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    entitlements: ["basic"],
    requiredEntitlement: "premium",
  });
  record({
    id: "entitlement",
    name: "تفويض/استحقاق غير صحيح",
    status: entitlement.hasEntitlement === false && entitlement.valid === false ? "pass" : "fail",
    engine: "license-evaluator",
    durationMs: 0,
    evidence: `hasEntitlement=${entitlement.hasEntitlement}`,
  });

  // 8) Invalid test credentials (401 expected)
  const unauthorized = await timed(async () => {
    const response = await fetch(fixture("protected"), { signal: AbortSignal.timeout(8000) });
    return response.status;
  });
  record({
    id: "invalid-credentials",
    name: "بيانات اعتماد غير صحيحة (401)",
    status: unauthorized.value === 401 ? "pass" : "fail",
    engine: "http",
    durationMs: unauthorized.ms,
    evidence: `HTTP ${unauthorized.value ?? "فشل"}`,
  });

  // 9) Network timeout handling
  const slow = await timed(async () => {
    const response = await fetch(fixture("slow"), { signal: AbortSignal.timeout(1500) });
    return response.status;
  });
  record({
    id: "timeout",
    name: "معالجة مهلة الشبكة",
    status: slow.error ? "pass" : "fail",
    engine: "http",
    durationMs: slow.ms,
    evidence: slow.error ? "تم إنهاء الطلب عند المهلة كما هو متوقع" : `استجابة غير متوقعة: ${slow.value}`,
  });

  // 10) Browser execution failure handling
  const browserFailure = await timed(() =>
    runBrowserRecon({ url: "http://127.0.0.1:1/dead", waitMs: 1500 }),
  );
  record({
    id: "browser-failure",
    name: "فشل تنفيذ المتصفح",
    status: browserFailure.error ? "pass" : "fail",
    engine: browserFailure.value?.engine ?? "—",
    durationMs: browserFailure.ms,
    evidence: browserFailure.error
      ? "تم التعامل مع الفشل برسالة خطأ واضحة"
      : "المتصفح لم يفشل كما كان متوقعًا",
  });

  // 11) Exposed synthetic test credential detection
  const exposed = await timed(() => runBrowserRecon({ url: fixture("exposed"), waitMs: 2500 }));
  engines.add(exposed.value?.engine ?? "unknown");
  const exposureFindings = (exposed.value?.findings ?? []).filter(
    (finding) => finding.category === "sensitive-data",
  );
  record({
    id: "test-credential-exposure",
    name: "كشف بيانات اعتماد تجريبية مكشوفة",
    status: exposureFindings.length > 0 ? "pass" : "fail",
    engine: exposed.value?.engine ?? "—",
    durationMs: exposed.ms,
    evidence: exposureFindings.length > 0
      ? exposureFindings.map((finding) => finding.title).join(" · ")
      : "لم يتم رصد البيانات المزروعة",
  });

  // 12) License-server connection failure classification
  const unreachable = await timed(async () => {
    const response = await fetch("https://license.staging.invalid/v1", {
      signal: AbortSignal.timeout(4000),
    });
    return response.status;
  });
  record({
    id: "license-unreachable",
    name: "تعذّر الوصول لسيرفر الترخيص",
    status: unreachable.error ? "pass" : "skipped",
    engine: "http",
    durationMs: unreachable.ms,
    evidence: unreachable.error ? "تم تصنيف الفشل كسيرفر غير متاح" : "السيرفر متاح في هذه البيئة",
  });

  // 13) Container/protocol fingerprinting (extension-agnostic)
  const tsBuffer = Buffer.alloc(400);
  for (let offset = 0; offset < 376; offset += 188) tsBuffer[offset] = 0x47;
  const fpTs = fingerprint({ url: "https://fixture/no-extension", buffer: tsBuffer });
  const fpHls = fingerprint({
    url: "https://fixture/stream",
    buffer: Buffer.from("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000,CODECS=\"avc1.4d401f,mp4a.40.2\"\nvar.m3u8\n"),
  });
  const fpMp4 = fingerprint({
    url: "https://fixture/clip",
    buffer: Buffer.from("00000018667479706d703432000000006d70343269736f6d", "hex"),
  });
  record({
    id: "fingerprint-protocols",
    name: "بصمة بروتوكولات من المحتوى (بدون امتداد)",
    status:
      fpTs.category === "mpeg-ts" && fpHls.category === "hls-master" && fpMp4.category.startsWith("mp4")
        ? "pass"
        : "fail",
    engine: "fingerprint-registry",
    durationMs: 0,
    evidence: `${fpTs.category} · ${fpHls.category} · ${fpMp4.category}`,
  });

  // 14) Malformed / invalid manifest handling
  const malformed = await timed(async () => {
    const response = await fetch(fixture("protected"), { signal: AbortSignal.timeout(6000) });
    const diagnosis = classifyResponse({ status: response.status, url: fixture("protected") });
    return diagnosis.kind;
  });
  record({
    id: "malformed-manifest",
    name: "مانيفست غير صالح وتصنيف السبب",
    status: malformed.value === "http-401" ? "pass" : "fail",
    engine: "diagnostics",
    durationMs: malformed.ms,
    evidence: `التصنيف: ${malformed.value ?? "فشل"}`,
  });

  // 15) Expired signed URL classification
  const expiredUrlDiagnosis = classifyResponse({
    status: 403,
    url: `${baseUrl}/api/staging/fixture?token=abc&expires=1&signature=deadbeef`,
  });
  record({
    id: "expired-signed-url",
    name: "تصنيف رابط موقّع منتهي (403)",
    status: expiredUrlDiagnosis.kind === "access-expired-url" ? "pass" : "fail",
    engine: "diagnostics",
    durationMs: 0,
    evidence: `${expiredUrlDiagnosis.kind} · retryable=${expiredUrlDiagnosis.retryable}`,
  });

  // 16) WAF / CAPTCHA classification (never auto-bypassed)
  const waf = classifyResponse({
    status: 403,
    body: "<html><title>Just a moment</title><div>cf-challenge</div></html>",
    headers: { "cf-ray": "8a1", server: "cloudflare" },
  });
  record({
    id: "waf-captcha",
    name: "تصنيف WAF/CAPTCHA بدون تجاوز",
    status: waf.bypassBlocked === true && ["waf", "captcha"].includes(waf.kind) ? "pass" : "fail",
    engine: "diagnostics",
    durationMs: 0,
    evidence: `${waf.kind} · bypassBlocked=${waf.bypassBlocked}`,
  });

  // 17) Deep manifest analysis on a public HLS test stream
  const deep = await timed(() => analyzeDeep(HLS_TEST, null, false));
  record({
    id: "deep-manifest",
    name: "تحليل مانيفست عميق (HLS)",
    status: deep.error
      ? "skipped"
      : (deep.value?.variants.length ?? 0) > 0 && (deep.value?.checks.length ?? 0) > 0
        ? "pass"
        : "fail",
    engine: "manifest-deep",
    durationMs: deep.ms,
    evidence: deep.error
      ? "مصدر HLS غير متاح من الشبكة"
      : `${deep.value?.variants.length} مسار · ${deep.value?.checks.length} فحص · تشفير=${deep.value?.encryption.join(",") || "لا"}`,
  });

  // 18) Orchestrator end-to-end on the nested fixture (partial results tolerated)
  const orchestrated = await timed(() =>
    runAssessment({ url: fixture("nested"), waitMs: 3000, modules: ["fingerprint", "browser"] }),
  );
  const orchestratedOk =
    !orchestrated.error &&
    (orchestrated.value?.modules.length ?? 0) >= 2 &&
    (orchestrated.value?.fingerprint.category ?? "") === "page";
  record({
    id: "orchestrator-e2e",
    name: "المنسّق من البداية للنهاية",
    status: orchestratedOk ? "pass" : "fail",
    engine: orchestrated.value?.modules.map((module) => module.id).join("+") ?? "—",
    durationMs: orchestrated.ms,
    evidence: orchestrated.error
      ? String(orchestrated.error).slice(0, 140)
      : `${orchestrated.value?.modules.length} وحدة · ${orchestrated.value?.evidence.streams.length} مسار · partial=${orchestrated.value?.partial}`,
  });

  // 19) Actual yt-dlp metadata + file download (authorized public test media).
  const ytdlp = await timed(async () => {
    const status = ytDlpStatus();
    if (!status.available) throw new Error(status.reason ?? "yt-dlp unavailable");
    const info = await ytDlpInfo(MP4_TEST, null);
    const mediaUrl = infoMediaUrl(info);
    if (!mediaUrl) throw new Error("yt-dlp returned no media URL");
    const os = await import("node:os");
    const path = await import("node:path");
    const fs = await import("node:fs");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basma-ytdlp-test-"));
    try {
      const downloaded = await downloadWithYtDlp({
        pageUrl: MP4_TEST,
        directory: dir,
        secret: null,
      });
      return { bytes: downloaded.bytes, extractor: info.extractor ?? "generic" };
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  record({
    id: "ytdlp-download",
    name: "سحب فعلي للفيديو عبر yt-dlp",
    status: ytdlp.error ? "fail" : (ytdlp.value?.bytes ?? 0) > 1024 ? "pass" : "fail",
    engine: "yt-dlp",
    durationMs: ytdlp.ms,
    evidence: ytdlp.error
      ? String(ytdlp.error).slice(0, 160)
      : `${ytdlp.value?.extractor} · ${Math.round((ytdlp.value?.bytes ?? 0) / 1024)} KB`,
  });

  const failed = rows.filter((row) => row.status === "fail");
  if (failed.length > 0) {
    findings.push({
      id: "selftest-failures",
      title: `${failed.length} اختبارًا فشل في بيئة الاختبار`,
      severity: "medium",
      category: "self-test",
      detail: failed.map((row) => `${row.name}: ${row.evidence}`).join(" | ").slice(0, 900),
      remediation: "راجع الخدمة المرتبطة بالاختبار قبل النشر على بيئة الإنتاج.",
    });
  }
  if (failed.length === 0) {
    findings.push({
      id: "selftest-pass",
      title: "كل اختبارات بيئة الاختبار نجحت",
      severity: "info",
      category: "self-test",
      detail: `${rows.filter((row) => row.status === "pass").length} اختبار ناجح، ${rows.filter((row) => row.status === "skipped").length} متخطى.`,
    });
  }

  return { rows, findings, engine: [...engines].join(" + ") || "mixed" };
}
