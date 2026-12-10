import { NextResponse } from "next/server";

import { inspectPage } from "@/lib/server/inspect";
import { isHostAllowed, normalizeUrl } from "@/lib/server/source";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const payload = (body ?? {}) as { url?: unknown; secret?: unknown };
  const normalized = normalizeUrl(String(payload.url ?? ""));
  if (!normalized) {
    return NextResponse.json(
      { error: "اكتب رابط الصفحة كاملًا (يبدأ بـ http أو https)" },
      { status: 400 },
    );
  }

  if (!isHostAllowed(normalized)) {
    return NextResponse.json(
      {
        error:
          "الدومين ده مش في قائمة المصادر المصرّح بها (ALLOWED_SOURCE_HOSTS). أضف دومين موقعك في إعدادات البيئة.",
      },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim().slice(0, 512);

  try {
    const report = await inspectPage({
      url: normalized,
      secret: secret.length > 0 ? secret : null,
    });
    return NextResponse.json({ report });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `تعذّر فحص الصفحة: ${error.message}`
            : "تعذّر فحص الصفحة",
      },
      { status: 502 },
    );
  }
}
