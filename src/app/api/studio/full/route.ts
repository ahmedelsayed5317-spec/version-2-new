import { NextResponse } from "next/server";

import { audit } from "@/lib/server/audit";
import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { buildStreamAnalysis } from "@/lib/server/analysis-brief";
import { createStreamJob, serializeJob } from "@/lib/server/pipeline";
import { runAssessment } from "@/lib/server/orchestrator";
import { infoMediaUrl, infoProtocol, ytDlpInfo } from "@/lib/server/ytdlp";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Picked = {
  url: string;
  kind: string;
  resolution: string | null;
  bandwidth: number | null;
  accessible: boolean | null;
  drm: string[];
  fromFrame: string | null;
};

function rank(candidates: Picked[]) {
  return [...candidates].sort((a, b) => {
    const score = (item: Picked) => {
      let value = 0;
      if (item.kind === "hls") value += 60;
      if (item.kind === "dash") value += 40;
      if (item.kind === "file") value += 20;
      if (item.accessible) value += 25;
      if (item.drm.length === 0) value += 12;
      if (item.resolution) value += 3;
      return value * 1000 + Math.round((item.bandwidth ?? 0) / 1000);
    };
    return score(b) - score(a);
  });
}

/** One request: full assessment of the page, then start the encoding pipeline. */
export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    waitMs?: unknown;
    targetUrl?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim() || null;
  const explicit = String(payload.targetUrl ?? "").trim();

  // Fast path: the operator picked one of the discovered manifests.
  if (explicit) {
    let chosen: string;
    try {
      chosen = authorizeTarget(explicit, true);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "المسار غير مصرّح به" },
        { status: 403 },
      );
    }
    const job = serializeJob(await createStreamJob(chosen, secret, null));
    await audit({ action: "studio.full.pick", target: chosen, detail: `job=${job.id}` });
    return NextResponse.json({ job, chosenUrl: chosen, skippedAnalysis: true });
  }

  const run = await startRun({
    kind: "assessment",
    url: target,
    engine: "studio-full",
    authorized: true,
  });
  await audit({ action: "studio.full.start", target });

  try {
    const assessment = await runAssessment({
      url: target,
      secret,
      waitMs: Number(payload.waitMs ?? 7000) || 7000,
    });

    const candidates: Picked[] = assessment.evidence.streams
      .filter((stream) => ["hls", "dash", "file"].includes(stream.kind))
      .map((stream) => ({
        url: stream.url,
        kind: stream.kind,
        resolution: stream.resolution,
        bandwidth:
          assessment.evidence.manifest?.variants.find((variant) => variant.url === stream.url)
            ?.bandwidth ?? null,
        accessible: stream.accessible,
        drm: stream.drm,
        fromFrame: stream.fromFrame ?? null,
      }));

    let chosen = rank(candidates)[0] ?? null;
    let ingestionUrl = chosen?.url ?? null;

    // If browser/page analysis did not yield a usable source, let yt-dlp run
    // its real site extractor before declaring the operation failed.
    if (!chosen || chosen.accessible === false) {
      try {
        const info = await ytDlpInfo(target, secret);
        const mediaUrl = infoMediaUrl(info);
        const protocol = infoProtocol(info);
        if (mediaUrl) {
          const kind = /m3u8/i.test(protocol)
            ? "hls"
            : /dash/i.test(protocol)
              ? "dash"
              : "file";
          const candidate: Picked = {
            url: mediaUrl,
            kind,
            resolution: info.width && info.height ? `${info.width}x${info.height}` : null,
            bandwidth: info.tbr ? Math.round(info.tbr * 1000) : null,
            accessible: null,
            drm: [],
            fromFrame: null,
          };
          candidates.unshift(candidate);
          assessment.evidence.streams.unshift({
            ...candidate,
            accessible: null,
            fromFrame: null,
          });
          chosen = candidate;
          // Keep the page URL for non-HLS sources: yt-dlp needs its extractor
          // to refresh signed URLs and select compatible tracks itself.
          ingestionUrl = kind === "hls" ? mediaUrl : target;
          assessment.notes.push(
            `yt-dlp (${info.extractor ?? "generic"}) استخرج مسارًا بعد الفحص.`,
          );
        }
      } catch (error) {
        assessment.notes.push(
          `yt-dlp لم يستخرج مسارًا: ${
            error instanceof Error ? error.message.slice(0, 180) : "خطأ"
          }`,
        );
      }
    }

    const job = chosen && ingestionUrl
      ? serializeJob(await createStreamJob(ingestionUrl, secret, run.id))
      : null;

    const saved = await finishRun(run.id, {
      status: assessment.partial ? "partial" : "completed",
      engine: "studio-full",
      summary: assessment.summary,
      findings: assessment.findings,
      data: {
        ...assessment,
        streams: assessment.evidence.streams,
        chosenUrl: chosen?.url ?? null,
        jobId: job?.id ?? null,
      } as unknown as Record<string, unknown>,
    });

    await audit({
      action: "studio.full.finish",
      target,
      outcome: assessment.partial ? "failed" : "ok",
      detail: `job=${job?.id ?? "none"} findings=${assessment.findings.length} modules=${assessment.modules.length}`,
    });

    const enrichedJob = job && saved ? { ...job, analysis: buildStreamAnalysis(saved) } : job;

    if (!chosen) {
      return NextResponse.json(
        {
          runId: saved?.id ?? run.id,
          candidates,
          analysis: saved ? buildStreamAnalysis(saved) : null,
          error:
            "التحليل اكتمل لكن لم نجد مسار بث قابل للسحب. راجع التقرير أو جرّب رابط صفحة المشاهدة مباشرة.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      runId: saved?.id ?? run.id,
      job: enrichedJob,
      chosenUrl: chosen.url,
      candidates,
      analysis: saved ? buildStreamAnalysis(saved) : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل والبدء";
    const saved = await finishRun(run.id, {
      status: "failed",
      engine: "studio-full",
      error: message,
    });
    await audit({ action: "studio.full.finish", target, outcome: "failed", detail: message });
    return NextResponse.json(
      { runId: run.id, error: message, analysis: saved ? buildStreamAnalysis(saved) : null },
      { status: 500 },
    );
  }
}
