import "server-only";

import type { SourceVariant } from "@/db/schema";
import {
  crawlPage,
  looksDrmProtected,
  type StreamCandidate,
} from "@/lib/server/extract";
import {
  infoMediaUrl,
  infoProtocol,
  ytDlpInfo,
  type YtDlpInfo,
} from "@/lib/server/ytdlp";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const MEDIA_EXT = /\.(mp4|mkv|mov|webm|m4v|avi|flv|ts|m4s|mp3|aac|m4a)(\?|#|$)/i;

export type ResolvedSource = {
  kind: "hls" | "file" | "page" | "rtmp" | "ytdlp";
  mediaUrl: string;
  headers: Record<string, string>;
  isLive: boolean;
  durationSec: number | null;
  variants: SourceVariant[];
  discovered: string[];
  note: string;
  title: string | null;
  playlist: string | null;
};

export function sourceHeaders(
  secret?: string | null,
  sourceUrl?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    "user-agent": USER_AGENT,
    accept: "*/*",
    "accept-language": "ar,en;q=0.9",
  };
  if (sourceUrl) {
    try {
      const origin = new URL(sourceUrl).origin;
      headers.referer = `${origin}/`;
      headers.origin = origin;
    } catch {
      // ignore malformed url
    }
  }
  const value = secret?.trim();
  if (!value) return headers;
  if (/^bearer\s/i.test(value) || /^basic\s/i.test(value)) {
    headers.authorization = value;
  } else if (/^(cookie|referer|origin)\s*:/i.test(value)) {
    const [key, ...rest] = value.split(":");
    headers[key.trim().toLowerCase()] = rest.join(":").trim();
  } else if (/^[^:]+:[^:]+$/.test(value) && !value.includes("@")) {
    headers.authorization = `Basic ${Buffer.from(value).toString("base64")}`;
  } else {
    headers.authorization = `Bearer ${value}`;
  }
  return headers;
}

export function normalizeUrl(raw: string) {
  const value = raw.trim();
  if (!value) return null;
  if (/^(https?|rtmp|rtmps|rtsp):\/\//i.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return null;
}

function dropboxDirect(input: string) {
  try {
    const url = new URL(input);
    if (!/(^|\.)dropbox\.com$/i.test(url.hostname)) return null;
    const direct = new URL(url.toString());
    direct.hostname = "dl.dropboxusercontent.com";
    direct.searchParams.delete("dl");
    direct.searchParams.set("raw", "1");
    return direct.toString();
  } catch {
    return null;
  }
}

function driveDirect(input: string) {
  try {
    const url = new URL(input);
    if (!/(^|\.)drive\.google\.com$/i.test(url.hostname)) return null;
    const match = /\/file\/d\/([^/]+)/.exec(url.pathname);
    if (!match) return null;
    return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  } catch {
    return null;
  }
}

/**
 * Optional deployment guard: when ALLOWED_SOURCE_HOSTS is set (comma separated,
 * `*.example.com` wildcards supported) the app only accepts sources that belong
 * to the operator's own domains. Empty = public sources allowed.
 */
export function allowedHostPatterns(): string[] {
  return (process.env.ALLOWED_SOURCE_HOSTS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function isHostAllowed(rawUrl: string): boolean {
  const patterns = allowedHostPatterns();
  if (patterns.length === 0) return true;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return patterns.some((pattern) => {
      if (pattern.startsWith("*.")) {
        const base = pattern.slice(2);
        return host === base || host.endsWith(`.${base}`);
      }
      return host === pattern || host.endsWith(`.${pattern}`);
    });
  } catch {
    return false;
  }
}

export function assertHostAllowed(rawUrl: string) {
  if (isHostAllowed(rawUrl)) return;
  throw new Error(
    `الدومين ${(() => {
      try {
        return new URL(rawUrl).hostname;
      } catch {
        return "غير معروف";
      }
    })()} مش موجود في قائمة المصادر المصرّح بها للموقع (ALLOWED_SOURCE_HOSTS).`,
  );
}

/** Cloud metadata endpoints must never be reachable through the scanner. */
export function isBlockedTarget(raw: string) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    return (
      host === "169.254.169.254" ||
      host === "metadata.google.internal" ||
      host === "100.100.100.200" ||
      host.startsWith("fd00:ec2")
    );
  } catch {
    return true;
  }
}

