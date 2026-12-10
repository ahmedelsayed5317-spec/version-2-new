"use client";

import { useState } from "react";

import { AlertIcon, CheckIcon, PlayIcon, ShieldIcon } from "@/components/icons";
import type { StoredRun } from "@/components/advanced/AdvancedTool";

type Props = {
  tokenRequired: boolean;
  initialRuns: StoredRun[];
};

export function SelfTestPanel({ tokenRequired, initialRuns }: Props) {
  const [token, setToken] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<StoredRun | null>(initialRuns[0] ?? null);

  async function execute() {
    setRunning(true);
    setError(null);
    try {
      const response = await fetch("/api/advanced/selftest", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { "x-advanced-token": token } : {}),
        },
        body: JSON.stringify({}),
      });
      const data = (await response.json()) as { run?: StoredRun; error?: string };
      if (!response.ok || !data.run) {
        setError(data.error ?? "فشل تشغيل الاختبارات");
        if (data.run) setRun(data.run);
        return;
      }
      setRun(data.run);
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
    } finally {
      setRunning(false);
    }
  }

  const tables =
    (run?.data as { tables?: { title: string; columns: string[]; rows: string[][] }[] } | undefined)
      ?.tables ?? [];

  return (
    <section className="panel mt-4 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <button
            type="button"
            onClick={() => void execute()}
            disabled={running}
            className="btn-acid !rounded-xl"
          >
            <PlayIcon className="size-3.5" />
            {running ? "جاري تشغيل الحالات…" : "شغّل كل اختبارات بيئة الاختبار"}
          </button>
          {tokenRequired && (
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              type="password"
              dir="ltr"
              placeholder="ADVANCED_ACCESS_TOKEN"
              className="field mono !w-56 !py-2 !text-[11px]"
            />
          )}
        </div>
        {run?.summary && (
          <div className="flex flex-wrap gap-1.5">
            {run.summary.map((item) => (
              <span key={item.label} className="chip !text-[9.5px]">
                {item.label}: {item.value}
              </span>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
          <AlertIcon className="size-3.5" />
          {error}
        </p>
      )}

      {!run && !running && (
        <p className="mt-2 text-[11px] text-white/30">لا توجد نتائج بعد — اضغط الزر بالأعلى.</p>
      )}

      {run && (
        <div className="mt-3 space-y-3">
          {run.engine && (
            <p className="flex items-center gap-1.5 text-[10.5px] text-white/45">
              <ShieldIcon className="size-3.5 text-acid" />
              المحرك: {run.engine}
            </p>
          )}
          {tables.map((table) => (
            <div key={table.title} className="overflow-x-auto">
              <p className="mb-1.5 text-[11.5px] font-bold text-white/75">{table.title}</p>
              <table className="w-full min-w-[600px] border-collapse text-[10px]">
                <thead>
                  <tr className="text-white/35">
                    {table.columns.map((column) => (
                      <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, index) => (
                    <tr key={`${table.title}-${index}`}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={`${table.title}-${index}-${cellIndex}`}
                          className={`border-b border-white/5 px-1.5 py-1 ${
                            cellIndex === 1
                              ? cell === "ناجح"
                                ? "text-acid"
                                : cell === "فاشل"
                                  ? "text-red-300"
                                  : "text-white/40"
                              : "text-white/55"
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {run.findings.map((finding) => (
            <p
              key={finding.id}
              className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[10.5px] leading-relaxed ${
                finding.severity === "medium"
                  ? "border-amber-300/25 bg-amber-300/[0.06] text-amber-100/85"
                  : "border-acid/25 bg-acid/[0.06] text-acid"
              }`}
            >
              {finding.severity === "medium" ? (
                <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
              ) : (
                <CheckIcon className="mt-0.5 size-3.5 shrink-0" />
              )}
              <span>
                <strong className="font-bold">{finding.title}</strong> — {finding.detail}
              </span>
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
