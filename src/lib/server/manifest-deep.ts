import "server-only";

import { detectCodecs, detectDrm, detectEncryption, fingerprint } from "@/lib/server/fingerprint";
import { probeAccess } from "@/lib/server/manifest";
import { sourceHeaders } from "@/lib/server/source";

export type CheckStatus = "pass" | "warn" | "fail" | "info";

export type ManifestCheck = {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
  evidence?: string;
};

export type DeepManifest = {
  url: string;
  kind: "hls" | "dash" | "unknown";
  status: number | null;
  contentType: string | null;
  live: boolean;
  durationSec: number | null;
  targetDuration: number | null;
  mediaSequence: number | null;
  segments: { url: string; duration: number }[];
  variants: {
    url: string;
    bandwidth: number | null;
    resolution: string | null;
    codecs: string[];
  }[];
  tracks: { type: string; language: string | null; name: string | null }[];
  encryption: string[];
  drm: string[];
  keyUris: string[];
  kidList: string[];
  pssh: { systemId: string; present: boolean }[];
  licenseUrls: string[];
  segmentChecks: {
    url: string;
    status: number | null;
    contentType: string | null;
    firstBytesHex: string;
    transportStreamSync: boolean;
  }[];
  checks: ManifestCheck[];
  notes: string[];
};

function abs(raw: string, base: string) {
  try {
    return new URL(raw.trim(), base).toString();
  } catch {
    return null;
  }
}

