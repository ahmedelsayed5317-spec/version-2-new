import "server-only";

import { launchBrowser, browserStatus } from "@/lib/server/browser";
import {
  classify,
  hostOf,
  uniqueBy,
  type NetworkEvent,
  type PlayerInfo,
  type ReconResult,
  type StreamSource,
} from "@/lib/server/analysis-types";
import { analyzeManifest, probeAccess, toSources } from "@/lib/server/manifest";
import { detectExposures, redactUrl } from "@/lib/server/redact";
import { decodeEmbeddedPayloads, unescapeLayers } from "@/lib/server/extract";
import { isBlockedTarget, sourceHeaders } from "@/lib/server/source";
import type { AnalysisFinding, AnalysisSummary } from "@/db/schema";

const PLAYER_SIGNATURES: { name: string; test: RegExp }[] = [
  { name: "hls.js", test: /hls\.js|Hls\.js|Hls\b/ },
  { name: "dash.js", test: /dashjs|dash\.js|DashPlayer/ },
  { name: "Shaka Player", test: /shaka-player|shaka\.Player/i },
  { name: "Video.js", test: /videojs|video-js/i },
  { name: "JW Player", test: /jwplayer|jw-player/i },
  { name: "Plyr", test: /plyr/i },
  { name: "Clappr", test: /clappr/i },
  { name: "Flowplayer", test: /flowplayer/i },
  { name: "Bitmovin", test: /bitmovin/i },
  { name: "THEOplayer", test: /theoplayer/i },
  { name: "ExoPlayer / Media3", test: /exoplayer|media3/i },
];

function playerFindings(haystack: string): PlayerInfo[] {
  return PLAYER_SIGNATURES.filter((player) => player.test.test(haystack)).map((player) => ({
    name: player.name,
    evidence: "تم رصد بصمة المشغّل في الصفحة أو الملفات المحمّلة",
  }));
}

function buildSummary(
  network: NetworkEvent[],
  streams: StreamSource[],
  result: Pick<ReconResult, "frames" | "players" | "popups">,
): AnalysisSummary[] {
  return [
    { label: "صفحات/إطارات", value: result.frames.length + 1 },
    { label: "طلبات الشبكة", value: network.length },
    { label: "الروابط الإعلامية", value: streams.length },
    { label: "مشغلات مكتشفة", value: result.players.length },
    { label: "نوافذ/تحويلات", value: result.popups.length },
  ];
}

function buildFindings(streams: StreamSource[], frames: number, websockets: number): AnalysisFinding[] {
  const findings: AnalysisFinding[] = [];
  const drm = uniqueBy(streams.flatMap((stream) => stream.drm), (item) => item);

  if (streams.some((stream) => stream.kind === "hls")) {
    findings.push({
      id: "hls-found",
      title: "روابط HLS مكشوفة",
      severity: "info",
      category: "stream-discovery",
      detail: `تم العثور على ${streams.filter((stream) => stream.kind === "hls").length} مسار HLS قابل للاستخدام.`,
      evidence: streams.find((stream) => stream.kind === "hls")?.url,
    });
  }

  if (drm.length > 0) {
    findings.push({
      id: "drm-detected",
      title: "محتوى محمي بـ DRM",
      severity: "low",
      category: "drm",
      detail: `تم رصد أنظمة حماية: ${drm.join(", ")}. المشغل يحتاج ترخيص صالح من مالك المحتوى.`,
      remediation: "التشغيل يتطلب مفاتيح مشروعة من سيرفر الترخيص الرسمي.",
    });
  }

  if (frames > 1) {
    findings.push({
      id: "nested-frames",
      title: "إطارات متداخلة",
      severity: "info",
      category: "recon",
      detail: `الصفحة تحتوي ${frames} إطارًا/مستندًا متداخلًا — تم تحليلها كلها للوصول للمصادر.`,
    });
  }

  if (websockets > 0) {
    findings.push({
      id: "websocket",
      title: "اتصالات WebSocket",
      severity: "info",
      category: "network",
      detail: `تم رصد ${websockets} اتصال WebSocket أثناء الجلسة.`,
    });
  }

  return findings;
}

