"use client";

import { useCallback, useEffect, useState } from "react";

import { AlertIcon, CheckIcon, RefreshIcon, ShieldIcon } from "@/components/icons";

type HealthCheck = {
  id: string;
  name: string;
  status: "pass" | "warn" | "fail";
  detail: string;
  path?: string | null;
};

type HealthPayload = {
  ok: boolean;
  tookMs: number;
  checks: HealthCheck[];
  summary: { pass: number; warn: number; fail: number };
  node: string;
  uptimeSec: number;
  now: string;
};

export function BrowserHealth() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/advanced/health", { cache: "no-store" });
      if (!response.ok) return;
      setHealth((await response.json()) as HealthPayload);
    } catch {
      // keep previous snapshot
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/80">
          <ShieldIcon className="size-3.5 text-acid" />
          صحة النظام
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded p-1 text-white/40 hover:text-white"
          aria-label="تحديث الحالة"
        >
          <RefreshIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {!health ? (
        <p className="mt-2 text-[10.5px] text-white/30">جاري قراءة حالة الخدمات…</p>
      ) : (
        <>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className="chip !py-0.5 !text-[9px] !border-acid/25 !text-acid">
              ناجح {health.summary.pass}
            </span>
            <span className="chip !py-0.5 !text-[9px]">تحذير {health.summary.warn}</span>
            {health.summary.fail > 0 && (
              <span className="chip !py-0.5 !text-[9px] !border-red-400/30 !text-red-200">
                فشل {health.summary.fail}
              </span>
            )}
          </div>
          <ul className="mt-1.5 space-y-1">
            {health.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-1.5 text-[9.5px] leading-relaxed">
                {check.status === "pass" ? (
                  <CheckIcon className="mt-0.5 size-3 shrink-0 text-acid" />
                ) : (
                  <AlertIcon
                    className={`mt-0.5 size-3 shrink-0 ${
                      check.status === "fail" ? "text-red-300" : "text-amber-300"
                    }`}
                  />
                )}
                <span className="min-w-0">
                  <span className="text-white/65">{check.name}:</span>{" "}
                  <span className="text-white/35">{check.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
