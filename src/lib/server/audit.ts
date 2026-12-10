import "server-only";

import { desc } from "drizzle-orm";

import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export async function audit(values: {
  action: string;
  target?: string | null;
  outcome?: "ok" | "denied" | "failed";
  detail?: string | null;
}) {
  try {
    await db.insert(auditLogs).values({
      action: values.action.slice(0, 60),
      target: values.target ? values.target.slice(0, 500) : null,
      outcome: values.outcome ?? "ok",
      detail: values.detail ? values.detail.slice(0, 2000) : null,
    });
  } catch {
    // auditing must never break a request
  }
}

export async function recentAudit(limit = 30) {
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    target: row.target,
    outcome: row.outcome,
    detail: row.detail,
    createdAt: row.createdAt.toISOString(),
  }));
}
