import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";
import { createStreamJob, serializeJob } from "@/lib/server/pipeline";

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

/** Studio bridge: deep recon on a page, then auto-start the encoding pipeline. */
export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    waitMs?: unknown;
    auto?: unknown;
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
  const waitMs = Number(payload.waitMs ?? 7000) || 7000;
  const explicit = String(payload.targetUrl ?? "").trim();

  // Fast path: the operator already picked a discovered manifest -> skip recon.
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
    const job = serializeJob(await createStreamJob(chosen, secret));
    return NextResponse.json({ job, chosenUrl: chosen, skippedRecon: true });
  }

  const run = await startRun({
    kind: "recon",
    url: target,
    engine: "studio-bridge",
    authorized: true,
  });

  try {
    const recon = await runBrowserRecon({ url: target, secret, waitMs });

    const usable = recon.streams.filter(
      (stream) => stream.kind === "hls" || stream.kind === "file",
    );
    const ranked = [...usable].sort((a, b) => {
      const score = (stream: (typeof usable)[number]) => {
        let value = 0;
        if (stream.kind === "hls") value += 50;
        if (stream.accessible) value += 25;
        if (stream.drm.length === 0) value += 10;
        if (stream.variant === "media") value += 6;
        if (stream.resolution) value += 2;
        return value * 1000 + Math.round((stream.bandwidth ?? 0) / 1000);
      };
      return score(b) - score(a);
    });

    const chosenUrl = ranked[0]?.url ?? null;

    const candidates: Picked[] = usable.slice(0, 15).map((stream) => ({
      url: stream.url,
      kind: stream.kind,
      resolution: stream.resolution,
      bandwidth: stream.bandwidth,
      accessible: stream.accessible,
      drm: stream.drm,
      fromFrame: stream.fromFrame ?? null,
    }));

    if (!chosenUrl) {
      const saved = await finishRun(run.id, {
        status: "failed",
        engine: recon.engine,
        summary: recon.summary,
        findings: recon.findings,
        data: { ...recon, candidates } as unknown as Record<string, unknown>,
        error:
          recon.engine === "native-crawler"
            ? "التحليل المتقدم لم يجد مسار بث — المتصفح غير متاح على السيرفر، استخدم رابط m3u8 مباشر."
            : "التحليل المتقدم لم يجد مسار بث قابل للسحب في الصفحة أو إطاراتها.",
      });
      return NextResponse.json(
        {
          run: saved,
          candidates,
          error:
            "التحليل المتقدم لم يجد مسار بث قابل للسحب. جرّب زيادة مدة الانتظار أو افتح صفحة المشاهدة مباشرة.",
        },
        { status: 422 },
      );
    }

    const job =
      payload.auto !== false
        ? serializeJob(await createStreamJob(chosenUrl, secret))
        : null;

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: recon.engine,
      summary: [
        ...recon.summary,
        ...(job ? [{ label: "العملية", value: `#${job.id}` }] : []),
      ],
      findings: recon.findings,
      data: {
        ...recon,
        candidates,
        chosenUrl,
        jobId: job?.id ?? null,
      } as unknown as Record<string, unknown>,
    });

    return NextResponse.json({ run: saved, candidates, chosenUrl, job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل المتقدم";
    const saved = await finishRun(run.id, {
      status: "failed",
      engine: "studio-bridge",
      error: message,
    });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}