async function fetchWith(url: string, headers: Record<string, string>, timeoutMs = 20000) {
  if (isBlockedTarget(url)) {
    throw new Error("العنوان ده غير مسموح بفحصه");
  }
  return fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function fetchText(url: string, headers: Record<string, string>, timeoutMs = 20000) {
  const response = await fetchWith(url, headers, timeoutMs);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

export function parseVariants(playlist: string, baseUrl: string): SourceVariant[] {
  const lines = playlist
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const variants: SourceVariant[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.startsWith("#EXT-X-STREAM-INF:")) continue;
    const attrs = line.slice("#EXT-X-STREAM-INF:".length);
    const bandwidth = /BANDWIDTH=(\d+)/i.exec(attrs)?.[1];
    const resolution = /RESOLUTION=([0-9]+x[0-9]+)/i.exec(attrs)?.[1] ?? null;
    let cursor = index + 1;
    while (cursor < lines.length && lines[cursor].startsWith("#")) cursor += 1;
    const candidate = lines[cursor];
    if (!candidate) continue;
    try {
      variants.push({
        url: new URL(candidate, baseUrl).toString(),
        bandwidth: bandwidth ? Number(bandwidth) : null,
        resolution,
      });
    } catch {
      // skip malformed variant lines
    }
    index = cursor;
  }

  return variants;
}

export type ParsedHlsSegment = {
  url: string;
  duration: number;
  seq: number;
  keyUrl: string | null;
  ivHex: string | null;
};

export function parseSegments(playlist: string, baseUrl: string): ParsedHlsSegment[] {
  const lines = playlist.split(/\r?\n/);
  const segments: ParsedHlsSegment[] = [];
  let pending = 0;
  let seq = 0;
  let currentKeyUrl: string | null = null;
  let currentIvHex: string | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
      seq = Number.parseInt(line.slice("#EXT-X-MEDIA-SEQUENCE:".length), 10) || 0;
      continue;
    }
    if (line.startsWith("#EXT-X-KEY:")) {
      const method = /METHOD=([^,\s]+)/i.exec(line)?.[1] ?? "NONE";
      if (method.toUpperCase() === "NONE") {
        currentKeyUrl = null;
        currentIvHex = null;
      } else if (method.toUpperCase() === "AES-128") {
        const uri = /URI="([^"]+)"/i.exec(line)?.[1];
        const iv = /IV=0x([0-9a-fA-F]+)/i.exec(line)?.[1];
        try {
          currentKeyUrl = uri ? new URL(uri, baseUrl).toString() : null;
        } catch {
          currentKeyUrl = null;
        }
        currentIvHex = iv ? iv.padStart(32, "0").slice(0, 32).toLowerCase() : null;
      }
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      pending = Number.parseFloat(line.slice("#EXTINF:".length)) || 0;
      continue;
    }
    if (line.startsWith("#EXT-X-MAP:")) {
      const mapUri = /URI="([^"]+)"/.exec(line)?.[1];
      if (mapUri) {
        try {
          segments.push({
            url: new URL(mapUri, baseUrl).toString(),
            duration: 0,
            seq,
            keyUrl: currentKeyUrl,
            ivHex: currentIvHex,
          });
        } catch {
          // ignore
        }
      }
      continue;
    }
    if (line.startsWith("#")) continue;
    try {
      segments.push({
        url: new URL(line, baseUrl).toString(),
        duration: pending,
        seq,
        keyUrl: currentKeyUrl,
        ivHex: currentIvHex,
      });
      seq += 1;
    } catch {
      // skip
    }
    pending = 0;
  }

  return segments;
}

