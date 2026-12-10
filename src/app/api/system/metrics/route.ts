import os from "node:os";
import fs from "node:fs";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

let lastCpu = sampleCpu();
let lastNet = sampleNet();
let lastAt = Date.now();

function sampleCpu() {
  return os.cpus().map((cpu) => {
    const times = cpu.times;
    const idle = times.idle;
    const total =
      times.user + times.nice + times.sys + times.idle + times.irq;
    return { idle, total };
  });
}

function cpuPercent() {
  const current = sampleCpu();
  let idleDelta = 0;
  let totalDelta = 0;
  current.forEach((cpu, index) => {
    const previous = lastCpu[index] ?? { idle: cpu.idle, total: cpu.total };
    idleDelta += cpu.idle - previous.idle;
    totalDelta += cpu.total - previous.total;
  });
  lastCpu = current;
  if (totalDelta <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((1 - idleDelta / totalDelta) * 100)));
}

function readProcNet() {
  try {
    const text = fs.readFileSync("/proc/net/dev", "utf8");
    const totals = { rx: 0, tx: 0 };
    for (const line of text.split("\n").slice(2)) {
      const [name, rest] = line.split(":");
      if (!rest || /lo$/.test(name.trim())) continue;
      const fields = rest.trim().split(/\s+/);
      totals.rx += Number(fields[0] ?? 0);
      totals.tx += Number(fields[8] ?? 0);
    }
    return totals;
  } catch {
    return null;
  }
}

function sampleNet() {
  return readProcNet();
}

function networkRates() {
  const now = Date.now();
  const current = sampleNet();
  const dt = Math.max(1, (now - lastAt) / 1000);
  let rxPerSec = 0;
  let txPerSec = 0;
  if (current && lastNet) {
    rxPerSec = Math.max(0, Math.round((current.rx - lastNet.rx) / dt));
    txPerSec = Math.max(0, Math.round((current.tx - lastNet.tx) / dt));
  }
  lastNet = current;
  lastAt = now;
  return { rxPerSec, txPerSec };
}

function localAddresses() {
  const result: { iface: string; address: string }[] = [];
  const interfaces = os.networkInterfaces();
  for (const [iface, addresses] of Object.entries(interfaces)) {
    for (const address of addresses ?? []) {
      if (address.family === "IPv4" && !address.internal) {
        result.push({ iface, address: address.address });
      }
    }
  }
  return result;
}

export async function GET() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const rates = networkRates();
  const rdpSession = process.env.SESSIONNAME ?? null;
  const rdp = {
    detected: /rdp/i.test(rdpSession ?? "") || Boolean(process.env.CLIENTNAME),
    session: rdpSession,
    clientName: process.env.CLIENTNAME ?? null,
    platform: process.platform,
    arch: process.arch,
    hostname: os.hostname(),
    release: os.release(),
  };

  return NextResponse.json({
    cpu: {
      percent: cpuPercent(),
      cores: os.cpus().length,
      model: os.cpus()[0]?.model?.trim() ?? "CPU",
      loadAverage: os.loadavg(),
    },
    memory: {
      totalBytes: totalMem,
      usedBytes: usedMem,
      percent: Math.round((usedMem / totalMem) * 100),
    },
    network: rates,
    addresses: localAddresses(),
    rdp,
    uptimeSec: Math.round(os.uptime()),
    processUptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
