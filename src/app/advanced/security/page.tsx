import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تقييم الأمان — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("security", 20);
  } catch {
    redirect("/advanced");
  }

  return (
    <AdvancedTool
      kind="security"
      allowedHosts={allowedHostPatterns()}
      tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
      initialRuns={runs}
    />
  );
}
