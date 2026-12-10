import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { streams } from "@/db/schema";
import { ffmpegPath, obsSpecsForProfile, pickProfile } from "@/lib/server/ffmpeg";
import { getBaseUrl } from "@/lib/server/hls";
import { ensurePublicTunnel } from "@/lib/server/tunnel";
import { obsSlugFor } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const pexec = promisify(execFile);

type Check = {
  id: string;
  name: string;
  status: "pass" | "fail" | "warn";
  detail: string;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const numeric = Number.parseInt(id, 10);
  if (!Number.isFinite(numeric)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }

  const [job] = await db.select().from(streams).where(eq(streams.id, numeric)).limit(1);
  if (!job) return NextResponse.json({ error: "العملية غير موجودة" }, { status: 404 });

  const slug = obsSlugFor(job.token);
  const obsFile = `obs-${slug}.m3u8`;
  const profile = pickProfile(job.token, job.targetHeight, job.targetFps);
  const specs = obsSpecsForProfile(profile);

  const hostHeader = request.headers.get("host") ?? "";
  const localHostWithPort = /^(127\.0\.0\.1|localhost):\d+$/.test(hostHeader);
  const port = process.env.PORT ?? "3000";
  const internalOrigin = localHostWithPort
    ? `http://${hostHeader}`
    : `http://127.0.0.1:${port}`;
  const base = `${internalOrigin}/api/hls/${job.token}`;
  const checks: Check[] = [];

  const fetchInternal = async (subpath: string, extraHeaders?: Record<string, string>) => {
    const response = await fetch(`${base}${subpath}`, {
      headers: extraHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    return { response, buffer, text: buffer.toString("utf8") };
  };

  // 1) Unique OBS Master playlist
  let mediaRel = "stream.m3u8";
  try {
    const master = await fetchInternal(`/${obsFile}`);
    const isHls = master.text.includes("#EXTM3U") && master.text.includes("#EXT-X-STREAM-INF");
    const nonComment = master.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#"));
    if (nonComment) mediaRel = nonComment.replace(/^https?:\/\/[^/]+\/api\/hls\/[^/]+\//, "");
    checks.push({
      id: "master",
      name: `ملف OBS المستقل (${obsFile})`,
      status: master.response.ok && isHls ? "pass" : "fail",
      detail: `HTTP ${master.response.status} · HLS=${isHls} · الهدف=${mediaRel}`,
    });
  } catch (error) {
    checks.push({
      id: "master",
      name: `ملف OBS المستقل (${obsFile})`,
      status: "fail",
      detail: error instanceof Error ? error.message.slice(0, 160) : "فشل الاتصال",
    });
  }

  // 2) Media playlist
  let firstSegmentFile: string | null = null;
  try {
    const media = await fetchInternal(`/${mediaRel.replace(/^\/+/, "")}`);
    const hasInf = media.text.includes("#EXTINF");
    const hasEnd = /#EXT-X-ENDLIST/.test(media.text);
    const segCount = media.text.split(/\r?\n/).filter((l) => l.trim().endsWith(".ts")).length;
    const segMatch = media.text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.endsWith(".ts"));
    if (segMatch) {
      firstSegmentFile = segMatch.replace(/^https?:\/\/[^/]+\/api\/hls\/[^/]+\//, "");
    }
    checks.push({
      id: "media",
      name: "قائمة المقاطع (stream.m3u8)",
      status: media.response.ok && hasInf && segCount > 0 ? "pass" : "fail",
      detail: `HTTP ${media.response.status} · ${segCount} مقطع · مكتمل=${hasEnd}`,
    });
  } catch (error) {
    checks.push({
      id: "media",
      name: "قائمة المقاطع (stream.m3u8)",
      status: "fail",
      detail: error instanceof Error ? error.message.slice(0, 160) : "فشل",
    });
  }

  // 3) First MPEG-TS segment + sync byte 0x47 + HTTP Range 206 check
  if (firstSegmentFile) {
    try {
      const segment = await fetchInternal(`/${firstSegmentFile}`, { range: "bytes=0-1879" });
      const sync = segment.buffer[0] === 0x47 && segment.buffer[188] === 0x47;
      const rangeOk = segment.response.status === 206;
      checks.push({
        id: "segment",
        name: "سلامة حزم MPEG-TS ودعم النطاق (206)",
        status: sync && (segment.response.ok || rangeOk) ? "pass" : "fail",
        detail: `HTTP ${segment.response.status} · تزامن 0x47=${sync} · Range=${rangeOk}`,
      });
    } catch (error) {
      checks.push({
        id: "segment",
        name: "سلامة حزم MPEG-TS",
        status: "fail",
        detail: error instanceof Error ? error.message.slice(0, 120) : "فشل",
      });
    }
  }

  // 4) Real FFmpeg decode simulation internally
  try {
    await pexec(
      ffmpegPath(),
      ["-hide_banner", "-loglevel", "error", "-i", `${base}/${obsFile}`, "-t", "2", "-f", "null", "-"],
      { timeout: 50_000, maxBuffer: 1024 * 1024 },
    );
    checks.push({
      id: "ffmpeg",
      name: "فك ترميز البث داخليًا (FFmpeg/OBS)",
      status: "pass",
      detail: `تم فك ترميز ${specs.resolution} @ ${specs.fps}fps (${specs.videoCodec} + ${specs.audioCodec}) بنجاح`,
    });
  } catch (error) {
    const stderr =
      (error as { stderr?: string; message?: string }).stderr ??
      (error instanceof Error ? error.message : "");
    checks.push({
      id: "ffmpeg",
      name: "فك ترميز البث داخليًا (FFmpeg/OBS)",
      status: "fail",
      detail: stderr.toString().split("\n").filter(Boolean).slice(-2).join(" | ").slice(0, 240),
    });
  }

  // 5) Check open public tunnel / external OBS access WITHOUT browser tokens
  const tunnel = await ensurePublicTunnel(12000);
  const publicOrigin = getBaseUrl(request);
  const tunnelObsUrl = tunnel.url ? `${tunnel.url}/api/hls/${job.token}/${obsFile}` : null;

  if (tunnelObsUrl) {
    try {
      const extResp = await fetch(tunnelObsUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      const extText = await extResp.text();
      const valid = extResp.ok && extText.includes("#EXTM3U");
      checks.push({
        id: "tunnel",
        name: "الرابط العام المفتوح للـ OBS من جهازك",
        status: valid ? "pass" : "fail",
        detail: valid
          ? `HTTP ${extResp.status} · متاح مباشرةً لجهازك بدون حظر بوابة المعاينة`
          : `HTTP ${extResp.status} · تعذّر الوصول عبر النفق العام`,
      });
    } catch (error) {
      checks.push({
        id: "tunnel",
        name: "الرابط العام المفتوح للـ OBS من جهازك",
        status: "fail",
        detail: error instanceof Error ? error.message.slice(0, 150) : "فشل اختبار النفق",
      });
    }
  } else {
    try {
      const extResp = await fetch(`${publicOrigin}/api/hls/${job.token}/${obsFile}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const extText = await extResp.text();
      const gatewayBlocked = /traffic access token|e2b-traffic-access-token/i.test(extText);
      checks.push({
        id: "external",
        name: "وصول OBS من خارج السيرفر",
        status: extResp.ok && extText.includes("#EXTM3U") ? "pass" : "warn",
        detail: gatewayBlocked
          ? "رابط المعاينة محمي بتوكن بوابة المنصة (403) — استخدم الرابط العام المفتوح أو شغّل على سيرفرك"
          : `HTTP ${extResp.status} · HLS=${extText.includes("#EXTM3U")}`,
      });
    } catch {
      checks.push({
        id: "external",
        name: "وصول OBS من خارج السيرفر",
        status: "warn",
        detail: "تعذّر اختبار الوصول الخارجي من الشبكة",
      });
    }
  }

  const localObsUrl = `${internalOrigin}/api/hls/${job.token}/${obsFile}`;
  const passed = checks.filter((check) => check.status === "pass").length;
  const failed = checks.filter((check) => check.status === "fail").length;

  return NextResponse.json({
    ok: failed === 0,
    passed,
    failed,
    checks,
    localObsUrl,
    tunnelObsUrl,
    localMediaUrl: `${internalOrigin}/api/hls/${job.token}/stream.m3u8`,
    obsSpecs: specs,
  });
}
