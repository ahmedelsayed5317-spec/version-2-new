import "server-only";

export type FingerprintCategory =
  | "page"
  | "hls-master"
  | "hls-media"
  | "m3u-audio"
  | "dash"
  | "mp4"
  | "fmp4"
  | "cmaf"
  | "mpeg-ts"
  | "m4s"
  | "webm"
  | "audio"
  | "mse-blob"
  | "websocket-media"
  | "unknown";

export type ProtocolFingerprint = {
  category: FingerprintCategory;
  protocol: string;
  container: string | null;
  transport: string;
  adaptive: boolean;
  isManifest: boolean;
  codecs: string[];
  encryption: string[];
  drm: string[];
  confidence: number;
  evidence: string[];
  contentType: string | null;
};

const DRM_UUIDS: { uuid: string; name: string }[] = [
  { uuid: "edef8ba9-79d6-4ace-a3c8-27dcd51d21ed", name: "Widevine" },
  { uuid: "9a04f079-9840-4286-ab92-e65be0885f95", name: "PlayReady" },
  { uuid: "94ce86fb-07ff-4f43-adb8-93d2fa968ca2", name: "FairPlay" },
  { uuid: "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b", name: "ClearKey (CENC)" },
  { uuid: "e2719d58-a985-b3c9-781a-b030af78d30e", name: "ClearKey" },
];

export function detectDrm(text: string) {
  const lower = text.toLowerCase();
  return DRM_UUIDS.filter((entry) => lower.includes(entry.uuid)).map((entry) => entry.name);
}

export function detectEncryption(text: string) {
  const schemes = new Set<string>();
  if (/METHOD=AES-128/i.test(text)) schemes.add("AES-128");
  if (/METHOD=SAMPLE-AES/i.test(text)) schemes.add("SAMPLE-AES");
  if (/<cenc:pssh|<ms:pro|<ContentProtection/i.test(text)) schemes.add("CENC");
  if (/schm|cbcs|cenc/i.test(text) && /<MPD/i.test(text)) schemes.add("CENC");
  if (/skd:\/\//i.test(text)) schemes.add("FairPlay SAMPLE-AES");
  return [...schemes];
}

export function detectCodecs(text: string) {
  const codecs = new Set<string>();
  for (const match of text.matchAll(/CODECS="([^"]+)"/gi)) {
    for (const codec of match[1].split(",")) {
      const clean = codec.trim().toLowerCase();
      if (clean) codecs.add(clean);
    }
  }
  for (const match of text.matchAll(/codecs="([^"]+)"/gi)) {
    for (const codec of match[1].split(",")) {
      const clean = codec.trim().toLowerCase();
      if (clean) codecs.add(clean);
    }
  }
  const families: [RegExp, string][] = [
    [/avc1|avc3|h264/i, "h264"],
    [/hvc1|hev1|h265/i, "h265"],
    [/av01/i, "av1"],
    [/vp0?9/i, "vp9"],
    [/vp0?8/i, "vp8"],
    [/mp4a|aac/i, "aac"],
    [/opus/i, "opus"],
    [/ec-3|ac-3/i, "ac3"],
  ];
  for (const [pattern, label] of families) {
    if (pattern.test(text)) codecs.add(label);
  }
  return [...codecs];
}

