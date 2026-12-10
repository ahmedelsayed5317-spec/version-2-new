import { NextResponse } from "next/server";

import { sql } from "drizzle-orm";

import { db } from "@/db";
import { browserStatus } from "@/lib/server/browser";
import { ffmpegPath } from "@/lib/server/ffmpeg";
import { ffprobePath } from "@/lib/server/media";
import { workspaceWritable } from "@/lib/server/orchestrator";
import { ytDlpStatus } from "@/lib/server/ytdlp";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const checks: {
    id: string;
    name: string;
    status: "pass" | "warn" | "fail";
    detail: string;
    path?: string | null;
  }[] = [];

  let dbOk = false;
  try {
    await db.execute(sql`select 1`);
    dbOk = true;
  } catch {
    dbOk = false;
  }
  checks.push({
    id: "database",
    name: "قاعدة البيانات",
    status: dbOk ? "pass" : "fail",
    detail: dbOk ? "اتصال PostgreSQL سليم" : "تعذّر الاتصال بقاعدة البيانات",
  });

  const browser = browserStatus();
  checks.push({
    id: "browser",
    name: "متصفح Chromium",
    status: browser.available ? "pass" : "warn",
    detail: browser.available
      ? "جاهز للاستطلاع داخل المتصفح"
      : browser.reason ?? "غير متاح — يعمل الفاحص المدمج",
    path: browser.executablePath,
  });

  const ffmpeg = ffmpegPath();
  checks.push({
    id: "ffmpeg",
    name: "FFmpeg",
    status: ffmpeg === "ffmpeg" ? "warn" : "pass",
    detail: ffmpeg === "ffmpeg" ? "يعتمد على PATH" : "بايناري مضمّن جاهز",
    path: ffmpeg,
  });

  const ffprobe = ffprobePath();
  checks.push({
    id: "ffprobe",
    name: "FFprobe",
    status: ffprobe === "ffprobe" ? "warn" : "pass",
    detail: ffprobe === "ffprobe" ? "يعتمد على PATH" : "بايناري مضمّن جاهز",
    path: ffprobe,
  });

  const ytdlp = ytDlpStatus();
  checks.push({
    id: "yt-dlp",
    name: "yt-dlp",
    status: ytdlp.available ? "pass" : "fail",
    detail: ytdlp.available ? "جاهز لسحب الفيديو من الصفحات" : ytdlp.reason ?? "غير متاح",
    path: ytdlp.command,
  });

  const writable = workspaceWritable();
  checks.push({
    id: "workspace",
    name: "مساحة العمل المؤقتة",
    status: writable ? "pass" : "fail",
    detail: writable ? "قابلة للكتابة" : "غير قابلة للكتابة",
  });

  checks.push({
    id: "access-control",
    name: "ضوابط الوصول",
    status: process.env.ALLOWED_SOURCE_HOSTS || process.env.ADVANCED_ACCESS_TOKEN ? "pass" : "warn",
    detail:
      process.env.ALLOWED_SOURCE_HOSTS || process.env.ADVANCED_ACCESS_TOKEN
        ? "قائمة نطاقات/رمز وصول مضبوط"
        : "لم تُضبط قائمة نطاقات أو رمز وصول (يُنصح بها للإنتاج)",
  });

  const failed = checks.filter((check) => check.status === "fail").length;
  const warned = checks.filter((check) => check.status === "warn").length;

  return NextResponse.json({
    ok: failed === 0,
    tookMs: Date.now() - startedAt,
    checks,
    summary: { pass: checks.length - failed - warned, warn: warned, fail: failed },
    node: process.version,
    uptimeSec: Math.round(process.uptime()),
    now: new Date().toISOString(),
  });
}
