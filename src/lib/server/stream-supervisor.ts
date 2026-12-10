import "server-only";

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

import { buildEncodeArgs, ffmpegPath, jobDir, startFfmpeg, type FfmpegRun } from "@/lib/server/ffmpeg";
import { parseSegments, sourceHeaders, type ParsedHlsSegment, type ResolvedSource } from "@/lib/server/source";
import { fetchSegmentBuffer } from "@/lib/server/pipeline";
import { patchJob, jobStillActive, runningRuns } from "@/lib/server/pipeline";
import { obsSlugFor } from "@/lib/types";

const WAIT_MS = 180000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readText(file: string) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function segmentsOnDisk(token: string) {
  try {
    return fs.readdirSync(jobDir(token)).filter((f) => /^seg_\d+\.ts$/.test(f)).sort();
  } catch {
    return [];
  }
}

function playlistHasSegments(token: string) {
  const text = readText(path.join(jobDir(token), "index.m3u8"));
  return Boolean(text && text.includes("#EXTM3U") && text.includes("#EXTINF") && segmentsOnDisk(token).length >= 2);
}

async function startEncoder(token: string, source: ResolvedSource, options: { profileHeight: number; profileFps: number; secret?: string | null }) {
  const dir = jobDir(token);
  fs.mkdirSync(dir, { recursive: true });
  const helpers = await import("@/lib/server/ffmpeg");
  const profile = helpers.pickProfile(token, options.profileHeight, options.profileFps);
  const localSource = path.join(dir, "source.mp4");
  const hasAudio = fs.existsSync(localSource)
    ? await helpers.fileHasAudio(localSource).catch(() => true)
    : true;

  const args = buildEncodeArgs({
    input: "pipe:0",
    inputIsPipe: true,
    dir,
    profile,
    isLive: true,
    synthesizeSilentAudio: Boolean(source.isLive) && !hasAudio,
  });

  const run = startFfmpeg(args, true);
  runningRuns.set(token, run);
  return { run, profile };
}

type BridgeState = {
  seen: Set<string>;
  fedSeconds: number;
  ended: boolean;
};

async function feedSource(
  token: string,
  run: FfmpegRun,
  source: ResolvedSource,
  secret: string | null,
  onProgress: (seconds: number) => Promise<void>,
  state: BridgeState,
) {
  const headers = { ...sourceHeaders(secret, source.mediaUrl), ...source.headers };
  const seen = state.seen;
  const keyCache = new Map<string, Buffer>();
  let playlist = source.playlist ?? "";
  let fedSeconds = state.fedSeconds;
  let emptyPolls = 0;
  let firstBatch = true;
  let sourceEnded = false;
  let endTicks = 0;
  let failedTicks = 0;
  const startedAt = Date.now();

  while (true) {
    if (!(await jobStillActive(token))) break;

    let current = playlist;
    if (seen.size > 0 || !playlist) {
      const response = await fetch(source.mediaUrl, {
        headers,
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        emptyPolls += 1;
        await sleep(2500);
        continue;
      }
      current = await response.text();
      playlist = current;
    }

    const endList = /#EXT-X-ENDLIST/i.test(current);
    const segments = parseSegments(current, source.mediaUrl);

    if (firstBatch && !endList && segments.length > 3) {
      segments.slice(0, -3).forEach((seg) => seen.add(seg.url));
    }
    firstBatch = false;

    const fresh = segments.filter((seg) => !seen.has(seg.url));

    if (failedTicks > 8) {
      // Let the bridge restart FFmpeg and retry from the last good segment.
      break;
    }

    if (fresh.length > 0) {
      emptyPolls = 0;
      endTicks = 0;

      for (let i = 0; i < fresh.length; i += 4) {
        const batch = fresh.slice(i, i + 4);
        const outcomes = await Promise.allSettled(
          batch.map((seg: ParsedHlsSegment) => fetchSegmentBuffer(seg, headers, keyCache)),
        );

        for (let index = 0; index < batch.length; index += 1) {
          const result = outcomes[index];
          if (result.status === "rejected") {
            failedTicks += 1;
            continue;
          }
          await run.write(result.value);
          seen.add(batch[index].url);
          failedTicks = 0;
          fedSeconds += batch[index].duration;
        }

        await onProgress(fedSeconds);

        const elapsedSeconds = (Date.now() - startedAt) / 1000;
        const ahead = fedSeconds - elapsedSeconds;
        if (ahead > 4) await sleep(Math.min(Math.round(ahead * 1000), 2500));
      }
    } else {
      emptyPolls += 1;
    }

    // ENDLIST is treated as a potential publish gap, never an immediate stop.
    if (endList) {
      endTicks += 1;
      if (endTicks > 180 && emptyPolls > 180) {
        sourceEnded = true;
        break;
      }
    } else {
      endTicks = 0;
    }

    if (emptyPolls > 300) {
      sourceEnded = true;
      break;
    }

    if (emptyPolls > 0 && emptyPolls % 8 === 0) {
      playlist = "";
    }

    await sleep(2000);
  }

  state.fedSeconds = fedSeconds;
  state.ended = sourceEnded;

  if (sourceEnded) {
    run.endInput();
  }

  return { sourceEnded, fedSeconds };
}

/**
 * Persistent bridge:
 * - never marks a live job ready and walks away
 * - restarts FFmpeg automatically if it exits while the source is still active
 * - keeps polling the source until it truly ends (ENDLIST for VOD or operator stop)
 */
export async function runPersistentBridge(
  token: string,
  source: ResolvedSource,
  options: { profileHeight: number; profileFps: number; secret?: string | null },
): Promise<void> {
  const startedAt = Date.now();
  const state: BridgeState = { seen: new Set<string>(), fedSeconds: 0, ended: false };

  while (await jobStillActive(token)) {
    if (Date.now() - startedAt > WAIT_MS && !playlistHasSegments(token)) {
      throw new Error("تعذّر تجهيز أول قطعة بث خلال المهلة المحددة");
    }

    const { run } = await startEncoder(token, source, options);
    const feeding = feedSource(
      token,
      run,
      source,
      options.secret ?? null,
      async () => {
        await patchJob(token, {
          progress: 72,
          message: `البث مستمر — ${segmentsOnDisk(token).length} مقطع جاهز على السيرفر`,
        });
      },
      state,
    );

    // If FFmpeg exits while the source feed is still active, we must restart
    // it immediately instead of waiting for the feed to finish.
    const event = await Promise.race([
      feeding.then(() => ({ kind: "source" as const })),
      run.done.then((result) => ({ kind: "exit" as const, result })),
    ]);

    if (event.kind === "source") {
      await run.done;
      runningRuns.delete(token);
      await patchJob(token, {
        message: "اكتمل البث من المصدر — الرابط متاح في التقارير",
        progress: 100,
      });
      break;
    }

    // FFmpeg died before the source ended → supervised restart.
    run.kill();
    runningRuns.delete(token);
    if (!(await jobStillActive(token))) break;

    const stderr = event.result.stderr.split("\n").filter(Boolean).slice(-2).join(" | ");
    await patchJob(token, {
      message: `إعادة تشغيل تلقائية للمعالج بعد توقف غير متوقع (${
        event.result.code ?? "signal"
      })${stderr ? ` — ${stderr.slice(0, 160)}` : ""}`,
    });

    await sleep(1200);
  }
}

export function supervisorHealth(token: string) {
  const run = runningRuns.get(token);
  return {
    active: Boolean(run),
    segments: segmentsOnDisk(token).length,
    hasPlaylist: playlistHasSegments(token),
  };
}