function textFingerprint(text: string): Partial<ProtocolFingerprint> | null {
  const head = text.slice(0, 4096);

  if (head.includes("<MPD")) {
    return {
      category: "dash",
      protocol: "MPEG-DASH",
      container: "mpd/xml",
      transport: "HTTP progressive (adaptive)",
      adaptive: /<AdaptationSet|<Representation/i.test(text),
      isManifest: true,
      codecs: detectCodecs(text),
      encryption: detectEncryption(text),
      drm: detectDrm(text),
      confidence: 0.99,
      evidence: ["مستند XML يحتوي <MPD", "<AdaptationSet/<Representation> موجود"],
    };
  }

  if (head.startsWith("#EXTM3U") || text.includes("#EXTM3U")) {
    const hasMaster = /#EXT-X-STREAM-INF/i.test(text);
    const hasSegments = /#EXTINF/i.test(text);
    const isHls = /#EXT-X-(TARGETDURATION|VERSION|MEDIA-SEQUENCE|ENDLIST)/i.test(text);
    return {
      category: hasMaster ? "hls-master" : hasSegments ? "hls-media" : "m3u-audio",
      protocol: hasMaster ? "HLS master playlist" : hasSegments ? "HLS media playlist" : "M3U/M3U8 playlist",
      container: "m3u8",
      transport: "HTTP Live Streaming (adaptive)" + (hasMaster ? "" : " / segments"),
      adaptive: hasMaster,
      isManifest: true,
      codecs: detectCodecs(text),
      encryption: detectEncryption(text),
      drm: detectDrm(text),
      confidence: hasMaster || hasSegments ? 0.99 : isHls ? 0.9 : 0.7,
      evidence: [
        hasMaster ? "وسم #EXT-X-STREAM-INF" : hasSegments ? "وسوم #EXTINF لمقاطع" : "ترويسة #EXTM3U فقط",
        isHls ? "ترويسات HLS (#EXT-X-*)" : "بنية playlist عامة",
      ],
    };
  }

  return null;
}

/** Container sniffing works on bytes, so renamed/extension-less inputs still work. */
function bytesFingerprint(buffer: Buffer): Partial<ProtocolFingerprint> | null {
  if (buffer.length < 12) return null;

  const ascii = buffer.subarray(0, 12).toString("latin1");
  const boxType = ascii.slice(4, 8);

  if (boxType === "ftyp") {
    const brand = ascii.slice(8, 12).toLowerCase();
    const text = buffer.toString("latin1");
    const fragmented = /moof|mvex|sidx/.test(text);
    const cmaf = fragmented && /cmf2|cmfc|iso6/.test(brand);
    return {
      category: cmaf ? "cmaf" : fragmented ? "fmp4" : "mp4",
      protocol: cmaf ? "CMAF (fragmented MP4)" : fragmented ? "Fragmented MP4" : "MP4 progressive",
      container: `iso-bmff (${brand})`,
      transport: fragmented ? "HTTP segments (moof/mdat)" : "HTTP progressive",
      adaptive: fragmented,
      isManifest: false,
      codecs: detectCodecs(buffer.toString("latin1").slice(0, 65536)),
      encryption: /pssh|senc|tenc/.test(text.slice(0, 200000)) ? ["CENC"] : [],
      drm: detectDrm(text.slice(0, 200000)),
      confidence: 0.97,
      evidence: [`صندوق ftyp بالعلامة ${brand}`, fragmented ? "يحتوي moof/mvex" : "بنية MP4 عادية"],
    };
  }

  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return {
      category: "webm",
      protocol: "WebM / Matroska",
      container: "ebml",
      transport: "HTTP progressive",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0.96,
      evidence: ["توقيع EBML 0x1A45DFA3"],
    };
  }

  if (buffer[0] === 0x47 && buffer.length > 188 && buffer[188] === 0x47) {
    const text = buffer.toString("latin1");
    return {
      category: "mpeg-ts",
      protocol: "MPEG-TS",
      container: "mpeg-ts",
      transport: "HTTP segments / broadcast",
      adaptive: false,
      isManifest: false,
      codecs: /avc|h264/i.test(text) ? ["h264"] : [],
      encryption: [],
      drm: detectDrm(text),
      confidence: 0.95,
      evidence: ["بايت تزامن 0x47 كل 188 بايت"],
    };
  }

  if (buffer.subarray(0, 8).toString("latin1") === "stypmoof" || buffer.subarray(4, 8).toString("latin1") === "styp") {
    return {
      category: "m4s",
      protocol: "fMP4 media segment (M4S)",
      container: "iso-bmff segment",
      transport: "HLS/DASH segment",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0.9,
      evidence: ["صندوق styp/moof لمقطع مفهرس"],
    };
  }

  if (
    buffer.subarray(0, 3).toString("latin1") === "ID3" ||
    (buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0)
  ) {
    return {
      category: "audio",
      protocol: "MPEG audio / ADTS AAC",
      container: "mp3/adts",
      transport: "HTTP progressive",
      adaptive: false,
      isManifest: false,
      codecs: buffer[0] === 0xff ? ["aac"] : ["mp3"],
      encryption: [],
      drm: [],
      confidence: 0.8,
      evidence: ["ترويسة ID3 أو إطار MPEG audio"],
    };
  }

  if (buffer.subarray(0, 4).toString("latin1") === "OggS") {
    return {
      category: "audio",
      protocol: "Ogg",
      container: "ogg",
      transport: "HTTP progressive",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0.9,
      evidence: ["توقيع OggS"],
    };
  }

  return null;
}