async function validateStreams(
  streams: StreamSource[],
  headers: Record<string, string>,
): Promise<StreamSource[]> {
  const top = streams.slice(0, 8);
  const rest = streams.slice(8);
  const validated = await Promise.all(
    top.map(async (stream) => {
      const checks = await Promise.allSettled([
        (async () => (await import("@/lib/server/manifest")).probeAccess(stream.url, headers))(),
        (async () => (await import("@/lib/server/manifest")).fetchManifest(stream.url, headers))(),
      ]);
      const access = checks[0]?.status === "fulfilled" ? checks[0].value : null;
      const manifest = checks[1]?.status === "fulfilled" ? checks[1].value : null;
      return {
        ...stream,
        status: access?.status ?? stream.status,
        accessible: access?.accessible ?? null,
        encryption: manifest?.analysis?.encryption ?? stream.encryption,
        drm: uniqueBy(
          [...(stream.drm ?? []), ...(manifest?.analysis?.drm ?? [])],
          (item) => item,
        ),
      };
    }),
  );
  return [...validated, ...rest];
}

function dedupeStreams(streams: StreamSource[]): StreamSource[] {
  const seen = new Set<string>();
  return streams.map((stream) => {
    const key = stream.url.replace(/([?&])(token|expires|sig|signature|hdnts)=[^&]*/gi, "");
    if (seen.has(key)) {
      return { ...stream, duplicateOf: stream.url };
    }
    seen.add(key);
    return stream;
  });
}

