import "server-only";

import { createCipheriv } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

import type { StreamRow } from "@/db/schema";
import { jobDir, pickProfile } from "@/lib/server/ffmpeg";
import { getStreamByToken } from "@/lib/server/pipeline";

const SEGMENT_PATTERN = /^[A-Za-z0-9_-]+\.(ts|m4s|mp4|aac)$/;

const globalForHlsCache = globalThis as typeof globalThis & {
  __basmaJobCache?: Map<string, { row: StreamRow; expiresAt: number }>;
};
const jobCache = (globalForHlsCache.__basmaJobCache ??= new Map());

/** Fast in-memory job lookup (3s TTL) so high-rate OBS segment polling skips DB roundtrips. */
export async function getStreamFast(token: string): Promise<StreamRow | null> {
  const now = Date.now();
  const cached = jobCache.get(token);
  if (cached && cached.expiresAt > now) {
    return cached.row;
  }
  const row = await getStreamByToken(token);
  if (row) {
    jobCache.set(token, { row, expiresAt: now + 3000 });
    if (jobCache.size > 200) {
      const oldestKey = jobCache.keys().next().value;
      if (oldestKey) jobCache.delete(oldestKey);
    }
  }
  return row;
}

export function getBaseUrl(request: Request) {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const headers = request.headers;
  const forwardedHost = headers.get("x-forwarded-host");
  const host = forwardedHost ?? headers.get("host") ?? "localhost:3000";
  const proto =
    headers.get("x-forwarded-proto") ??
    (/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host) ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

export function masterPlaylist(job: StreamRow, encrypted = false) {
  const profile = pickProfile(job.token, job.targetHeight, job.targetFps);
  const bandwidth = (profile.bitrate + profile.audioBitrate) * 1000;
  const targetPlaylist = encrypted ? "encrypted-stream.m3u8" : "stream.m3u8";

  const lines = [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    "#EXT-X-INDEPENDENT-SEGMENTS",
    `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},AVERAGE-BANDWIDTH=${bandwidth},RESOLUTION=${profile.resolutionLabel},FRAME-RATE=${profile.fps}.000,CODECS="${profile.codecsAttr}"`,
    targetPlaylist,
  ];
  return `${lines.join("\n")}\n`;
}

function normalizeMediaPlaylist(
  playlist: string,
  options: { isLive: boolean; encrypted: boolean; ivHex: string | null },
) {
  const hasEndList = /#EXT-X-ENDLIST/i.test(playlist);
  const lines = playlist.split(/\r?\n/);
  const out: string[] = [];
  let injectedKey = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (/^#EXT-X-PLAYLIST-TYPE:/i.test(trimmed)) {
      if (!options.isLive && hasEndList) {
        out.push("#EXT-X-PLAYLIST-TYPE:VOD");
      } else if (!options.isLive) {
        out.push("#EXT-X-PLAYLIST-TYPE:EVENT");
      }
      continue;
    }

    if (/^#EXT-X-KEY:/i.test(trimmed)) continue;

    if (trimmed.startsWith("#EXTINF:") && options.encrypted && !injectedKey) {
      const ivPart = options.ivHex ? `,IV=0x${options.ivHex}` : "";
      out.push(`#EXT-X-KEY:METHOD=AES-128,URI="key.ts"${ivPart}`);
      injectedKey = true;
    }

    if (trimmed.startsWith("#")) {
      out.push(trimmed);
      continue;
    }

    const segFile = path.posix.basename(trimmed);
    out.push(options.encrypted ? `enc_${segFile}` : segFile);
  }

  return `${out.join("\n")}\n`;
}

export async function mediaPlaylistAsync(job: StreamRow, encrypted = false) {
  const dir = jobDir(job.token);
  const file = path.join(dir, "index.m3u8");
  let playlist: string;
  try {
    playlist = await fsp.readFile(file, "utf8");
  } catch {
    return null;
  }
  if (!playlist.includes("#EXTM3U") || !playlist.includes("#EXTINF")) return null;

  // Never advertise ENDLIST to the player. Many sources emit it during short
  // publish gaps; stripping it keeps OBS polling instead of stopping early.
  playlist = playlist.replace(/^#EXT-X-ENDLIST\s*$/gim, "").trimEnd() + "\n";

  let ivHex: string | null = null;
  if (encrypted) {
    try {
      ivHex = (await fsp.readFile(path.join(dir, "enc.iv"), "utf8")).trim() || null;
    } catch {
      ivHex = null;
    }
  }

  return normalizeMediaPlaylist(playlist, {
    isLive: job.isLive,
    encrypted,
    ivHex,
  });
}

export async function encryptionKeyAsync(token: string): Promise<Buffer | null> {
  try {
    return await fsp.readFile(path.join(jobDir(token), "enc.key"));
  } catch {
    return null;
  }
}

export function encryptionIv(token: string): Buffer | null {
  try {
    const hex = fs.readFileSync(path.join(jobDir(token), "enc.iv"), "utf8").trim();
    if (/^[0-9a-f]{32}$/i.test(hex)) return Buffer.from(hex, "hex");
    return null;
  } catch {
    return null;
  }
}

export async function segmentFileAsync(token: string, name: string): Promise<Buffer | null> {
  const isEncryptedRequest = name.startsWith("enc_");
  const cleanName = isEncryptedRequest ? name.slice(4) : name;
  if (!SEGMENT_PATTERN.test(cleanName)) return null;

  let raw: Buffer;
  try {
    raw = await fsp.readFile(path.join(jobDir(token), cleanName));
  } catch {
    return null;
  }

  if (!isEncryptedRequest) return raw;

  const key = await encryptionKeyAsync(token);
  const iv = encryptionIv(token) ?? Buffer.alloc(16, 0);
  if (!key || key.length !== 16) return raw;

  const cipher = createCipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([cipher.update(raw), cipher.final()]);
}

export function segmentContentType(name: string) {
  if (name.endsWith(".ts")) return "video/mp2t";
  if (name.endsWith(".m4s") || name.endsWith(".mp4")) return "video/mp4";
  if (name.endsWith(".aac")) return "audio/aac";
  return "application/octet-stream";
}

export function playlistResponse(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "application/vnd.apple.mpegurl; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate, max-age=0",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, HEAD, OPTIONS",
      "access-control-allow-headers": "Range, Origin, Accept, Content-Type",
      "access-control-expose-headers": "Content-Length, Content-Range, Content-Type",
    },
  });
}
