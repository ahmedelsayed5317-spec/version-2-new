"use client";

import { useCallback, useEffect, useState } from "react";

import { AlertIcon, CheckIcon, KeyIcon, PlayIcon, RefreshIcon, ShieldIcon, TrashIcon } from "@/components/icons";

type TestKey = {
  id: number;
  label: string;
  purpose: string;
  algorithm: string;
  owner: string;
  status: string;
  keyHex: string;
  ivHex: string;
  fingerprint: string;
  lastVerifiedAt: string | null;
  createdAt: string;
};

type Evidence = {
  keyId: number;
  label: string;
  keyFormat: { valid: boolean; problems: string[] };
  encryptionSucceeded: boolean;
  decryptionSucceeded: boolean;
  roundTripMatch: boolean;
  playlistEncrypted: boolean;
  decryptedSha256: string | null;
  segments: number;
  exposure: { fingerprint: string; where: string }[];
  notes: string[];
};

export function DrmLab({ tokenRequired }: { tokenRequired: boolean }) {
  const [keys, setKeys] = useState<TestKey[]>([]);
  const [label, setLabel] = useState("staging-key");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [license, setLicense] = useState<{ expiresAt: string; requiredEntitlement: string; entitlements: string }>({
    expiresAt: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    requiredEntitlement: "premium",
    entitlements: "basic",
  });
  const [licenseResult, setLicenseResult] = useState<Record<string, unknown> | null>(null);

  const headers = useCallback(
    () => ({
      "content-type": "application/json",
      ...(token ? { "x-advanced-token": token } : {}),
    }),
    [token],
  );

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/advanced/drm/lab", {
        cache: "no-store",
        headers: token ? { "x-advanced-token": token } : undefined,
      });
      if (!response.ok) return;
      const data = (await response.json()) as { keys?: TestKey[] };
      if (Array.isArray(data.keys)) setKeys(data.keys);
    } catch {
      // keep list
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function call(body: Record<string, unknown>, busyKey: string) {
    setBusy(busyKey);
    setError(null);
    try {
      const response = await fetch("/api/advanced/drm/lab", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as Record<string, unknown> & { error?: string; keys?: TestKey[]; evidence?: Evidence; result?: Record<string, unknown> };
      if (!response.ok) {
        setError(data.error ?? "فشل تنفيذ العملية");
        return data;
      }
      if (Array.isArray(data.keys)) setKeys(data.keys);
      if (data.evidence) setEvidence(data.evidence);
      if (data.result) setLicenseResult(data.result);
      return data;
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
      return null;
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto mt-4 w-full max-w-[1240px] px-4 sm:px-5">
      <div className="panel p-3.5 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-bold text-white/90">
              <KeyIcon className="size-4 text-acid" />
              مختبر المفاتيح التجريبية (مصرّح به)
            </p>
            <p className="mt-1 max-w-2xl text-[10.5px] leading-relaxed text-white/40">
              مخزون مفاتيح اصطناعية تخص بيئتك، فحص صلاحيتها، ثم تشفير مقطع اختباري
              بـFFmpeg وفكّه بنفس المفتاح لإثبات الدورة الكاملة — بدون أي مفاتيح
              إنتاج أو تجاوز DRM طرف ثالث.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="btn-ghost !px-2 !py-1 !text-[10px]"
          >
            <RefreshIcon className="size-3" />
            تحديث
          </button>
        </div>

        {tokenRequired && (
          <label className="mt-2 block text-[10px] text-white/40">
            رمز الوصول للقسم
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              type="password"
              dir="ltr"
              placeholder="ADVANCED_ACCESS_TOKEN"
              className="field mono mt-1 !py-1.5 !text-[11px]"
            />
          </label>
        )}

        <div className="mt-2.5 flex flex-wrap items-end gap-2">
          <label className="text-[10px] text-white/40">
            اسم المفتاح التجريبي
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              className="field mt-1 !w-52 !py-1.5 !text-[11px]"
            />
          </label>
          <button
            type="button"
            onClick={() => void call({ action: "create", label, purpose: "authorized-lab" }, "create")}
            disabled={busy !== null}
            className="btn-acid !rounded-lg !px-3 !py-1.5 !text-[11px]"
          >
            {busy === "create" ? "جاري الإنشاء" : "أنشئ مفتاحًا اصطناعيًا"}
          </button>
        </div>

        {error && (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
            <AlertIcon className="size-3.5" />
            {error}
          </p>
        )}

        {keys.length === 0 ? (
          <p className="mt-2 text-[11px] text-white/30">لا توجد مفاتيح تجريبية بعد.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-[10px]">
              <thead>
                <tr className="text-white/35">
                  {["المفتاح", "الخوارزمية", "البصمة", "الحالة", "آخر تحقق", ""].map((column) => (
                    <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/70">{key.label}</td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">{key.algorithm}</td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">{key.fingerprint}</td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                      {key.status === "verified" ? "متحقق" : key.status === "check-failed" ? "فشل التحقق" : "جديد"}
                    </td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/35">
                      {key.lastVerifiedAt ? new Date(key.lastVerifiedAt).toLocaleString("ar-EG") : "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void call({ action: "verify", id: key.id }, `verify-${key.id}`)}
                          disabled={busy !== null}
                          className="btn-acid !rounded-md !px-2 !py-0.5 !text-[9.5px]"
                        >
                          <PlayIcon className="size-2.5" />
                          {busy === `verify-${key.id}` ? "جاري التحقق" : "تحقق"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void call({ action: "delete", id: key.id }, `delete-${key.id}`)}
                          disabled={busy !== null}
                          className="rounded p-1 text-white/30 hover:text-red-300"
                          aria-label="حذف المفتاح"
                        >
                          <TrashIcon className="size-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {evidence && (
          <div className="mt-3 rounded-lg border border-white/8 bg-black/25 p-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
              {evidence.roundTripMatch ? (
                <CheckIcon className="size-3.5 text-acid" />
              ) : (
                <AlertIcon className="size-3.5 text-amber-300" />
              )}
              دليل المختبر: {evidence.label}
            </p>
            <ul className="mt-1.5 grid gap-1 text-[10px] text-white/50 sm:grid-cols-2">
              <li>شكل المفتاح: {evidence.keyFormat.valid ? "صحيح" : evidence.keyFormat.problems.join(" · ")}</li>
              <li>تشفير FFmpeg: {evidence.encryptionSucceeded ? "نجح" : "فشل"}</li>
              <li>فك التشفير: {evidence.decryptionSucceeded ? "نجح" : "فشل"}</li>
              <li>دورة كاملة: {evidence.roundTripMatch ? "مطابقة" : "غير مطابقة"}</li>
              <li>المقاطع: {evidence.segments}</li>
              <li>كشف المفتاح: {evidence.exposure.length > 0 ? "موجود" : "غير موجود"}</li>
            </ul>
            {evidence.notes.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 border-t border-white/5 pt-1.5">
                {evidence.notes.map((note) => (
                  <li key={note} className="text-[9.5px] text-white/35">· {note}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-3 rounded-lg border border-white/8 bg-black/25 p-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
            <ShieldIcon className="size-3.5 text-sky-200" />
            فحص ترخيص اختباري (انتهاء / استحقاق)
          </p>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
            <label className="text-[10px] text-white/40">
              تاريخ الانتهاء
              <input
                value={license.expiresAt}
                onChange={(event) => setLicense({ ...license, expiresAt: event.target.value })}
                dir="ltr"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              الاستحقاقات المتاحة
              <input
                value={license.entitlements}
                onChange={(event) => setLicense({ ...license, entitlements: event.target.value })}
                dir="ltr"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              الاستحقاق المطلوب
              <input
                value={license.requiredEntitlement}
                onChange={(event) => setLicense({ ...license, requiredEntitlement: event.target.value })}
                dir="ltr"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() =>
              void call(
                {
                  action: "license-check",
                  expiresAt: license.expiresAt,
                  entitlements: license.entitlements.split(",").map((item) => item.trim()).filter(Boolean),
                  requiredEntitlement: license.requiredEntitlement,
                },
                "license",
              )
            }
            disabled={busy !== null}
            className="btn-ghost mt-2 !px-2.5 !py-1 !text-[10px]"
          >
            {busy === "license" ? "جاري الفحص" : "افحص الترخيص الاختباري"}
          </button>
          {licenseResult && (
            <p className="mono mt-1.5 text-[10px] text-white/55">
              expired={String(licenseResult.expired)} · entitlement={String(licenseResult.hasEntitlement)} ·
              valid={String(licenseResult.valid)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
