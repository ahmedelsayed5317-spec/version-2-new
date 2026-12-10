import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { diagnoseDrm } from "@/lib/server/drm";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown; licenseEndpoint?: unknown };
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

  const run = await startRun({ kind: "drm", url: target, engine: "manifest-diagnostics", authorized: true });

  try {
    const result = await diagnoseDrm({
      url: target,
      secret: String(payload.secret ?? "").trim() || null,
      licenseEndpoint: String(payload.licenseEndpoint ?? "").trim() || null,
    });
    const saved = await finishRun(run.id, {
      status: "completed",
      engine: "manifest-diagnostics",
      summary: result.summary,
      findings: result.findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التشخيص";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}
