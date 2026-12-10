import "server-only";

import { createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import {
  analysisRuns,
  streams,
  type PipelineLog,
  type SourceMeta,
  type StreamRow,
} from "@/db/schema";
import { buildStreamAnalysis } from "@/lib/server/analysis-brief";
import {
  buildEncodeArgs,
  ensureJobDir,
  fileHasAudio,
  jobDir,
  obsSpecsForProfile,
  pickProfile,
  removeJobDir,
  startFfmpeg,
  type FfmpegRun,
} from "@/lib/server/ffmpeg";
import {
  downloadToFile,
  normalizeUrl,
  parseSegments,
  resolveIngestSource,
  sourceHeaders,
  type ParsedHlsSegment,
  type ResolvedSource,
} from "@/lib/server/source";
import { downloadWithYtDlp } from "@/lib/server/ytdlp";
import {
  STAGE_COUNT,
  encryptedPathFor,
  normalizeFps,
  normalizeQuality,
  obsSlugFor,
  playbackPathFor,
  type JobStatus,
  type StreamJob,
} from "@/lib/types";

const globalForPipeline = globalThis as typeof globalThis & {
  __basmaJobs?: Set<string>;
  __basmaRuns?: Map<string, FfmpegRun>;
};

const activeJobs = (globalForPipeline.__basmaJobs ??= new Set<string>());
export const runningRuns = (globalForPipeline.__basmaRuns ??= new Map<string, FfmpegRun>());

/** Used by the persistence supervisor to stop immediately when a job was deleted. */
export async function jobStillActive(token: string) {
  const [row] = await db
    .select({ status: streams.status })
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);
  return Boolean(row && row.status !== "failed" && row.status !== "deleted");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sha(value: string | Buffer, length = 24) {
  return createHash("sha256").update(value).digest("hex").slice(0, length);
}

/** Cryptographically unique per-operation token — never repeats across runs. */
export function createToken() {
  return `op_${randomBytes(14).toString("base64url")}`;
}

export function hostFor(sourceUrl: string) {
  try {
    return new URL(sourceUrl).hostname.replace(/^www\./, "");
  } catch {
    return "مصدر مخصص";
  }
}

function labelFor(sourceUrl: string) {
  try {
    const url = new URL(sourceUrl);
    const last = url.pathname.split("/").filter(Boolean).pop() ?? url.hostname;
    const name = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, "");
    return (name.length > 2 ? name : url.hostname).slice(0, 120);
  } catch {
    return "بث بدون عنوان";
  }
}

function withLog(logs: PipelineLog[] | null, text: string): PipelineLog[] {
  const next = [...(logs ?? []), { at: new Date().toISOString(), text }];
  return next.slice(-28);
}

export async function patchJob(token: string, values: Partial<StreamRow>, logText?: string) {
  const [existing] = await db
    .select()
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);
  if (!existing) return null;

  const [updated] = await db
    .update(streams)
    .set({
      ...values,
      updatedAt: new Date(),
      logs: logText ? withLog(existing.logs, logText) : existing.logs,
    })
    .where(eq(streams.token, token))
    .returning();

  return updated ?? null;
}

/** Generate per-operation 128-bit AES key + IV for cryptographic sealing & encrypted HLS. */
function prepareEncryption(token: string) {
  const dir = ensureJobDir(token);
  const keyPath = path.join(dir, "enc.key");
  const ivPath = path.join(dir, "enc.iv");
  const key = randomBytes(16);
  const iv = randomBytes(16);
  fs.writeFileSync(keyPath, key);
  fs.writeFileSync(ivPath, iv.toString("hex"));
  return {
    key,
    iv,
    keyId: `key_${sha(key, 16)}`,
    keyHash: sha(key, 32),
  };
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
    return fs
      .readdirSync(jobDir(token))
      .filter((file) => /^seg_\d+\.ts$/.test(file))
      .sort();
  } catch {
    return [];
  }
}

function sequenceIvBuffer(seq: number): Buffer {
  const buf = Buffer.alloc(16, 0);
  buf.writeUInt32BE(Math.floor(seq / 0x1_0000_0000), 8);
  buf.writeUInt32BE(seq >>> 0, 12);
  return buf;
}

