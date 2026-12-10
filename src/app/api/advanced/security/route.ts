import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";
import { assessSecurity } from "@/lib/server/security";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    withRecon?: unknown;
    licenseEndpoint?: unknown;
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
  const withRecon = payload.withRecon !== false;
  const run = await startRun({ kind: "security", url: target, engine: "baseline", authorized: true });

  try {
    const recon = withRecon
      ? await runBrowserRecon({ url: target, secret, waitMs: 4000 }).catch(() => null)
      : null;
    const licenseEndpoint = String(payload.licenseEndpoint ?? "").trim();
    const result = await assessSecurity({
      url: target,
      secret,
      recon,
      licenseEndpoints: licenseEndpoint ? [licenseEndpoint] : [],
    });
    const saved = await finishRun(run.id, {
      status: "completed",
      engine: recon ? `baseline+${recon.engine}` : "baseline",
      summary: result.summary,
      findings: result.findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل الفحص";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}
