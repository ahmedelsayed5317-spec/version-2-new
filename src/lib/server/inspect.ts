import "server-only";

import {
  decodeEmbeddedPayloads,
  inspectDocument,
  looksDrmProtected,
  unescapeLayers,
} from "@/lib/server/extract";
import { isBlockedTarget, sourceHeaders } from "@/lib/server/source";
import type {
  CandidateKind,
  InspectCandidate,
  InspectReport,
  InspectResource,
} from "@/lib/types";

const MAX_FETCHES = 24;
const FETCH_TIMEOUT = 15000;

const PLAYERS: { match: RegExp; name: string; note: string }[] = [
  {
    match: /youtube(?:-nocookie)?\.com\/embed\/([\w-]{6,})/i,
    name: "YouTube",
    note: "مشغّل YouTube — استخدم رابط البث المباشر (HLS) الخاص بالقناة بدل الإطار.",
  },
  {
    match: /player\.vimeo\.com\/video\/(\d+)/i,
    name: "Vimeo",
    note: "مشغّل Vimeo — محتاج رابط الفيديو المباشر من صاحب المحتوى.",
  },
  {
    match: /dailymotion\.com\/embed\/video\/([\w]+)/i,
    name: "Dailymotion",
    note: "مشغّل Dailymotion — الإطار مش ملف بث مباشر.",
  },
  {
    match: /ok\.ru\/videoembed\/(\d+)/i,
    name: "OK.ru",
    note: "مشغّل OK.ru — الإطار مش ملف بث مباشر.",
  },
  {
    match: /(?:facebook\.com|fb\.watch)\/plugins\/video\.php/i,
    name: "Facebook",
    note: "مشغّل Facebook — محتاج رابط HLS من صفحة الناشر.",
  },
  {
    match: /player\.twitch\.tv/i,
    name: "Twitch",
    note: "مشغّل Twitch — استخدم رابط HLS الرسمي للقناة.",
  },
];

