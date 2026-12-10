import { NextResponse } from "next/server";

import {
  createStreamJob,
  listJobs,
  serializeJob,
} from "@/lib/server/pipeline";
import { normalizeFps, normalizeQuality } from "@/lib/types";

export const dynamic = "force-dynamic";

const BAD_INPUT = "أضف رابط بث صالح يبدأ بـ http أو https";

function normalize(raw: string) {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value) || /^(rtmp|rtsp):\/\//i.test(value)) {
    return value;
  }
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return null;
}

export async function GET() {
  const jobs = await listJobs();
  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: BAD_INPUT }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    url?: unknown;
    secret?: unknown;
    quality?: unknown;
    fps?: unknown;
  };
  const normalized = normalize(String(payload.url ?? ""));
  if (!normalized || normalized.length > 4096) {
    return NextResponse.json({ error: BAD_INPUT }, { status: 400 });
  }

  const secret = String(payload.secret ?? "").trim().slice(0, 512);
  const targetHeight = normalizeQuality(payload.quality);
  const targetFps = normalizeFps(payload.fps);
  const job = await createStreamJob(normalized, secret || null, null, {
    targetHeight,
    targetFps,
  });
  return NextResponse.json({ job: serializeJob(job) }, { status: 201 });
}
