import "server-only";

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { redactUrl, sanitizeText } from "@/lib/server/redact";
import { ffmpegPath } from "@/lib/server/ffmpeg";

const MODULE_DIR = path.join(process.cwd(), "vendor", "ytdlp");

export type YtDlpFormat = {
  url?: string;
  format_id?: string;
  ext?: string;
  protocol?: string;
  width?: number;
  height?: number;
  fps?: number;
  vcodec?: string;
  acodec?: string;
  tbr?: number;
  filesize?: number;
  filesize_approx?: number;
  resolution?: string;
  format_note?: string;
};

export type YtDlpInfo = {
  id?: string;
  title?: string;
  extractor?: string;
  extractor_key?: string;
  webpage_url?: string;
  url?: string;
  ext?: string;
  protocol?: string;
  duration?: number;
  is_live?: boolean;
  live_status?: string;
  width?: number;
  height?: number;
  vcodec?: string;
  acodec?: string;
  tbr?: number;
  http_headers?: Record<string, string>;
  requested_downloads?: { url?: string; protocol?: string; ext?: string }[];
  formats?: YtDlpFormat[];
  entries?: YtDlpInfo[];
};

export type YtDlpStatus = {
  available: boolean;
  command: string;
  argsPrefix: string[];
  reason: string | null;
};

let cachedStatus: YtDlpStatus | null = null;

/**
 * Runs a vendored yt-dlp module without requiring root. On Windows Server use
 * YTDLP_PATH=C:\Tools\yt-dlp.exe, or install Python and the same vendor folder.
 */
export function ytDlpStatus(): YtDlpStatus {
  if (cachedStatus) return cachedStatus;

  const configured = process.env.YTDLP_PATH?.trim();
  if (configured && fs.existsSync(configured)) {
    cachedStatus = {
      available: true,
      command: configured,
      argsPrefix: [],
      reason: null,
    };
    return cachedStatus;
  }

  if (fs.existsSync(path.join(MODULE_DIR, "yt_dlp", "__main__.py"))) {
    const python = process.env.PYTHON_PATH?.trim() || (process.platform === "win32" ? "python" : "python3");
    cachedStatus = {
      available: true,
      command: python,
      argsPrefix: ["-m", "yt_dlp"],
      reason: null,
    };
    return cachedStatus;
  }

  cachedStatus = {
    available: false,
    command: "yt-dlp",
    argsPrefix: [],
    reason: "yt-dlp غير مثبت — ثبّته أو اضبط YTDLP_PATH",
  };
  return cachedStatus;
}

function baseArgs(
  secret?: string | null,
  referer?: string,
  extraHeaders?: Record<string, string>,
) {
  const args = [
    "--no-playlist",
    "--no-warnings",
    "--no-call-home",
    "--no-check-certificates",
    "--socket-timeout",
    "20",
    "--retries",
    "4",
    "--fragment-retries",
    "4",
    "--concurrent-fragments",
    "8",
    "--http-chunk-size",
    "10M",
    "--buffer-size",
    "32K",
    "--hls-prefer-native",
    // Let yt-dlp merge DASH/HLS tracks locally with the same FFmpeg build used
    // by the encoder. No network FFmpeg input is required for this merge step.
    "--ffmpeg-location",
    ffmpegPath(),
  ];

  const effectiveReferer = extraHeaders?.referer || referer;
  if (effectiveReferer) args.push("--referer", effectiveReferer);

  if (extraHeaders) {
    for (const [key, val] of Object.entries(extraHeaders)) {
      if (!val || key.toLowerCase() === "referer") continue;
      if (["origin", "cookie", "user-agent", "authorization"].includes(key.toLowerCase())) {
        args.push("--add-header", `${key}:${val}`);
      }
    }
  }

  // Credentials are explicitly supplied by the operator for their own source.
  const value = secret?.trim();
  if (value) {
    if (/^cookie\s*:/i.test(value)) {
      args.push("--add-header", value.replace(/^cookie\s*:/i, "Cookie:"));
    } else if (/^(referer|origin)\s*:/i.test(value)) {
      args.push("--add-header", value);
    } else if (/^bearer\s+/i.test(value)) {
      args.push("--add-header", `Authorization:${value}`);
    } else if (/^[^:]+:[^:]+$/.test(value) && !value.includes("@")) {
      const [username, ...rest] = value.split(":");
      args.push("--username", username, "--password", rest.join(":"));
    } else {
      args.push("--add-header", `Authorization:Bearer ${value}`);
    }
  }

  return args;
}

type SpawnResult = {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
};

