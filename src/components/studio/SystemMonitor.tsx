"use client";

import { useEffect, useRef, useState } from "react";

import { CpuIcon, MonitorIcon, NetworkIcon } from "@/components/studio/monitor-icons";

type Metrics = {
  cpu: { percent: number; cores: number; model: string; loadAverage: number[] };
  memory: { totalBytes: number; usedBytes: number; percent: number };
  network: { rxPerSec: number; txPerSec: number };
  addresses: { iface: string; address: string }[];
  rdp: {
    detected: boolean;
    session: string | null;
    clientName: string | null;
    platform: string;
    hostname: string;
    release: string;
  };
  processUptimeSec: number;
  uptimeSec: number;
};

function formatBytes(value: number) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} GB`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} MB`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)} KB`;
  return `${value} B`;
}

function formatRate(bytesPerSec: number) {
  return `${formatBytes(bytesPerSec)}/s`;
}

function formatUptime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export function SystemMonitor({ operationCount }: { operationCount: number }) {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [expanded, setExpanded] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const response = await fetch("/api/system/metrics", { cache: "no-store" });
        if (!response.ok || !alive) return;
        setMetrics((await response.json()) as Metrics);
      } catch {
        // metrics are non-critical
      }
    };
    void load();
    timer.current = setInterval(load, 2500);
    return () => {
      alive = false;
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  return (
    <section className="panel mt-4 p-3">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-right"
      >
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
          <MonitorIcon className="size-3.5 text-acid" />
          حالة خادم المعالجة / RDP
        </span>

        <span className="flex items-center gap-1.5 text-[10.5px] text-white/55">
          <span className="mono rounded bg-acid/10 px-1.5 py-0.5 text-[10px] font-bold text-acid">
            {operationCount}
          </span>
          عملية
        </span>

        <span className="flex min-w-[120px] flex-1 items-center gap-1.5 text-[10.5px] text-white/55 sm:flex-none">
          <CpuIcon className="size-3.5 text-white/40" />
          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/8 sm:w-24">
            <span
              className="block h-full rounded-full bg-acid transition-[width] duration-700"
              style={{ width: `${metrics?.cpu.percent ?? 0}%` }}
            />
          </span>
          <span className="mono w-9 text-[10px] text-white/65">{metrics?.cpu.percent ?? 0}%</span>
        </span>

        <span className="flex items-center gap-1.5 text-[10.5px] text-white/55">
          <NetworkIcon className="size-3.5 text-white/40" />
          <span className="mono text-[10px] text-sky-200/80">
            ↓ {metrics ? formatRate(metrics.network.rxPerSec) : "—"}
          </span>
          <span className="mono text-[10px] text-acid/80">
            ↑ {metrics ? formatRate(metrics.network.txPerSec) : "—"}
          </span>
        </span>

        <span
          className={`chip mr-auto !py-0.5 !text-[8.5px] sm:mr-0 ${
            metrics?.rdp.detected
              ? "!border-sky-400/30 !text-sky-200"
              : "!border-white/12 !text-white/40"
          }`}
        >
          {metrics?.rdp.detected ? `RDP: ${metrics.rdp.session ?? "متصل"}` : "جلسة سيرفر مباشرة"}
        </span>

        <span className="text-[9.5px] font-semibold text-white/35">
          {expanded ? "إخفاء" : "التفاصيل"}
        </span>
      </button>

      {expanded && metrics && (
        <div className="mt-2.5 grid gap-2 border-t border-white/8 pt-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2">
            <p className="text-[9.5px] text-white/40">المعالج</p>
            <p className="mono mt-0.5 truncate text-[10.5px] text-white/75">{metrics.cpu.model}</p>
            <p className="mono mt-0.5 text-[9.5px] text-white/40">
              {metrics.cpu.cores} نواة · load {metrics.cpu.loadAverage.map((v) => v.toFixed(2)).join(" / ")}
            </p>
          </div>

          <div className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2">
            <p className="text-[9.5px] text-white/40">الذاكرة</p>
            <p className="mono mt-0.5 text-[10.5px] text-white/75">
              {formatBytes(metrics.memory.usedBytes)} / {formatBytes(metrics.memory.totalBytes)}
            </p>
            <p className="mono mt-0.5 text-[9.5px] text-white/40">{metrics.memory.percent}% مستخدم</p>
          </div>

          <div className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2">
            <p className="text-[9.5px] text-white/40">الشبكة / RDP</p>
            <p className="mono mt-0.5 text-[10.5px] text-white/75">
              {metrics.rdp.clientName ? `عميل: ${metrics.rdp.clientName}` : metrics.rdp.hostname}
            </p>
            <p className="mono mt-0.5 text-[9.5px] text-white/40">
              {metrics.rdp.platform} {metrics.rdp.release} · uptime {formatUptime(metrics.uptimeSec)}
            </p>
          </div>

          <div className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2">
            <p className="text-[9.5px] text-white/40">عناوين السيرفر (لـ OBS على RDP)</p>
            {metrics.addresses.length === 0 ? (
              <p className="mono mt-0.5 text-[9.5px] text-white/40">127.0.0.1</p>
            ) : (
              metrics.addresses.slice(0, 3).map((item) => (
                <p key={item.iface} className="mono mt-0.5 truncate text-[9.5px] text-sky-200/75">
                  {item.address} <span className="text-white/30">({item.iface})</span>
                </p>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