export type FingerprintInput = {
  url: string;
  contentType?: string | null;
  buffer?: Buffer | null;
  fromBrowser?: { blob: boolean; mse: boolean; websocket: boolean };
};

/**
 * Extensible fingerprinting: text detectors, then byte detectors, then browser
 * hints. Never relies on the file extension alone.
 */
export function fingerprint(input: FingerprintInput): ProtocolFingerprint {
  const base: ProtocolFingerprint = {
    category: "unknown",
    protocol: "غير معروف",
    container: null,
    transport: "unknown",
    adaptive: false,
    isManifest: false,
    codecs: [],
    encryption: [],
    drm: [],
    confidence: 0.1,
    evidence: [],
    contentType: input.contentType ?? null,
  };

  const text = input.buffer ? input.buffer.toString("utf8") : "";
  const fromText = text ? textFingerprint(text) : null;
  if (fromText) return { ...base, ...fromText } as ProtocolFingerprint;

  const fromBytes = input.buffer ? bytesFingerprint(input.buffer) : null;
  if (fromBytes) return { ...base, ...fromBytes } as ProtocolFingerprint;

  if (/text\/html|application\/xhtml/i.test(base.contentType ?? "")) {
    return {
      ...base,
      category: "page",
      protocol: "صفحة ويب (HTML)",
      container: "html",
      transport: "HTTP",
      confidence: 0.9,
      evidence: ["Content-Type يشير إلى HTML"],
    };
  }

  if (input.fromBrowser?.websocket) {
    return {
      ...base,
      category: "websocket-media",
      protocol: "WebSocket media delivery",
      transport: "WebSocket",
      confidence: 0.4,
      evidence: ["اتصال WebSocket أثناء الجلسة"],
    };
  }

  if (input.fromBrowser?.blob) {
    return {
      ...base,
      category: "mse-blob",
      protocol: "MSE / blob playback",
      container: "blob",
      transport: "MediaSource",
      adaptive: input.fromBrowser.mse,
      confidence: 0.5,
      evidence: [input.fromBrowser.mse ? "استخدام MediaSource/SourceBuffer" : "مصدر blob داخل الصفحة"],
    };
  }

  if (input.buffer && input.buffer.length > 0) {
    return {
      ...base,
      evidence: ["لم يتم التعرف على أي توقيع معروف — قد يكون الملف مقسّمًا أو محميًا"],
      confidence: 0.15,
    };
  }

  return base;
}

export async function fingerprintUrl(
  url: string,
  headers: Record<string, string>,
  probeBytes = 32768,
): Promise<ProtocolFingerprint> {
  try {
    const response = await fetch(url, {
      headers: { ...headers, range: `bytes=0-${probeBytes - 1}` },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const contentType = response.headers.get("content-type");
    const buffer = Buffer.from(await response.arrayBuffer());
    return {
      ...fingerprint({ url, contentType, buffer }),
      contentType: contentType ?? null,
    };
  } catch (error) {
    return {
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
      evidence: [error instanceof Error ? error.message.slice(0, 180) : "فشل الاتصال"],
      contentType: null,
    };
  }
}
