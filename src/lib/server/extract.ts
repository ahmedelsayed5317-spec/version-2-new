import "server-only";

import type { CandidateKind } from "@/lib/types";

export type StreamCandidate = {
  url: string;
  kind: CandidateKind;
  score: number;
  origin: "page" | "iframe" | "script";
  referer?: string;
};

export type DocumentInspection = {
  candidates: StreamCandidate[];
  iframes: string[];
  scripts: string[];
  needsLogin: boolean;
  drmHints: boolean;
};

const STREAM_EXT = /\.(m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|ts|mp3|m4a|aac)(\?|#|$)/i;
const STREAM_PATH_HINT =
  /\/(?:hls|dash|live|stream|streams|manifest|manifests|playlist|playlists|videoplayback|master|index)(?:\/|\?|$)/i;

const PLAYER_KEYS =
  /["']?(?:file|src|source|sources|hls|hlsUrl|hls_url|dash|dashUrl|stream|streamUrl|stream_url|manifest|manifestUrl|playlist|playlistUrl|videoUrl|video_url|contentUrl|mediaUrl|playbackUrl|f4m|url)["']?\s*[:=]\s*["']([^"'\s<>]{6,900})["']/gi;

const MEDIA_TAG_ATTRS =
  /<(?:video|audio|source)\b[^>]*?\b(?:src|data-src|data-hls|data-stream|data-file|data-video|data-url)\s*=\s*["']([^"']{4,900})["']/gi;

const META_VIDEO_TAGS =
  /<meta\b[^>]*?(?:property|name)\s*=\s*["'](?:og:video(?::url|:secure_url)?|twitter:player:stream)["'][^>]*?\bcontent\s*=\s*["']([^"']{6,900})["']/gi;

const DATA_STREAM_ATTRS =
  /\bdata-(?:hls|stream|stream-url|video|video-url|file|mp4|m3u8|manifest|playlist|source)\s*=\s*["']([^"']{6,900})["']/gi;

/** Undo common escaping layers used by page builders, bundlers, and player configs. */
export function unescapeLayers(input: string) {
  let out = input;
  for (let round = 0; round < 3; round += 1) {
    out = out
      .replace(/\\u002f/gi, "/")
      .replace(/\\u0026/gi, "&")
      .replace(/\\u003d/gi, "=")
      .replace(/\\u003a/gi, ":")
      .replace(/\\u003f/gi, "?")
      .replace(/\\x2f/gi, "/")
      .replace(/\\x3a/gi, ":")
      .replace(/\\x3f/gi, "?")
      .replace(/\\x3d/gi, "=")
      .replace(/\\x26/gi, "&")
      .replace(/\\\//g, "/")
      .replace(/&amp;/gi, "&")
      .replace(/&#x2f;/gi, "/")
      .replace(/&#47;/g, "/")
      .replace(/&#x3a;/gi, ":")
      .replace(/%2f/gi, "/")
      .replace(/%3a/gi, ":")
      .replace(/%3f/gi, "?")
      .replace(/%3d/gi, "=")
      .replace(/%26/gi, "&");
  }
  return out;
}

/** Unpack Dean Edwards p,a,c,k,e,d obfuscated player scripts. */
export function unpackPackerBlocks(source: string): string[] {
  const unpacked: string[] = [];
  const pattern =
    /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\(\s*['"]([\s\S]*?)['"]\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*['"]([\s\S]*?)['"]\.split\(['"]\|['"]\)/g;

  for (const match of source.matchAll(pattern)) {
    try {
      const payload = match[1].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
      const radix = Number.parseInt(match[2], 10) || 36;
      const words = match[4].split("|");
      const encodeBase = (num: number): string => {
        const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        if (num < radix) {
          return num < 36 ? num.toString(36) : chars[num] ?? String(num);
        }
        return encodeBase(Math.floor(num / radix)) + encodeBase(num % radix);
      };
      let result = payload;
      for (let i = words.length - 1; i >= 0; i -= 1) {
        if (!words[i]) continue;
        const token = radix <= 36 ? i.toString(radix) : encodeBase(i);
        result = result.replace(new RegExp(`\\b${token}\\b`, "g"), words[i]);
      }
      unpacked.push(result);
    } catch {
      // ignore malformed packed blocks
    }
  }
  return unpacked;
}

/** Decode base64 / atob / URI-encoded payloads that hide stream URLs in players. */
export function decodeEmbeddedPayloads(text: string) {
  const extra: string[] = [...unpackPackerBlocks(text)];

  for (const match of text.matchAll(/atob\(\s*["']([A-Za-z0-9+/=_\-\s]{16,})["']\s*\)/g)) {
    try {
      const normalized = match[1].replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
      extra.push(Buffer.from(normalized, "base64").toString("utf8"));
    } catch {
      // ignore malformed payloads
    }
  }

  for (const match of text.matchAll(/decodeURIComponent\(\s*["']([^"']{16,1200})["']\s*\)/g)) {
    try {
      extra.push(decodeURIComponent(match[1]));
    } catch {
      // ignore malformed URI components
    }
  }

  for (const match of text.matchAll(/["']([A-Za-z0-9+/]{40,}={0,2})["']/g)) {
    try {
      const decoded = Buffer.from(match[1], "base64").toString("utf8");
      if (/https?:\/\//i.test(decoded) || /\.(?:m3u8|mpd|mp4|webm|ts)\b/i.test(decoded)) {
        extra.push(decoded);
      }
    } catch {
      // ignore malformed payloads
    }
  }

  return extra;
}

function kindFor(url: string, fromPlayerKey = false): CandidateKind | null {
  if (/^(?:javascript|mailto|tel|data|blob|about):/i.test(url)) return null;
  if (/\.(?:js|css|json|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|vtt|srt)(\?|#|$)/i.test(url)) {
    return null;
  }
  if (/\.m3u8(\?|#|$)/i.test(url) || /(?:format|type|output)=m3u8|(?:format|type)=hls/i.test(url)) {
    return "hls";
  }
  if (/\.mpd(\?|#|$)/i.test(url) || /(?:format|type|output)=mpd|(?:format|type)=dash/i.test(url)) {
    return "dash";
  }
  if (STREAM_EXT.test(url)) return "file";
  if (fromPlayerKey && /^https?:\/\//i.test(url) && STREAM_PATH_HINT.test(url)) {
    if (/mpd|dash/i.test(url)) return "dash";
    if (/hls|m3u|playlist|master|manifest|live/i.test(url)) return "hls";
    return "file";
  }
  return null;
}

function scoreFor(url: string, kind: CandidateKind, origin: string, trustedTag = false) {
  let score = 0;
  if (kind === "hls") score += 26;
  if (kind === "dash") score += 15;
  if (kind === "file") score += 12;
  if (trustedTag) score += 8;
  if (/master|playlist|index|manifest|live/i.test(url)) score += 6;
  if (/\.m3u8(\?|$)/i.test(url)) score += 5;
  if (origin === "iframe") score += 4;
  if (origin === "page") score += 3;
  if (origin === "script") score += 2;
  if (/\/ads?\/|preroll|doubleclick|googlesyndication|thumb|poster|sprite|preview|favicon|logo/i.test(url)) {
    score -= 25;
  }
  return score;
}

function absolute(raw: string, baseUrl: string) {
  try {
    const cleaned = unescapeLayers(raw).trim();
    if (!cleaned || cleaned.startsWith("#")) return null;
    const resolved = new URL(cleaned, baseUrl).toString();
    if (!/^https?:\/\//i.test(resolved)) return null;
    return resolved;
  } catch {
    return null;
  }
}

function scriptPriority(url: string, baseOrigin: string) {
  let score = 0;
  try {
    if (new URL(url).origin === baseOrigin) score += 5;
  } catch {
    // ignore
  }
  if (/(?:player|embed|stream|video|hls|dash|jwplayer|clappr|shaka|media|watch|live|bundle|app|main|config)/i.test(url)) {
    score += 15;
  }
  if (/(?:jquery|bootstrap|fontawesome|gtag|analytics|googletagmanager|ads|fbevents|recaptcha|polyfill|ace\.js)/i.test(url)) {
    score -= 30;
  }
  return score;
}

export function inspectDocument(
  html: string,
  baseUrl: string,
  origin: "page" | "iframe" | "script",
): DocumentInspection {
  const corpora = [html, unescapeLayers(html), ...decodeEmbeddedPayloads(html)];
  const candidates = new Map<string, StreamCandidate>();
  const iframes = new Set<string>();
  const scripts = new Set<string>();

  const addCandidate = (url: string | null, fromPlayerKey = false, trustedTag = false) => {
    if (!url) return;
    const kind = kindFor(url, fromPlayerKey);
    if (!kind) return;
    const score = scoreFor(url, kind, origin, trustedTag);
    const existing = candidates.get(url);
    if (existing && existing.score >= score) return;
    candidates.set(url, {
      url,
      kind,
      origin,
      score,
      referer: baseUrl,
    });
  };

  for (const corpus of corpora) {
    // 1. Direct media HTML tags (<video>, <source>, <audio>) & OpenGraph meta tags
    for (const match of corpus.matchAll(MEDIA_TAG_ATTRS)) {
      addCandidate(absolute(match[1], baseUrl), true, true);
    }
    for (const match of corpus.matchAll(META_VIDEO_TAGS)) {
      addCandidate(absolute(match[1], baseUrl), true, true);
    }
    for (const match of corpus.matchAll(DATA_STREAM_ATTRS)) {
      addCandidate(absolute(match[1], baseUrl), true, true);
    }

    // 2. Explicit stream URLs anywhere in HTML/JS/JSON
    for (const match of corpus.matchAll(
      /https?:\/\/[^\s"'<>\\)`]+?\.(?:m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|ts|mp3|m4a|aac)(?:\?[^\s"'<>\\)`]*)?/gi,
    )) {
      addCandidate(absolute(match[0], baseUrl));
    }

    // 3. Quoted relative or absolute media paths
    for (const match of corpus.matchAll(
      /["']([^"'\s<>]{4,700}?\.(?:m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|ts|mp3|m4a|aac)(?:\?[^"']*)?)["']/gi,
    )) {
      addCandidate(absolute(match[1], baseUrl));
    }

    // 4. Player config keys (including extensionless /hls/, /playlist, /manifest endpoints)
    for (const match of corpus.matchAll(PLAYER_KEYS)) {
      const value = match[1];
      if (!/[./]/.test(value)) continue;
      addCandidate(absolute(value, baseUrl), true, false);
    }

    // 5. Embedded iframes (src and data-src / lazy iframes)
    for (const match of corpus.matchAll(/<iframe\b[^>]*?\b(?:src|data-src|data-lazy-src)\s*=\s*["']([^"']+)["']/gi)) {
      const url = absolute(match[1], baseUrl);
      if (url && !/(?:googlesyndication|doubleclick|facebook\.com\/tr|googletagmanager)/i.test(url)) {
        iframes.add(url);
      }
    }

    // 6. External scripts
    for (const match of corpus.matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) {
      const url = absolute(match[1], baseUrl);
      if (url) scripts.add(url);
    }
  }

  let baseOrigin = "";
  try {
    baseOrigin = new URL(baseUrl).origin;
  } catch {
    baseOrigin = "";
  }

  const sortedScripts = [...scripts]
    .filter((url) => scriptPriority(url, baseOrigin) > -15)
    .sort((a, b) => scriptPriority(b, baseOrigin) - scriptPriority(a, baseOrigin))
    .slice(0, 20);

  return {
    candidates: [...candidates.values()].sort((a, b) => b.score - a.score),
    iframes: [...iframes].slice(0, 10),
    scripts: sortedScripts,
    needsLogin:
      /type=["']password["']/i.test(html) ||
      /(sign\s*in|log\s*in|تسجيل\s*الدخول|كلمة\s*المرور)/i.test(
        html.slice(0, 20000),
      ),
    drmHints:
      /widevine|playready|fairplay|sample-aes|streamingkeydelivery|urn:uuid:edef8ba9|com\.apple\.fps/i.test(
        html,
      ),
  };
}

export type CrawlResult = {
  candidates: StreamCandidate[];
  inspected: string[];
  needsLogin: boolean;
  drmHints: boolean;
};

/**
 * Walk the page the way a player does: ALWAYS inspect embedded iframes FIRST
 * (where video players actually live), then high-priority player scripts across
 * both same-origin and player CDNs.
 */
export async function crawlPage(options: {
  pageUrl: string;
  html: string;
  fetchText: (url: string, referer?: string) => Promise<string>;
  maxDepth?: number;
}): Promise<CrawlResult> {
  const { pageUrl, html, fetchText, maxDepth = 3 } = options;
  const seenDocs = new Set<string>([pageUrl]);
  const found = new Map<string, StreamCandidate>();
  const queue: { url: string; html: string; depth: number; kind: "page" | "iframe" | "script" }[] = [
    { url: pageUrl, html, depth: 0, kind: "page" },
  ];
  let needsLogin = false;
  let drmHints = false;
  let fetches = 0;
  const MAX_FETCHES = 24;

  const merge = (inspection: DocumentInspection) => {
    needsLogin = needsLogin || inspection.needsLogin;
    drmHints = drmHints || inspection.drmHints;
    for (const candidate of inspection.candidates) {
      const existing = found.get(candidate.url);
      if (!existing || candidate.score > existing.score) {
        found.set(candidate.url, candidate);
      }
    }
  };

  while (queue.length > 0 && fetches < MAX_FETCHES) {
    const current = queue.shift()!;
    const inspection = inspectDocument(current.html, current.url, current.kind);
    merge(inspection);

    if (current.depth >= maxDepth) continue;

    // CRITICAL: Crawl iframes FIRST so scripts never starve embedded players!
    const nextTargets: { url: string; kind: "iframe" | "script" }[] = [
      ...inspection.iframes.map((url) => ({ url, kind: "iframe" as const })),
      ...inspection.scripts.slice(0, 8).map((url) => ({ url, kind: "script" as const })),
    ];

    for (const target of nextTargets) {
      if (seenDocs.has(target.url) || fetches >= MAX_FETCHES) continue;
      seenDocs.add(target.url);
      fetches += 1;
      try {
        const body = await fetchText(target.url, current.url);
        queue.push({
          url: target.url,
          html: body,
          depth: current.depth + 1,
          kind: target.kind,
        });
      } catch {
        // unreachable sub-resource: continue scanning remaining targets
      }
    }
  }

  return {
    candidates: [...found.values()].sort((a, b) => b.score - a.score),
    inspected: [...seenDocs],
    needsLogin,
    drmHints,
  };
}

export function looksDrmProtected(text: string) {
  return /METHOD=SAMPLE-AES|streamingkeydelivery|widevine|playready|fairplay|urn:uuid:edef8ba9/i.test(
    text,
  );
}
