import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const HLS = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

function html(body: string) {
  return new NextResponse(body, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Internal staging fixtures used by the automated self-test suite. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const scenario = url.searchParams.get("case") ?? "nested";

  if (scenario === "protected") {
    if (!request.headers.get("authorization")) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ ok: true });
  }

  if (scenario === "slow") {
    await new Promise((resolve) => setTimeout(resolve, 6000));
    return NextResponse.json({ slow: true });
  }

  if (scenario === "nested") {
    return html(`<html><head><title>Staging nested</title></head><body>
      <iframe src="/api/staging/fixture?case=inner"></iframe>
      <script src="/api/staging/fixture?case=player.js"></script>
    </body></html>`);
  }

  if (scenario === "inner") {
    return html(`<html><body><video id="v" data-player="hlsjs"></video>
      <div id="cfg" data-stream="${HLS.replace(/\//g, "\\/")}"></div></body></html>`);
  }

  if (scenario === "player.js") {
    return new NextResponse(
      `window.STAGING_CONFIG={file:"${HLS}",license:"https://license.staging.invalid/v1"};`,
      { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-store" } },
    );
  }

  if (scenario === "exposed") {
    return html(`<html><body><script>const leaked="TESTKEY-STAGING-EXPOSED-001";const db="postgres://staging:staging@db/app";</script></body></html>`);
  }

  if (scenario === "spa-player") {
    // URL is assembled at runtime by JS: no full media URL exists in the
    // initial HTML, so only a real browser network pass can discover it.
    return html(`<html><head><title>SPA Player</title></head><body>
      <div id="app"></div>
      <script>
        setTimeout(function () {
          var base = "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/";
          var file = "Big_Buck_Bunny_360_10s_1MB" + ".mp4";
          var video = document.createElement("video");
          video.controls = true;
          video.muted = true;
          video.src = base + file;
          document.getElementById("app").appendChild(video);
          video.play().catch(function(){});
        }, 900);
      </script>
    </body></html>`);
  }

  if (scenario === "video-page") {
    return html(`<html><head><title>Staging MP4 page</title></head><body>
      <video controls src="https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4"></video>
    </body></html>`);
  }

  if (scenario === "dash") {
    return html(`<html><body><video></video><script>window.cfg={file:"https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd"}</script></body></html>`);
  }

  return NextResponse.json({ error: "unknown case" }, { status: 404 });
}
