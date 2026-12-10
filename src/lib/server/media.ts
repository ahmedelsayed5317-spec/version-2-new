import "server-only";

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const run = promisify(execFile);
const localRequire = createRequire(path.join(process.cwd(), "package.json"));

let cachedFfprobe: string | null = null;

export function ffprobePath(): string {
  if (cachedFfprobe) return cachedFfprobe;
  const candidates: string[] = [];
  if (process.env.FFPROBE_PATH) candidates.push(process.env.FFPROBE_PATH);
  try {
    const installer = localRequire("ffprobe-static") as { path?: string };
    if (installer?.path) candidates.push(installer.path);
  } catch {
    // optional dependency
  }
  candidates.push("ffprobe");
  for (const candidate of candidates) {
    try {
      if (candidate === "ffprobe") {
        cachedFfprobe = candidate;
        return candidate;
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 0) {
        cachedFfprobe = candidate;
        return candidate;
      }
    } catch {
      // next candidate
    }
  }
  cachedFfprobe = "ffprobe";
  return cachedFfprobe;
}

export type MediaProbe = {
  format: string | null;
  formatLongName: string | null;
  durationSec: number | null;
  bitrate: number | null;
  size: number | null;
  streams: {
    type: string;
    codec: string;
    profile: string | null;
    width: number | null;
    height: number | null;
    fps: string | null;
    bitrate: number | null;
    sampleRate: string | null;
    channels: number | null;
    language: string | null;
  }[];
  validateOnly: {
    valid: boolean;
    error: string | null;
  };
};

type RawProbe = {
  format?: {
    format_name?: string;
    format_long_name?: string;
    duration?: string;
    bit_rate?: string;
    size?: string;
  };
  streams?: {
    codec_type?: string;
    codec_name?: string;
    profile?: string;
    width?: number;
    height?: number;
    avg_frame_rate?: string;
    r_frame_rate?: string;
    bit_rate?: string;
    sample_rate?: string;
    channels?: number;
    tags?: { language?: string };
  }[];
};

function mapProbe(raw: RawProbe): MediaProbe {
  return {
    format: raw.format?.format_name ?? null,
    formatLongName: raw.format?.format_long_name ?? null,
    durationSec: raw.format?.duration ? Math.round(Number(raw.format.duration)) : null,
    bitrate: raw.format?.bit_rate ? Number(raw.format.bit_rate) : null,
    size: raw.format?.size ? Number(raw.format.size) : null,
    streams: (raw.streams ?? []).map((stream) => ({
      type: stream.codec_type ?? "unknown",
      codec: stream.codec_name ?? "unknown",
      profile: stream.profile ?? null,
      width: stream.width ?? null,
      height: stream.height ?? null,
      fps: stream.avg_frame_rate ?? stream.r_frame_rate ?? null,
      bitrate: stream.bit_rate ? Number(stream.bit_rate) : null,
      sampleRate: stream.sample_rate ?? null,
      channels: stream.channels ?? null,
      language: stream.tags?.language ?? null,
    })),
    validateOnly: { valid: true, error: null },
  };
}

/** Probe a remote media URL: download a small head window, then inspect locally. */
export async function probeMedia(options: {
  url: string;
  headers?: Record<string, string>;
  maxBytes?: number;
}): Promise<MediaProbe> {
  const { url, headers = {}, maxBytes = 6 * 1024 * 1024 } = options;
  const tempFile = path.join(
    os.tmpdir(),
    `probe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.media`,
  );

  const isManifest = /\.m3u8(\?|#|$)/i.test(url) || /\.mpd(\?|#|$)/i.test(url);

  try {
    const response = await fetch(url, {
      headers: { ...headers, range: `bytes=0-${maxBytes - 1}` },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok && response.status !== 206) {
      return {
        format: null,
        formatLongName: null,
        durationSec: null,
        bitrate: null,
        size: null,
        streams: [],
        validateOnly: { valid: false, error: `HTTP ${response.status}` },
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (isManifest || /mpegurl|dash\+xml/i.test(contentType)) {
      const body = await response.text();
      const firstVariant =
        /^[^#\r\n]+\.(?:m3u8|mpd)(?:\?[^\r\n]*)?$/im.exec(body)?.[0] ?? null;
      const base = new URL(url);
      const target = firstVariant ? new URL(firstVariant.trim(), base).toString() : null;
      if (!target) {
        return {
          format: null,
          formatLongName: null,
          durationSec: null,
          bitrate: null,
          size: body.length,
          streams: [],
          validateOnly: {
            valid: body.includes("#EXTM3U") || body.includes("<MPD"),
            error: null,
          },
        };
      }
      return await probeMedia({ url: target, headers, maxBytes });
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(tempFile, buffer);

    const { stdout } = await run(
      ffprobePath(),
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        tempFile,
      ],
      { maxBuffer: 4 * 1024 * 1024, timeout: 30000 },
    );

    return mapProbe(JSON.parse(stdout) as RawProbe);
  } catch (error) {
    return {
      format: null,
      formatLongName: null,
      durationSec: null,
      bitrate: null,
      size: null,
      streams: [],
      validateOnly: {
        valid: false,
        error: error instanceof Error ? error.message : "ffprobe failed",
      },
    };
  } finally {
    try {
      fs.rmSync(tempFile, { force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}
