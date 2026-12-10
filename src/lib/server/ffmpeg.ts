import "server-only";

import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import type { Writable } from "node:stream";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { promisify } from "node:util";

import { ffprobePath } from "@/lib/server/media";
import type { ObsSpecs } from "@/lib/types";

const execFileAsync = promisify(execFile);
const localRequire = createRequire(path.join(process.cwd(), "package.json"));

let cachedPath: string | null = null;

function candidates(): (string | null)[] {
  const list: (string | null)[] = [];
  if (process.env.FFMPEG_PATH) list.push(process.env.FFMPEG_PATH);
  try {
    const installer = localRequire("@ffmpeg-installer/ffmpeg") as { path?: string };
    if (installer?.path) list.push(installer.path);
  } catch {
    // package not available
  }
  try {
    const staticPath = localRequire("ffmpeg-static") as string | null;
    if (staticPath) list.push(staticPath);
  } catch {
    // package not available
  }
  list.push("ffmpeg");
  return list;
}

export function ffmpegPath(): string {
  if (cachedPath) return cachedPath;
  for (const candidate of candidates()) {
    if (!candidate) continue;
    if (candidate === "ffmpeg") {
      cachedPath = candidate;
      return candidate;
    }
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 0) {
        cachedPath = candidate;
        return candidate;
      }
    } catch {
      // try next candidate
    }
  }
  cachedPath = "ffmpeg";
  return cachedPath;
}

export function dataRoot() {
  return path.join(process.cwd(), ".data", "hls");
}

export function jobDir(token: string) {
  return path.join(dataRoot(), token);
}