async function probeCandidate(url: string, headers: Record<string, string>) {
  if (/\.m3u8(\?|#|$)/i.test(url)) {
    const text = await fetchText(url, headers, 12000);
    if (!text.includes("#EXTM3U")) throw new Error("not a playlist");
    return { type: "hls" as const, text };
  }

  const response = await fetchWith(
    url,
    { ...headers, range: "bytes=0-16383" },
    14000,
  );
  if (!response.ok && response.status !== 206) {
    throw new Error(`HTTP ${response.status}`);
  }
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  const buf = Buffer.from(await response.arrayBuffer());
  const headText = buf.subarray(0, 4096).toString("utf8");

  if (headText.includes("#EXTM3U")) {
    return { type: "hls" as const, text: headText };
  }
  if (headText.includes("<MPD")) {
    if (looksDrmProtected(headText)) throw new Error("DRM protected MPD");
    return { type: "dash" as const, contentType };
  }
  if (
    contentType.startsWith("video/") ||
    contentType.startsWith("audio/") ||
    (contentType.includes("octet-stream") && MEDIA_EXT.test(url)) ||
    (MEDIA_EXT.test(url) && !contentType.includes("html")) ||
    buf.subarray(4, 8).toString("latin1") === "ftyp" ||
    (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) ||
    (buf[0] === 0x47 && buf.length > 188 && buf[188] === 0x47)
  ) {
    return { type: "file" as const, contentType };
  }

  throw new Error("unsupported content");
}

function playlistInfo(playlist: string) {
  const isLive = !/#EXT-X-ENDLIST/i.test(playlist);
  let duration = 0;
  for (const match of playlist.matchAll(/#EXTINF:([0-9.]+)/g)) {
    duration += Number.parseFloat(match[1]) || 0;
  }
  return { isLive, durationSec: duration > 0 ? Math.round(duration) : null };
}

function titleFrom(url: string) {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split("/").filter(Boolean).pop() ?? parsed.hostname;
    const clean = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, "");
    return clean.length > 2 ? clean.slice(0, 120) : parsed.hostname;
  } catch {
    return null;
  }
}

