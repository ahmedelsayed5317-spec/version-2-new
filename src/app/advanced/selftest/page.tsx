import type { Metadata } from "next";

import { SelfTestPanel } from "@/components/advanced/SelfTestPanel";
import type { StoredRun } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "اختبارات بيئة الاختبار — بصمة",
};

export default async function SelfTestPage() {
  let runs: StoredRun[] = [];
  try {
    runs = await listRuns("selftest", 5);
  } catch {
    runs = [];
  }

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-5">
      <h1 className="text-xl font-extrabold text-white sm:text-2xl">اختبارات بيئة الاختبار</h1>
      <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-white/45">
        تشغيل آلي للحالات الحرجة على صفحات اختبار داخلية ووسائط اختبارية: إطارات
        متداخلة، مشغّل ديناميكي، HLS/DASH، أخطاء ترخيص، بيانات اعتماد غير صحيحة،
        مهلة شبكة، وفشل متصفح. كل الحالات غير مدمّرة وتستهدف بيئتك فقط.
      </p>
      <SelfTestPanel
        tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
        initialRuns={runs}
      />
    </main>
  );
}