export function ensureJobDir(token: string) {
  const dir = jobDir(token);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function removeJobDir(token: string) {
  try {
    fs.rmSync(jobDir(token), { recursive: true, force: true });
  } catch {
    // ignore cleanup errors
  }
}

export type EncodeProfile = {
  preset: string;
  profile: "high" | "main";
  level: string;
  fps: number;
  gop: number;
  keyframeIntervalSec: number;
  bframes: number;
  height: number;
  resolutionLabel: string;
  bitrate: number;
  maxrate: number;
  bufsize: number;
  serviceId: number;
  pmtPid: number;
  startPid: number;
  audioBitrate: number;
  audioSampleRate: number;
  contrast: string;
  brightness: string;
  saturation: string;
  codecsAttr: string;
  hash: string;
};

// Bitrates calibrated to YouTube Live recommendations with strict CBR so
// YouTube never reports "poor quality / low bitrate / unstable reception".
const RESOLUTION_MAP: Record<
  number,
  { label: string; baseBitrate: number; minBitrate: number; level: string }
> = {
  1080: { label: "1920x1080", baseBitrate: 4500, minBitrate: 3800, level: "4.2" },
  720: { label: "1280x720", baseBitrate: 3200, minBitrate: 2600, level: "4.1" },
  480: { label: "854x480", baseBitrate: 1600, minBitrate: 1200, level: "3.1" },
  360: { label: "640x360", baseBitrate: 1000, minBitrate: 750, level: "3.0" },
};

/**
 * Deterministic per-token profile honoring user-selected quality & FPS while
 * varying pixel EQ micro-shifts, bitrate jitter, GOP, and MPEG-TS PIDs.
 */
export function pickProfile(
  seed: string,
  targetHeight = 720,
  targetFps = 30,
): EncodeProfile {
  const height = [1080, 720, 480, 360].includes(targetHeight) ? targetHeight : 720;
  const fps = [60, 30, 25, 24].includes(targetFps) ? targetFps : 30;
  const spec = RESOLUTION_MAP[height];

  const digest = createHash("sha256")
    .update(`basma-profile:${seed}:${height}p:${fps}fps`)
    .digest();
  const n0 = digest.readUInt32BE(0);
  const n1 = digest.readUInt32BE(4);
  const n2 = digest.readUInt32BE(8);

  const profile: "high" | "main" = height >= 720 || fps >= 60 ? "high" : n0 % 2 === 0 ? "high" : "main";
  const level = fps >= 60 && height >= 720 ? "4.2" : spec.level;
  const fpsFactor = fps >= 60 ? 1.32 : fps <= 25 ? 0.94 : 1;
  const jitter = (n1 % 180) - 60;
  const bitrate = Math.max(
    spec.minBitrate,
    Math.round(spec.baseBitrate * fpsFactor) + jitter,
  );
  // Strict CBR: maxrate matches bitrate for steady YouTube ingest reception
  const maxrate = bitrate;
  const bufsize = bitrate * 2;
  const keyframeIntervalSec = 2;
  const gop = fps * keyframeIntervalSec;
  const bframes = 2;

  // Imperceptible visual micro-shifts so decoded frame hashes are 100% unique
  const contrastVal = 1 + ((n0 % 15) + 4) / 1000;
  const brightnessVal = (((n1 % 9) - 4) || 2) / 1000;
  const saturationVal = 1 + ((n2 % 17) + 5) / 1000;

  const serviceId = 100 + (n0 % 59000);
  const pmtPid = 4096 + (n1 % 512);
  const startPid = 256 + (n2 % 512);
  const codecsAttr =
    profile === "high"
      ? height >= 1080 || fps >= 60
        ? "avc1.64002a,mp4a.40.2"
        : "avc1.640029,mp4a.40.2"
      : "avc1.4d401f,mp4a.40.2";

  return {
    preset: "superfast",
    profile,
    level,
    fps,
    gop,
    keyframeIntervalSec,
    bframes,
    height,
    resolutionLabel: spec.label,
    bitrate,
    maxrate,
    bufsize,
    serviceId,
    pmtPid,
    startPid,
    audioBitrate: height >= 720 ? 160 : 128,
    audioSampleRate: 48000,
    contrast: contrastVal.toFixed(4),
    brightness: brightnessVal.toFixed(4),
    saturation: saturationVal.toFixed(4),
    codecsAttr,
    hash: digest.subarray(0, 6).toString("hex"),
  };
}

export function obsSpecsForProfile(profile: EncodeProfile): ObsSpecs {
  return {
    resolution: profile.resolutionLabel,
    fps: profile.fps,
    videoCodec: `H.264 (${profile.profile}@${profile.level})`,
    audioCodec: "AAC-LC Stereo",
    videoBitrateKbps: profile.bitrate,
    audioBitrateKbps: profile.audioBitrate,
    audioSampleRate: profile.audioSampleRate,
    keyframeIntervalSec: profile.keyframeIntervalSec,
    gop: profile.gop,
    profile: profile.profile,
    level: profile.level,
    serviceId: profile.serviceId,
    rateControl: "CBR",
    inputFormat: "hls",
    networkBufferingMB: 2,
    reconnectDelaySec: 2,
  };
}

/** Check whether a local media file contains an audio stream. */
export async function fileHasAudio(filePath: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync(
      ffprobePath(),
      [
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=codec_type",
        "-of",
        "csv=p=0",
        filePath,
      ],
      { timeout: 15000 },
    );
    return stdout.trim().length > 0;
  } catch {
    return true;
  }
}