function execute(
  args: string[],
  options: { timeoutMs: number; maxOutput?: number; onLine?: (line: string) => void },
): Promise<SpawnResult> {
  const status = ytDlpStatus();
  if (!status.available) {
    return Promise.reject(new Error(status.reason ?? "yt-dlp غير متاح"));
  }

  return new Promise((resolve, reject) => {
    const child = spawn(status.command, [...status.argsPrefix, ...args], {
      env: {
        ...process.env,
        PYTHONPATH: [MODULE_DIR, process.env.PYTHONPATH ?? ""].filter(Boolean).join(path.delimiter),
        PYTHONUNBUFFERED: "1",
      },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const maxOutput = options.maxOutput ?? 32 * 1024 * 1024;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, options.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      if (stdout.length < maxOutput) stdout += text;
      if (options.onLine) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLine(line.trim());
        }
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      if (stderr.length < 64_000) stderr += text;
    });
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

function cleanError(result: SpawnResult) {
  const raw = result.timedOut
    ? "انتهت مهلة yt-dlp أثناء سحب المصدر"
    : result.stderr || result.stdout || `yt-dlp exited with ${result.code}`;
  return sanitizeText(redactUrl(raw))
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-4)
    .join(" | ")
    .slice(0, 500);
}

export async function ytDlpInfo(
  url: string,
  secret?: string | null,
  extraHeaders?: Record<string, string>,
  preferredHeight = 1080,
): Promise<YtDlpInfo> {
  const maxHeight = Math.max(360, Math.min(preferredHeight, 2160));
  const args = [
    ...baseArgs(secret, url, extraHeaders),
    "--dump-single-json",
    "--skip-download",
    "--format",
    `bestvideo[height<=${maxHeight}]+bestaudio/best[height<=${maxHeight}]/best`,
    url,
  ];

  let result = await execute(args, { timeoutMs: 75_000 });
  if (result.code !== 0 || !result.stdout.trim()) {
    // Fallback without format filter in case the extractor exposes untagged streams
    const fallbackArgs = [
      ...baseArgs(secret, url, extraHeaders),
      "--dump-single-json",
      "--skip-download",
      url,
    ];
    result = await execute(fallbackArgs, { timeoutMs: 60_000 });
  }
  if (result.code !== 0 || !result.stdout.trim()) {
    throw new Error(cleanError(result) || "yt-dlp لم يستخرج مسارًا");
  }

  // Some extractors print warnings before JSON; take the last JSON document.
  const lines = result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("{") && line.endsWith("}"));
  const jsonLine = lines.at(-1) ?? result.stdout.trim();
  const info = JSON.parse(jsonLine) as YtDlpInfo;
  if (Array.isArray(info.entries) && info.entries.length > 0) {
    return info.entries.find((entry) => entry.url || entry.requested_downloads?.[0]?.url) ?? info.entries[0];
  }
  return info;
}

export function infoMediaUrl(info: YtDlpInfo) {
  return info.requested_downloads?.[0]?.url ?? info.url ?? null;
}

export function infoProtocol(info: YtDlpInfo) {
  return info.requested_downloads?.[0]?.protocol ?? info.protocol ?? "unknown";
}

export async function downloadWithYtDlp(options: {
  pageUrl: string;
  directory: string;
  secret?: string | null;
  preferredHeight?: number;
  extraHeaders?: Record<string, string>;
  onProgress?: (percent: number, text: string) => void | Promise<void>;
}) {
  const { pageUrl, directory, secret, extraHeaders, preferredHeight = 720 } = options;
  const maxHeight = Math.max(360, Math.min(preferredHeight, 2160));
  const outputTemplate = path.join(directory, "ytdlp-source.%(ext)s");
  for (const file of fs.readdirSync(directory)) {
    if (file.startsWith("ytdlp-source")) {
      fs.rmSync(path.join(directory, file), { force: true });
    }
  }

  let lastUpdate = 0;
  let lastText = "بدأ yt-dlp سحب المصدر";
  const args = [
    ...baseArgs(secret, pageUrl, extraHeaders),
    "--format",
    `bestvideo[height<=${maxHeight}]+bestaudio/best[height<=${maxHeight}]/best`,
    "--merge-output-format",
    "mp4",
    "--output",
    outputTemplate,
    "--no-part",
    "--newline",
    ...(process.env.YTDLP_MAX_FILESIZE
      ? ["--max-filesize", process.env.YTDLP_MAX_FILESIZE]
      : []),
    pageUrl,
  ];

  let result = await execute(args, {
    timeoutMs: Number(process.env.YTDLP_DOWNLOAD_TIMEOUT_MS ?? 15 * 60 * 1000),
    maxOutput: 1_000_000,
    onLine: (line) => {
      const percent = /\[download\]\s+([\d.]+)%/i.exec(line)?.[1];
      lastText = sanitizeText(redactUrl(line)).slice(0, 240);
      if (percent && options.onProgress) {
        const now = Date.now();
        if (now - lastUpdate > 1800) {
          lastUpdate = now;
          void options.onProgress(Number(percent), lastText);
        }
      }
    },
  });

  if (result.code !== 0) {
    const fallbackArgs = [
      ...baseArgs(secret, pageUrl, extraHeaders),
      "--format",
      "best",
      "--output",
      outputTemplate,
      "--no-part",
      "--newline",
      pageUrl,
    ];
    result = await execute(fallbackArgs, {
      timeoutMs: Number(process.env.YTDLP_DOWNLOAD_TIMEOUT_MS ?? 15 * 60 * 1000),
      maxOutput: 1_000_000,
    });
  }

  if (result.code !== 0) {
    throw new Error(cleanError(result) || "فشل yt-dlp في تنزيل المصدر");
  }

  const candidates = fs
    .readdirSync(directory)
    .filter((file) => file.startsWith("ytdlp-source") && !file.endsWith(".part") && !file.endsWith(".ytdl"))
    .map((file) => path.join(directory, file))
    .filter((file) => {
      try {
        return fs.statSync(file).size > 1024;
      } catch {
        return false;
      }
    })
    .sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);

  if (candidates.length === 0) {
    throw new Error("yt-dlp انتهى بدون ملف وسائط صالح");
  }

  const file = candidates[0];
  return {
    file,
    bytes: fs.statSync(file).size,
    log: lastText,
  };
}
