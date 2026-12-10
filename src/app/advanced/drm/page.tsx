import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { DrmLab } from "@/components/advanced/DrmLab";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تشخيص DRM — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("drm", 20);
  } catch {
    redirect("/advanced");
  }

  const tokenRequired = Boolean(process.env.ADVANCED_ACCESS_TOKEN);

  return (
    <>
      <AdvancedTool
        kind="drm"
        allowedHosts={allowedHostPatterns()}
        tokenRequired={tokenRequired}
        initialRuns={runs}
      />
      <DrmLab tokenRequired={tokenRequired} />
    </>
  );
}
