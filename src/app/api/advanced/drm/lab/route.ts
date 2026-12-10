import { NextResponse } from "next/server";

import type { AnalysisFinding } from "@/db/schema";
import { audit } from "@/lib/server/audit";
import { checkAccessToken } from "@/lib/server/analysis-store";
import {
  createTestKey,
  deleteTestKey,
  listTestKeys,
  maskKey,
  runLabEvidence,
  validateKeyMaterial,
  validateTestLicense,
} from "@/lib/server/drm-lab";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;
  return NextResponse.json({ keys: (await listTestKeys()).map(maskKey) });
}

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    action?: string;
    label?: string;
    purpose?: string;
    id?: number;
    expiresAt?: string;
    entitlements?: string[];
    requiredEntitlement?: string;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const action = payload.action ?? "list";

  if (action === "create") {
    const key = await createTestKey(String(payload.label ?? "lab-key"), String(payload.purpose ?? "authorized-lab"));
    await audit({ action: "drm-lab.create-key", target: key.label, detail: `fingerprint=${key.fingerprint}` });
    return NextResponse.json({ key: maskKey(key), keys: (await listTestKeys()).map(maskKey) });
  }

  if (action === "delete") {
    const id = Number(payload.id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "معرّف مفتاح غير صالح" }, { status: 400 });
    }
    await deleteTestKey(id);
    await audit({ action: "drm-lab.delete-key", target: String(id) });
    return NextResponse.json({ keys: (await listTestKeys()).map(maskKey) });
  }

  if (action === "verify") {
    const id = Number(payload.id);
    const keys = await listTestKeys();
    const key = keys.find((item) => item.id === id);
    if (!key) return NextResponse.json({ error: "المفتاح غير موجود" }, { status: 404 });

    const evidence = await runLabEvidence(key);
    await audit({
      action: "drm-lab.verify-key",
      target: key.label,
      outcome: evidence.roundTripMatch ? "ok" : "failed",
      detail: `encrypted=${evidence.encryptionSucceeded} decrypted=${evidence.decryptionSucceeded} roundTrip=${evidence.roundTripMatch}`,
    });

    const findings: AnalysisFinding[] = [
      {
        id: "test-key-format",
        title: evidence.keyFormat.valid ? "شكل المفتاح صحيح" : "شكل المفتاح غير صحيح",
        severity: evidence.keyFormat.valid ? "info" : "high",
        category: "test-key-lab",
        detail: evidence.keyFormat.valid
          ? `المفتاح بطول صحيح لـ ${key.algorithm}.`
          : evidence.keyFormat.problems.join(" · "),
        remediation: evidence.keyFormat.valid ? undefined : "استخدم مفتاحًا تجريبيًا 16 بايت (AES-128) بالهيكس.",
      },
      {
        id: "round-trip",
        title: evidence.roundTripMatch ? "نجح التشفير وفك التشفير" : "فشل التحقق الدوري",
        severity: evidence.roundTripMatch ? "info" : "medium",
        category: "test-key-lab",
        detail: evidence.roundTripMatch
          ? `تم تشفير ${evidence.segments} مقطعًا وفك أول مقطع بنفس المفتاح (بايت TS صحيح).`
          : "المخرجات بعد الفك غير متوافقة — راجع المفتاح والـ IV.",
        evidence: evidence.decryptedSha256 ? `decrypted sha256=${evidence.decryptedSha256.slice(0, 16)}…` : undefined,
      },
      {
        id: "test-key-exposure",
        title: evidence.exposure.length > 0 ? "المفتاح التجريبي ظهر في المخرجات" : "لا يوجد كشف للمفتاح التجريبي",
        severity: evidence.exposure.length > 0 ? "medium" : "info",
        category: "test-key-lab",
        detail:
          evidence.exposure.length > 0
            ? `تم رصد بصمة المفتاح في ${evidence.exposure[0].where} — عالج مسار السجلات.`
            : "المفتاح غير موجود في المخرجات أو السجلات.",
      },
    ];

    const { decryptedSha256, ...safeEvidence } = evidence;
    return NextResponse.json({
      evidence: { ...safeEvidence, decryptedSha256: decryptedSha256 ? `${decryptedSha256.slice(0, 16)}…` : null },
      findings,
      keys: (await listTestKeys()).map(maskKey),
    });
  }

  if (action === "license-check") {
    const result = validateTestLicense({
      expiresAt: payload.expiresAt ?? null,
      entitlements: Array.isArray(payload.entitlements) ? payload.entitlements : [],
      requiredEntitlement: payload.requiredEntitlement ?? null,
    });
    await audit({
      action: "drm-lab.license-check",
      outcome: result.valid ? "ok" : "failed",
      detail: `expired=${result.expired} entitlement=${result.hasEntitlement}`,
    });
    return NextResponse.json({ result });
  }

  if (action === "validate-key") {
    const key = String(payload.label ?? "");
    const iv = String(payload.purpose ?? "");
    return NextResponse.json({ validation: validateKeyMaterial(key, iv) });
  }

  return NextResponse.json({ keys: (await listTestKeys()).map(maskKey) });
}
