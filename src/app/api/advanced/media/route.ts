import { NextResponse } from "next/server";

import type { AnalysisFinding } from "@/db/schema";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { probeMedia } from "@/lib/server/media";
import { sourceHeaders } from "@/lib/server/source";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const run = await startRun({ kind: "media", url: target, engine: "ffprobe", authorized: true });

  try {
    const probe = await probeMedia({
      url: target,
      headers: sourceHeaders(String(payload.secret ?? "").trim() || null, target),
    });

    const video = probe.streams.find((stream) => stream.type === "video") ?? null;
    const audio = probe.streams.find((stream) => stream.type === "audio") ?? null;

    const findings: AnalysisFinding[] = [];
    findings.push({
      id: "media-valid",
      title: probe.validateOnly.valid ? "ملف إعلامي صالح" : "تعذّر تحليل الوسائط",
      severity: probe.validateOnly.valid ? "info" : "medium",
      category: "media",
      detail: probe.validateOnly.valid
        ? `الصيغة: ${probe.format ?? "غير معروفة"} — ${probe.streams.length} مسار.`
        : `ffprobe لم يستطع قراءة الملف: ${probe.validateOnly.error ?? "سبب غير معروف"}`,
    });
    if (video) {
      findings.push({
        id: "video-track",
        title: `فيديو ${video.codec.toUpperCase()} ${video.width ?? "?"}x${video.height ?? "?"}`,
        severity: "info",
        category: "media",
        detail: `بروفايل ${video.profile ?? "—"} · معدل ${video.fps ?? "—"} · بتريت ${video.bitrate ? Math.round(video.bitrate / 1000) + " kbps" : "—"}`,
      });
    }
    if (audio) {
      findings.push({
        id: "audio-track",
        title: `صوت ${audio.codec.toUpperCase()}`,
        severity: "info",
        category: "media",
        detail: `${audio.sampleRate ?? "?"} Hz · ${audio.channels ?? "?"} قناة · ${audio.bitrate ? Math.round(audio.bitrate / 1000) + " kbps" : "—"}`,
      });
    }

    const data = {
      url: target,
      probe,
      summary: [
        { label: "الصيغة", value: probe.format ?? "—" },
        { label: "المدة", value: probe.durationSec ? `${probe.durationSec}s` : "—" },
        { label: "المسارات", value: probe.streams.length },
        { label: "الدقة", value: video ? `${video.width}x${video.height}` : "—" },
        { label: "الحجم", value: probe.size ? `${Math.round(probe.size / 1024)} KB` : "—" },
      ],
    };

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: "ffprobe",
      summary: data.summary,
      findings,
      data: data as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}
