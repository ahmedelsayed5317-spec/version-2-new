import "server-only";

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export type TunnelInfo = {
  active: boolean;
  url: string | null;
  needed: boolean;
  reason: string | null;
};

type TunnelState = {
  pid: number;
  url: string;
  port: string;
  protocol?: string;
  startedAt: string;
};

const STATE_FILE = path.join(process.cwd(), ".data", "tunnel.json");
const BIN_PATH = path.join(process.cwd(), "vendor", "bin", "cloudflared");

const globalForTunnel = globalThis as typeof globalThis & {
  __basmaTunnelPromise?: Promise<string | null> | null;
};

function isSandboxGateway() {
  return Boolean(process.env.E2B_SANDBOX || process.env.E2B_SANDBOX_ID) &&
    !process.env.PUBLIC_BASE_URL?.trim();
}

function isPidAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readSavedState(port: string): TunnelState | null {
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const data = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) as TunnelState;
    if (
      data &&
      typeof data.pid === "number" &&
      typeof data.url === "string" &&
      data.port === port &&
      data.protocol === "http2" &&
      isPidAlive(data.pid)
    ) {
      return data;
    }
    if (data && typeof data.pid === "number" && isPidAlive(data.pid)) {
      try {
        process.kill(data.pid, "SIGTERM");
      } catch {
        // ignore
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeSavedState(state: TunnelState) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  } catch {
    // non-fatal
  }
}

/**
 * Ensures an open, token-free Cloudflare Quick Tunnel is forwarding to the local
 * Next.js server when running inside an E2B sandbox (whose default *.e2b.app
 * gateway rejects OBS Studio with HTTP 403 e2b-traffic-access-token).
 */
export async function ensurePublicTunnel(waitMs = 12000): Promise<TunnelInfo> {
  if (process.env.PUBLIC_BASE_URL?.trim()) {
    return {
      active: true,
      url: process.env.PUBLIC_BASE_URL.trim().replace(/\/+$/, ""),
      needed: false,
      reason: null,
    };
  }

  if (!isSandboxGateway()) {
    return {
      active: false,
      url: null,
      needed: false,
      reason: null,
    };
  }

  const port = process.env.PORT ?? "3000";
  const saved = readSavedState(port);
  if (saved) {
    return { active: true, url: saved.url, needed: true, reason: null };
  }

  if (!fs.existsSync(BIN_PATH)) {
    return {
      active: false,
      url: null,
      needed: true,
      reason: "أداة النفق العام غير مثبتة",
    };
  }

  if (!globalForTunnel.__basmaTunnelPromise) {
    globalForTunnel.__basmaTunnelPromise = new Promise<string | null>((resolve) => {
      let resolved = false;
      let buffer = "";

      const child = spawn(
        BIN_PATH,
        [
          "tunnel",
          "--no-autoupdate",
          "--protocol",
          "http2",
          "--url",
          `http://127.0.0.1:${port}`,
        ],
        {
          detached: true,
          stdio: ["ignore", "pipe", "pipe"],
        },
      );
      child.unref();

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve(null);
        }
      }, waitMs);

      const handleChunk = (chunk: Buffer) => {
        buffer = (buffer + chunk.toString()).slice(-16_000);
        const match = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i.exec(buffer);
        if (match && !resolved) {
          resolved = true;
          clearTimeout(timer);
          if (child.pid) {
            writeSavedState({
              pid: child.pid,
              url: match[0],
              port,
              protocol: "http2",
              startedAt: new Date().toISOString(),
            });
          }
          resolve(match[0]);
        }
      };

      child.stdout?.on("data", handleChunk);
      child.stderr?.on("data", handleChunk);
      child.on("error", () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          resolve(null);
        }
      });
      child.on("close", () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          resolve(null);
        }
      });
    }).finally(() => {
      globalForTunnel.__basmaTunnelPromise = null;
    });
  }

  const url = await globalForTunnel.__basmaTunnelPromise;
  return {
    active: Boolean(url),
    url,
    needed: true,
    reason: url ? null : "تعذّر فتح نفق OBS العام حاليًا",
  };
}

export function getCachedTunnelUrl(): string | null {
  if (process.env.PUBLIC_BASE_URL?.trim()) {
    return process.env.PUBLIC_BASE_URL.trim().replace(/\/+$/, "");
  }
  const port = process.env.PORT ?? "3000";
  return readSavedState(port)?.url ?? null;
}

export function resetTunnel() {
  const port = process.env.PORT ?? "3000";
  const saved = readSavedState(port);
  if (saved) {
    try {
      process.kill(saved.pid, "SIGTERM");
    } catch {
      // ignore
    }
  }
  try {
    fs.rmSync(STATE_FILE, { force: true });
  } catch {
    // ignore
  }
}
