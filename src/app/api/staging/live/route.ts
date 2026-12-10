import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

/**
 * Deterministic local HLS fixture for continuity regression tests.
 * ?case=manifest → playlist; ?case=N.ts → generated segment from a real source.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("case") ?? "manifest";

  if (mode === "manifest") {
    const count = Math.max(6, Math.min(40, Number(url.searchParams.get("segments") ?? 18)));
    const lines = [
      "#EXTM3U",
      "#EXT-X-VERSION:3",
      "#EXT-X-TARGETDURATION:4",
      "#EXT-X-MEDIA-SEQUENCE:0",
      "#EXT-X-PLAYLIST-TYPE:VOD",
      ...Array.from({ length: count }, () => "#EXTINF:4.000000,"),
      ...Array.from({ length: count }, (_, index) => `?case=${index}.ts`),
      "#EXT-X-ENDLIST",
    ];
    return new Response(lines.join("\n") + "\n", {
      headers: { "content-type": "application/vnd.apple.mpegurl", "cache-control": "no-store" },
    });
  }

  const match = /^(\d+)\.ts$/.exec(mode);
  if (match) {
    try {
      const index = Number(match[1]);
      const dir = path.join(process.cwd(), ".data", "hls", "fixture");
      const { mkdir, writeFile } = await import("node:fs/promises");
      await mkdir(dir, { recursive: true });
      const source = path.join(dir, "source.mp4");
      try {
        await readFile(source);
      } catch {
        const { execFile } = await import("node:child_process");
        const { promisify } = await import("node:util");
        const { ffmpegPath } = await import("@/lib/server/ffmpeg");
        await promisify(execFile)(ffmpegPath(), [
          "-hide_banner", "-y", "-loglevel", "error",
          "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30",
          "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
          "-t", "120", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-shortest", source,
        ], { timeout: 120000, maxBuffer: 1024 * 1024 });
      }

      const out = path.join(dir, `seg_${index}.ts`);
      try {
        const buffer = await readFile(out);
        if (buffer.byteLength > 1024) {
          return new Response(buffer as unknown as BodyInit, {
            headers: { "content-type": "video/mp2t", "cache-control": "public, max-age=600" },
          });
        }
      } catch {
        // regenerate below
      }

      const { execFile } = await import("node:child_process");
      const { promisify } = await import("node:util");
      const { rename, stat } = await import("node:fs/promises");
      const { ffmpegPath } = await import("@/lib/server/ffmpeg");
      const tmp = `${out}.${process.pid}.${Date.now()}.tmp`;
      await promisify(execFile)(ffmpegPath(), [
        "-hide_banner", "-y", "-loglevel", "error",
        "-ss", String(index * 4), "-i", source, "-t", "4",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-ar", "48000", "-f", "mpegts", tmp,
      ], { timeout: 45000, maxBuffer: 1024 * 1024 });
      const info = await stat(tmp);
      if (info.size < 1024) throw new Error("empty generated segment");
      await rename(tmp, out);
      const buffer = await readFile(out);
      return new Response(buffer as unknown as BodyInit, {
        headers: { "content-type": "video/mp2t", "cache-control": "public, max-age=600" },
      });
    } catch (error) {
      return new Response(error instanceof Error ? error.message : "fixture error", { status: 500 });
    }
  }

  return new Response("unknown case", { status: 400 });
}
