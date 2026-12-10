import { NextResponse } from "next/server";

import { audit } from "@/lib/server/audit";
import {
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runSelfTest } from "@/lib/server/selftest";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  // Fixtures are internal: use the server-visible origin so the suite works
  // behind proxies and sandboxes.
  const baseUrl = new URL(request.url).origin;
  const run = await startRun({
    kind: "selftest",
    url: `${baseUrl}/api/staging/fixture`,
    engine: "staging-suite",
    authorized: true,
  });

  try {
    const result = await runSelfTest(baseUrl);
    const passed = result.rows.filter((row) => row.status === "pass").length;
    const failed = result.rows.filter((row) => row.status === "fail").length;
    const skipped = result.rows.filter((row) => row.status === "skipped").length;

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: result.engine,
      summary: [
        { label: "ناجح", value: passed },
        { label: "فاشل", value: failed },
        { label: "متخطى", value: skipped },
        { label: "إجمالي", value: result.rows.length },
      ],
      findings: result.findings,
      data: {
        tables: [
          {
            title: "نتائج اختبارات بيئة الاختبار",
            columns: ["الاختبار", "النتيجة", "المحرك", "المدة", "الدليل"],
            rows: result.rows.map((row) => [
              row.name,
              row.status === "pass" ? "ناجح" : row.status === "fail" ? "فاشل" : "متخطى",
              row.engine,
              `${row.durationMs}ms`,
              row.evidence,
            ]),
          },
        ],
        rows: result.rows,
        notes: [
          "كل الحالات تستهدف صفحات اختبار داخلية أو وسائط اختبارية عامة، وليست مواقع طرف ثالث.",
        ],
      } as unknown as Record<string, unknown>,
    });

    await audit({
      action: "selftest.run",
      target: baseUrl,
      outcome: failed > 0 ? "failed" : "ok",
      detail: `passed=${passed} failed=${failed} skipped=${skipped}`,
    });

    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل تشغيل الاختبارات";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    await audit({ action: "selftest.run", target: baseUrl, outcome: "failed", detail: message });
    return NextResponse.json({ run: saved, error: message }, { status: 500 });
  }
}
