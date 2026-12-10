import { StreamStudio } from "@/components/studio/StreamStudio";
import { listJobs } from "@/lib/server/pipeline";
import { allowedHostPatterns } from "@/lib/server/source";
import type { StreamJob } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let jobs: StreamJob[] = [];
  try {
    jobs = await listJobs();
  } catch {
    jobs = [];
  }

  return (
    <StreamStudio initialJobs={jobs} allowedHosts={allowedHostPatterns()} />
  );
}