/** Player configs often live in JS/JSON responses — mine them for stream URLs. */
async function mineBodies(
  urls: string[],
  headers: Record<string, string>,
  referer: string,
): Promise<string[]> {
  const found = new Set<string>();
  const patterns = [
    /https?:\/\/[^\s"'<>\\)]+?\.(?:m3u8|mpd|mp4|webm|mkv)(?:\?[^\s"'<>\\)]*)?/gi,
    /["']([^"'\s<>]{4,500}?\.(?:m3u8|mpd|mp4|webm|mkv)(?:\?[^"']*)?)["']/gi,
  ];

  for (const url of urls.slice(0, 6)) {
    try {
      const response = await fetch(url, {
        headers: { ...headers, referer },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) continue;
      const raw = (await response.text()).slice(0, 800_000);
      const corpora = [raw, unescapeLayers(raw), ...decodeEmbeddedPayloads(raw)];

      for (const corpus of corpora) {
        for (const pattern of patterns) {
          for (const match of corpus.matchAll(pattern)) {
            const candidate = (match[1] ?? match[0]).replace(/\\\//g, "/");
            try {
              found.add(new URL(candidate, url).toString());
            } catch {
              // ignore malformed candidate
            }
          }
        }
      }
    } catch {
      // script unreachable; keep scanning others
    }
  }

  return [...found];
}

async function discoverFromManifests(
  initial: StreamSource[],
  headers: Record<string, string>,
): Promise<StreamSource[]> {
  const expanded: StreamSource[] = [...initial];
  for (const stream of initial.slice(0, 4)) {
    if (stream.kind !== "hls" && stream.kind !== "dash") continue;
    try {
      const response = await fetch(stream.url, {
        headers,
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) continue;
      const body = await response.text();
      const analysis = analyzeManifest(body, response.url || stream.url);
      if (!analysis) continue;
      expanded.push(...toSources(stream.url, analysis, response.status));
    } catch {
      // ignore unreachable manifests
    }
  }
  return dedupeStreams(uniqueBy(expanded, (item) => item.url));
}

/** Playwright-driven recon: nested frames, network, popups, redirects, players. */
export async function runBrowserRecon(options: {
  url: string;
  secret?: string | null;
  waitMs?: number;
}): Promise<ReconResult> {
  const status = browserStatus();
  const waitMs = Math.min(Math.max(options.waitMs ?? 6000, 1500), 20000);
  const headers = sourceHeaders(options.secret, options.url);
  const warnings: string[] = [];
  const popups: string[] = [];
  const redirects: { from: string; to: string }[] = [];
  const network: NetworkEvent[] = [];
  const requests = new Map<string, number>();
  let counter = 0;
  let mainStatus: number | null = null;

  if (!status.available) {
    return await nativeRecon(options, status.reason ?? "بدون متصفح");
  }

  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      extraHTTPHeaders: Object.fromEntries(
        Object.entries(headers).filter(([key]) =>
          ["referer", "origin", "authorization", "cookie"].includes(key),
        ),
      ),
      ignoreHTTPSErrors: true,
    });

    // Hook media elements, fetch, and XHR inside ALL frames (including cross-origin iframes).
    await context.addInitScript(() => {
      const store = new Set<string>();
      (window as unknown as { __basmaHookedUrls?: Set<string> }).__basmaHookedUrls = store;
      const record = (val: unknown) => {
        if (typeof val === "string" && val.length > 5 && !val.startsWith("blob:") && !val.startsWith("data:")) {
          try {
            store.add(new URL(val, window.location.href).toString());
          } catch {
            // ignore malformed URL
          }
        }
      };
      const origFetch = window.fetch;
      if (origFetch) {
        window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
          if (typeof input === "string") record(input);
          else if (input instanceof URL) record(input.toString());
          else if (input && "url" in input) record(input.url);
          return origFetch.call(this, input, init);
        };
      }
      const origOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        asyncFlag?: boolean,
        username?: string | null,
        password?: string | null,
      ) {
        record(typeof url === "string" ? url : url?.toString());
        return origOpen.call(this, method, url, asyncFlag ?? true, username, password);
      };
      const srcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
      if (srcDesc?.set) {
        Object.defineProperty(HTMLMediaElement.prototype, "src", {
          ...srcDesc,
          set(value: string) {
            record(value);
            srcDesc.set!.call(this, value);
          },
        });
      }
    });

    const capturedHeadersByUrl = new Map<string, Record<string, string>>();
    const sniffedStreamUrls = new Map<string, "hls" | "dash" | "file">();

    context.on("page", (popupPage) => {
      const url = popupPage.url();
      if (url && url !== "about:blank") popups.push(url);
    });

    const page = await context.newPage();

    page.on("response", (response) => {
      const request = response.request();
      const url = response.url();
      if (url.startsWith("data:") || url.startsWith("blob:")) return;
      counter += 1;
      const previous = requests.get(request.url());
      requests.set(url, counter);
      const contentType = response.headers()["content-type"] ?? null;
      const resourceType = request.resourceType();
      const frameUrl = (() => {
        try {
          return request.frame()?.url() ?? null;
        } catch {
          return null;
        }
      })();

      // Save the exact request headers the browser sent (including Referer & Origin).
      void request
        .allHeaders()
        .then((all) => {
          const picked: Record<string, string> = {};
          for (const key of ["referer", "origin", "cookie", "user-agent", "authorization"]) {
            if (all[key]) picked[key] = all[key];
          }
          if (!picked.referer && frameUrl && frameUrl.startsWith("http")) {
            picked.referer = frameUrl;
          }
          capturedHeadersByUrl.set(url, picked);
        })
        .catch(() => undefined);

      // Sniff playlist/JSON/JS bodies right from Chromium's session (works for cross-origin iframes!).
      if (
        response.status() < 400 &&
        (/mpegurl|dash\+xml|json|javascript|text\/plain/i.test(contentType ?? "") ||
          /(?:m3u8|mpd|manifest|playlist|stream|hls|play|video|source|embed)/i.test(url))
      ) {
        void response
          .text()
          .then((body) => {
            if (!body || body.length > 1_200_000) return;
            if (body.includes("#EXTM3U") && (body.includes("#EXTINF") || body.includes("#EXT-X-STREAM-INF"))) {
              sniffedStreamUrls.set(url, "hls");
              return;
            }
            if (body.includes("<MPD") && body.includes("</MPD>")) {
              sniffedStreamUrls.set(url, "dash");
              return;
            }
            const corpora = [body, unescapeLayers(body), ...decodeEmbeddedPayloads(body)];
            for (const corpus of corpora) {
              for (const match of corpus.matchAll(
                /https?:\/\/[^\s"'<>\\)`]+?\.(?:m3u8|mpd|mp4|webm|mkv)(?:\?[^\s"'<>\\)`]*)?/gi,
              )) {
                try {
                  const found = new URL(match[0].replace(/\\\//g, "/"), url).toString();
                  const kind = classify(found);
                  if (kind === "hls" || kind === "dash" || kind === "file") {
                    sniffedStreamUrls.set(found, kind);
                    if (!capturedHeadersByUrl.has(found)) {
                      capturedHeadersByUrl.set(found, { referer: frameUrl || url });
                    }
                  }
                } catch {
                  // ignore
                }
              }
            }
          })
          .catch(() => undefined);
      }

      const redirectedFrom = response.request().redirectedFrom?.()?.url() ?? null;
      if (redirectedFrom && redirectedFrom !== url) {
        redirects.push({ from: redirectedFrom, to: url });
      }
      network.push({
        id: counter,
        url,
        method: request.method(),
        resourceType,
        status: response.status(),
        contentType,
        size: null,
        host: hostOf(url),
        fromFrame: frameUrl,
        redirectedFrom: redirectedFrom ?? (previous ? url : null),
        websocket: false,
      });
    });

    page.on("websocket", (socket) => {
      counter += 1;
      network.push({
        id: counter,
        url: socket.url(),
        method: "WS",
        resourceType: "websocket",
        status: 101,
        contentType: "websocket",
        size: null,
        host: hostOf(socket.url()),
        fromFrame: null,
        redirectedFrom: null,
        websocket: true,
      });
    });

    page.on("requestfailed", (request) => {
      counter += 1;
      network.push({
        id: counter,
        url: request.url(),
        method: request.method(),
        resourceType: request.resourceType(),
        status: null,
        contentType: null,
        size: null,
        host: hostOf(request.url()),
        fromFrame: null,
        redirectedFrom: null,
        websocket: false,
      });
    });

    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text().slice(0, 300));
    });

    const response = await page.goto(options.url, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    mainStatus = response?.status() ?? null;

    await page.waitForTimeout(Math.min(waitMs, 4000));

    // Trigger players and overlays inside EVERY frame (main page + nested iframes!).
    const frameDomStreams: string[] = [];
    for (const frame of page.frames().slice(0, 12)) {
      await frame
        .evaluate(() => {
          document.querySelectorAll("video, audio").forEach((el) => {
            const media = el as HTMLMediaElement;
            media.muted = true;
            media.play().catch(() => undefined);
          });
          document
            .querySelectorAll(
              "button[class*=play i], [aria-label*=play i], [class*=vjs-big-play], [class*=jw-icon-display], [class*=plyr__control--overlaid], [class*=play-button i], [id*=play i]",
            )
            .forEach((element) => {
              (element as HTMLElement).click?.();
            });
        })
        .catch(() => undefined);
    }

    await page.waitForTimeout(Math.min(waitMs, 4500));

    // Collect media element sources and hooked fetch/XHR URLs from every frame.
    for (const frame of page.frames().slice(0, 12)) {
      const extracted = await frame
        .evaluate(() => {
          const urls: string[] = [];
          document.querySelectorAll("video, audio, source").forEach((el) => {
            const src =
              (el as HTMLMediaElement).currentSrc ||
              el.getAttribute("src") ||
              el.getAttribute("data-src") ||
              el.getAttribute("data-hls");
            if (src && !src.startsWith("blob:") && !src.startsWith("data:")) {
              try {
                urls.push(new URL(src, window.location.href).toString());
              } catch {
                // ignore
              }
            }
          });
          const hooked = (window as unknown as { __basmaHookedUrls?: Set<string> }).__basmaHookedUrls;
          if (hooked) {
            hooked.forEach((u) => urls.push(u));
          }
          return urls;
        })
        .catch(() => [] as string[]);
      for (const candidateUrl of extracted) {
        const kind = classify(candidateUrl);
        if (kind === "hls" || kind === "dash" || kind === "file") {
          frameDomStreams.push(candidateUrl);
          if (!capturedHeadersByUrl.has(candidateUrl)) {
            capturedHeadersByUrl.set(candidateUrl, { referer: frame.url() || page.url() });
          }
        }
      }
    }

    const frames = page.frames().map((frame) => ({
      url: frame.url(),
      parent: frame.parentFrame()?.url() ?? null,
    }));

    const title = await page.title().catch(() => "");
    const html = await page.content().catch(() => "");

    const frameHtml: string[] = [];
    for (const frame of page.frames().slice(0, 8)) {
      if (frame === page.mainFrame()) continue;
      try {
        const content = await frame.content();
        if (content) frameHtml.push(content);
      } catch {
        // cross-origin frame content is not always readable
      }
    }

    // EME / DRM initialization inspection inside the authorized page.
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message.slice(0, 250)));
    const emeRaw = await page
      .evaluate(async () => {
        type KeySystemEntry = {
          keySystem: string;
          config: {
            initDataTypes?: string[];
            videoCapabilities?: { contentType: string; robustness?: string }[];
            audioCapabilities?: { contentType: string }[];
          }[];
        };
        const keySystems: KeySystemEntry[] = [
          {
            keySystem: "com.widevine.alpha",
            config: [
              {
                initDataTypes: ["cenc"],
                videoCapabilities: [
                  { contentType: 'video/mp4; codecs="avc1.42E01E"', robustness: "SW_SECURE_DECODE" },
                ],
              },
            ],
          },
          {
            keySystem: "com.microsoft.playready",
            config: [{ initDataTypes: ["cenc"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }] }],
          },
          {
            keySystem: "com.apple.fps",
            config: [{ initDataTypes: ["sinf"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }] }],
          },
          {
            keySystem: "org.w3.clearkey",
            config: [{ initDataTypes: ["cenc"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }] }],
          },
        ];
        const results: { keySystem: string; supported: boolean; robustness: string | null; error: string | null }[] = [];
        for (const entry of keySystems) {
          try {
            if (!navigator.requestMediaKeySystemAccess) {
              results.push({ keySystem: entry.keySystem, supported: false, robustness: null, error: "EME API غير متاح" });
              continue;
            }
            const access = await navigator.requestMediaKeySystemAccess(entry.keySystem, entry.config);
            const config = access.getConfiguration();
            results.push({
              keySystem: entry.keySystem,
              supported: true,
              robustness: config.videoCapabilities?.[0]?.robustness ?? null,
              error: null,
            });
          } catch (error) {
            results.push({
              keySystem: entry.keySystem,
              supported: false,
              robustness: null,
              error: String(error).slice(0, 160),
            });
          }
        }
        const mediaErrors: string[] = [];
        document.querySelectorAll("video,audio").forEach((element) => {
          const media = element as HTMLMediaElement;
          if (media.error) mediaErrors.push(`MEDIA_ERR(${media.error.code}): ${media.error.message}`);
          if (media.networkState === 3) mediaErrors.push("NETWORK_NO_SOURCE: لا يوجد مصدر صالح");
        });
        const encrypted = document.querySelectorAll("[data-drm],[data-widevine],[data-playready],encrypted-media").length;
        return { systems: results, mediaErrors, encryptedElements: encrypted };
      })
      .catch(() => ({ systems: [], mediaErrors: [], encryptedElements: 0 }));

    const players = playerFindings(
      [html, ...frameHtml, ...network.map((event) => event.url)].join("\n"),
    );

    const mediaUrls = uniqueBy(
      network
        .filter((event) =>
          ["hls", "dash", "file"].includes(
            classify(event.url, event.contentType, event.resourceType),
          ),
        )
        .map((event) => event.url),
      (url) => url,
    );

    const documentCorpora = [html, ...frameHtml].map((content) => unescapeLayers(content));
    const staticStreams = documentCorpora
      .flatMap((content) => [
        ...content.matchAll(
          /https?:\/\/[^\s"'<>\\)`]+?\.(?:m3u8|mpd|mp4|webm|mkv)(?:\?[^\s"'<>\\)`]*)?/gi,
        ),
      ])
      .map((match) => match[0].replace(/\\\//g, "/"));

    // Mine player bundles and XHR/fetch responses across BOTH main page and cross-origin player iframes!
    const mineable = uniqueBy(
      network
        .filter(
          (event) =>
            (event.resourceType === "script" ||
              event.resourceType === "xhr" ||
              event.resourceType === "fetch") &&
            !/(?:jquery|bootstrap|fontawesome|gtag|analytics|googletagmanager|ads|doubleclick)/i.test(
              event.url,
            ),
        )
        .map((event) => event.url),
      (url) => url,
    ).slice(0, 10);
    const minedStreams = await mineBodies(mineable, headers, page.url());

    // Attach browser cookies so authenticated/session-bound streams stay accessible downstream.
    const browserCookies = await context.cookies().catch(() => []);
    const cookieHeader =
      browserCookies.length > 0
        ? browserCookies.map((c) => `${c.name}=${c.value}`).join("; ")
        : null;

    const allStreamUrls = uniqueBy(
      [
        ...sniffedStreamUrls.keys(),
        ...mediaUrls,
        ...frameDomStreams,
        ...staticStreams,
        ...minedStreams,
      ],
      (url) => url,
    );

    const enrichedHeaders = {
      ...headers,
      referer: page.url(),
      ...(cookieHeader && !headers.cookie ? { cookie: cookieHeader } : {}),
    };

    const sources = await discoverFromManifests(
      allStreamUrls.map((url) => {
        const netEvent = network.find((event) => event.url === url);
        const kind =
          sniffedStreamUrls.get(url) ??
          classify(url, netEvent?.contentType, netEvent?.resourceType);
        const normalizedKind =
          kind === "hls" || kind === "dash" || kind === "file" ? kind : "file";
        return {
          url,
          kind: normalizedKind,
          variant: normalizedKind === "hls" || normalizedKind === "dash" ? "manifest" : "file",
          resolution: null,
          bandwidth: null,
          codecs: null,
          encryption: null,
          drm: [],
          accessible: netEvent && netEvent.status && netEvent.status < 400 ? true : null,
          status: netEvent?.status ?? null,
          duplicateOf: null,
          requestHeaders: {
            ...enrichedHeaders,
            ...(capturedHeadersByUrl.get(url) ?? {}),
          },
        };
      }),
      enrichedHeaders,
    );

    const validatedBase = await validateStreams(sources, enrichedHeaders);
    const frameByUrl = new Map(
      network
        .filter((event) => event.fromFrame)
        .map((event) => [event.url, event.fromFrame as string]),
    );
    const validated = validatedBase.map((stream) => ({
      ...stream,
      fromFrame: frameByUrl.get(stream.url) ?? null,
      requestHeaders:
        stream.requestHeaders ?? {
          ...enrichedHeaders,
          ...(capturedHeadersByUrl.get(stream.url) ?? {}),
        },
    }));

    const inventory = {
      scripts: uniqueBy(network.filter((e) => e.resourceType === "script"), (e) => e.url).map((e) => e.url),
      styles: uniqueBy(network.filter((e) => e.resourceType === "stylesheet"), (e) => e.url).map((e) => e.url),
      images: uniqueBy(network.filter((e) => e.resourceType === "image"), (e) => e.url).map((e) => e.url),
      apis: uniqueBy(
        network.filter(
          (e) =>
            ["xhr", "fetch"].includes(e.resourceType) ||
            /application\/json/i.test(e.contentType ?? ""),
        ),
        (e) => e.url,
      ).map((e) => e.url),
      websockets: uniqueBy(network.filter((e) => e.websocket), (e) => e.url).map((e) => e.url),
      fonts: uniqueBy(network.filter((e) => e.resourceType === "font"), (e) => e.url).map((e) => e.url),
      other: uniqueBy(
        network.filter(
          (e) =>
            !["script", "stylesheet", "image", "font", "xhr", "fetch", "websocket", "media"].includes(
              e.resourceType,
            ) && !["hls", "dash", "file", "segment"].includes(classify(e.url)),
        ),
        (e) => e.url,
      )
        .map((e) => e.url)
        .slice(0, 60),
    };

    const hostMap = new Map<string, { requests: number; bytes: number }>();
    for (const event of network) {
      const entry = hostMap.get(event.host) ?? { requests: 0, bytes: 0 };
      entry.requests += 1;
      entry.bytes += event.size ?? 0;
      hostMap.set(event.host, entry);
    }

    if (validated.length === 0) {
      warnings.push(
        "مفيش مسارات إعلامية اتلقطت في الجلسة. جرّب زيادة مدة الانتظار أو شغّل الفيديو يدويًا.",
      );
    }

    const framesList = frames.filter((frame) => frame.url && frame.url !== "about:blank");
    const supportedSystems = emeRaw.systems.filter((system) => system.supported).map((system) => system.keySystem);
    const eme = {
      systems: emeRaw.systems,
      note:
        supportedSystems.length > 0
          ? `أنظمة EME المدعومة في المتصفح: ${supportedSystems.join(", ")}`
          : "المتصفح لا يدعم أي نظام EME مطلوب",
    };
    const playbackErrors = uniqueBy(
      [...emeRaw.mediaErrors, ...pageErrors, ...consoleErrors.filter((line) => /drm|eme|license|key|playback|media/i.test(line))],
      (item) => item,
    ).slice(0, 12);
    const drmInit = {
      status:
        validated.some((stream) => stream.drm.length > 0 || stream.encryption)
          ? supportedSystems.length > 0
            ? "جاهز للترخيص"
            : "المحتوى محمي والمتصفح لا يدعم EME"
          : "لا يوجد محتوى مشفّر",
      note:
        validated.some((stream) => stream.drm.length > 0)
          ? "تم رصد حماية DRM في المسارات — التشغيل يتطلب ترخيصًا مشروعًا."
          : "لم يتم رصد DRM في المسارات المكتشفة.",
    };

    const exposures = uniqueBy(
      [html, ...frameHtml].flatMap((content) =>
        detectExposures(unescapeLayers(content).slice(0, 300_000), page.url()),
      ),
      (finding) => finding.id,
    );

    const tables: ReconResult["tables"] = [
      {
        title: "شجرة الإطارات",
        columns: ["المستند", "الأصل"],
        rows: framesList.slice(0, 12).map((frame) => [redactUrl(frame.url), frame.parent ? redactUrl(frame.parent) : "—"]),
      },
      {
        title: "مصفوفة EME",
        columns: ["Key System", "مدعوم", "Robustness", "ملاحظة"],
        rows: emeRaw.systems.map((system) => [
          system.keySystem,
          system.supported ? "نعم" : "لا",
          system.robustness ?? "—",
          system.error ?? "—",
        ]),
      },
      {
        title: "أخطاء التشغيل",
        columns: ["الخطأ"],
        rows: playbackErrors.map((error) => [error]),
      },
    ];
    if (exposures.length > 0) {
      tables.push({
        title: "كشف بيانات حسّاسة",
        columns: ["النوع", "الشدة", "الدليل"],
        rows: exposures.map((finding) => [finding.title, finding.severity, finding.evidence ?? "—"]),
      });
    }

    const result: ReconResult = {
      engine: "playwright-chromium",
      engineNote: "تحليل داخل متصفح Chromium حقيقي: إطارات متداخلة، شبكة، نوافذ، وتنفيذ JavaScript.",
      finalUrl: page.url(),
      title,
      status: mainStatus,
      documents: framesList.map((frame, index) => ({
        url: frame.url,
        depth: frame.parent ? 1 : 0,
        frames: index,
      })),
      frames: uniqueBy(framesList, (frame) => frame.url),
      players,
      popups: uniqueBy(popups, (url) => url),
      redirects: uniqueBy(redirects, (item) => `${item.from}->${item.to}`),
      network: network.slice(-400).map((event) => ({ ...event, url: redactUrl(event.url) })),
      hosts: [...hostMap.entries()]
        .map(([host, stats]) => ({ host, ...stats }))
        .sort((a, b) => b.requests - a.requests)
        .slice(0, 30),
      streams: validated,
      inventory,
      warnings,
      consoleErrors: uniqueBy(consoleErrors, (item) => item).slice(0, 10),
      eme,
      playbackErrors,
      drmInit,
      tables,
      summary: buildSummary(network, validated, {
        frames: framesList,
        players,
        popups,
      }),
      findings: [
        ...buildFindings(validated, framesList.length, inventory.websockets.length),
        ...exposures,
        ...(playbackErrors.length > 0
          ? [
              {
                id: "playback-errors",
                title: "أخطاء تشغيل/DRM في الصفحة",
                severity: "low" as const,
                category: "drm",
                detail: `${playbackErrors.length} خطأ أثناء تهيئة المشغّل أو الترخيص.`,
                evidence: playbackErrors.slice(0, 3).join("\n"),
                remediation: "راجع إعداد EME وسيرفر الترخيص وصلاحية الجلسة.",
              },
            ]
          : []),
      ],
    };
    return result;
  } finally {
    await browser.close().catch(() => undefined);
  }
}

/** HTTP-level fallback recon, used when Chromium is unavailable. */
export async function nativeRecon(
  options: { url: string; secret?: string | null },
  reason: string,
): Promise<ReconResult> {
  const { crawlPage } = await import("@/lib/server/extract");
  const headers = sourceHeaders(options.secret, options.url);
  const first = await fetch(options.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const html = await first.text();
  const finalUrl = first.url || options.url;

  const crawl = await crawlPage({
    pageUrl: finalUrl,
    html,
    fetchText: async (url) => {
      if (isBlockedTarget(url)) throw new Error("blocked");
      const response = await fetch(url, {
        headers: sourceHeaders(options.secret, url),
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      return response.text();
    },
  });

  const sources = await discoverFromManifests(
    crawl.candidates
      .filter((candidate) => candidate.kind !== "dash")
      .map((candidate) => ({
        url: candidate.url,
        kind: (candidate.kind === "dash" ? "dash" : candidate.kind) as "hls" | "file",
        variant: candidate.kind === "hls" ? "manifest" : "file",
        resolution: null,
        bandwidth: null,
        codecs: null,
        encryption: null,
        drm: [],
        accessible: null,
        status: null,
        duplicateOf: null,
      })),
    headers,
  );
  const validated = await validateStreams(sources, headers);

  return {
    engine: "native-crawler",
    engineNote: `المتصفح مش متاح على السيرفر (${reason}) — تم استخدام الفاحص المدمج (HTML/JS/JSON) بدون تنفيذ JavaScript.`,
    finalUrl,
    title: /<title[^>]*>([^<]{1,120})<\/title>/i.exec(html)?.[1]?.trim() ?? "",
    status: first.status,
    documents: crawl.inspected.map((url, index) => ({ url, depth: index === 0 ? 0 : 1, frames: index })),
    frames: [],
    players: playerFindings(`${html} ${crawl.candidates.map((c) => c.url).join(" ")}`),
    popups: [],
    redirects: finalUrl !== options.url ? [{ from: options.url, to: finalUrl }] : [],
    network: [],
    hosts: [{ host: hostOf(finalUrl), requests: crawl.inspected.length, bytes: 0 }],
    streams: validated,
    inventory: {
      scripts: [],
      styles: [],
      images: [],
      apis: [],
      websockets: [],
      fonts: [],
      other: crawl.inspected,
    },
    warnings: [
      "الوضع ده بدون متصفح: مش بيشوف الطلبات الديناميكية بعد تحميل الصفحة.",
    ],
    consoleErrors: [],
    eme: null,
    playbackErrors: [],
    drmInit: null,
    tables: [],
    summary: [
      { label: "مستندات مقروءة", value: crawl.inspected.length },
      { label: "روابط إعلامية", value: validated.length },
      { label: "مشغلات مكتشفة", value: playerFindings(html).length },
    ],
    findings: buildFindings(validated, 0, 0),
  };
}

