import "server-only";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

export type BrowserStatus = {
  available: boolean;
  engine: string;
  executablePath: string | null;
  reason: string | null;
};

const localRequire = createRequire(path.join(process.cwd(), "package.json"));
const BINARY_NAMES = [
  "chrome-headless-shell",
  "headless_shell",
  "chrome",
];

function libraryPath() {
  const dir = path.join(process.cwd(), "vendor", "browser-libs");
  return [
    path.join(dir, "usr/lib/x86_64-linux-gnu"),
    path.join(dir, "lib/x86_64-linux-gnu"),
    process.env.LD_LIBRARY_PATH ?? "",
  ]
    .filter(Boolean)
    .join(":");
}

function scan(root: string): string | null {
  if (!root || !fs.existsSync(root)) return null;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return null;
  }

  // Newest chromium build first.
  const builds = entries
    .filter((entry) => entry.isDirectory() && /chromium/i.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  for (const build of builds) {
    const buildDir = path.join(root, build);
    const stack = [buildDir];
    let guard = 0;
    while (stack.length > 0 && guard < 40) {
      guard += 1;
      const current = stack.pop()!;
      let children: fs.Dirent[];
      try {
        children = fs.readdirSync(current, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const child of children) {
        const full = path.join(current, child.name);
        if (child.isDirectory()) {
          stack.push(full);
        } else if (BINARY_NAMES.includes(child.name)) {
          try {
            if (fs.statSync(full).size > 1_000_000) return full;
          } catch {
            // ignore unreadable candidates
          }
        }
      }
    }
  }

  return null;
}

let cached: BrowserStatus | null = null;

export function browserStatus(): BrowserStatus {
  if (cached) return cached;

  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(process.cwd(), "vendor", "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"),
    "/root/.cache/ms-playwright",
  ].filter((value): value is string => Boolean(value));

  const configured = process.env.PLAYWRIGHT_CHROMIUM_PATH?.trim();
  if (configured && fs.existsSync(configured)) {
    cached = {
      available: true,
      engine: "playwright-chromium",
      executablePath: configured,
      reason: null,
    };
    return cached;
  }

  for (const root of roots) {
    const found = scan(root);
    if (found) {
      cached = {
        available: true,
        engine: "playwright-chromium",
        executablePath: found,
        reason: null,
      };
      return cached;
    }
  }

  cached = {
    available: false,
    engine: "native-crawler",
    executablePath: null,
    reason: "مفيش متصفح Chromium متاح على السيرفر",
  };
  return cached;
}

export async function launchBrowser() {
  const { chromium } = localRequire("playwright-core") as typeof import("playwright-core");
  const status = browserStatus();

  return chromium.launch({
    headless: true,
    executablePath: status.executablePath ?? undefined,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-setuid-sandbox",
      "--autoplay-policy=no-user-gesture-required",
      "--mute-audio",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH: libraryPath(),
    },
    timeout: 45000,
  });
}
