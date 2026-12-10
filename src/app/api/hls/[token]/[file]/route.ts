import {
  encryptionKeyAsync,
  getStreamFast,
  masterPlaylist,
  mediaPlaylistAsync,
  playlistResponse,
  segmentContentType,
  segmentFileAsync,
} from "@/lib/server/hls";

export const dynamic = "force-dynamic";

const MASTER_NAMES = new Set(["master.m3u8"]);
const MEDIA_NAMES = new Set(["stream.m3u8", "index.m3u8", "media.m3u8"]);
const ENCRYPTED_MEDIA_NAMES = new Set(["encrypted-stream.m3u8"]);
const KEY_NAMES = new Set(["key", "enc.key", "key.ts"]);

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "Range, Origin, Accept, Content-Type",
  "access-control-expose-headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
};

function isMasterPlaylistName(file: string) {
  return MASTER_NAMES.has(file) || /^obs-[a-z0-9_-]+\.m3u8$/i.test(file);
}

function isEncryptedMasterName(file: string) {
  return file === "encrypted.m3u8" || /^aes-[a-z0-9_-]+\.m3u8$/i.test(file);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string; file: string }> },
) {
  const { token, file } = await params;
  const job = await getStreamFast(token);

  if (!job) {
    return playlistResponse("#EXTM3U\n#EXT-X-ENDLIST\n", 404);
  }

  // 1) AES key endpoint
  if (KEY_NAMES.has(file)) {
    const key = await encryptionKeyAsync(token);
    if (!key) return new Response("missing key", { status: 404, headers: CORS_HEADERS });
    return new Response(key as unknown as BodyInit, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "content-type": "application/octet-stream",
        "content-length": String(key.length),
        "cache-control": "no-store",
      },
    });
  }

  // 2) Master or Media playlists
  const isMaster = isMasterPlaylistName(file);
  const isEncMaster = isEncryptedMasterName(file);
  const isMedia = MEDIA_NAMES.has(file);
  const isEncMedia = ENCRYPTED_MEDIA_NAMES.has(file);

  if (isMaster || isEncMaster || isMedia || isEncMedia) {
    const body = await mediaPlaylistAsync(job, isEncMaster || isEncMedia);
    if (!body) {
      return playlistResponse(
        "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-PLAYLIST-TYPE:EVENT\n#EXT-X-TARGETDURATION:2\n",
        503,
      );
    }

    if (isMaster || isEncMaster) {
      return playlistResponse(masterPlaylist(job, isEncMaster));
    }

    return playlistResponse(body);
  }

  if (/\.m3u8?$/i.test(file)) {
    return playlistResponse("#EXTM3U\n#EXT-X-ENDLIST\n", 404);
  }

  // 3) Segment delivery (non-blocking async I/O, zero buffer copy, full Range 206)
  const data = await segmentFileAsync(token, file);
  if (!data) {
    return new Response("segment not found", { status: 404, headers: CORS_HEADERS });
  }

  const total = data.length;
  const contentType = segmentContentType(file);
  const rangeHeader = request.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), total - 1) : total - 1;
      if (start >= 0 && start <= end && start < total) {
        const slice = data.subarray(start, end + 1);
        return new Response(slice as unknown as BodyInit, {
          status: 206,
          headers: {
            ...CORS_HEADERS,
            "content-type": contentType,
            "content-length": String(slice.length),
            "content-range": `bytes ${start}-${end}/${total}`,
            "accept-ranges": "bytes",
            "cache-control": "public, max-age=300",
          },
        });
      }
    }
  }

  return new Response(data as unknown as BodyInit, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "content-type": contentType,
      "content-length": String(total),
      "accept-ranges": "bytes",
      "cache-control": "public, max-age=300",
    },
  });
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ token: string; file: string }> },
) {
  const response = await GET(request, context);
  return new Response(null, {
    status: response.status,
    headers: response.headers,
  });
}
