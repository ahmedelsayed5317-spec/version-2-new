import "server-only";

import type { analysisRuns } from "@/db/schema";

export type AnalysisRunRow = typeof analysisRuns.$inferSelect;