function attr(line: string, name: string) {
  return new RegExp(`${name}=("[^"]*"|[^,]*)`, "i").exec(line)?.[1]?.replace(/"/g, "") ?? null;
}

export async function analyzeDeep(
  url: string,
  secret?: string | null,
  verifySegments = true,
): Promise<DeepManifest> {
  const headers = sourceHeaders(secret, url);
  const result: DeepManifest = {
    url,
    kind: "unknown",
    status: null,
    contentType: null,
    live: false,
    durationSec: null,
    targetDuration: null,
    mediaSequence: null,
    segments: [],
    variants: [],
    tracks: [],
    encryption: [],
    drm: [],
    keyUris: [],
    kidList: [],
    pssh: [],
    licenseUrls: [],
    segmentChecks: [],
    checks: [],
    notes: [],
  };

  const response = await fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  result.status = response.status;
  result.contentType = response.headers.get("content-type");
  if (!response.ok) {
    result.checks.push({
      id: "manifest-http",
      name: "الوصول للمانيفست",
      status: "fail",
      detail: `المانيفست رجّع HTTP ${response.status}`,
    });
    return result;
  }

  const body = await response.text();
  const finalUrl = response.url || url;
  result.url = finalUrl;
  const fp = fingerprint({ url: finalUrl, contentType: result.contentType, buffer: Buffer.from(body) });
  result.encryption = detectEncryption(body);
  result.drm = detectDrm(body);
  result.kind = fp.category === "dash" ? "dash" : fp.category.startsWith("hls") || fp.category === "m3u-audio" ? "hls" : "unknown";

  result.checks.push({
    id: "format",
    name: "بصمة الصيغة",
    status: fp.category === "unknown" ? "fail" : "pass",
    detail: `${fp.protocol} · ثقة ${Math.round(fp.confidence * 100)}%`,
    evidence: fp.evidence.join(" · "),
  });

  if (result.kind === "dash") {
    result.live = /type="dynamic"/i.test(body);
    result.durationSec = Math.round(Number(/mediaPresentationDuration="PT([\d.]+)S"/i.exec(body)?.[1] ?? 0)) || null;
    const periods = body.match(/<Period\b/gi)?.length ?? 0;

    for (const match of body.matchAll(/<Representation\b([^>]*)>/gi)) {
      const attrs = match[1] ?? "";
      const template = /<SegmentTemplate[^>]+media="([^"]+)"/i.exec(body)?.[1] ?? null;
      const base = abs(template?.replace(/\$[^$]*\$/g, "1") ?? "", finalUrl);
      result.variants.push({
        url: base ?? finalUrl,
        bandwidth: Number(attr(attrs, "bandwidth") ?? 0) || null,
        resolution: attr(attrs, "width") && attr(attrs, "height") ? `${attr(attrs, "width")}x${attr(attrs, "height")}` : null,
        codecs: (attr(attrs, "codecs") ?? "").split(",").map((codec) => codec.trim()).filter(Boolean),
      });
    }

    for (const match of body.matchAll(/<ContentProtection[^>]*schemeIdUri="([^"]+)"/gi)) {
      result.keyUris.push(match[1]);
    }
    for (const match of body.matchAll(/default_KID="([^"]+)"/gi)) {
      result.kidList.push(match[1].replace(/-/g, "").toLowerCase());
    }
    const pssh = body.match(/<cenc:pssh[^>]*>([^<]+)</gi) ?? [];
    if (pssh.length > 0) {
      result.pssh.push({ systemId: result.keyUris[0] ?? "unknown", present: true });
    }
    for (const match of body.matchAll(/<BaseURL>([^<]+)<\/BaseURL>/gi)) {
      const resolved = abs(match[1], finalUrl);
      if (resolved) result.licenseUrls.push(resolved);
    }

    result.checks.push({
      id: "dash-structure",
      name: "بنية DASH",
      status: periods > 0 && result.variants.length > 0 ? "pass" : "fail",
      detail: `${periods} فترة · ${result.variants.length} تمثيل`,
    });
    result.checks.push({
      id: "dash-protection",
      name: "بيانات الحماية",
      status: result.drm.length > 0 || result.keyUris.length > 0 ? "info" : "pass",
      detail:
        result.drm.length > 0
          ? `أنظمة: ${result.drm.join(", ")} · KIDs: ${result.kidList.length}`
          : "لا توجد حماية معلنة في المانيفست",
      evidence: result.keyUris.slice(0, 3).join(" · ") || undefined,
    });
  } else if (result.kind === "hls") {
    const lines = body.split(/\r?\n/).map((line) => line.trim());
    let pending = 0;
    const durations: number[] = [];

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.startsWith("#EXT-X-TARGETDURATION:")) {
        result.targetDuration = Number(line.split(":")[1]) || null;
      } else if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
        result.mediaSequence = Number(line.split(":")[1]) || null;
      } else if (line.startsWith("#EXT-X-STREAM-INF:")) {
        const attrs = line.slice(18);
        let cursor = index + 1;
        while (cursor < lines.length && (lines[cursor].startsWith("#") || !lines[cursor])) cursor += 1;
        const target = abs(lines[cursor] ?? "", finalUrl);
        if (target) {
          result.variants.push({
            url: target,
            bandwidth: Number(attr(attrs, "BANDWIDTH") ?? 0) || null,
            resolution: attr(attrs, "RESOLUTION"),
            codecs: (attr(attrs, "CODECS") ?? "").split(",").map((codec) => codec.trim()).filter(Boolean),
          });
        }
        index = cursor;
      } else if (line.startsWith("#EXT-X-MEDIA:")) {
        result.tracks.push({
          type: attr(line, "TYPE") ?? "unknown",
          language: attr(line, "LANGUAGE"),
          name: attr(line, "NAME"),
        });
      } else if (line.startsWith("#EXT-X-KEY:") || line.startsWith("#EXT-X-SESSION-KEY:")) {
        const uri = attr(line, "URI");
        const method = attr(line, "METHOD");
        if (uri) {
          const resolved = abs(uri, finalUrl) ?? uri;
          result.keyUris.push(resolved);
          if (/widevine|wv/i.test(resolved)) result.drm.push("Widevine");
          if (/fairplay|skd/i.test(resolved)) result.drm.push("FairPlay");
          if (/playready|pr/i.test(resolved)) result.drm.push("PlayReady");
        }
        if (method && method !== "NONE" && !result.encryption.includes(method)) {
          result.encryption.push(method);
        }
      } else if (line.startsWith("#EXTINF:")) {
        pending = Number.parseFloat(line.slice(8)) || 0;
        durations.push(pending);
      } else if (line && !line.startsWith("#")) {
        const resolved = abs(line, finalUrl);
        if (resolved) result.segments.push({ url: resolved, duration: pending });
        pending = 0;
      }
    }

    result.live = !/#EXT-X-ENDLIST/i.test(body);
    result.durationSec = durations.reduce((sum, value) => sum + value, 0) || null;

    result.checks.push({
      id: "hls-segments",
      name: "مقاطع HLS",
      status: result.segments.length > 0 || result.variants.length > 0 ? "pass" : "fail",
      detail: `${result.segments.length} مقطع · ${result.variants.length} مسار جودة`,
    });

    if (result.targetDuration && durations.length > 0) {
      const longest = Math.max(...durations);
      const consistent = longest <= result.targetDuration + 0.5;
      result.checks.push({
        id: "hls-target-duration",
        name: "تناسق مدة المقطع",
        status: consistent ? "pass" : "warn",
        detail: `TARGETDURATION=${result.targetDuration} · أطول مقطع=${longest.toFixed(2)}s`,
      });
    }

    if (durations.length > 1) {
      const avg = durations.reduce((sum, value) => sum + value, 0) / durations.length;
      const outliers = durations.filter((value) => Math.abs(value - avg) > avg).length;
      result.checks.push({
        id: "hls-consistency",
        name: "اتساق الـ playlist",
        status: outliers === 0 ? "pass" : "warn",
        detail: outliers === 0 ? "كل المقاطع متقاربة المدة" : `${outliers} مقطعًا بمدة شاذة`,
      });
    }

    result.checks.push({
      id: "hls-encryption",
      name: "تشفير المقاطع",
      status: result.encryption.length > 0 ? "info" : "pass",
      detail:
        result.encryption.length > 0
          ? `المخططات: ${result.encryption.join(", ")} · DRM: ${result.drm.join(", ") || "بدون"}`
          : "المقاطع غير مشفّرة",
      evidence: result.keyUris.slice(0, 2).join(" · ") || undefined,
    });

    if (result.variants.length > 1) {
      const bandwidths = result.variants.map((variant) => variant.bandwidth ?? 0).filter(Boolean);
      const ladderOk = bandwidths.every((value, index) => index === 0 || value >= bandwidths[index - 1] * 0.4);
      result.checks.push({
        id: "hls-ladder",
        name: "تدرج الجودات",
        status: ladderOk ? "pass" : "warn",
        detail: bandwidths.map((value) => `${Math.round(value / 1000)}k`).join(" → ") || "بدون بتريت معلن",
      });
    }
  } else {
    result.checks.push({
      id: "manifest-unknown",
      name: "صيغة غير معروفة",
      status: "fail",
      detail: "المحتوى ليس مانيفست HLS أو DASH صالحًا",
    });
  }

  if (result.kind === "unknown" && fp.category !== "page") {
    return result;
  }

  // Segment integrity: first two media segments only.
  if (verifySegments && result.segments.length > 0) {
    for (const segment of result.segments.slice(0, 2)) {
      const access = await probeAccess(segment.url, headers);
      let firstBytesHex = "";
      let sync = false;
      try {
        const segmentResponse = await fetch(segment.url, {
          headers: { ...headers, range: "bytes=0-32" },
          signal: AbortSignal.timeout(12000),
        });
        if (segmentResponse.ok || segmentResponse.status === 206) {
          const bytes = Buffer.from(await segmentResponse.arrayBuffer());
          firstBytesHex = bytes.subarray(0, 8).toString("hex");
          sync = bytes[0] === 0x47;
        }
      } catch {
        // unreachable segment is reported via status
      }
      result.segmentChecks.push({
        url: segment.url,
        status: access.status,
        contentType: access.contentType,
        firstBytesHex,
        transportStreamSync: sync,
      });
    }

    const failed = result.segmentChecks.filter((check) => !check.status || check.status >= 400);
    result.checks.push({
      id: "segment-integrity",
      name: "سلامة المقاطع",
      status: failed.length === 0 ? "pass" : "fail",
      detail: `${result.segmentChecks.length - failed.length}/${result.segmentChecks.length} مقطعًا متاحًا`,
      evidence: failed[0]?.url,
    });
    result.checks.push({
      id: "segment-payload",
      name: "تحقق من الحمولة",
      status: result.segmentChecks.some((check) => check.transportStreamSync) ? "pass" : "warn",
      detail: result.segmentChecks.some((check) => check.transportStreamSync)
        ? "تم التعرف على تزامن MPEG-TS داخل المقطع"
        : "زيبات المقطع ليست MPEG-TS واضحة (قد يكون CMAF/fMP4 أو مشفّرًا)",
    });
  }

  return result;
}
