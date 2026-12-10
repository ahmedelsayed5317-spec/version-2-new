import { eq, desc } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { remediationTasks } from "@/db/schema";
import { audit } from "@/lib/server/audit";
import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  getRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runAssessment, type ModuleId } from "@/lib/server/orchestrator";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MODULES: ModuleId[] = ["fingerprint", "manifest", "browser", "drm", "security", "media", "source"];

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    waitMs?: unknown;
    licenseEndpoint?: unknown;
    modules?: unknown;
    retestOf?: unknown;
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

  const requested = Array.isArray(payload.modules)
    ? (payload.modules.filter((item): item is ModuleId => MODULES.includes(item as ModuleId)))
    : [];

  const run = await startRun({
    kind: "assessment",
    url: target,
    engine: "orchestrator",
    authorized: true,
  });
  await audit({ action: "assessment.start", target, detail: `modules=${requested.join(",") || "auto"}` });

  try {
    const result = await runAssessment({
      url: target,
      secret: String(payload.secret ?? "").trim() || null,
      waitMs: Number(payload.waitMs ?? 7000) || 7000,
      licenseEndpoint: String(payload.licenseEndpoint ?? "").trim() || null,
      modules: requested,
    });

    // Persist remediation tasks so retests can track resolution.
    if (result.remediation.length > 0) {
      const existing = await db
        .select({ title: remediationTasks.title })
        .from(remediationTasks)
        .where(eq(remediationTasks.runId, run.id));
      const known = new Set(existing.map((row) => row.title));
      const fresh = result.remediation.filter((item) => !known.has(item.title));
      if (fresh.length > 0) {
        await db.insert(remediationTasks).values(
          fresh.map((item) => ({
            runId: run.id,
            title: item.title.slice(0, 240),
            severity: item.severity.slice(0, 16),
            component: item.component.slice(0, 120),
            rootCause: item.rootCause.slice(0, 2000),
            remediation: item.remediation.slice(0, 2000),
          })),
        );
      }
    }

    let retest: { previousRunId: number; resolved: string[]; stillOpen: string[] } | null = null;
    const retestOf = Number(payload.retestOf);
    if (Number.isFinite(retestOf) && retestOf > 0) {
      const previous = await getRun(retestOf);
      if (previous) {
        const previousTitles = new Set(previous.findings.map((finding) => finding.title));
        const currentTitles = new Set(result.findings.map((finding) => finding.title));
        retest = {
          previousRunId: retestOf,
          resolved: [...previousTitles].filter((title) => !currentTitles.has(title)),
          stillOpen: [...currentTitles].filter((title) => previousTitles.has(title)),
        };
      }
    }

    const saved = await finishRun(run.id, {
      status: result.partial ? "partial" : "completed",
      engine: "orchestrator",
      summary: result.summary,
      findings: result.findings,
      data: { ...result, streams: result.evidence.streams, retest } as unknown as Record<string, unknown>,
    });

    await audit({
      action: "assessment.finish",
      target,
      outcome: result.partial ? "failed" : "ok",
      detail: `modules=${result.modules.length} findings=${result.findings.length} partial=${result.partial}`,
    });

    const tasks = await db
      .select()
      .from(remediationTasks)
      .orderBy(desc(remediationTasks.createdAt))
      .limit(40);

    return NextResponse.json({ run: saved, retest, tasks });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التقييم";
    const saved = await finishRun(run.id, {
      status: "failed",
      engine: "orchestrator",
      error: message,
    });
    await audit({ action: "assessment.finish", target, outcome: "failed", detail: message });
    return NextResponse.json({ run: saved, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { id?: unknown; status?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const id = Number(payload.id);
  const status = String(payload.status ?? "open");
  if (!Number.isFinite(id) || !["open", "in-progress", "fixed", "accepted"].includes(status)) {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  await db
    .update(remediationTasks)
    .set({ status, updatedAt: new Date() })
    .where(eq(remediationTasks.id, id));
  await audit({ action: "remediation.status", target: String(id), detail: status });

  const tasks = await db
    .select()
    .from(remediationTasks)
    .orderBy(desc(remediationTasks.createdAt))
    .limit(40);
  return NextResponse.json({ tasks });
}

export async function GET(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;
  const tasks = await db
    .select()
    .from(remediationTasks)
    .orderBy(desc(remediationTasks.createdAt))
    .limit(40);
  return NextResponse.json({ tasks });
}
