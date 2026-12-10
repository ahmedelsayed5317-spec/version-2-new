import "server-only";

import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  analysisRuns,
  type AnalysisFinding,
  type AnalysisSummary,
} from "@/db/schema";
import { allowedHostPatterns, isBlockedTarget, normalizeUrl } from "@/lib/server/source";

export const RUN_KINDS = [
  "recon",
  "security",
  "drm",
  "media",
  "network",
  "selftest",
  "assessment",
] as const;
export type RunKind = (typeof RUN_KINDS)[number];

export type StoredRun = {
  id: number;
  kind: RunKind;
  url: string;
  host: string;
  engine: string;
  status: string;
  authorized: boolean;
  error: string | null;
  summary: AnalysisSummary[];
  findings: AnalysisFinding[];
  data: Record<string, unknown>;
  createdAt: string;
  finishedAt: string | null;
};

/**
 * Authorization gate for every advanced tool:
 * - the caller must explicitly confirm they are authorized to test the target;
 * - the optional allowlist (ALLOWED_SOURCE_HOSTS) restricts targets further;
 * - cloud metadata endpoints are always rejected.
 */
export function authorizeTarget(rawUrl: string, acknowledged: boolean) {
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) throw new Error("رابط غير صالح — لازم يبدأ بـ http أو https");
  if (!acknowledged) {
    throw new Error(
      "لازم تأكد إنك مالك الموقع أو عندك تصريح كتابي بفحصه قبل تشغيل أي أداة.",
    );
  }
  if (isBlockedTarget(normalized)) {
    throw new Error("العنوان ده غير مسموح بفحصه");
  }

  const patterns = allowedHostPatterns();
  if (patterns.length > 0) {
    const host = new URL(normalized).hostname.toLowerCase();
    const allowed = patterns.some((pattern) =>
      pattern.startsWith("*.")
        ? host === pattern.slice(2) || host.endsWith(`.${pattern.slice(2)}`)
        : host === pattern || host.endsWith(`.${pattern}`),
    );
    if (!allowed) {
      throw new Error(
        `الدومين ${host} مش في قائمة النطاقات المصرّح بها (ALLOWED_SOURCE_HOSTS).`,
      );
    }
  }

  return normalized;
}

/** Optional shared access token: set ADVANCED_ACCESS_TOKEN to require it. */
export function checkAccessToken(request: Request) {
  const expected = process.env.ADVANCED_ACCESS_TOKEN?.trim();
  if (!expected) return null;
  const provided =
    request.headers.get("x-advanced-token")?.trim() ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ??
    "";
  if (provided === expected) return null;
  return Response.json(
    { error: "أدخل رمز الوصول الخاص بقسم التحليل الأمني (ADVANCED_ACCESS_TOKEN)" },
    { status: 401 },
  );
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}

export async function startRun(values: {
  kind: RunKind;
  url: string;
  engine: string;
  authorized: boolean;
}) {
  const [row] = await db
    .insert(analysisRuns)
    .values({
      kind: values.kind,
      url: values.url,
      host: hostOf(values.url),
      engine: values.engine,
      status: "running",
      authorized: values.authorized,
    })
    .returning();
  return row;
}

export async function finishRun(
  id: number,
  values: {
    status: "completed" | "failed" | "partial";
    engine?: string;
    summary?: AnalysisSummary[];
    findings?: AnalysisFinding[];
    data?: Record<string, unknown>;
    error?: string | null;
  },
) {
  const [row] = await db
    .update(analysisRuns)
    .set({
      status: values.status,
      engine: values.engine,
      summary: values.summary ?? [],
      findings: values.findings ?? [],
      data: values.data ?? {},
      error: values.error ?? null,
      finishedAt: new Date(),
    })
    .where(eq(analysisRuns.id, id))
    .returning();
  return row ?? null;
}

export function serializeRun(row: typeof analysisRuns.$inferSelect): StoredRun {
  return {
    id: row.id,
    kind: row.kind as RunKind,
    url: row.url,
    host: row.host,
    engine: row.engine,
    status: row.status,
    authorized: row.authorized,
    error: row.error,
    summary: row.summary,
    findings: row.findings,
    data: row.data,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}

export async function listRuns(kind?: string, limit = 30) {
  const rows = kind
    ? await db
        .select()
        .from(analysisRuns)
        .where(eq(analysisRuns.kind, kind))
        .orderBy(desc(analysisRuns.createdAt))
        .limit(limit)
    : await db
        .select()
        .from(analysisRuns)
        .orderBy(desc(analysisRuns.createdAt))
        .limit(limit);
  return rows.map(serializeRun);
}

export async function getRun(id: number) {
  const [row] = await db
    .select()
    .from(analysisRuns)
    .where(eq(analysisRuns.id, id))
    .limit(1);
  return row ? serializeRun(row) : null;
}

export async function deleteRun(id: number) {
  await db.delete(analysisRuns).where(eq(analysisRuns.id, id));
}
