import { NextResponse } from "next/server";

import { ensurePublicTunnel, resetTunnel } from "@/lib/server/tunnel";

export const dynamic = "force-dynamic";

export async function GET() {
  const info = await ensurePublicTunnel(12000);
  return NextResponse.json(info);
}

export async function POST() {
  resetTunnel();
  const info = await ensurePublicTunnel(14000);
  return NextResponse.json(info);
}