const API_HINT =
  /["'`]((?:\/|https?:\/\/)[A-Za-z0-9._~\/?=&-]*(?:stream|play|video|hls|live|media|manifest|source|vod|watch|embed)[A-Za-z0-9._~\/?=&-]*)["'`]/gi;

const CHUNK_HINT = /["'`]([^"'`\s]{2,200}\.(?:js|json))["'`]/gi;

/** Dean Edwards packer is still used to hide player configs. Unpack it. */
function unpackPacker(source: string) {
  const output: string[] = [];
  const pattern =
    /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/g;

  for (const match of source.matchAll(pattern)) {
    try {
      const payload = match[1].replace(/\\'/g, "'").replace(/\\\\/g, "\\");
      const words = match[4].split("|");
      const decoded = payload.replace(/\b[\w$]+\b/g, (word) => {
        const index = Number.parseInt(word, 36);
        return words[index] && words[index].length > 0 ? words[index] : word;
      });
      output.push(decoded);
    } catch {
      // ignore malformed packer payloads
    }
  }

  return output;
}

function stringsFromSource(source: string) {
  const strings: string[] = [];
  for (const match of source.matchAll(/["'`]([^"'`\n\r]{6,600})["'`]/g)) {
    strings.push(match[1]);
  }
  return strings;
}

function urlBase(raw: string, base: string) {
  try {
    return new URL(unescapeLayers(raw).trim(), base).toString();
  } catch {
    return null;
  }
}

function kindOf(raw: string): CandidateKind | null {
  if (/\.m3u8(\?|#|$)/i.test(raw) || /format=m3u8|type=hls/i.test(raw)) return "hls";
  if (/\.mpd(\?|#|$)/i.test(raw) || /format=mpd|type=dash/i.test(raw)) return "dash";
  if (/\.(mp4|m4v|mkv|webm|mov|flv|mp3|m4a|aac|ts)(\?|#|$)/i.test(raw)) return "file";
  return null;
}

function scoreOf(url: string, kind: CandidateKind | "embed") {
  let score = 0;
  if (kind === "hls") score += 26;
  if (kind === "dash") score += 14;
  if (kind === "file") score += 10;
  if (kind === "embed") score += 3;
  if (/master|playlist|manifest|index|live|main/i.test(url)) score += 7;
  if (/m3u8/i.test(url)) score += 5;
  if (/token=|expires=|signature=|hdnts=/i.test(url)) score += 4;
  if (/ads?|preroll|sprite|thumb|poster|trailer|preview|logo|icon/i.test(url)) score -= 14;
  return score;
}

export async function inspectPage(options: {
  url: string;
  secret?: string | null;
}): Promise<InspectReport> {
  const startedAt = Date.now();
  const warnings: string[] = [];
  const notes: string[] = [];
  const resources: InspectResource[] = [];
  const candidates = new Map<string, InspectCandidate>();

  let fetches = 0;
  let decodedPayloads = 0;
  let needsLogin = false;
  let drm = false;

  const fetchOnce = async (url: string, referer?: string) => {
    if (isBlockedTarget(url)) {
      throw new Error("العنوان ده غير مسموح بفحصه");
    }
    fetches += 1;
    const headers = sourceHeaders(options.secret, url);
    if (referer) headers.referer = referer;
    const response = await fetch(url, {
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    });
    const type = response.headers.get("content-type") ?? "";
    return { response, type };
  };

  const addCandidate = (
    rawUrl: string | null,
    foundIn: string,
    note = "",
  ) => {
    if (!rawUrl) return;
    const kind = kindOf(rawUrl);
    if (!kind) return;
    const existing = candidates.get(rawUrl);
    const score = scoreOf(rawUrl, kind);
    if (existing && existing.score >= score) return;
    candidates.set(rawUrl, { url: rawUrl, kind, score, foundIn, note });
  };

  const first = await fetchOnce(options.url);
  if (!first.response.ok) {
    throw new Error(`الصفحة رجّعت HTTP ${first.response.status}`);
  }

  const finalUrl = first.response.url || options.url;
  const rootType = first.type;
  const isMedia =
    /mpegurl|dash\+xml|^video\/|^audio\//i.test(rootType) ||
    Boolean(kindOf(finalUrl));

  if (isMedia) {
    const body = await first.response.text();
    if (looksDrmProtected(body)) {
      drm = true;
      warnings.push("الملف محمي بـ DRM — مينفعش معالجته.");
    }
    addCandidate(finalUrl, "الصفحة نفسها", "رابط وسائط مباشر");
    resources.push({
      url: finalUrl,
      type: rootType || "media",
      status: first.response.status,
      bytes: body.length,
    });
    return {
      inputUrl: options.url,
      finalUrl,
      status: first.response.status,
      title: null,
      candidates: [...candidates.values()].sort((a, b) => b.score - a.score),
      resources,
      warnings,
      notes,
      needsLogin,
      drm,
      decodedPayloads,
      tookMs: Date.now() - startedAt,
    };
  }

  const html = await first.response.text();
  resources.push({
    url: finalUrl,
    type: rootType || "text/html",
    status: first.response.status,
    bytes: html.length,
  });

  const title = /<title[^>]*>([^<]{1,160})<\/title>/i.exec(html)?.[1]?.trim() ?? null;

  if (looksDrmProtected(html)) {
    drm = true;
    warnings.push(
      "الصفحة تستخدم DRM (Widevine / PlayReady / FairPlay) — المحتوى مشفّر ومش هيتفتح هنا.",
    );
  }

  const queue: { url: string; body: string; type: "html" | "js" | "json"; depth: number }[] = [
    { url: finalUrl, body: html, type: "html", depth: 0 },
  ];
  const visited = new Set<string>([finalUrl]);

  // meta refresh / js redirect on the entry page
  const metaRefresh = /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>\s]+)/i.exec(html)?.[1];
  if (metaRefresh) {
    const target = urlBase(metaRefresh, finalUrl);
    if (target) notes.push(`الصفحة تعمل تحويل تلقائي إلى: ${target}`);
  }

  for (const player of PLAYERS) {
    const match = player.match.exec(html);
    if (!match) continue;
    candidates.set(`embed:${player.name}:${match[1]}`, {
      url: match[0],
      kind: "embed",
      score: scoreOf(match[0], "embed"),
      foundIn: "مشغّل مضمّن",
      note: player.note,
    });
  }

  while (queue.length > 0 && fetches < MAX_FETCHES) {
    const current = queue.shift()!;

    if (current.type === "html") {
      const doc = inspectDocument(current.body, current.url, current.depth === 0 ? "page" : "iframe");
      needsLogin = needsLogin || doc.needsLogin;
      drm = drm || doc.drmHints;

      for (const candidate of doc.candidates) {
        addCandidate(candidate.url, current.url === finalUrl ? "الصفحة" : "إطار/ملف");
      }

      if (doc.needsLogin) {
        warnings.push(
          "الصفحة فيها حقل تسجيل دخول. لو المحتوى متاح لحسابك، ضع الكوكي/التوكن في خانة «المصدر محمي» — إحنا مش بنكسر كلمات المرور.",
        );
      }

      // Same-origin resources, player bundles first, heavy vendor libs last.
      const score = (candidate: string) => {
        let value = 0;
        if (/(player|hls|dash|video|stream|demo|app|main|config|index|bundle|chunk|manifest)/i.test(candidate)) {
          value += 12;
        }
        if (/jquery|bootstrap|fontawesome|analytics|gtag|ace\.js|filesaver|popper|lodash|react|vendor/i.test(candidate)) {
          value -= 25;
        }
        return value;
      };

      const sameOriginScripts: string[] = [];
      for (const script of doc.scripts) {
        try {
          if (new URL(script).origin === new URL(current.url).origin) {
            sameOriginScripts.push(script);
          }
        } catch {
          // ignore malformed URL
        }
      }
      sameOriginScripts.sort((a, b) => score(b) - score(a));

      const next: string[] = sameOriginScripts.slice(0, 6);
      next.push(...doc.iframes.slice(0, 3));

      for (const candidate of next) {
        if (visited.has(candidate) || fetches >= MAX_FETCHES) continue;
        visited.add(candidate);
        try {
          const { response, type } = await fetchOnce(candidate, current.url);
          const body = await response.text();
          resources.push({
            url: candidate,
            type: type || "unknown",
            status: response.status,
            bytes: body.length,
          });
          const isScript = /javascript|ecmascript|\.js(\?|$)/i.test(type + candidate);
          queue.push({
            url: candidate,
            body,
            type: isScript ? "js" : "html",
            depth: current.depth + 1,
          });
        } catch {
          // resource unreachable; continue
        }
      }
      continue;
    }

    // JS or JSON resource: mine it for stream URLs, chunk files and API paths.
    const unpacked = unpackPacker(current.body);
    const decoded = decodeEmbeddedPayloads(current.body);
    const corpora = [
      current.body,
      unescapeLayers(current.body),
      ...unpacked,
      ...decoded,
    ];
    decodedPayloads += unpacked.length + decoded.length;
    const sourceLabel = `ملف ${current.type === "js" ? "JS" : "JSON"}`;

    const apiTargets = new Set<string>();
    for (const corpus of corpora) {
      // Raw URLs (including ones recovered from base64 / escaped payloads).
      for (const match of corpus.matchAll(
        /https?:\/\/[^\s"'<>\\)]+?\.(?:m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|mp3|m4a|aac|ts)(?:\?[^\s"'<>\\)]*)?/gi,
      )) {
        addCandidate(urlBase(match[0], current.url), sourceLabel);
      }

      for (const raw of stringsFromSource(corpus)) {
        const resolved = urlBase(raw, current.url);
        if (resolved) addCandidate(resolved, sourceLabel);
      }

      // Chunk files referenced by the player bundle.
      for (const match of corpus.matchAll(CHUNK_HINT)) {
        const resolved = urlBase(match[1], current.url);
        if (!resolved) continue;
        if (!/\.(js|json)(\?|$)/i.test(resolved)) continue;
        try {
          if (new URL(resolved).origin === new URL(current.url).origin) {
            apiTargets.add(resolved);
          }
        } catch {
          // ignore malformed URL
        }
      }

      // Likely data endpoints: paths containing stream/play/video/hls/live...
      for (const match of corpus.matchAll(API_HINT)) {
        const resolved = urlBase(match[1], current.url);
        if (!resolved) continue;
        try {
          if (new URL(resolved).origin === new URL(current.url).origin) {
            apiTargets.add(resolved);
          }
        } catch {
          // ignore malformed URL
        }
      }
    }

    const toFetch = [...apiTargets]
      .filter((target) => !visited.has(target))
      .slice(0, 5);

    for (const target of toFetch) {
      if (fetches >= MAX_FETCHES) break;
      visited.add(target);
      try {
        const { response, type } = await fetchOnce(target, current.url);
        if (!response.ok) continue;
        const body = await response.text();
        resources.push({
          url: target,
          type: type || "unknown",
          status: response.status,
          bytes: body.length,
        });
        if (body.length > 600_000) continue;

        const isScript =
          /javascript|ecmascript/i.test(type) || /\.js(\?|$)/i.test(target);
        queue.push({
          url: target,
          body,
          type: isScript ? "js" : "json",
          depth: current.depth + 1,
        });
        notes.push(
          `تمت قراءة ${isScript ? "ملف تشغيل" : "واجهة بيانات"}: ${target}`,
        );
      } catch {
        // ignore endpoint errors and keep scanning
      }
    }
  }

  if (candidates.size === 0) {
    warnings.push(
      needsLogin
        ? "مفيش روابط ظاهرة قبل تسجيل الدخول. ضع بيانات الوصول الخاصة بحسابك ثم أعد الفحص."
        : "مفيش روابط بث في الصفحة أو ملفاتها. جرّب رابط صفحة المشاهدة نفسها أو رابط m3u8 المباشر.",
    );
  }

  const hlsCount = [...candidates.values()].filter((item) => item.kind === "hls").length;
  if (hlsCount > 1) {
    notes.push(`تم العثور على ${hlsCount} روابط HLS — الأعلى جودة في الأول.`);
  }
  if (drm) {
    warnings.push("تم استثناء المحتوى المشفّر بـ DRM من نتائج الاستخدام.");
  }

  return {
    inputUrl: options.url,
    finalUrl,
    status: first.response.status,
    title,
    candidates: [...candidates.values()].sort((a, b) => b.score - a.score),
    resources,
    warnings: [...new Set(warnings)],
    notes: [...new Set(notes)],
    needsLogin,
    drm,
    decodedPayloads,
    tookMs: Date.now() - startedAt,
  };
}
