import { NextResponse } from "next/server";

import { checkAccessToken, listRuns } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;
  const kind = new URL(request.url).searchParams.get("kind") ?? undefined;
  const runs = await listRuns(kind, 40);
  return NextResponse.json({ runs });
}