async function resolvePlaylist(
  url: string,
  headers: Record<string, string>,
  kind: ResolvedSource["kind"],
  discovered: string[],
): Promise<ResolvedSource> {
  const master = await fetchText(url, headers);
  if (!master.includes("#EXTM3U")) throw new Error("الرابط لا يحتوي ملف HLS صالح");
  if (looksDrmProtected(master)) {
    throw new Error(
      "المحتوى محمي بـ DRM (Widevine/PlayReady/FairPlay) — مينفعش معالجته هنا. اختار مصدرًا غير مشفّر.",
    );
  }

  const variants = parseVariants(master, url);
  let mediaUrl = url;
  let playlist = master;

  if (variants.length > 0) {
    // Prefer a sane 720p-ish source: fast encoding with a stable output.
    const byQuality = [...variants].sort(
      (a, b) => (b.bandwidth ?? 0) - (a.bandwidth ?? 0),
    );
    const moderate = byQuality.filter((variant) => {
      const height = Number(variant.resolution?.split("x")[1] ?? 0);
      return height > 0 && height <= 720;
    });
    const ranked =
      moderate.length > 0 ? moderate : [byQuality[byQuality.length - 1]];
    let lastError: unknown = null;
    for (const candidate of ranked) {
      try {
        const media = await fetchText(candidate.url, headers);
        if (!media.includes("#EXTM3U")) continue;
        mediaUrl = candidate.url;
        playlist = media;
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (lastError && mediaUrl === url) throw lastError;
  } else if (!/#EXTINF/i.test(master)) {
    throw new Error("ماستر HLS لا يحتوي مقاطع قابلة للسحب");
  }

  const { isLive, durationSec } = playlistInfo(playlist);
  const usesFmp4 = /#EXT-X-MAP:/i.test(playlist) || /\.m4s(\?|$)/i.test(playlist);
  const hasSeparateAudio = /#EXT-X-MEDIA:[^\n]*TYPE=AUDIO/i.test(master);

  // For VOD streams using fMP4 (.m4s) or separate audio renditions, yt-dlp
  // natively downloads & merges audio+video cleanly into a single local file.
  if (!isLive && (usesFmp4 || hasSeparateAudio)) {
    return {
      kind: "ytdlp",
      mediaUrl: url,
      headers,
      isLive: false,
      durationSec,
      variants,
      discovered: [url, mediaUrl, ...discovered.filter((item) => item !== mediaUrl)].slice(0, 8),
      note: "تم استخراج ماستر HLS متعدد المسارات (fMP4/Audio) وتجهيزه للسحب الكامل",
      title: titleFrom(url),
      playlist: null,
    };
  }

  return {
    kind,
    mediaUrl,
    headers,
    isLive,
    durationSec,
    variants,
    discovered: [mediaUrl, ...discovered.filter((item) => item !== mediaUrl)].slice(0, 8),
    note: variants.length
      ? `تم استخراج ${variants.length} مسار جودة واختيار الأنسب`
      : "مسار HLS جاهز للسحب",
    title: titleFrom(mediaUrl),
    playlist,
  };
}

export async function resolveSource(
  input: string,
  secret?: string | null,
): Promise<ResolvedSource> {
  const normalized = normalizeUrl(input);
  if (!normalized) {
    throw new Error("الرابط غير صالح — لازم يبدأ بـ http:// أو https://");
  }

  if (/^(rtmp|rtmps|rtsp):\/\//i.test(normalized)) {
    throw new Error(
      "روابط RTMP/RTSP محتاجة سيرفر بث مباشر (مش HTTP) — استخدم رابط HLS أو M3U8 أو ملف فيديو.",
    );
  }

  assertHostAllowed(normalized);
  if (!isHostAllowed(normalized)) {
    throw new Error("المصدر مش مصرّح به على هذا الموقع");
  }

  const headers = sourceHeaders(secret);
  const direct = dropboxDirect(normalized) ?? driveDirect(normalized) ?? normalized;
  const discovered: string[] = [normalized];
  if (direct !== normalized) discovered.unshift(direct);

  // 1) Direct playlist, direct media file, or an HTML page holding the stream
  try {
    const response = await fetchWith(direct, headers);
    if (!response.ok) {
      throw new Error(`تعذّر الوصول للمصدر — HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    const finalUrl = response.url || direct;
    const looksPlaylist =
      /\.m3u8(\?|#|$)/i.test(finalUrl) ||
      /mpegurl|vnd\.apple\.mpegurl/i.test(contentType);
    const looksFile =
      !looksPlaylist &&
      (MEDIA_EXT.test(finalUrl) ||
        /^(video|audio)\//i.test(contentType) ||
        contentType.includes("octet-stream"));

    if (looksFile) {
      return {
        kind: "file",
        mediaUrl: finalUrl,
        headers: sourceHeaders(secret, finalUrl),
        isLive: false,
        durationSec: null,
        variants: [],
        discovered: [finalUrl, ...discovered].slice(0, 8),
        note: `ملف وسائط مباشر (${contentType || "وسائط"})`,
        title: titleFrom(finalUrl),
        playlist: null,
      };
    }

    // Read the body exactly once, then decide what it is.
    const body = await response.text();
    if (body.includes("#EXTM3U")) {
      return await resolvePlaylist(
        finalUrl,
        sourceHeaders(secret, finalUrl),
        looksPlaylist ? "hls" : "page",
        discovered,
      );
    }

    // 2) Page analysis: embedded iframes first, then player scripts & configs.
    const crawl = await crawlPage({
      pageUrl: finalUrl,
      html: body,
      fetchText: (url, referer) =>
        fetchText(
          url,
          {
            ...sourceHeaders(secret, url),
            referer: referer || finalUrl,
          },
          15000,
        ),
    });

    if (crawl.drmHints && crawl.candidates.length === 0) {
      throw new Error(
        "الصفحة بتستخدم DRM (Widevine/PlayReady/FairPlay) — ده محتوى محمي مش بنتجاوزه. استخدم مصدرًا من حقك تشغيله.",
      );
    }

    if (crawl.candidates.length === 0) {
      if (crawl.needsLogin) {
        throw new Error(
          "الصفحة محمية بتسجيل دخول. ضع الكوكي أو التوكن الخاص بحسابك في خانة «المصدر محمي» — مش بنكسر كلمات المرور.",
        );
      }
      throw new Error(
        "مفيش رابط بث ظاهر في الكود الثابت للصفحة — سيتم تجربة محرك المتصفح الحي.",
      );
    }

    const attempted = new Set<string>();
    let lastError: unknown = null;

    for (const candidate of crawl.candidates.slice(0, 16)) {
      if (attempted.has(candidate.url)) continue;
      attempted.add(candidate.url);

      const candidateHeaders = {
        ...sourceHeaders(secret, candidate.url),
        referer: candidate.referer || finalUrl,
      };

      try {
        const probe = await probeCandidate(candidate.url, candidateHeaders);
        if (probe.type === "hls") {
          return await resolvePlaylist(
            candidate.url,
            candidateHeaders,
            "page",
            [...crawl.candidates.map((item) => item.url), ...discovered],
          );
        }
        if (probe.type === "dash") {
          return {
            kind: "ytdlp",
            mediaUrl: candidate.url,
            headers: candidateHeaders,
            isLive: false,
            durationSec: null,
            variants: [],
            discovered: [...crawl.candidates.map((item) => item.url), ...discovered].slice(0, 10),
            note: "تم استخراج مانيفست DASH غير مشفّر وتجهيزه للسحب عبر yt-dlp",
            title: titleFrom(candidate.url),
            playlist: null,
          };
        }
        return {
          kind: "file",
          mediaUrl: candidate.url,
          headers: candidateHeaders,
          isLive: false,
          durationSec: null,
          variants: [],
          discovered: [...crawl.candidates.map((item) => item.url), ...discovered].slice(
            0,
            10,
          ),
          note: `تم العثور على ملف الفيديو داخل ${candidate.origin === "iframe" ? "إطار مضمّن" : candidate.origin === "script" ? "ملف تشغيل" : "الصفحة"}`,
          title: titleFrom(candidate.url),
          playlist: null,
        };
      } catch (error) {
        lastError = error;
      }
    }

    throw new Error(
      lastError instanceof Error
        ? `لقينا ${crawl.candidates.length} رابط في الصفحة بس مش قابل للسحب المباشر: ${lastError.message}`
        : "الروابط اللي في الصفحة مش قابلة للسحب المباشر.",
    );
  } catch (error) {
    if (error instanceof Error && error.message) throw error;
    throw new Error("تعذّر قراءة المصدر — تأكد إن الرابط متاح للعامة");
  }
}

export async function downloadToFile(
  url: string,
  headers: Record<string, string>,
  target: string,
): Promise<{ bytes: number; contentType: string }> {
  // Probe size & range support first so large files pull 4x faster in parallel chunks.
  try {
    const head = await fetch(url, {
      method: "HEAD",
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const total = Number(head.headers.get("content-length") ?? 0);
    const acceptRanges = head.headers.get("accept-ranges") ?? "";
    const contentType = head.headers.get("content-type") ?? "application/octet-stream";

    if (head.ok && acceptRanges.includes("bytes") && total >= 1_500_000 && total <= 500_000_000) {
      const fs = await import("node:fs/promises");
      const workers = 4;
      const chunkSize = Math.ceil(total / workers);
      const fd = await fs.open(target, "w");
      try {
        await fd.truncate(total);
        await Promise.all(
          Array.from({ length: workers }, async (_, idx) => {
            const start = idx * chunkSize;
            const end = Math.min(total - 1, start + chunkSize - 1);
            if (start > end) return;
            const part = await fetchWith(
              url,
              { ...headers, range: `bytes=${start}-${end}` },
              90000,
            );
            if (part.status !== 206 && part.status !== 200) {
              throw new Error(`range chunk ${part.status}`);
            }
            const buf = Buffer.from(await part.arrayBuffer());
            await fd.write(buf, 0, buf.length, start);
          }),
        );
      } finally {
        await fd.close();
      }
      const stat = await fs.stat(target);
      return { bytes: stat.size, contentType };
    }
  } catch {
    // Fall back to standard single-stream download below
  }

  const response = await fetchWith(url, headers, 90000);
  if (!response.ok || !response.body) {
    throw new Error(`فشل تنزيل المصدر — HTTP ${response.status}`);
  }

  const { Readable } = await import("node:stream");
  const { pipeline } = await import("node:stream/promises");
  const { createWriteStream } = await import("node:fs");

  await pipeline(
    Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
    createWriteStream(target),
  );

  const { statSync } = await import("node:fs");
  return {
    bytes: statSync(target).size,
    contentType: response.headers.get("content-type") ?? "application/octet-stream",
  };
}

const DIRECT_MEDIA_HINT = /\.(m3u8|mpd|mp4|m4v|mkv|webm|mov|ts|mp3|aac|m4a)(\?|#|$)/i;

function fromYtDlp(info: YtDlpInfo, pageUrl: string, secret?: string | null): ResolvedSource {
  const mediaUrl = infoMediaUrl(info);
  if (!mediaUrl) throw new Error("yt-dlp لم يجد مسار وسائط قابلًا للتنزيل");

  const formats = (info.formats ?? [])
    .filter((format) => format.url)
    .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))
    .slice(0, 8)
    .map((format) => ({
      url: format.url as string,
      bandwidth: format.tbr ? Math.round(format.tbr * 1000) : null,
      resolution:
        format.width && format.height
          ? `${format.width}x${format.height}`
          : format.resolution ?? null,
    }));

  return {
    kind: "ytdlp",
    // Download from the original page so yt-dlp can apply its own extractor and
    // refresh signed media URLs instead of us guessing them.
    mediaUrl: pageUrl,
    headers: sourceHeaders(secret, mediaUrl),
    isLive: Boolean(info.is_live || info.live_status === "is_live"),
    durationSec: info.duration ? Math.round(info.duration) : null,
    variants: formats,
    discovered: [pageUrl, mediaUrl].slice(0, 8),
    note: `yt-dlp (${info.extractor ?? info.extractor_key ?? "generic"}) — سحب فعلي للملف على السيرفر`,
    title: info.title?.slice(0, 120) ?? titleFrom(mediaUrl),
    playlist: null,
  };
}

/**
 * Ingest resolver used by the encoding pipeline. Direct media keeps the fast
 * native path. Web pages try yt-dlp first (real extractor), then the existing
 * HTML/iframe/JS crawler. No protection bypass is attempted in either path.
 */
export async function resolveIngestSource(
  input: string,
  secret?: string | null,
  preferredHeight = 720,
): Promise<ResolvedSource> {
  const normalized = normalizeUrl(input);
  if (!normalized) throw new Error("الرابط غير صالح");
  assertHostAllowed(normalized);

  if (DIRECT_MEDIA_HINT.test(normalized)) {
    try {
      return await resolveSource(normalized, secret);
    } catch (nativeError) {
      try {
        const info = await ytDlpInfo(normalized, secret, undefined, preferredHeight);
        return fromYtDlp(info, normalized, secret);
      } catch {
        throw nativeError;
      }
    }
  }

  try {
    const info = await ytDlpInfo(normalized, secret, undefined, preferredHeight);
    const mediaUrl = infoMediaUrl(info);
    const protocol = infoProtocol(info);

    // For HLS, keep the existing segment feeder so live streams remain live.
    if (mediaUrl && (/m3u8/i.test(protocol) || /\.m3u8(\?|#|$)/i.test(mediaUrl))) {
      try {
        const resolved = await resolveSource(mediaUrl, secret);
        return {
          ...resolved,
          note: `yt-dlp استخرج مسار HLS (${info.extractor ?? "generic"})`,
          discovered: [normalized, mediaUrl, ...resolved.discovered].slice(0, 8),
          title: info.title ?? resolved.title,
        };
      } catch {
        // If the signed HLS URL cannot be consumed directly, yt-dlp will
        // download it from the original page below.
      }
    }

    return fromYtDlp(info, normalized, secret);
  } catch {
    // yt-dlp could not extract the page: try the static crawler, then a real
    // browser pass for JavaScript/iframe/network-generated players.
    return resolveWithBrowserFallback(normalized, secret);
  }
}

/**
 * Last-resort extraction for pages whose stream is created by JavaScript or
 * only appears as a network media request. Uses the existing Playwright engine;
 * never bypasses DRM, WAF or authentication.
 */
async function resolveWithBrowserFallback(
  pageUrl: string,
  secret?: string | null,
): Promise<ResolvedSource> {
  let nativeError: unknown = null;
  try {
    return await resolveSource(pageUrl, secret);
  } catch (error) {
    nativeError = error;
  }

  try {
    const { runBrowserRecon } = await import("@/lib/server/recon");
    const recon = await runBrowserRecon({ url: pageUrl, secret, waitMs: 7000 });

    const nonDrm = recon.streams.filter((stream) => stream.drm.length === 0);
    const usable = nonDrm.filter((stream) => stream.accessible !== false);
    const candidates = usable.length > 0 ? usable : nonDrm;

    const ordered = [
      ...candidates.filter((stream) => stream.kind === "hls"),
      ...candidates.filter((stream) => stream.kind === "file"),
      ...candidates.filter((stream) => stream.kind === "dash"),
    ];

    if (ordered.length === 0) {
      if (recon.streams.some((stream) => stream.drm.length > 0)) {
        throw new Error(
          "تم اكتشاف البث داخل الصفحة لكنه محمي بـ DRM (Widevine/PlayReady/FairPlay) — لا يتم تجاوز DRM.",
        );
      }
      throw nativeError;
    }

    for (const pick of ordered.slice(0, 6)) {
      const mergedHeaders: Record<string, string> = {
        ...sourceHeaders(secret, pick.url),
        referer: pick.fromFrame || recon.finalUrl || pageUrl,
        ...(pick.requestHeaders ?? {}),
      };

      if (pick.kind === "hls") {
        try {
          const resolved = await resolvePlaylist(
            pick.url,
            mergedHeaders,
            "hls",
            [pageUrl, pick.url],
          );
          return {
            ...resolved,
            headers: mergedHeaders,
            note: "تم استخراج مسار HLS ديناميكيًا من شبكة المتصفح والإطارات",
            discovered: [pageUrl, pick.url, ...resolved.discovered].slice(0, 8),
            title: recon.title || resolved.title,
          };
        } catch {
          // If direct playlist fetch needs yt-dlp's native downloader, fall through
          return {
            kind: "ytdlp",
            mediaUrl: pick.url,
            headers: mergedHeaders,
            isLive: false,
            durationSec: null,
            variants: [],
            discovered: [pageUrl, pick.url],
            note: "تم استخراج مسار HLS عبر المتصفح وتجهيزه للسحب عبر yt-dlp",
            title: recon.title || titleFrom(pick.url),
            playlist: null,
          };
        }
      }

      return {
        kind: "ytdlp",
        mediaUrl: pick.url,
        headers: mergedHeaders,
        isLive: false,
        durationSec: null,
        variants: [],
        discovered: [pageUrl, pick.url],
        note: `تم اكتشاف المصدر (${pick.kind.toUpperCase()}) عبر محرك المتصفح وتجهيزه للسحب`,
        title: recon.title || titleFrom(pick.url),
        playlist: null,
      };
    }

    throw nativeError;
  } catch (browserErr) {
    if (browserErr instanceof Error && /DRM/.test(browserErr.message)) {
      throw browserErr;
    }
    throw nativeError instanceof Error
      ? nativeError
      : new Error("تعذّر العثور على مسار بث قابل للسحب في الصفحة أو الإطارات بعد الفحص الكامل.");
  }
}
