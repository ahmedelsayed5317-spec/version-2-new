import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown; waitMs?: unknown };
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

  const secret = String(payload.secret ?? "").trim();
  const waitMs = Number(payload.waitMs ?? 6000);

  const run = await startRun({
    kind: "recon",
    url: target,
    engine: "pending",
    authorized: true,
  });

  try {
    const result = await runBrowserRecon({
      url: target,
      secret: secret || null,
      waitMs: Number.isFinite(waitMs) ? waitMs : 6000,
    });
    const saved = await finishRun(run.id, {
      status: "completed",
      engine: result.engine,
      summary: result.summary,
      findings: result.findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل";
    const saved = await finishRun(run.id, {
      status: "failed",
      error: message,
      engine: "playwright-chromium",
    });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}
