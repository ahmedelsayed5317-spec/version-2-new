import "server-only";

import type { StreamSource } from "@/lib/server/analysis-types";

const DRM_SYSTEMS: { pattern: RegExp; name: string }[] = [
  { pattern: /edef8ba9-79d6-4ace-a3c8-27dcd51d21ed/i, name: "Widevine" },
  { pattern: /9a04f079-9840-4286-ab92-e65be0885f95/i, name: "PlayReady" },
  { pattern: /94ce86fb-07ff-4f43-adb8-93d2fa968ca2/i, name: "FairPlay" },
  { pattern: /1077efec-c0b2-4d02-ace3-3c1e52e2fb4b/i, name: "ClearKey" },
];

export type ManifestAnalysis = {
  kind: "hls" | "dash";
  variants: {
    url: string;
    resolution: string | null;
    bandwidth: number | null;
    codecs: string | null;
  }[];
  encryption: string | null;
  drm: string[];
  keyUris: string[];
  licenseUrls: string[];
  live: boolean;
  segmentCount: number;
  durationSec: number | null;
  note: string;
};

function absolute(raw: string, base: string) {
  try {
    return new URL(raw.trim(), base).toString();
  } catch {
    return null;
  }
}

function attr(attrs: string, name: string) {
  return new RegExp(`${name}=("[^"]*"|[^,]*)`, "i").exec(attrs)?.[1]?.replace(/"/g, "") ?? null;
}

export function analyzeManifest(body: string, baseUrl: string): ManifestAnalysis | null {
  if (!body.includes("#EXTM3U") && !body.includes("<MPD")) return null;

  if (body.includes("<MPD")) {
    const variants: ManifestAnalysis["variants"] = [];
    const drm = new Set<string>();
    for (const entry of DRM_SYSTEMS) {
      if (entry.pattern.test(body)) drm.add(entry.name);
    }
    const licenseUrls = [
      ...body.matchAll(/<ms:laurl[^>]*licenseUrl="([^"]+)"/gi),
      ...body.matchAll(/https?:\/\/[^"'<\s]*(?:license|widevine|playready|fairplay|keyserver)[^"'<\s]*/gi),
    ]
      .map((match) => match[1] ?? match[0])
      .filter(Boolean);

    for (const match of body.matchAll(
      /<Representation\b([^>]*)>|<BaseURL>([^<]+)<\/BaseURL>/gi,
    )) {
      if (match[2]) {
        const resolved = absolute(match[2], baseUrl);
        if (resolved) {
          variants.push({ url: resolved, resolution: null, bandwidth: null, codecs: null });
        }
        continue;
      }
      const attrs = match[1] ?? "";
      const bandwidth = Number(attr(attrs, "bandwidth") ?? 0) || null;
      const codecs = attr(attrs, "codecs");
      const height = attr(attrs, "height");
      const width = attr(attrs, "width");
      variants.push({
        url: baseUrl,
        resolution: width && height ? `${width}x${height}` : null,
        bandwidth,
        codecs,
      });
    }

    return {
      kind: "dash",
      variants: variants.slice(0, 12),
      encryption: drm.size > 0 ? "ContentProtection" : null,
      drm: [...drm],
      keyUris: [],
      licenseUrls: [...new Set(licenseUrls)].slice(0, 4),
      live: /type="dynamic"/i.test(body),
      segmentCount: 0,
      durationSec: Number(/mediaPresentationDuration="PT([\d.]+)S"/i.exec(body)?.[1] ?? 0) || null,
      note: drm.size > 0 ? "DASH مع ContentProtection" : "DASH بدون حماية معروفة",
    };
  }

  const lines = body.split(/\r?\n/).map((line) => line.trim());
  const variants: ManifestAnalysis["variants"] = [];
  const keyUris = new Set<string>();
  const drm = new Set<string>();
  let encryption: string | null = null;
  let segmentCount = 0;
  let duration = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      const attrs = line.slice(18);
      let cursor = i + 1;
      while (cursor < lines.length && (lines[cursor].startsWith("#") || !lines[cursor])) {
        cursor += 1;
      }
      const target = absolute(lines[cursor] ?? "", baseUrl);
      const bandwidth = Number(attr(attrs, "BANDWIDTH") ?? 0) || null;
      if (target) {
        variants.push({
          url: target,
          resolution: attr(attrs, "RESOLUTION"),
          bandwidth,
          codecs: attr(attrs, "CODECS"),
        });
      }
      continue;
    }

    if (line.startsWith("#EXT-X-KEY:") || line.startsWith("#EXT-X-SESSION-KEY:")) {
      const method = attr(line, "METHOD");
      const uri = attr(line, "URI");
      if (method && method !== "NONE") {
        encryption = encryption ?? method;
        if (/SAMPLE-AES/i.test(method)) {
          drm.add("Sample-AES / FairPlay");
        }
      }
      if (uri) {
        const resolved = absolute(uri, baseUrl) ?? uri;
        keyUris.add(resolved);
        for (const entry of DRM_SYSTEMS) {
          if (entry.pattern.test(resolved)) drm.add(entry.name);
        }
        if (/fairplay|skd:\/\//i.test(resolved)) drm.add("FairPlay");
        if (/widevine|wv/i.test(resolved)) drm.add("Widevine");
      }
      continue;
    }

    if (line.startsWith("#EXTINF:")) {
      segmentCount += 1;
      duration += Number.parseFloat(line.slice(8)) || 0;
      continue;
    }

    if (!line.startsWith("#") && /\.(ts|m4s|aac|mp3)(\?|$)/i.test(line)) {
      segmentCount += 1;
    }
  }

  if (variants.length === 0 && body.includes("#EXTINF")) {
    variants.push({ url: baseUrl, resolution: null, bandwidth: null, codecs: null });
  }

  return {
    kind: "hls",
    variants: variants.slice(0, 12),
    encryption,
    drm: [...drm],
    keyUris: [...keyUris].slice(0, 4),
    licenseUrls: [],
    live: !/#EXT-X-ENDLIST/i.test(body),
    segmentCount,
    durationSec: duration > 0 ? Math.round(duration) : null,
    note: encryption ? `HLS مشفّر بـ ${encryption}` : "HLS بدون تشفير",
  };
}

export async function fetchManifest(url: string, headers: Record<string, string>) {
  const response = await fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return null;
  const body = await response.text();
  return { status: response.status, body, analysis: analyzeManifest(body, response.url || url) };
}

/** Probe accessibility without downloading a whole segment. */
export async function probeAccess(url: string, headers: Record<string, string>) {
  try {
    const response = await fetch(url, {
      headers: { ...headers, range: "bytes=0-1024" },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    return {
      status: response.status,
      accessible: response.ok || response.status === 206,
      requiresAuth: response.status === 401 || response.status === 403,
      contentType: response.headers.get("content-type"),
    };
  } catch {
    return { status: null, accessible: false, requiresAuth: false, contentType: null };
  }
}

export function toSources(
  url: string,
  analysis: ManifestAnalysis,
  status: number | null,
): StreamSource[] {
  if (analysis.variants.length === 0) {
    return [
      {
        url,
        kind: analysis.kind,
        variant: "manifest",
        resolution: null,
        bandwidth: null,
        codecs: null,
        encryption: analysis.encryption,
        drm: analysis.drm,
        accessible: status ? status < 400 : null,
        status,
        duplicateOf: null,
      },
    ];
  }

  return analysis.variants.map((variant) => ({
    url: variant.url === url ? url : variant.url,
    kind: analysis.kind,
    variant: analysis.kind === "hls" && variant.url !== url ? "media" : "manifest",
    resolution: variant.resolution,
    bandwidth: variant.bandwidth,
    codecs: variant.codecs,
    encryption: analysis.encryption,
    drm: analysis.drm,
    accessible: null,
    status,
    duplicateOf: null,
  }));
}
