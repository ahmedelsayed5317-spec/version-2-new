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

  const run = await startRun({ kind: "network", url: target, engine: "pending", authorized: true });

  try {
    const result = await runBrowserRecon({
      url: target,
      secret: String(payload.secret ?? "").trim() || null,
      waitMs: Number(payload.waitMs ?? 7000) || 7000,
    });

    const summary = [
      { label: "طلبات", value: result.network.length },
      { label: "دومينات", value: result.hosts.length },
      { label: "WebSocket", value: result.inventory.websockets.length },
      { label: "واجهات API", value: result.inventory.apis.length },
      { label: "تحويلات", value: result.redirects.length },
    ];

    const findings = [
      {
        id: "network-capture",
        title: "تم تسجيل حركة الشبكة",
        severity: "info" as const,
        category: "network",
        detail: `${result.network.length} طلب/استجابة داخل الجلسة، و${result.inventory.websockets.length} اتصال WebSocket.`,
      },
      ...(result.network.some((event) => (event.status ?? 0) >= 500)
        ? [
            {
              id: "server-errors",
              title: "أخطاء سيرفر 5xx",
              severity: "medium" as const,
              category: "network",
              detail: `${result.network.filter((event) => (event.status ?? 0) >= 500).length} استجابة 5xx — راجع سجلات السيرفر.`,
            },
          ]
        : []),
    ];

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: `${result.engine} + recorder`,
      summary,
      findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التسجيل";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}