async function decryptUpstreamSegmentIfNeeded(
  raw: Buffer,
  segment: ParsedHlsSegment,
  headers: Record<string, string>,
  keyCache: Map<string, Buffer>,
): Promise<Buffer> {
  if (!segment.keyUrl) return raw;
  let key = keyCache.get(segment.keyUrl);
  if (!key) {
    const resp = await fetch(segment.keyUrl, {
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) throw new Error(`تعذّر جلب مفتاح مقاطع المصدر HTTP ${resp.status}`);
    key = Buffer.from(await resp.arrayBuffer());
    if (key.length !== 16) throw new Error("حجم مفتاح AES للمصدر غير صالح");
    keyCache.set(segment.keyUrl, key);
  }
  const iv = segment.ivHex ? Buffer.from(segment.ivHex, "hex") : sequenceIvBuffer(segment.seq);
  const decipher = createDecipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([decipher.update(raw), decipher.final()]);
}

export async function fetchSegmentBuffer(
  segment: ParsedHlsSegment,
  headers: Record<string, string>,
  keyCache: Map<string, Buffer>,
): Promise<Buffer> {
  const response = await fetch(segment.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const rawBytes = Buffer.from(await response.arrayBuffer());
  return decryptUpstreamSegmentIfNeeded(rawBytes, segment, headers, keyCache);
}

async function feedHls(
  token: string,
  run: FfmpegRun,
  source: ResolvedSource,
  secrets: { secret?: string | null },
  onProgress: (fedSeconds: number, totalDuration: number | null) => Promise<void>,
) {
  const headers = {
    ...sourceHeaders(secrets.secret, source.mediaUrl),
    ...source.headers,
  };
  const seen = new Set<string>();
  const keyCache = new Map<string, Buffer>();
  let fedSeconds = 0;
  let playlist = source.playlist ?? "";
  const mediaUrl = source.mediaUrl;
  let ended = false;
  let idleTicks = 0;
  let endTicks = 0;
  let failedTicks = 0;
  let firstBatch = true;
  const startedAt = Date.now();

  while (!ended) {
    let current = playlist;
    if (seen.size > 0 || !playlist) {
      try {
        const response = await fetch(mediaUrl, {
          headers,
          redirect: "follow",
          cache: "no-store",
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        current = await response.text();
        playlist = current;
      } catch {
        idleTicks += 1;
        if (idleTicks > 12) {
          throw new Error("انقطع الاتصال بالمصدر أثناء السحب لفترة طويلة");
        }
        await sleep(2500);
        continue;
      }
    }

    const isEndList = /#EXT-X-ENDLIST/i.test(current);
    const segments = parseSegments(current, mediaUrl);

    // On first contact with a rolling live playlist, skip old history so we
    // start near the live edge instead of flooding FFmpeg with expired segments.
    if (firstBatch && !isEndList && segments.length > 3) {
      for (const skipped of segments.slice(0, -3)) {
        seen.add(skipped.url);
      }
    }
    firstBatch = false;

    const fresh = segments.filter((segment) => !seen.has(segment.url));

    if (failedTicks > 8) {
      // Hand control back to the persistent supervisor for a clean restart
      // instead of hanging on a segment the origin keeps failing to serve.
      ended = true;
      break;
    }

    if (fresh.length > 0) {
      idleTicks = 0;
      endTicks = 0;

      const CONCURRENCY = 4;
      for (let offset = 0; offset < fresh.length; offset += CONCURRENCY) {
        const batch = fresh.slice(offset, offset + CONCURRENCY);
        const downloads = await Promise.allSettled(
          batch.map((seg) => fetchSegmentBuffer(seg, headers, keyCache)),
        );

        for (let idx = 0; idx < batch.length; idx += 1) {
          const seg = batch[idx];
          const outcome = downloads[idx];
          if (outcome.status === "rejected") {
            failedTicks += 1;
            continue;
          }
          await run.write(outcome.value);
          seen.add(seg.url);
          failedTicks = 0;
          fedSeconds += seg.duration;
        }

        await onProgress(fedSeconds, source.durationSec);

        // Pace ingestion to wall-clock time. Without this, a 10-minute HLS
        // playlist is pushed to FFmpeg in seconds and the output dies early.
        const elapsedSeconds = (Date.now() - startedAt) / 1000;
        const ahead = fedSeconds - elapsedSeconds;
        if (ahead > 4) {
          await sleep(Math.min(Math.round(ahead * 1000), 2500));
        }
      }
    } else {
      idleTicks += 1;
    }

    // ENDLIST alone is NOT a reason to stop: many live sources emit it during
    // short republish gaps. Only end after a long quiet window with ENDLIST.
    if (isEndList) {
      endTicks += 1;
      if (endTicks > 180 && idleTicks > 180) {
        ended = true;
        break;
      }
    } else {
      endTicks = 0;
    }

    if (idleTicks > 300) {
      ended = true;
      break;
    }

    // Force a fresh manifest read every few empty polls in case the server
    // returned a cached copy of the playlist.
    if (idleTicks > 0 && idleTicks % 8 === 0) {
      playlist = "";
    }

    await sleep(2000);
  }

  run.endInput();
}

function playlistReady(token: string) {
  const text = readText(path.join(jobDir(token), "index.m3u8"));
  if (!text || !text.includes("#EXTM3U") || !/#EXTINF/.test(text)) return false;
  const count = segmentsOnDisk(token).length;
  // Wait for at least 2 segments (4s buffered) OR completed ENDLIST so OBS
  // always receives a steady initial buffer without immediate underrun.
  return count >= 2 || (count >= 1 && /#EXT-X-ENDLIST/i.test(text));
}

async function waitForPlaylist(
  token: string,
  processDone?: Promise<{ code: number | null; stderr: string }>,
  timeoutMs = 120000,
) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (playlistReady(token)) return true;

    if (processDone) {
      const exited = await Promise.race([processDone, Promise.resolve(null)]);
      if (exited) {
        if (exited.code !== 0 && !playlistReady(token)) {
          throw new Error(
            `FFmpeg توقف قبل إنتاج البث: ${exited.stderr
              .split("\n")
              .filter(Boolean)
              .slice(-3)
              .join(" | ")
              .slice(0, 500)}`,
          );
        }
        return playlistReady(token);
      }
    }

    await sleep(600);
  }
  return false;
}

/** Mark a finished VOD playlist as complete with VOD type + #EXT-X-ENDLIST. */
function finalizeVodPlaylist(token: string) {
  const file = path.join(jobDir(token), "index.m3u8");
  const text = readText(file);
  if (!text) return;
  try {
    let vod = text.replace(/#EXT-X-PLAYLIST-TYPE:EVENT/gi, "#EXT-X-PLAYLIST-TYPE:VOD");
    if (!/#EXT-X-PLAYLIST-TYPE:VOD/i.test(vod)) {
      vod = vod.replace("#EXTM3U", "#EXTM3U\n#EXT-X-PLAYLIST-TYPE:VOD");
    }
    if (!/#EXT-X-ENDLIST/i.test(vod)) {
      vod = `${vod.trimEnd()}\n#EXT-X-ENDLIST\n`;
    }
    if (vod !== text) fs.writeFileSync(file, vod);
  } catch {
    // ignore write errors
  }
}

async function runPipeline(token: string) {
  const [job] = await db
    .select()
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);

  if (!job || job.status === "ready") return;

  let run: FfmpegRun | null = null;

  try {
    ensureJobDir(token);
    const secret = job.accessSecret;
    const targetHeight = normalizeQuality(job.targetHeight);
    const targetFps = normalizeFps(job.targetFps);
    const profile = pickProfile(token, targetHeight, targetFps);
    const encryption = prepareEncryption(token);
    const dir = jobDir(token);
    const slug = obsSlugFor(token);

    await patchJob(
      token,
      {
        status: "processing",
        stage: 2,
        progress: 6,
        message: "الذكاء الاصطناعي يفحص الصفحة والإطارات والشبكة لاستخراج مسار البث",
      },
      `بدء استخراج مسار البث للعملية المستقلة (${slug})`,
    );

    const source = await resolveIngestSource(job.sourceUrl, secret, targetHeight);

    const meta: SourceMeta = {
      kind: source.kind,
      resolvedUrl: source.mediaUrl,
      variants: source.variants,
      discovered: source.discovered,
      note: source.note,
    };

    await patchJob(
      token,
      {
        stage: 3,
        progress: 14,
        message: source.note,
        sourceMeta: meta,
        variants: Math.max(source.variants.length, 1),
        isLive: source.isLive,
        durationSec: source.durationSec,
        label: source.title ?? job.label,
      },
      `تم تحديد المصدر (${source.kind}): ${source.note}`,
    );

    let input = "pipe:0";
    let inputIsPipe = true;
    let synthesizeSilentAudio = false;

    if (source.kind === "file" || source.kind === "ytdlp") {
      if (source.kind === "ytdlp" && source.isLive) {
        throw new Error(
          "المصدر المباشر ده مش HLS قابل للتغذية المستمرة. استخدم صفحة/رابط بث فيه HLS معلن.",
        );
      }

      await patchJob(
        token,
        {
          progress: 18,
          message:
            source.kind === "ytdlp"
              ? "yt-dlp يسحب البث الفعلي إلى السيرفر الأرضي"
              : "جاري سحب ملف الفيديو إلى السيرفر الأرضي",
        },
        source.kind === "ytdlp" ? "بدء سحب الفيديو عبر yt-dlp" : "بدء تنزيل ملف المصدر",
      );

      try {
        if (source.kind === "ytdlp") {
          const downloaded = await downloadWithYtDlp({
            pageUrl: source.mediaUrl,
            directory: dir,
            secret,
            preferredHeight: targetHeight,
            extraHeaders: source.headers,
            onProgress: async (percent, text) => {
              await patchJob(token, {
                progress: Math.min(18 + Math.round(percent * 0.22), 40),
                message: `سحب yt-dlp: ${percent.toFixed(1)}% — ${text}`,
              });
            },
          });
          input = downloaded.file;
          await patchJob(
            token,
            {
              progress: 40,
              message: `اكتمل سحب المصدر (${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB)`,
            },
            `اكتمل سحب yt-dlp: ${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB`,
          );
        } else {
          const extension = /\.([a-z0-9]{2,5})(\?|$)/i.exec(source.mediaUrl)?.[1] ?? "mp4";
          const target = path.join(dir, `source.${extension.toLowerCase()}`);
          try {
            const downloaded = await downloadToFile(source.mediaUrl, source.headers, target);
            input = target;
            await patchJob(
              token,
              {
                progress: 40,
                message: `تم سحب المصدر (${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB)`,
              },
              `تم تنزيل المصدر: ${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB`,
            );
          } catch (nativeDownloadError) {
            const downloaded = await downloadWithYtDlp({
              pageUrl: job.sourceUrl,
              directory: dir,
              secret,
              preferredHeight: targetHeight,
              extraHeaders: source.headers,
            });
            input = downloaded.file;
            await patchJob(
              token,
              { progress: 40, message: "تم السحب عبر yt-dlp بعد تعذّر التنزيل المباشر" },
              `استكمال السحب بـ yt-dlp (${
                nativeDownloadError instanceof Error
                  ? nativeDownloadError.message.slice(0, 80)
                  : "fallback"
              })`,
            );
          }
        }
        inputIsPipe = false;
        const hasAudio = await fileHasAudio(input);
        synthesizeSilentAudio = !hasAudio;
      } catch (error) {
        throw new Error(
          `فشل سحب الفيديو: ${error instanceof Error ? error.message : "خطأ غير معروف"}`,
        );
      }
    }

    await patchJob(
      token,
      {
        stage: 4,
        progress: 48,
        message: "FFmpeg يعيد ترميز الإطارات وتغيير البصمة الإطارية بالكامل",
        frameFingerprint: null,
        technicalFingerprint: null,
        cryptoFingerprint: null,
      },
      `بدء إعادة الترميز الكامل بـ FFmpeg: H.264 ${profile.profile}@${profile.level} · ${profile.fps}fps · GOP ${profile.gop} · ${profile.bitrate}kbps`,
    );

    run = startFfmpeg(
      buildEncodeArgs({
        input,
        inputIsPipe,
        dir,
        profile,
        isLive: source.isLive,
        synthesizeSilentAudio,
      }),
      inputIsPipe,
    );
    runningRuns.set(token, run);

    const technicalFingerprint = `h264_${profile.profile}@${profile.level}|${profile.fps}fps|gop_${profile.gop}|bf_${profile.bframes}|${profile.bitrate}k|sid_${profile.serviceId}|pid_${profile.startPid}|${profile.hash}`;

    await patchJob(
      token,
      {
        stage: 5,
        progress: 58,
        technicalFingerprint,
        videoProfile: `H.264 ${profile.profile}@${profile.level} · ${profile.resolutionLabel} · ${profile.fps}fps · ${profile.bitrate} kbps · AAC 48kHz`,
        message: "تم تثبيت البصمة التقنية الجديدة (كوديك وGOP ومعرفات حزم جديدة)",
      },
      `البصمة التقنية الجديدة: ${technicalFingerprint}`,
    );

    const progressFor = async (fedSeconds: number) => {
      const total = source.durationSec;
      const ratio = total && total > 0 ? Math.min(fedSeconds / total, 1) : 0;
      const value = source.isLive ? 72 : 60 + Math.round(ratio * 35);
      await patchJob(token, {
        progress: Math.min(value, 98),
        durationSec: total,
        message: source.isLive
          ? `يستقبل ويعيد ترميز البث المباشر (${Math.round(fedSeconds)} ثانية)`
          : `تمت إعادة ترميز ${Math.round(fedSeconds)} من ${total ?? "?"} ثانية`,
      });
    };

    const feeding = source.playlist
      ? feedHls(token, run, source, { secret }, progressFor)
      : Promise.resolve();

    // For local VOD files, wait briefly for FFmpeg to finish cleanly if it's short,
    // or until playable segments + manifest are flushed on disk.
    if (!inputIsPipe && !source.isLive) {
      const quickFinish = await Promise.race([
        run.done,
        sleep(35000).then(() => null),
      ]);
      if (quickFinish) {
        runningRuns.delete(token);
        if (quickFinish.code !== 0 && segmentsOnDisk(token).length === 0) {
          throw new Error(
            `فشل ترميز FFmpeg: ${quickFinish.stderr.split("\n").filter(Boolean).slice(-3).join(" | ")}`,
          );
        }
        finalizeVodPlaylist(token);
      }
    }

    const ready = await waitForPlaylist(token, run.done);
    if (!ready) {
      throw new Error(
        "FFmpeg لم ينتج ملف M3U8 صالح في الوقت المحدد — تأكد أن المصدر يحتوي فيديو قابل للتشغيل.",
      );
    }

    const segments = segmentsOnDisk(token);
    if (segments.length === 0) {
      throw new Error("لم يتم إنتاج مقاطع فيديو صالحة من المصدر.");
    }

    const firstSegmentBytes = fs.readFileSync(path.join(dir, segments[0]));
    const frameFingerprint = `fr_${sha(firstSegmentBytes, 28)}`;
    const cryptoSeal = createHmac("sha256", encryption.key)
      .update(firstSegmentBytes)
      .digest("hex")
      .slice(0, 32);
    const cryptoFingerprint = `hmac-sha256:${cryptoSeal}`;

    await patchJob(
      token,
      {
        stage: 6,
        progress: 82,
        cryptoFingerprint,
        encryptionKeyId: encryption.keyId,
        message: "تم توليد البصمة التشفيرية وتوقيع المقاطع بمفتاح مستقل",
      },
      `البصمة التشفيرية الجديدة: ${cryptoFingerprint} (${encryption.keyId})`,
    );

    await patchJob(
      token,
      {
        frameFingerprint,
        stage: 7,
        progress: 92,
        message: "تم تثبيت البث الجديد على السيرفر الأرضي بمخرج معزول",
      },
      `البصمة الإطارية الجديدة: ${frameFingerprint}`,
    );

    const obsUniquePath = playbackPathFor(token);

    await patchJob(
      token,
      {
        status: "ready",
        stage: STAGE_COUNT,
        progress: 100,
        readyAt: new Date(),
        message: source.isLive
          ? `البث المباشر جاهز — رابط مستقل (obs-${slug}.m3u8)`
          : `جاهز للتشغيل في الموقع وOBS — (${segments.length} مقطع · obs-${slug}.m3u8)`,
      },
      `تم نشر رابط M3U8 المستقل للعملية: ${obsUniquePath}`,
    );

    // Persistent continuity: keep the bridge alive until the source truly ends.
    // FFmpeg may exit and be restarted automatically without telling the user.
    if (runningRuns.has(token)) {
      void feeding
        .then(async () => {
          let result = await run!.done;
          runningRuns.delete(token);

          // Any HLS source (live or playlist-based VOD) must stay attached until
          // the source truly finishes. Never stop on a transient quiet period.
          if (source.playlist) {
            const { runPersistentBridge } = await import("@/lib/server/stream-supervisor");
            await runPersistentBridge(token, source, {
              profileHeight: targetHeight,
              profileFps: targetFps,
              secret,
            });
            return;
          }

              if (result.code === 0 || segmentsOnDisk(token).length > 0) {
                if (!source.isLive) finalizeVodPlaylist(token);
                const count = segmentsOnDisk(token).length;
            await patchJob(
              token,
              {
                progress: 100,
                message: `اكتملت المعالجة بالكامل — ${count} مقطع جاهز (obs-${slug}.m3u8)`,
              },
              `اكتمل ترميز جميع المقاطع (${count})`,
            );
          } else {
            await patchJob(
              token,
              {
                status: "failed",
                error: `توقف FFmpeg: ${result.stderr.split("\n").slice(-3).join(" | ")}`,
              },
              "توقف الترميز قبل الاكتمال",
            );
          }
        })
        .catch(async (error) => {
          await patchJob(token, {
            status: "failed",
            error: error instanceof Error ? error.message : "فشل التشغيل المستمر",
          });
        });
    }

    return;
  } catch (error) {
    run?.kill();
    runningRuns.delete(token);
    await patchJob(
      token,
      {
        status: "failed",
        error: error instanceof Error ? error.message : "خطأ غير معروف في المعالجة",
        message: "توقفت المعالجة",
      },
      "توقفت المعالجة بسبب خطأ",
    );
  }
}

export function kickPipeline(token: string) {
  if (activeJobs.has(token)) return;
  if (runningRuns.has(token)) return;
  activeJobs.add(token);
  void runPipeline(token)
    .catch(() => undefined)
    .finally(() => activeJobs.delete(token));
}

export async function createStreamJob(
  sourceUrl: string,
  secret?: string | null,
  analysisRunId?: number | null,
  options?: { targetHeight?: number; targetFps?: number },
) {
  const normalized = normalizeUrl(sourceUrl);
  if (!normalized) throw new Error("رابط غير صالح");

  const targetHeight = normalizeQuality(options?.targetHeight);
  const targetFps = normalizeFps(options?.targetFps);
  const token = createToken();
  const slug = obsSlugFor(token);
  ensureJobDir(token);

  const [created] = await db
    .insert(streams)
    .values({
      token,
      sourceUrl: normalized,
      sourceHost: hostFor(normalized),
      label: labelFor(normalized),
      status: "queued",
      stage: 1,
      progress: 2,
      targetHeight,
      targetFps,
      message: `تم استلام الرابط — تجهيز رابط مستقل (${targetHeight}p · ${targetFps}fps · obs-${slug}.m3u8)`,
      accessSecret: secret && secret.trim().length > 0 ? secret.trim() : null,
      analysisRunId: analysisRunId ?? null,
      logs: [
        {
          at: new Date().toISOString(),
          text: `إنشاء عملية مستقلة (${targetHeight}p @ ${targetFps}fps) بمعرّف ${slug}`,
        },
      ],
    })
    .returning();

  kickPipeline(token);
  return created;
}

export async function getStreamByToken(token: string) {
  const [row] = await db
    .select()
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);
  return row ?? null;
}

export async function listJobs(limit = 24) {
  const rows = await db
    .select()
    .from(streams)
    .orderBy(desc(streams.createdAt))
    .limit(limit);

  const runIds = [
    ...new Set(
      rows
        .map((row) => row.analysisRunId)
        .filter((id): id is number => typeof id === "number"),
    ),
  ];
  const runRows = runIds.length
    ? await db.select().from(analysisRuns).where(inArray(analysisRuns.id, runIds))
    : [];
  const runMap = new Map(runRows.map((run) => [run.id, run]));

  const now = Date.now();
  for (const row of rows) {
    const stalled =
      (row.status === "queued" || row.status === "processing") &&
      now - new Date(row.updatedAt).getTime() > 6000;
    if (stalled) kickPipeline(row.token);

    if (row.status === "ready" && !playlistReady(row.token)) {
      const marker = await patchJob(
        row.token,
        {
          status: "failed",
          error:
            "ملفات المخرج مش موجودة على السيرفر (اتمسحت بعد إعادة النشر). أضف الرابط تاني لإنشاء عملية جديدة.",
          message: "المخرج غير متاح — أعد العملية",
        },
        "اختفت ملفات المخرج من السيرفر",
      );
      if (marker) Object.assign(row, marker);
    }
  }

  return rows.map((row) =>
    serializeJob(row, row.analysisRunId ? runMap.get(row.analysisRunId) ?? null : null),
  );
}

export async function deleteJob(id: number) {
  const [row] = await db
    .select()
    .from(streams)
    .where(eq(streams.id, id))
    .limit(1);
  if (!row) return;

  runningRuns.get(row.token)?.kill();
  runningRuns.delete(row.token);
  removeJobDir(row.token);
  await db.delete(streams).where(eq(streams.id, id));
}

export function serializeJob(
  row: StreamRow,
  analysisRun: typeof analysisRuns.$inferSelect | null = null,
): StreamJob {
  const targetHeight = normalizeQuality(row.targetHeight);
  const targetFps = normalizeFps(row.targetFps);
  const profile = pickProfile(row.token, targetHeight, targetFps);
  const obsPath = playbackPathFor(row.token);
  return {
    id: row.id,
    token: row.token,
    sourceUrl: row.sourceUrl,
    sourceHost: row.sourceHost,
    label: row.label,
    status: row.status as JobStatus,
    stage: row.stage,
    progress: row.progress,
    message: row.message,
    error: row.error,
    frameFingerprint: row.frameFingerprint,
    technicalFingerprint: row.technicalFingerprint,
    cryptoFingerprint: row.cryptoFingerprint,
    encryptionKeyId: row.encryptionKeyId,
    variants: row.variants,
    targetHeight,
    targetFps,
    isLive: row.isLive,
    durationSec: row.durationSec,
    videoProfile: row.videoProfile,
    source: row.sourceMeta
      ? {
          kind: row.sourceMeta.kind,
          resolvedUrl: row.sourceMeta.resolvedUrl,
          variants: row.sourceMeta.variants.length,
          discovered: row.sourceMeta.discovered,
          note: row.sourceMeta.note,
          resolved: row.sourceMeta.resolvedUrl,
        }
      : null,
    logs: row.logs,
    createdAt: row.createdAt.toISOString(),
    readyAt: row.readyAt ? row.readyAt.toISOString() : null,
    playbackPath: obsPath,
    obsPath,
    encryptedObsPath: encryptedPathFor(row.token),
    uniqueSlug: obsSlugFor(row.token),
    obsSpecs: obsSpecsForProfile(profile),
    analysisRunId: row.analysisRunId ?? null,
    analysis: analysisRun ? buildStreamAnalysis(analysisRun) : null,
  };
}
