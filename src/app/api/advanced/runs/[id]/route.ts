import { NextResponse } from "next/server";

import { checkAccessToken, deleteRun, getRun } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  const { id } = await params;
  const numeric = Number.parseInt(id, 10);
  if (!Number.isFinite(numeric)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }

  const run = await getRun(numeric);
  if (!run) return NextResponse.json({ error: "التقرير غير موجود" }, { status: 404 });

  const format = new URL(request.url).searchParams.get("format");
  if (format === "json") {
    return new NextResponse(JSON.stringify(run, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="report-${run.kind}-${run.id}.json"`,
      },
    });
  }

  if (format === "har") {
    const data = (run.data ?? {}) as {
      network?: {
        url: string;
        method: string;
        status: number | null;
        contentType: string | null;
        resourceType: string;
      }[];
    };
    const har = {
      log: {
        version: "1.2",
        creator: { name: "Basma Advanced Analysis", version: "1.0" },
        pages: [{ startedDateTime: run.createdAt, id: `run-${run.id}`, title: run.url }],
        entries: (data.network ?? []).map((event) => ({
          startedDateTime: run.createdAt,
          time: 0,
          request: {
            method: event.method,
            url: event.url,
            httpVersion: "HTTP/1.1",
            headers: [],
            queryString: [],
            cookies: [],
            headersSize: -1,
            bodySize: -1,
          },
          response: {
            status: event.status ?? 0,
            statusText: "",
            httpVersion: "HTTP/1.1",
            headers: event.contentType
              ? [{ name: "content-type", value: event.contentType }]
              : [],
            cookies: [],
            content: { size: 0, mimeType: event.contentType ?? "unknown" },
            redirectURL: "",
            headersSize: -1,
            bodySize: -1,
          },
          cache: {},
          timings: { send: 0, wait: 0, receive: 0 },
          _resourceType: event.resourceType,
        })),
      },
    };
    return new NextResponse(JSON.stringify(har, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="network-${run.id}.har"`,
      },
    });
  }

  return NextResponse.json({ run });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  const { id } = await params;
  const numeric = Number.parseInt(id, 10);
  if (!Number.isFinite(numeric)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }
  await deleteRun(numeric);
  return NextResponse.json({ ok: true });
}
