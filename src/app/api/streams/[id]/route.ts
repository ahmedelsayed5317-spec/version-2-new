import { NextResponse } from "next/server";

import { deleteJob } from "@/lib/server/pipeline";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const numeric = Number.parseInt(id, 10);

  if (!Number.isFinite(numeric)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }

  await deleteJob(numeric);
  return NextResponse.json({ ok: true });
}
