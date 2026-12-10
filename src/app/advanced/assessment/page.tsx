import type { Metadata } from "next";
import { desc } from "drizzle-orm";

import { AssessmentPanel } from "@/components/advanced/AssessmentPanel";
import type { StoredRun } from "@/components/advanced/AdvancedTool";
import { db } from "@/db";
import { remediationTasks } from "@/db/schema";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "التقييم الشامل — بصمة",
  description:
    "منسّق تقييم أمني موحّد: بصمة بروتوكول، تحليل مانيفست عميق، DRM، أمان، وسائط، وفحص كود الواجهة.",
};

export default async function AssessmentPage() {
  let runs: StoredRun[] = [];
  let tasks: {
    id: number;
    runId: number | null;
    title: string;
    severity: string;
    component: string;
    rootCause: string | null;
    remediation: string | null;
    status: string;
  }[] = [];

  try {
    runs = await listRuns("assessment", 15);
    tasks = await db
      .select({
        id: remediationTasks.id,
        runId: remediationTasks.runId,
        title: remediationTasks.title,
        severity: remediationTasks.severity,
        component: remediationTasks.component,
        rootCause: remediationTasks.rootCause,
        remediation: remediationTasks.remediation,
        status: remediationTasks.status,
      })
      .from(remediationTasks)
      .orderBy(desc(remediationTasks.createdAt))
      .limit(30);
  } catch {
    runs = [];
    tasks = [];
  }

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-5">
      <h1 className="text-xl font-extrabold text-white sm:text-2xl">التقييم الشامل (المنسّق)</h1>
      <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-white/45">
        رابط صفحة واحد فقط. المنسّق يبصم البروتوكول من المحتوى نفسه (لا من الامتداد)،
        يختار الوحدات المناسبة، ينفّذها باستقلال مع إعادة محاولة ذكية، يحفظ النتائج
        الجزئية عند الفشل، يربط النتائج المكرّرة، ويصنّفها مؤكدة/محتملة مع توصيات
        وخيار إعادة اختبار.
        {allowedHostPatterns().length > 0 && (
          <span className="text-acid/80">
            {" "}
            · النطاقات المصرّح بها: {allowedHostPatterns().length}
          </span>
        )}
      </p>

      <div className="mt-4">
        <AssessmentPanel
          initialRuns={runs}
          initialTasks={tasks}
          tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
        />
      </div>
    </main>
  );
}
