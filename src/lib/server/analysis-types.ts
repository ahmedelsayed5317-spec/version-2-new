import "server-only";

import type {
  AnalysisFinding,
  AnalysisSummary,
} from "@/db/schema";

export type MediaKind = "hls" | "dash" | "file" | "segment" | "other";

export type NetworkEvent = {
  id: number;
  url: string;
  method: string;
  resourceType: string;
  status: number | null;
  contentType: string | null;
  size: number | null;
  host: string;
  fromFrame: string | null;
  redirectedFrom: string | null;
  websocket: boolean;
};

export type PlayerInfo = {
  name: string;
  evidence: string;
};

export type StreamSource = {
  url: string;
  kind: MediaKind;
  variant: "master" | "media" | "manifest" | "file";
  resolution: string | null;
  bandwidth: number | null;
  codecs: string | null;
  encryption: string | null;
  drm: string[];
  accessible: boolean | null;
  status: number | null;
  duplicateOf: string | null;
  fromFrame?: string | null;
  requestHeaders?: Record<string, string>;
};

export type EmeSystem = {
  keySystem: string;
  supported: boolean;
  robustness: string | null;
  error: string | null;
};

export type ReconResult = {
  engine: string;
  engineNote: string;
  finalUrl: string;
  title: string;
  status: number | null;
  documents: { url: string; depth: number; frames: number }[];
  frames: { url: string; parent: string | null }[];
  players: PlayerInfo[];
  popups: string[];
  redirects: { from: string; to: string }[];
  network: NetworkEvent[];
  hosts: { host: string; requests: number; bytes: number }[];
  streams: StreamSource[];
  inventory: {
    scripts: string[];
    styles: string[];
    images: string[];
    apis: string[];
    websockets: string[];
    fonts: string[];
    other: string[];
  };
  warnings: string[];
  summary: AnalysisSummary[];
  findings: AnalysisFinding[];
  consoleErrors: string[];
  eme: { systems: EmeSystem[]; note: string } | null;
  playbackErrors: string[];
  drmInit: { status: string; note: string } | null;
  tables: { title: string; columns: string[]; rows: string[][] }[];
};

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

export function classify(
  url: string,
  contentType?: string | null,
  resourceType?: string | null,
): MediaKind {
  if (/\.m3u8(\?|#|$)/i.test(url) || /(?:format|type|output)=m3u8/i.test(url)) {
    return "hls";
  }
  if (/\.mpd(\?|#|$)/i.test(url) || /(?:format|type|output)=mpd/i.test(url)) {
    return "dash";
  }
  if (/\.(mp4|m4v|mkv|webm|mov|flv)(\?|#|$)/i.test(url)) return "file";
  if (/\.(ts|m4s|aac|mp3|m4a)(\?|#|$)/i.test(url)) return "segment";

  const ct = (contentType ?? "").toLowerCase();
  if (/mpegurl|vnd\.apple\.mpegurl|x-mpegurl/i.test(ct)) return "hls";
  if (/dash\+xml/i.test(ct)) return "dash";
  if (/^video\/(mp2t|iso\.segment)/i.test(ct)) return "segment";
  if (/^(video|audio)\/(mp4|webm|ogg|quicktime|x-matroska|mpeg)/i.test(ct)) {
    return "file";
  }
  if (
    resourceType === "media" &&
    !/\.(ts|m4s)(\?|#|$)/i.test(url) &&
    !/mp2t/i.test(ct)
  ) {
    return "file";
  }
  return "other";
}

export function uniqueBy<T>(items: T[], key: (item: T) => string) {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const value = key(item);
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(item);
  }
  return out;
}