export function buildEncodeArgs(options: {
  input: string;
  inputIsPipe: boolean;
  dir: string;
  profile: EncodeProfile;
  isLive: boolean;
  synthesizeSilentAudio?: boolean;
}): string[] {
  const {
    input,
    inputIsPipe,
    dir,
    profile,
    isLive,
    synthesizeSilentAudio = false,
  } = options;
  const segmentName = path.join(dir, "seg_%05d.ts");
  const playlist = path.join(dir, "index.m3u8");

  const args = ["-hide_banner"];
  if (!inputIsPipe) args.push("-nostdin");
  args.push("-loglevel", "info", "-stats");

  if (inputIsPipe) args.push("-f", "mpegts");
  args.push("-fflags", "+genpts+discardcorrupt", "-i", input);

  if (synthesizeSilentAudio && !inputIsPipe) {
    args.push(
      "-f",
      "lavfi",
      "-i",
      `anullsrc=channel_layout=stereo:sample_rate=${profile.audioSampleRate}`,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-shortest",
    );
  } else {
    args.push("-map", "0:v:0", "-map", "0:a:0?");
  }

  // Keep every generated segment. Deleting old ones mid-broadcast makes OBS
  // lose the playlist tail whenever it reconnects after a network hiccup.
  const hlsFlags = "independent_segments+append_list+temp_file";

  args.push(
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    "-threads",
    "0",
    "-c:v",
    "libx264",
    "-preset",
    profile.preset,
    "-profile:v",
    profile.profile,
    "-level",
    profile.level,
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(profile.fps),
    "-vsync",
    "cfr",
    "-g",
    String(profile.gop),
    "-keyint_min",
    String(profile.gop),
    "-sc_threshold",
    "0",
    "-b:v",
    `${profile.bitrate}k`,
    "-minrate",
    `${profile.bitrate}k`,
    "-maxrate",
    `${profile.maxrate}k`,
    "-bufsize",
    `${profile.bufsize}k`,
    "-x264-params",
    `keyint=${profile.gop}:min-keyint=${profile.gop}:scenecut=0:bframes=${profile.bframes}:ref=2:nal-hrd=cbr:force-cfr=1`,
    "-vf",
    `scale=-2:${profile.height},pad=ceil(iw/2)*2:ceil(ih/2)*2,eq=contrast=${profile.contrast}:brightness=${profile.brightness}:saturation=${profile.saturation}`,
    "-af",
    "aresample=async=1:first_pts=0",
    "-c:a",
    "aac",
    "-b:a",
    `${profile.audioBitrate}k`,
    "-ar",
    String(profile.audioSampleRate),
    "-ac",
    "2",
    "-sn",
    "-dn",
    "-flush_packets",
    "1",
    "-f",
    "hls",
    "-hls_time",
    "2",
    ...(isLive ? [] : (["-hls_playlist_type", "event"] as string[])),
    "-hls_segment_type",
    "mpegts",
    "-hls_flags",
    hlsFlags,
    // 0 = keep the complete playlist from the first segment to the last.
    "-hls_list_size",
    "0",
    "-hls_segment_filename",
    segmentName,
    "-mpegts_service_id",
    String(profile.serviceId),
    "-mpegts_pmt_start_pid",
    String(profile.pmtPid),
    "-mpegts_start_pid",
    String(profile.startPid),
    "-mpegts_flags",
    "+resend_headers",
    "-metadata",
    `service_provider=basma-${profile.hash}`,
    "-metadata",
    `service_name=op-${profile.serviceId}`,
    playlist,
  );

  return args;
}

export type FfmpegRun = {
  done: Promise<{ code: number | null; stderr: string }>;
  write: (chunk: Buffer) => Promise<void>;
  endInput: () => void;
  kill: () => void;
  lastLines: () => string;
};

export function startFfmpeg(args: string[], useStdinPipe = false): FfmpegRun {
  const child = spawn(ffmpegPath(), args, {
    stdio: [useStdinPipe ? "pipe" : "ignore", "ignore", "pipe"],
  });

  const stdin = (useStdinPipe ? child.stdin : null) as Writable | null;

  let stderrBuf = "";
  child.stderr?.on("data", (chunk: Buffer) => {
    stderrBuf = (stderrBuf + chunk.toString()).slice(-6000);
  });

  const done = new Promise<{ code: number | null; stderr: string }>((resolve) => {
    child.on("close", (code) => resolve({ code, stderr: stderrBuf }));
    child.on("error", () => resolve({ code: -1, stderr: stderrBuf }));
  });

  const write = (chunk: Buffer) =>
    new Promise<void>((resolve) => {
      if (!stdin || stdin.destroyed || !stdin.writable) {
        resolve();
        return;
      }
      const ok = stdin.write(chunk, () => resolve());
      if (!ok) stdin.once("drain", () => resolve());
    });

  return {
    done,
    write,
    endInput: () => {
      try {
        stdin?.end();
      } catch {
        // already closed
      }
    },
    kill: () => {
      try {
        child.kill("SIGKILL");
      } catch {
        // already exited
      }
    },
    lastLines: () =>
      stderrBuf
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .slice(-4)
        .join(" | "),
  };
}
