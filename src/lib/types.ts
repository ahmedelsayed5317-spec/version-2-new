export type JobStatus = "queued" | "processing" | "ready" | "failed";

export type PipelineStage = {
  key: string;
  title: string;
  detail: string;
};

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    key: "received",
    title: "استقبال رابط البث",
    detail: "قفل المدخل وتجهيز جلسة معالجة مستقلة",
  },
  {
    key: "ai",
    title: "الذكاء الاصطناعي يستخرج مسار البث",
    detail: "تحليل الرابط (Dropbox / صفحة / HLS) والوصول للمسار الفعلي",
  },
  {
    key: "ingest",
    title: "سحب المصدر إلى السيرفر",
    detail: "تنزيل الملف أو المقاطع وتجهيز مصدر محلي مستقر",
  },
  {
    key: "frame",
    title: "FFmpeg: تغيير البصمة الإطارية",
    detail: "إعادة بناء الحزم وتغيير توقيع الإطارات بالكامل",
  },
  {
    key: "technical",
    title: "FFmpeg: تغيير البصمة التقنية",
    detail: "بروفايل جديد: الكوديك، الـ GOP، معدل البت وهيكل الـ stream",
  },
  {
    key: "crypto",
    title: "FFmpeg: بصمة تشفيرية جديدة + تشفير AES",
    detail: "مفاتيح جديدة كليًا وتشفير كل مقطع من جديد",
  },
  {
    key: "uplink",
    title: "الرفع إلى السيرفر الأرضي",
    detail: "تثبيت المصدر على المعالج وربطه بمخرج مستقل",
  },
  {
    key: "publish",
    title: "توليد رابط M3U8 جديد للـ OBS",
    detail: "رابط خاص بالعملية، منفصل عن كل العمليات الأخرى",
  },
];

export type SourceKind = "hls" | "page" | "file" | "rtmp" | "ytdlp";

export type SourceSummary = {
  kind: SourceKind;
  resolvedUrl: string | null;
  variants: number;
  discovered: string[];
  note: string;
  resolved: string | null;
};

export type StreamAnalysisFinding = {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  detail: string;
  evidence?: string;
  remediation?: string;
  confidence?: "confirmed" | "potential" | "inconclusive";
};

export type StreamAnalysis = {
  runId: number;
  status: string;
  engine: string;
  finishedAt: string | null;
  summary: { label: string; value: string | number }[];
  findings: StreamAnalysisFinding[];
  modules: {
    id: string;
    name: string;
    status: string;
    detail: string;
    durationMs: number;
  }[];
  checks: { name: string; status: string; detail: string }[];
  fingerprint: {
    protocol: string;
    category: string;
    transport: string;
    codecs: string[];
    encryption: string[];
    drm: string[];
    confidence: number;
  } | null;
  streams: {
    url: string;
    kind: string;
    resolution: string | null;
    drm: string[];
    accessible: boolean | null;
    fromFrame?: string | null;
  }[];
  inventory: Record<string, number>;
  security: { grade: string; score: number } | null;
  drmInfo: {
    systems: string[];
    keyIds: number;
    licenseChecks: { url: string; reachable: boolean; status: number | null }[];
  } | null;
  media: {
    format: string | null;
    durationSec: number | null;
    streams: { type: string; codec: string; width: number | null; height: number | null }[];
  } | null;
  source: { files: number; findings: number } | null;
  remediation: { title: string; severity: string; remediation: string }[];
  partial: boolean;
  retest: { previousRunId: number; resolved: string[]; stillOpen: string[] } | null;
};

export type StreamJob = {
  id: number;
  token: string;
  sourceUrl: string;
  sourceHost: string;
  label: string;
  status: JobStatus;
  stage: number;
  progress: number;
  message: string | null;
  error: string | null;
  frameFingerprint: string | null;
  technicalFingerprint: string | null;
  cryptoFingerprint: string | null;
  encryptionKeyId: string | null;
  variants: number;
  targetHeight: number;
  targetFps: number;
  isLive: boolean;
  durationSec: number | null;
  videoProfile: string | null;
  source: SourceSummary | null;
  logs: { at: string; text: string }[];
  createdAt: string;
  readyAt: string | null;
  playbackPath: string;
  obsPath: string;
  encryptedObsPath: string;
  uniqueSlug: string;
  obsSpecs: ObsSpecs;
  analysisRunId: number | null;
  analysis: StreamAnalysis | null;
};

export type ObsSpecs = {
  resolution: string;
  fps: number;
  videoCodec: string;
  audioCodec: string;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  audioSampleRate: number;
  keyframeIntervalSec: number;
  gop: number;
  profile: string;
  level: string;
  serviceId: number;
  rateControl: "CBR";
  inputFormat: "hls";
  networkBufferingMB: number;
  reconnectDelaySec: number;
};

export const QUALITY_OPTIONS = [
  { height: 1080, label: "1080p FHD", short: "1080p" },
  { height: 720, label: "720p HD", short: "720p" },
  { height: 480, label: "480p SD", short: "480p" },
  { height: 360, label: "360p", short: "360p" },
] as const;

export const FPS_OPTIONS = [
  { fps: 60, label: "60 FPS" },
  { fps: 30, label: "30 FPS" },
  { fps: 25, label: "25 FPS" },
  { fps: 24, label: "24 FPS" },
] as const;

export function normalizeQuality(raw: unknown): number {
  const num = Number(raw);
  return [1080, 720, 480, 360].includes(num) ? num : 720;
}

export function normalizeFps(raw: unknown): number {
  const num = Number(raw);
  return [60, 30, 25, 24].includes(num) ? num : 30;
}

export const STAGE_COUNT = PIPELINE_STAGES.length;

export function obsSlugFor(token: string) {
  const clean = token.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return clean.slice(-10) || "stream";
}

export function playbackPathFor(token: string) {
  return `/api/hls/${token}/obs-${obsSlugFor(token)}.m3u8`;
}

export function encryptedPathFor(token: string) {
  return `/api/hls/${token}/aes-${obsSlugFor(token)}.m3u8`;
}

export type CandidateKind = "hls" | "dash" | "file" | "embed";

export type InspectCandidate = {
  url: string;
  kind: CandidateKind;
  score: number;
  foundIn: string;
  note: string;
};

export type InspectResource = {
  url: string;
  type: string;
  status: number;
  bytes: number;
};

export type InspectReport = {
  inputUrl: string;
  finalUrl: string;
  status: number;
  title: string | null;
  candidates: InspectCandidate[];
  resources: InspectResource[];
  warnings: string[];
  notes: string[];
  needsLogin: boolean;
  drm: boolean;
  decodedPayloads: number;
  tookMs: number;
};
