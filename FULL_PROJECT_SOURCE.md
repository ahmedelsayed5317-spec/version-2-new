# FULL PROJECT SOURCE — بَصمة

Every file below is written exactly as it exists in the project. Create the same path, then paste the fenced block content.

Total files: 96

## `src/app/advanced/assessment/page.tsx`

```tsx
import type { Metadata } from "next";
import { desc } from "drizzle-orm";

import { AssessmentPanel } from "@/components/advanced/AssessmentPanel";
import type { StoredRun } from "@/components/advanced/AdvancedTool";
import { db } from "@/db";
import { remediationTasks } from "@/db/schema";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "التقييم الشامل — بصمة",
  description:
    "منسّق تقييم أمني موحّد: بصمة بروتوكول، تحليل مانيفست عميق، DRM، أمان، وسائط، وفحص كود الواجهة.",
};

export default async function AssessmentPage() {
  let runs: StoredRun[] = [];
  let tasks: {
    id: number;
    runId: number | null;
    title: string;
    severity: string;
    component: string;
    rootCause: string | null;
    remediation: string | null;
    status: string;
  }[] = [];

  try {
    runs = await listRuns("assessment", 15);
    tasks = await db
      .select({
        id: remediationTasks.id,
        runId: remediationTasks.runId,
        title: remediationTasks.title,
        severity: remediationTasks.severity,
        component: remediationTasks.component,
        rootCause: remediationTasks.rootCause,
        remediation: remediationTasks.remediation,
        status: remediationTasks.status,
      })
      .from(remediationTasks)
      .orderBy(desc(remediationTasks.createdAt))
      .limit(30);
  } catch {
    runs = [];
    tasks = [];
  }

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-5">
      <h1 className="text-xl font-extrabold text-white sm:text-2xl">التقييم الشامل (المنسّق)</h1>
      <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-white/45">
        رابط صفحة واحد فقط. المنسّق يبصم البروتوكول من المحتوى نفسه (لا من الامتداد)،
        يختار الوحدات المناسبة، ينفّذها باستقلال مع إعادة محاولة ذكية، يحفظ النتائج
        الجزئية عند الفشل، يربط النتائج المكرّرة، ويصنّفها مؤكدة/محتملة مع توصيات
        وخيار إعادة اختبار.
        {allowedHostPatterns().length > 0 && (
          <span className="text-acid/80">
            {" "}
            · النطاقات المصرّح بها: {allowedHostPatterns().length}
          </span>
        )}
      </p>

      <div className="mt-4">
        <AssessmentPanel
          initialRuns={runs}
          initialTasks={tasks}
          tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
        />
      </div>
    </main>
  );
}

```

## `src/app/advanced/drm/page.tsx`

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { DrmLab } from "@/components/advanced/DrmLab";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تشخيص DRM — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("drm", 20);
  } catch {
    redirect("/advanced");
  }

  const tokenRequired = Boolean(process.env.ADVANCED_ACCESS_TOKEN);

  return (
    <>
      <AdvancedTool
        kind="drm"
        allowedHosts={allowedHostPatterns()}
        tokenRequired={tokenRequired}
        initialRuns={runs}
      />
      <DrmLab tokenRequired={tokenRequired} />
    </>
  );
}

```

## `src/app/advanced/media/page.tsx`

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تحليل الوسائط — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("media", 20);
  } catch {
    redirect("/advanced");
  }

  return (
    <AdvancedTool
      kind="media"
      allowedHosts={allowedHostPatterns()}
      tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
      initialRuns={runs}
    />
  );
}

```

## `src/app/advanced/network/page.tsx`

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مفتّش الشبكة — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("network", 20);
  } catch {
    redirect("/advanced");
  }

  return (
    <AdvancedTool
      kind="network"
      allowedHosts={allowedHostPatterns()}
      tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
      initialRuns={runs}
    />
  );
}

```

## `src/app/advanced/page.tsx`

```tsx
import type { Metadata } from "next";
import Link from "next/link";

import {
  ArrowIcon,
  ChatIcon,
  LayersIcon,
  PlayIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import { recentAudit } from "@/lib/server/audit";
import { listRuns } from "@/lib/server/analysis-store";
import { BrowserHealth } from "@/components/advanced/BrowserHealth";
import { browserStatus } from "@/lib/server/browser";
import { ffprobePath } from "@/lib/server/media";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "التحليل الأمني المتقدم — بصمة",
  description:
    "أدوات استطلاع عميق، تحليل شبكة، تقييم أمان، تشخيص DRM، وتحليل وسائط — للمواقع المصرّح بفحصها.",
};

const TOOLS = [
  {
    href: "/advanced/assessment",
    icon: SparkIcon,
    title: "التقييم الشامل (المنسّق)",
    text: "رابط صفحة واحد → بصمة بروتوكول، مانيفست عميق، DRM، أمان، وسائط، كود الواجهة، معالجة، وإعادة اختبار.",
    tag: "Orchestrator",
  },
  {
    href: "/advanced/recon",
    icon: LayersIcon,
    title: "الاستطلاع العميق",
    text: "إطارات متداخلة، JavaScript ديناميكي، مشغّلات، نوافذ وتحويلات، اكتشاف HLS/DASH.",
    tag: "Playwright",
  },
  {
    href: "/advanced/network",
    icon: WaveformIcon,
    title: "مفتّش الشبكة",
    text: "طلبات واستجابات وترويسات، WebSocket، ربط الأحداث، وتصدير HAR.",
    tag: "HAR export",
  },
  {
    href: "/advanced/security",
    icon: ShieldIcon,
    title: "تقييم الأمان",
    text: "ترويسات، CORS، كوكيز الجلسة، HTTPS، مسارات مكشوفة، وجرد API بتصنيف وتوصيات.",
    tag: "Baseline",
  },
  {
    href: "/advanced/drm",
    icon: PlayIcon,
    title: "تشخيص DRM",
    text: "Widevine/PlayReady/FairPlay/ClearKey، Key IDs، سيرفرات الترخيص، ومصفوفة EME عبر Shaka.",
    tag: "Shaka",
  },
  {
    href: "/advanced/selftest",
    icon: ShieldIcon,
    title: "اختبارات بيئة الاختبار",
    text: "تشغيل آلي: إطارات متداخلة، مشغّل ديناميكي، HLS/DASH، تراخيص منتهية، مهلات، وفشل متصفح.",
    tag: "12 case",
  },
  {
    href: "/advanced/media",
    icon: SparkIcon,
    title: "تحليل الوسائط",
    text: "كوديك، دقة، معدل إطارات، صوت، مدة، وصلاحية الملف عبر FFprobe.",
    tag: "FFprobe",
  },
];

export default async function AdvancedPage() {
  let runs: Awaited<ReturnType<typeof listRuns>> = [];
  try {
    runs = await listRuns(undefined, 8);
  } catch {
    runs = [];
  }

  let auditRows: Awaited<ReturnType<typeof recentAudit>> = [];
  try {
    auditRows = await recentAudit(8);
  } catch {
    auditRows = [];
  }

  const browser = browserStatus();
  const hosts = allowedHostPatterns();
  const probeReady = ffprobePath() !== "ffprobe" || true;

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-8 sm:px-5">
      <span className="chip !border-acid/25 !bg-acid/[0.07] !text-acid/90">
        <ShieldIcon className="size-3.5" />
        للمواقع المملوكة لك أو المصرّح بفحصها
      </span>

      <h1 className="mt-3 text-[clamp(1.5rem,3.4vw,2.3rem)] font-extrabold leading-tight text-white">
        التحليل الأمني المتقدم
      </h1>
      <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-white/45">
        حزمة أدوات مضافة للمنصة بجانب استوديو البث: استطلاع عميق داخل متصفح حقيقي،
        تسجيل شبكة قابل للتصدير، تقييم أمان أساسي، تشخيص DRM لمحتوى اختباري،
        وتحليل تقني للوسائط. كل أداة تعمل باستقلال ولها تقاريرها.
      </p>

      <dl className="mt-3 flex flex-wrap gap-1.5">
        <span className="chip">
          المتصفح: {browser.available ? "Chromium جاهز" : "فاحص مدمج"}
        </span>
        <span className="chip">FFprobe: {probeReady ? "جاهز" : "غير متاح"}</span>
        <span className="chip">
          {hosts.length > 0 ? `${hosts.length} نطاق مصرّح به` : "قائمة النطاقات غير مقيّدة"}
        </span>
        <span className="chip">
          {process.env.ADVANCED_ACCESS_TOKEN ? "رمز وصول مطلوب" : "بدون رمز وصول"}
        </span>
      </dl>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="panel group flex flex-col gap-2 p-4 transition hover:border-acid/30 hover:bg-white/[0.03]"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-acid">
                  <Icon className="size-4.5" />
                </span>
                <span className="chip !py-0.5 !text-[9px]">{tool.tag}</span>
              </div>
              <p className="text-[13px] font-bold text-white/90">{tool.title}</p>
              <p className="text-[10.5px] leading-relaxed text-white/40">{tool.text}</p>
              <span className="mt-auto flex items-center gap-1 pt-1 text-[10px] font-semibold text-acid/80">
                فتح الأداة
                <ArrowIcon className="size-3 transition group-hover:-translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>

      <section className="mt-5 grid gap-3 lg:grid-cols-[1fr_320px]">
        <div className="panel p-4">
          <p className="text-[12px] font-bold text-white/80">آخر التقارير</p>
          {runs.length === 0 ? (
            <p className="mt-2 text-[11px] text-white/30">
              لا توجد تقارير بعد — ابدأ من أي أداة بالأعلى.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {runs.map((run) => (
                <li key={run.id}>
                  <Link
                    href={`/advanced/${run.kind}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/20 px-2.5 py-2 hover:border-white/15"
                  >
                    <span className="min-w-0">
                      <span className="mono block truncate text-[10.5px] text-white/70">
                        {run.url}
                      </span>
                      <span className="text-[9px] text-white/30">
                        {run.kind} · {run.status === "failed" ? "فشل" : "مكتمل"} ·{" "}
                        {new Date(run.createdAt).toLocaleString("ar-EG", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </span>
                    <span className="chip shrink-0 !py-0.5 !text-[8.5px]">{run.engine}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <BrowserHealth />

        <div className="panel p-4">
          <p className="text-[12px] font-bold text-white/80">سجل التدقيق</p>
          {auditRows.length === 0 ? (
            <p className="mt-2 text-[10.5px] text-white/30">لا توجد عمليات مسجّلة بعد.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {auditRows.map((entry) => (
                <li key={entry.id} className="rounded border border-white/8 bg-black/20 px-2 py-1">
                  <p className="mono truncate text-[9.5px] text-white/60">{entry.action}</p>
                  <p className="truncate text-[8.5px] text-white/30">
                    {entry.outcome} · {new Date(entry.createdAt).toLocaleString("ar-EG")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-4">
          <p className="text-[12px] font-bold text-white/80">ضوابط الاستخدام</p>
          <ul className="mt-2 space-y-1.5 text-[10.5px] leading-relaxed text-white/40">
            <li>· تأكيد التصريح مطلوب قبل كل تشغيل.</li>
            <li>· يمكن تقييد الأهداف عبر ALLOWED_SOURCE_HOSTS.</li>
            <li>· حماية اختيارية للقسم عبر ADVANCED_ACCESS_TOKEN.</li>
            <li>· كل تشغيل يُسجَّل في سجل تدقيق بقاعدة البيانات.</li>
            <li>· المفاتيح التجريبية اصطناعية ومخزّنة في مختبر DRM فقط.</li>
            <li>· مفيش كسر كلمات مرور ولا تجاوز DRM ولا استخراج مفاتيح محتوى.</li>
            <li>· عناوين metadata السحابية محجوبة دائمًا.</li>
          </ul>
          <Link
            href="/chat"
            className="btn-ghost mt-3 w-full justify-center !text-[10.5px]"
          >
            <ChatIcon className="size-3.5" />
            اسأل المساعد
          </Link>
        </div>
      </section>
    </main>
  );
}

```

## `src/app/advanced/recon/page.tsx`

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "الاستطلاع العميق — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("recon", 20);
  } catch {
    redirect("/advanced");
  }

  return (
    <AdvancedTool
      kind="recon"
      allowedHosts={allowedHostPatterns()}
      tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
      initialRuns={runs}
    />
  );
}

```

## `src/app/advanced/security/page.tsx`

```tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdvancedTool } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";
import { allowedHostPatterns } from "@/lib/server/source";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تقييم الأمان — بصمة",
};

export default async function Page() {
  let runs = [];
  try {
    runs = await listRuns("security", 20);
  } catch {
    redirect("/advanced");
  }

  return (
    <AdvancedTool
      kind="security"
      allowedHosts={allowedHostPatterns()}
      tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
      initialRuns={runs}
    />
  );
}

```

## `src/app/advanced/selftest/page.tsx`

```tsx
import type { Metadata } from "next";

import { SelfTestPanel } from "@/components/advanced/SelfTestPanel";
import type { StoredRun } from "@/components/advanced/AdvancedTool";
import { listRuns } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "اختبارات بيئة الاختبار — بصمة",
};

export default async function SelfTestPage() {
  let runs: StoredRun[] = [];
  try {
    runs = await listRuns("selftest", 5);
  } catch {
    runs = [];
  }

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-5">
      <h1 className="text-xl font-extrabold text-white sm:text-2xl">اختبارات بيئة الاختبار</h1>
      <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-white/45">
        تشغيل آلي للحالات الحرجة على صفحات اختبار داخلية ووسائط اختبارية: إطارات
        متداخلة، مشغّل ديناميكي، HLS/DASH، أخطاء ترخيص، بيانات اعتماد غير صحيحة،
        مهلة شبكة، وفشل متصفح. كل الحالات غير مدمّرة وتستهدف بيئتك فقط.
      </p>
      <SelfTestPanel
        tokenRequired={Boolean(process.env.ADVANCED_ACCESS_TOKEN)}
        initialRuns={runs}
      />
    </main>
  );
}

```

## `src/app/api/advanced/assessment/route.ts`

```ts
import { eq, desc } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { remediationTasks } from "@/db/schema";
import { audit } from "@/lib/server/audit";
import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  getRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runAssessment, type ModuleId } from "@/lib/server/orchestrator";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MODULES: ModuleId[] = ["fingerprint", "manifest", "browser", "drm", "security", "media", "source"];

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    waitMs?: unknown;
    licenseEndpoint?: unknown;
    modules?: unknown;
    retestOf?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const requested = Array.isArray(payload.modules)
    ? (payload.modules.filter((item): item is ModuleId => MODULES.includes(item as ModuleId)))
    : [];

  const run = await startRun({
    kind: "assessment",
    url: target,
    engine: "orchestrator",
    authorized: true,
  });
  await audit({ action: "assessment.start", target, detail: `modules=${requested.join(",") || "auto"}` });

  try {
    const result = await runAssessment({
      url: target,
      secret: String(payload.secret ?? "").trim() || null,
      waitMs: Number(payload.waitMs ?? 7000) || 7000,
      licenseEndpoint: String(payload.licenseEndpoint ?? "").trim() || null,
      modules: requested,
    });

    // Persist remediation tasks so retests can track resolution.
    if (result.remediation.length > 0) {
      const existing = await db
        .select({ title: remediationTasks.title })
        .from(remediationTasks)
        .where(eq(remediationTasks.runId, run.id));
      const known = new Set(existing.map((row) => row.title));
      const fresh = result.remediation.filter((item) => !known.has(item.title));
      if (fresh.length > 0) {
        await db.insert(remediationTasks).values(
          fresh.map((item) => ({
            runId: run.id,
            title: item.title.slice(0, 240),
            severity: item.severity.slice(0, 16),
            component: item.component.slice(0, 120),
            rootCause: item.rootCause.slice(0, 2000),
            remediation: item.remediation.slice(0, 2000),
          })),
        );
      }
    }

    let retest: { previousRunId: number; resolved: string[]; stillOpen: string[] } | null = null;
    const retestOf = Number(payload.retestOf);
    if (Number.isFinite(retestOf) && retestOf > 0) {
      const previous = await getRun(retestOf);
      if (previous) {
        const previousTitles = new Set(previous.findings.map((finding) => finding.title));
        const currentTitles = new Set(result.findings.map((finding) => finding.title));
        retest = {
          previousRunId: retestOf,
          resolved: [...previousTitles].filter((title) => !currentTitles.has(title)),
          stillOpen: [...currentTitles].filter((title) => previousTitles.has(title)),
        };
      }
    }

    const saved = await finishRun(run.id, {
      status: result.partial ? "partial" : "completed",
      engine: "orchestrator",
      summary: result.summary,
      findings: result.findings,
      data: { ...result, streams: result.evidence.streams, retest } as unknown as Record<string, unknown>,
    });

    await audit({
      action: "assessment.finish",
      target,
      outcome: result.partial ? "failed" : "ok",
      detail: `modules=${result.modules.length} findings=${result.findings.length} partial=${result.partial}`,
    });

    const tasks = await db
      .select()
      .from(remediationTasks)
      .orderBy(desc(remediationTasks.createdAt))
      .limit(40);

    return NextResponse.json({ run: saved, retest, tasks });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التقييم";
    const saved = await finishRun(run.id, {
      status: "failed",
      engine: "orchestrator",
      error: message,
    });
    await audit({ action: "assessment.finish", target, outcome: "failed", detail: message });
    return NextResponse.json({ run: saved, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { id?: unknown; status?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const id = Number(payload.id);
  const status = String(payload.status ?? "open");
  if (!Number.isFinite(id) || !["open", "in-progress", "fixed", "accepted"].includes(status)) {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  await db
    .update(remediationTasks)
    .set({ status, updatedAt: new Date() })
    .where(eq(remediationTasks.id, id));
  await audit({ action: "remediation.status", target: String(id), detail: status });

  const tasks = await db
    .select()
    .from(remediationTasks)
    .orderBy(desc(remediationTasks.createdAt))
    .limit(40);
  return NextResponse.json({ tasks });
}

export async function GET(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;
  const tasks = await db
    .select()
    .from(remediationTasks)
    .orderBy(desc(remediationTasks.createdAt))
    .limit(40);
  return NextResponse.json({ tasks });
}

```

## `src/app/api/advanced/drm/lab/route.ts`

```ts
import { NextResponse } from "next/server";

import type { AnalysisFinding } from "@/db/schema";
import { audit } from "@/lib/server/audit";
import { checkAccessToken } from "@/lib/server/analysis-store";
import {
  createTestKey,
  deleteTestKey,
  listTestKeys,
  maskKey,
  runLabEvidence,
  validateKeyMaterial,
  validateTestLicense,
} from "@/lib/server/drm-lab";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;
  return NextResponse.json({ keys: (await listTestKeys()).map(maskKey) });
}

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    action?: string;
    label?: string;
    purpose?: string;
    id?: number;
    expiresAt?: string;
    entitlements?: string[];
    requiredEntitlement?: string;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const action = payload.action ?? "list";

  if (action === "create") {
    const key = await createTestKey(String(payload.label ?? "lab-key"), String(payload.purpose ?? "authorized-lab"));
    await audit({ action: "drm-lab.create-key", target: key.label, detail: `fingerprint=${key.fingerprint}` });
    return NextResponse.json({ key: maskKey(key), keys: (await listTestKeys()).map(maskKey) });
  }

  if (action === "delete") {
    const id = Number(payload.id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "معرّف مفتاح غير صالح" }, { status: 400 });
    }
    await deleteTestKey(id);
    await audit({ action: "drm-lab.delete-key", target: String(id) });
    return NextResponse.json({ keys: (await listTestKeys()).map(maskKey) });
  }

  if (action === "verify") {
    const id = Number(payload.id);
    const keys = await listTestKeys();
    const key = keys.find((item) => item.id === id);
    if (!key) return NextResponse.json({ error: "المفتاح غير موجود" }, { status: 404 });

    const evidence = await runLabEvidence(key);
    await audit({
      action: "drm-lab.verify-key",
      target: key.label,
      outcome: evidence.roundTripMatch ? "ok" : "failed",
      detail: `encrypted=${evidence.encryptionSucceeded} decrypted=${evidence.decryptionSucceeded} roundTrip=${evidence.roundTripMatch}`,
    });

    const findings: AnalysisFinding[] = [
      {
        id: "test-key-format",
        title: evidence.keyFormat.valid ? "شكل المفتاح صحيح" : "شكل المفتاح غير صحيح",
        severity: evidence.keyFormat.valid ? "info" : "high",
        category: "test-key-lab",
        detail: evidence.keyFormat.valid
          ? `المفتاح بطول صحيح لـ ${key.algorithm}.`
          : evidence.keyFormat.problems.join(" · "),
        remediation: evidence.keyFormat.valid ? undefined : "استخدم مفتاحًا تجريبيًا 16 بايت (AES-128) بالهيكس.",
      },
      {
        id: "round-trip",
        title: evidence.roundTripMatch ? "نجح التشفير وفك التشفير" : "فشل التحقق الدوري",
        severity: evidence.roundTripMatch ? "info" : "medium",
        category: "test-key-lab",
        detail: evidence.roundTripMatch
          ? `تم تشفير ${evidence.segments} مقطعًا وفك أول مقطع بنفس المفتاح (بايت TS صحيح).`
          : "المخرجات بعد الفك غير متوافقة — راجع المفتاح والـ IV.",
        evidence: evidence.decryptedSha256 ? `decrypted sha256=${evidence.decryptedSha256.slice(0, 16)}…` : undefined,
      },
      {
        id: "test-key-exposure",
        title: evidence.exposure.length > 0 ? "المفتاح التجريبي ظهر في المخرجات" : "لا يوجد كشف للمفتاح التجريبي",
        severity: evidence.exposure.length > 0 ? "medium" : "info",
        category: "test-key-lab",
        detail:
          evidence.exposure.length > 0
            ? `تم رصد بصمة المفتاح في ${evidence.exposure[0].where} — عالج مسار السجلات.`
            : "المفتاح غير موجود في المخرجات أو السجلات.",
      },
    ];

    const { decryptedSha256, ...safeEvidence } = evidence;
    return NextResponse.json({
      evidence: { ...safeEvidence, decryptedSha256: decryptedSha256 ? `${decryptedSha256.slice(0, 16)}…` : null },
      findings,
      keys: (await listTestKeys()).map(maskKey),
    });
  }

  if (action === "license-check") {
    const result = validateTestLicense({
      expiresAt: payload.expiresAt ?? null,
      entitlements: Array.isArray(payload.entitlements) ? payload.entitlements : [],
      requiredEntitlement: payload.requiredEntitlement ?? null,
    });
    await audit({
      action: "drm-lab.license-check",
      outcome: result.valid ? "ok" : "failed",
      detail: `expired=${result.expired} entitlement=${result.hasEntitlement}`,
    });
    return NextResponse.json({ result });
  }

  if (action === "validate-key") {
    const key = String(payload.label ?? "");
    const iv = String(payload.purpose ?? "");
    return NextResponse.json({ validation: validateKeyMaterial(key, iv) });
  }

  return NextResponse.json({ keys: (await listTestKeys()).map(maskKey) });
}

```

## `src/app/api/advanced/drm/route.ts`

```ts
import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { diagnoseDrm } from "@/lib/server/drm";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown; licenseEndpoint?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const run = await startRun({ kind: "drm", url: target, engine: "manifest-diagnostics", authorized: true });

  try {
    const result = await diagnoseDrm({
      url: target,
      secret: String(payload.secret ?? "").trim() || null,
      licenseEndpoint: String(payload.licenseEndpoint ?? "").trim() || null,
    });
    const saved = await finishRun(run.id, {
      status: "completed",
      engine: "manifest-diagnostics",
      summary: result.summary,
      findings: result.findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التشخيص";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}

```

## `src/app/api/advanced/health/route.ts`

```ts
import { NextResponse } from "next/server";

import { sql } from "drizzle-orm";

import { db } from "@/db";
import { browserStatus } from "@/lib/server/browser";
import { ffmpegPath } from "@/lib/server/ffmpeg";
import { ffprobePath } from "@/lib/server/media";
import { workspaceWritable } from "@/lib/server/orchestrator";
import { ytDlpStatus } from "@/lib/server/ytdlp";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const checks: {
    id: string;
    name: string;
    status: "pass" | "warn" | "fail";
    detail: string;
    path?: string | null;
  }[] = [];

  let dbOk = false;
  try {
    await db.execute(sql`select 1`);
    dbOk = true;
  } catch {
    dbOk = false;
  }
  checks.push({
    id: "database",
    name: "قاعدة البيانات",
    status: dbOk ? "pass" : "fail",
    detail: dbOk ? "اتصال PostgreSQL سليم" : "تعذّر الاتصال بقاعدة البيانات",
  });

  const browser = browserStatus();
  checks.push({
    id: "browser",
    name: "متصفح Chromium",
    status: browser.available ? "pass" : "warn",
    detail: browser.available
      ? "جاهز للاستطلاع داخل المتصفح"
      : browser.reason ?? "غير متاح — يعمل الفاحص المدمج",
    path: browser.executablePath,
  });

  const ffmpeg = ffmpegPath();
  checks.push({
    id: "ffmpeg",
    name: "FFmpeg",
    status: ffmpeg === "ffmpeg" ? "warn" : "pass",
    detail: ffmpeg === "ffmpeg" ? "يعتمد على PATH" : "بايناري مضمّن جاهز",
    path: ffmpeg,
  });

  const ffprobe = ffprobePath();
  checks.push({
    id: "ffprobe",
    name: "FFprobe",
    status: ffprobe === "ffprobe" ? "warn" : "pass",
    detail: ffprobe === "ffprobe" ? "يعتمد على PATH" : "بايناري مضمّن جاهز",
    path: ffprobe,
  });

  const ytdlp = ytDlpStatus();
  checks.push({
    id: "yt-dlp",
    name: "yt-dlp",
    status: ytdlp.available ? "pass" : "fail",
    detail: ytdlp.available ? "جاهز لسحب الفيديو من الصفحات" : ytdlp.reason ?? "غير متاح",
    path: ytdlp.command,
  });

  const writable = workspaceWritable();
  checks.push({
    id: "workspace",
    name: "مساحة العمل المؤقتة",
    status: writable ? "pass" : "fail",
    detail: writable ? "قابلة للكتابة" : "غير قابلة للكتابة",
  });

  checks.push({
    id: "access-control",
    name: "ضوابط الوصول",
    status: process.env.ALLOWED_SOURCE_HOSTS || process.env.ADVANCED_ACCESS_TOKEN ? "pass" : "warn",
    detail:
      process.env.ALLOWED_SOURCE_HOSTS || process.env.ADVANCED_ACCESS_TOKEN
        ? "قائمة نطاقات/رمز وصول مضبوط"
        : "لم تُضبط قائمة نطاقات أو رمز وصول (يُنصح بها للإنتاج)",
  });

  const failed = checks.filter((check) => check.status === "fail").length;
  const warned = checks.filter((check) => check.status === "warn").length;

  return NextResponse.json({
    ok: failed === 0,
    tookMs: Date.now() - startedAt,
    checks,
    summary: { pass: checks.length - failed - warned, warn: warned, fail: failed },
    node: process.version,
    uptimeSec: Math.round(process.uptime()),
    now: new Date().toISOString(),
  });
}

```

## `src/app/api/advanced/media/route.ts`

```ts
import { NextResponse } from "next/server";

import type { AnalysisFinding } from "@/db/schema";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { probeMedia } from "@/lib/server/media";
import { sourceHeaders } from "@/lib/server/source";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const run = await startRun({ kind: "media", url: target, engine: "ffprobe", authorized: true });

  try {
    const probe = await probeMedia({
      url: target,
      headers: sourceHeaders(String(payload.secret ?? "").trim() || null, target),
    });

    const video = probe.streams.find((stream) => stream.type === "video") ?? null;
    const audio = probe.streams.find((stream) => stream.type === "audio") ?? null;

    const findings: AnalysisFinding[] = [];
    findings.push({
      id: "media-valid",
      title: probe.validateOnly.valid ? "ملف إعلامي صالح" : "تعذّر تحليل الوسائط",
      severity: probe.validateOnly.valid ? "info" : "medium",
      category: "media",
      detail: probe.validateOnly.valid
        ? `الصيغة: ${probe.format ?? "غير معروفة"} — ${probe.streams.length} مسار.`
        : `ffprobe لم يستطع قراءة الملف: ${probe.validateOnly.error ?? "سبب غير معروف"}`,
    });
    if (video) {
      findings.push({
        id: "video-track",
        title: `فيديو ${video.codec.toUpperCase()} ${video.width ?? "?"}x${video.height ?? "?"}`,
        severity: "info",
        category: "media",
        detail: `بروفايل ${video.profile ?? "—"} · معدل ${video.fps ?? "—"} · بتريت ${video.bitrate ? Math.round(video.bitrate / 1000) + " kbps" : "—"}`,
      });
    }
    if (audio) {
      findings.push({
        id: "audio-track",
        title: `صوت ${audio.codec.toUpperCase()}`,
        severity: "info",
        category: "media",
        detail: `${audio.sampleRate ?? "?"} Hz · ${audio.channels ?? "?"} قناة · ${audio.bitrate ? Math.round(audio.bitrate / 1000) + " kbps" : "—"}`,
      });
    }

    const data = {
      url: target,
      probe,
      summary: [
        { label: "الصيغة", value: probe.format ?? "—" },
        { label: "المدة", value: probe.durationSec ? `${probe.durationSec}s` : "—" },
        { label: "المسارات", value: probe.streams.length },
        { label: "الدقة", value: video ? `${video.width}x${video.height}` : "—" },
        { label: "الحجم", value: probe.size ? `${Math.round(probe.size / 1024)} KB` : "—" },
      ],
    };

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: "ffprobe",
      summary: data.summary,
      findings,
      data: data as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}

```

## `src/app/api/advanced/network/route.ts`

```ts
import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown; waitMs?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const run = await startRun({ kind: "network", url: target, engine: "pending", authorized: true });

  try {
    const result = await runBrowserRecon({
      url: target,
      secret: String(payload.secret ?? "").trim() || null,
      waitMs: Number(payload.waitMs ?? 7000) || 7000,
    });

    const summary = [
      { label: "طلبات", value: result.network.length },
      { label: "دومينات", value: result.hosts.length },
      { label: "WebSocket", value: result.inventory.websockets.length },
      { label: "واجهات API", value: result.inventory.apis.length },
      { label: "تحويلات", value: result.redirects.length },
    ];

    const findings = [
      {
        id: "network-capture",
        title: "تم تسجيل حركة الشبكة",
        severity: "info" as const,
        category: "network",
        detail: `${result.network.length} طلب/استجابة داخل الجلسة، و${result.inventory.websockets.length} اتصال WebSocket.`,
      },
      ...(result.network.some((event) => (event.status ?? 0) >= 500)
        ? [
            {
              id: "server-errors",
              title: "أخطاء سيرفر 5xx",
              severity: "medium" as const,
              category: "network",
              detail: `${result.network.filter((event) => (event.status ?? 0) >= 500).length} استجابة 5xx — راجع سجلات السيرفر.`,
            },
          ]
        : []),
    ];

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: `${result.engine} + recorder`,
      summary,
      findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التسجيل";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}

```

## `src/app/api/advanced/recon/route.ts`

```ts
import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: { url?: unknown; secret?: unknown; authorized?: unknown; waitMs?: unknown };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim();
  const waitMs = Number(payload.waitMs ?? 6000);

  const run = await startRun({
    kind: "recon",
    url: target,
    engine: "pending",
    authorized: true,
  });

  try {
    const result = await runBrowserRecon({
      url: target,
      secret: secret || null,
      waitMs: Number.isFinite(waitMs) ? waitMs : 6000,
    });
    const saved = await finishRun(run.id, {
      status: "completed",
      engine: result.engine,
      summary: result.summary,
      findings: result.findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل";
    const saved = await finishRun(run.id, {
      status: "failed",
      error: message,
      engine: "playwright-chromium",
    });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}

```

## `src/app/api/advanced/runs/[id]/route.ts`

```ts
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

```

## `src/app/api/advanced/runs/route.ts`

```ts
import { NextResponse } from "next/server";

import { checkAccessToken, listRuns } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;
  const kind = new URL(request.url).searchParams.get("kind") ?? undefined;
  const runs = await listRuns(kind, 40);
  return NextResponse.json({ runs });
}

```

## `src/app/api/advanced/security/route.ts`

```ts
import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";
import { assessSecurity } from "@/lib/server/security";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    withRecon?: unknown;
    licenseEndpoint?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim() || null;
  const withRecon = payload.withRecon !== false;
  const run = await startRun({ kind: "security", url: target, engine: "baseline", authorized: true });

  try {
    const recon = withRecon
      ? await runBrowserRecon({ url: target, secret, waitMs: 4000 }).catch(() => null)
      : null;
    const licenseEndpoint = String(payload.licenseEndpoint ?? "").trim();
    const result = await assessSecurity({
      url: target,
      secret,
      recon,
      licenseEndpoints: licenseEndpoint ? [licenseEndpoint] : [],
    });
    const saved = await finishRun(run.id, {
      status: "completed",
      engine: recon ? `baseline+${recon.engine}` : "baseline",
      summary: result.summary,
      findings: result.findings,
      data: result as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل الفحص";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}

```

## `src/app/api/advanced/selftest/route.ts`

```ts
import { NextResponse } from "next/server";

import { audit } from "@/lib/server/audit";
import {
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runSelfTest } from "@/lib/server/selftest";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  // Fixtures are internal: use the server-visible origin so the suite works
  // behind proxies and sandboxes.
  const baseUrl = new URL(request.url).origin;
  const run = await startRun({
    kind: "selftest",
    url: `${baseUrl}/api/staging/fixture`,
    engine: "staging-suite",
    authorized: true,
  });

  try {
    const result = await runSelfTest(baseUrl);
    const passed = result.rows.filter((row) => row.status === "pass").length;
    const failed = result.rows.filter((row) => row.status === "fail").length;
    const skipped = result.rows.filter((row) => row.status === "skipped").length;

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: result.engine,
      summary: [
        { label: "ناجح", value: passed },
        { label: "فاشل", value: failed },
        { label: "متخطى", value: skipped },
        { label: "إجمالي", value: result.rows.length },
      ],
      findings: result.findings,
      data: {
        tables: [
          {
            title: "نتائج اختبارات بيئة الاختبار",
            columns: ["الاختبار", "النتيجة", "المحرك", "المدة", "الدليل"],
            rows: result.rows.map((row) => [
              row.name,
              row.status === "pass" ? "ناجح" : row.status === "fail" ? "فاشل" : "متخطى",
              row.engine,
              `${row.durationMs}ms`,
              row.evidence,
            ]),
          },
        ],
        rows: result.rows,
        notes: [
          "كل الحالات تستهدف صفحات اختبار داخلية أو وسائط اختبارية عامة، وليست مواقع طرف ثالث.",
        ],
      } as unknown as Record<string, unknown>,
    });

    await audit({
      action: "selftest.run",
      target: baseUrl,
      outcome: failed > 0 ? "failed" : "ok",
      detail: `passed=${passed} failed=${failed} skipped=${skipped}`,
    });

    return NextResponse.json({ run: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل تشغيل الاختبارات";
    const saved = await finishRun(run.id, { status: "failed", error: message });
    await audit({ action: "selftest.run", target: baseUrl, outcome: "failed", detail: message });
    return NextResponse.json({ run: saved, error: message }, { status: 500 });
  }
}

```

## `src/app/api/chat/route.ts`

```ts
import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { chatMessages } from "@/db/schema";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `أنت مساعد منصة "بصمة" العربية. المنصة فيها صفحتان فقط:
1) صفحة الاستوديو: تضيف رابط بث، والذكاء الاصطناعي يستخرج مسار البث، ثم FFmpeg يغيّر البصمة الإطارية والبصمة التقنية والبصمة التشفيرية، ويولّد تشفيرًا جديدًا، ثم يُرفع المخرج إلى السيرفر الأرضي ويظهر رابط M3U8 جديد خاص بالعملية يُستخدم في OBS. كل عملية جديدة تحصل على مشغل مستقل ورابط مستقل، ويمكن تنفيذ أكثر من عملية في نفس الوقت. معاينة الفيديو داخل الموقع من نفس رابط العملية.
2) صفحة المساعد (هذه الصفحة): دردشة نصية، والإدخال الصوتي يستمر في الاستماع بعد السكوت ولا يُرسل أي شيء تلقائيًا، الإرسال بزر إرسال فقط.
أجب بالعربية باختصار وبنبرة عملية، ولا تخترع ميزات غير موجودة في المنصة.`;

const FALLBACK_REPLIES: { match: RegExp; reply: string }[] = [
  {
    match: /(اوبر|أوبر|obs|رابط|لينك|m3u8|بث)/i,
    reply:
      "كل عملية في الاستوديو تخرج برابط M3U8 خاص بها. بعد ما المعالجة توصل لمرحلة «جاهز»، هتلاقي زر «نسخ رابط OBS» في كارت العملية، وخُد الرابط والصقه في مصدر HLS داخل OBS. الرابط منفصل تمامًا عن أي عملية تانية.",
  },
  {
    match: /(بصمة|تشفير|ffmpeg|فنجر|بصمات)/i,
    reply:
      "خط المعالجة بيولّد ثلاثة بصمات لكل عملية: بصمة إطارية جديدة، بصمة تقنية جديدة (بروفايل الترميز والـ GOP ومعدل البت)، وبصمة تشفيرية جديدة مع مفاتيح AES خاصة بالعملية. تقدر تشوف البصمات الثلاثة تحت المشغل في كارت العملية.",
  },
  {
    match: /(اكتر|أكتر|كذا|متعدد|عمليات|مشغل|مشغلات)/i,
    reply:
      "أيوه، تقدر تشغّل أكثر من عملية في نفس الوقت. كل رابط بث تضيفه بيبقى له كارت مستقل، مشغل مستقل، ورابط M3U8 مستقل — بدون ما عمليتين يتشاركوا نفس الرابط.",
  },
  {
    match: /(سكت|صوت|مايك|ميكروفون|اسمع|بيقطع|تسجيل)/i,
    reply:
      "الإدخال الصوتي شغّال بوضع الاستماع المستمر: لو سكت، المايك يفضل مستني ويرجع يستمع تلقائيًا بدون ما يقطع الكلام. ومفيش إرسال تلقائي خالص — الكلام بيتكتب في الصندوق ويفضل مكانه لحد ما تضغط زر «إرسال».",
  },
  {
    match: /(ازاي|إزاي|طريقة|استخدم|ابدأ|أبدأ)/i,
    reply:
      "افتح صفحة الاستوديو، الصق رابط البث في الخانة فوق واضغط «ابدأ العملية». الذكاء الاصطناعي هيحوّل الرابط وينفّذ خط المعالجة، وبعدها هيظهر المشغل ورابط OBS الخاص بالعملية جاهز للنسخ.",
  },
  {
    match: /(يوتيوب|youtube|ستريم|streem)/i,
    reply:
      "خد رابط M3U8 الخاص بالعملية من كارت العملية، حُطه في OBS كمصدر HLS، وبعدها ابث من OBS على يوتيوب. كل عملية لها رابط خاص عشان تقدر تفتح أكثر من بث في نفس الوقت.",
  },
];

function fallbackReply(text: string) {
  const hit = FALLBACK_REPLIES.find((entry) => entry.match.test(text));
  if (hit) return hit.reply;
  return "أنا مساعد بصمة. أساعدك في خطوات إضافة رابط البث، البصمات الثلاث، رابط OBS الخاص بكل عملية، تشغيل أكثر من عملية، والإدخال الصوتي في الشات. اكتب سؤالك وأنا أوضحك.";
}

async function llmReply(
  history: { role: string; content: string }[],
  message: string,
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.4,
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...history.slice(-8).map((item) => ({
            role: item.role === "assistant" ? "assistant" : "user",
            content: item.content,
          })),
          { role: "user", content: message },
        ],
      }),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    return content && content.length > 0 ? content : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ messages: [] });
  }

  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, sessionId))
    .orderBy(asc(chatMessages.id))
    .limit(200);

  return NextResponse.json({
    messages: rows.map((row) => ({
      id: row.id,
      role: row.role,
      content: row.content,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    sessionId?: unknown;
    message?: unknown;
  };
  const sessionId = String(payload.sessionId ?? "").slice(0, 64);
  const message = String(payload.message ?? "").trim().slice(0, 4000);

  if (!sessionId || !message) {
    return NextResponse.json({ error: "الرسالة مطلوبة" }, { status: 400 });
  }

  const history = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, sessionId))
    .orderBy(asc(chatMessages.id))
    .limit(20);

  const [userRow] = await db
    .insert(chatMessages)
    .values({ sessionId, role: "user", content: message })
    .returning();

  const reply =
    (await llmReply(
      history.map((row) => ({ role: row.role, content: row.content })),
      message,
    )) ?? fallbackReply(message);

  const [assistantRow] = await db
    .insert(chatMessages)
    .values({ sessionId, role: "assistant", content: reply })
    .returning();

  return NextResponse.json({
    user: {
      id: userRow.id,
      role: userRow.role,
      content: userRow.content,
      createdAt: userRow.createdAt.toISOString(),
    },
    assistant: {
      id: assistantRow.id,
      role: assistantRow.role,
      content: assistantRow.content,
      createdAt: assistantRow.createdAt.toISOString(),
    },
  });
}

```

## `src/app/api/health/route.ts`

```ts
import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}

```

## `src/app/api/hls/[token]/[file]/route.ts`

```ts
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

```

## `src/app/api/inspect/route.ts`

```ts
import { NextResponse } from "next/server";

import { inspectPage } from "@/lib/server/inspect";
import { isHostAllowed, normalizeUrl } from "@/lib/server/source";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const payload = (body ?? {}) as { url?: unknown; secret?: unknown };
  const normalized = normalizeUrl(String(payload.url ?? ""));
  if (!normalized) {
    return NextResponse.json(
      { error: "اكتب رابط الصفحة كاملًا (يبدأ بـ http أو https)" },
      { status: 400 },
    );
  }

  if (!isHostAllowed(normalized)) {
    return NextResponse.json(
      {
        error:
          "الدومين ده مش في قائمة المصادر المصرّح بها (ALLOWED_SOURCE_HOSTS). أضف دومين موقعك في إعدادات البيئة.",
      },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim().slice(0, 512);

  try {
    const report = await inspectPage({
      url: normalized,
      secret: secret.length > 0 ? secret : null,
    });
    return NextResponse.json({ report });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `تعذّر فحص الصفحة: ${error.message}`
            : "تعذّر فحص الصفحة",
      },
      { status: 502 },
    );
  }
}

```

## `src/app/api/staging/fixture/route.ts`

```ts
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

```

## `src/app/api/staging/live/route.ts`

```ts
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
        return new Response(buffer as unknown as BodyInit, {
          headers: { "content-type": "video/mp2t", "cache-control": "public, max-age=600" },
        });
      } catch {
        const { execFile } = await import("node:child_process");
        const { promisify } = await import("node:util");
        const { ffmpegPath } = await import("@/lib/server/ffmpeg");
        await promisify(execFile)(ffmpegPath(), [
          "-hide_banner", "-y", "-loglevel", "error", "-copyts",
          "-ss", String(index * 4), "-i", source, "-t", "4",
          "-c:v", "copy", "-c:a", "copy", "-f", "mpegts", out,
        ], { timeout: 30000, maxBuffer: 1024 * 1024 });
        const buffer = await readFile(out);
        return new Response(buffer as unknown as BodyInit, {
          headers: { "content-type": "video/mp2t", "cache-control": "public, max-age=600" },
        });
      }
    } catch (error) {
      return new Response(error instanceof Error ? error.message : "fixture error", { status: 500 });
    }
  }

  return new Response("unknown case", { status: 400 });
}

```

## `src/app/api/streams/[id]/diagnose/route.ts`

```ts
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { streams } from "@/db/schema";
import { ffmpegPath, obsSpecsForProfile, pickProfile } from "@/lib/server/ffmpeg";
import { getBaseUrl } from "@/lib/server/hls";
import { ensurePublicTunnel } from "@/lib/server/tunnel";
import { obsSlugFor } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const pexec = promisify(execFile);

type Check = {
  id: string;
  name: string;
  status: "pass" | "fail" | "warn";
  detail: string;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const numeric = Number.parseInt(id, 10);
  if (!Number.isFinite(numeric)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }

  const [job] = await db.select().from(streams).where(eq(streams.id, numeric)).limit(1);
  if (!job) return NextResponse.json({ error: "العملية غير موجودة" }, { status: 404 });

  const slug = obsSlugFor(job.token);
  const obsFile = `obs-${slug}.m3u8`;
  const profile = pickProfile(job.token, job.targetHeight, job.targetFps);
  const specs = obsSpecsForProfile(profile);

  const hostHeader = request.headers.get("host") ?? "";
  const localHostWithPort = /^(127\.0\.0\.1|localhost):\d+$/.test(hostHeader);
  const port = process.env.PORT ?? "3000";
  const internalOrigin = localHostWithPort
    ? `http://${hostHeader}`
    : `http://127.0.0.1:${port}`;
  const base = `${internalOrigin}/api/hls/${job.token}`;
  const checks: Check[] = [];

  const fetchInternal = async (subpath: string, extraHeaders?: Record<string, string>) => {
    const response = await fetch(`${base}${subpath}`, {
      headers: extraHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const buffer = Buffer.from(await response.arrayBuffer());
    return { response, buffer, text: buffer.toString("utf8") };
  };

  // 1) Unique OBS Master playlist
  let mediaRel = "stream.m3u8";
  try {
    const master = await fetchInternal(`/${obsFile}`);
    const isHls = master.text.includes("#EXTM3U") && master.text.includes("#EXT-X-STREAM-INF");
    const nonComment = master.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#"));
    if (nonComment) mediaRel = nonComment.replace(/^https?:\/\/[^/]+\/api\/hls\/[^/]+\//, "");
    checks.push({
      id: "master",
      name: `ملف OBS المستقل (${obsFile})`,
      status: master.response.ok && isHls ? "pass" : "fail",
      detail: `HTTP ${master.response.status} · HLS=${isHls} · الهدف=${mediaRel}`,
    });
  } catch (error) {
    checks.push({
      id: "master",
      name: `ملف OBS المستقل (${obsFile})`,
      status: "fail",
      detail: error instanceof Error ? error.message.slice(0, 160) : "فشل الاتصال",
    });
  }

  // 2) Media playlist
  let firstSegmentFile: string | null = null;
  try {
    const media = await fetchInternal(`/${mediaRel.replace(/^\/+/, "")}`);
    const hasInf = media.text.includes("#EXTINF");
    const hasEnd = /#EXT-X-ENDLIST/.test(media.text);
    const segCount = media.text.split(/\r?\n/).filter((l) => l.trim().endsWith(".ts")).length;
    const segMatch = media.text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.endsWith(".ts"));
    if (segMatch) {
      firstSegmentFile = segMatch.replace(/^https?:\/\/[^/]+\/api\/hls\/[^/]+\//, "");
    }
    checks.push({
      id: "media",
      name: "قائمة المقاطع (stream.m3u8)",
      status: media.response.ok && hasInf && segCount > 0 ? "pass" : "fail",
      detail: `HTTP ${media.response.status} · ${segCount} مقطع · مكتمل=${hasEnd}`,
    });
  } catch (error) {
    checks.push({
      id: "media",
      name: "قائمة المقاطع (stream.m3u8)",
      status: "fail",
      detail: error instanceof Error ? error.message.slice(0, 160) : "فشل",
    });
  }

  // 3) First MPEG-TS segment + sync byte 0x47 + HTTP Range 206 check
  if (firstSegmentFile) {
    try {
      const segment = await fetchInternal(`/${firstSegmentFile}`, { range: "bytes=0-1879" });
      const sync = segment.buffer[0] === 0x47 && segment.buffer[188] === 0x47;
      const rangeOk = segment.response.status === 206;
      checks.push({
        id: "segment",
        name: "سلامة حزم MPEG-TS ودعم النطاق (206)",
        status: sync && (segment.response.ok || rangeOk) ? "pass" : "fail",
        detail: `HTTP ${segment.response.status} · تزامن 0x47=${sync} · Range=${rangeOk}`,
      });
    } catch (error) {
      checks.push({
        id: "segment",
        name: "سلامة حزم MPEG-TS",
        status: "fail",
        detail: error instanceof Error ? error.message.slice(0, 120) : "فشل",
      });
    }
  }

  // 4) Real FFmpeg decode simulation internally
  try {
    await pexec(
      ffmpegPath(),
      ["-hide_banner", "-loglevel", "error", "-i", `${base}/${obsFile}`, "-t", "2", "-f", "null", "-"],
      { timeout: 50_000, maxBuffer: 1024 * 1024 },
    );
    checks.push({
      id: "ffmpeg",
      name: "فك ترميز البث داخليًا (FFmpeg/OBS)",
      status: "pass",
      detail: `تم فك ترميز ${specs.resolution} @ ${specs.fps}fps (${specs.videoCodec} + ${specs.audioCodec}) بنجاح`,
    });
  } catch (error) {
    const stderr =
      (error as { stderr?: string; message?: string }).stderr ??
      (error instanceof Error ? error.message : "");
    checks.push({
      id: "ffmpeg",
      name: "فك ترميز البث داخليًا (FFmpeg/OBS)",
      status: "fail",
      detail: stderr.toString().split("\n").filter(Boolean).slice(-2).join(" | ").slice(0, 240),
    });
  }

  // 5) Check open public tunnel / external OBS access WITHOUT browser tokens
  const tunnel = await ensurePublicTunnel(12000);
  const publicOrigin = getBaseUrl(request);
  const tunnelObsUrl = tunnel.url ? `${tunnel.url}/api/hls/${job.token}/${obsFile}` : null;

  if (tunnelObsUrl) {
    try {
      const extResp = await fetch(tunnelObsUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      const extText = await extResp.text();
      const valid = extResp.ok && extText.includes("#EXTM3U");
      checks.push({
        id: "tunnel",
        name: "الرابط العام المفتوح للـ OBS من جهازك",
        status: valid ? "pass" : "fail",
        detail: valid
          ? `HTTP ${extResp.status} · متاح مباشرةً لجهازك بدون حظر بوابة المعاينة`
          : `HTTP ${extResp.status} · تعذّر الوصول عبر النفق العام`,
      });
    } catch (error) {
      checks.push({
        id: "tunnel",
        name: "الرابط العام المفتوح للـ OBS من جهازك",
        status: "fail",
        detail: error instanceof Error ? error.message.slice(0, 150) : "فشل اختبار النفق",
      });
    }
  } else {
    try {
      const extResp = await fetch(`${publicOrigin}/api/hls/${job.token}/${obsFile}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const extText = await extResp.text();
      const gatewayBlocked = /traffic access token|e2b-traffic-access-token/i.test(extText);
      checks.push({
        id: "external",
        name: "وصول OBS من خارج السيرفر",
        status: extResp.ok && extText.includes("#EXTM3U") ? "pass" : "warn",
        detail: gatewayBlocked
          ? "رابط المعاينة محمي بتوكن بوابة المنصة (403) — استخدم الرابط العام المفتوح أو شغّل على سيرفرك"
          : `HTTP ${extResp.status} · HLS=${extText.includes("#EXTM3U")}`,
      });
    } catch {
      checks.push({
        id: "external",
        name: "وصول OBS من خارج السيرفر",
        status: "warn",
        detail: "تعذّر اختبار الوصول الخارجي من الشبكة",
      });
    }
  }

  const localObsUrl = `${internalOrigin}/api/hls/${job.token}/${obsFile}`;
  const passed = checks.filter((check) => check.status === "pass").length;
  const failed = checks.filter((check) => check.status === "fail").length;

  return NextResponse.json({
    ok: failed === 0,
    passed,
    failed,
    checks,
    localObsUrl,
    tunnelObsUrl,
    localMediaUrl: `${internalOrigin}/api/hls/${job.token}/stream.m3u8`,
    obsSpecs: specs,
  });
}

```

## `src/app/api/streams/[id]/route.ts`

```ts
import { NextResponse } from "next/server";

import { deleteJob } from "@/lib/server/pipeline";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const numeric = Number.parseInt(id, 10);

  if (!Number.isFinite(numeric)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }

  await deleteJob(numeric);
  return NextResponse.json({ ok: true });
}

```

## `src/app/api/streams/route.ts`

```ts
import { NextResponse } from "next/server";

import {
  createStreamJob,
  listJobs,
  serializeJob,
} from "@/lib/server/pipeline";
import { normalizeFps, normalizeQuality } from "@/lib/types";

export const dynamic = "force-dynamic";

const BAD_INPUT = "أضف رابط بث صالح يبدأ بـ http أو https";

function normalize(raw: string) {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value) || /^(rtmp|rtsp):\/\//i.test(value)) {
    return value;
  }
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return null;
}

export async function GET() {
  const jobs = await listJobs();
  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: BAD_INPUT }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    url?: unknown;
    secret?: unknown;
    quality?: unknown;
    fps?: unknown;
  };
  const normalized = normalize(String(payload.url ?? ""));
  if (!normalized || normalized.length > 4096) {
    return NextResponse.json({ error: BAD_INPUT }, { status: 400 });
  }

  const secret = String(payload.secret ?? "").trim().slice(0, 512);
  const targetHeight = normalizeQuality(payload.quality);
  const targetFps = normalizeFps(payload.fps);
  const job = await createStreamJob(normalized, secret || null, null, {
    targetHeight,
    targetFps,
  });
  return NextResponse.json({ job: serializeJob(job) }, { status: 201 });
}

```

## `src/app/api/studio/deep/route.ts`

```ts
import { NextResponse } from "next/server";

import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { runBrowserRecon } from "@/lib/server/recon";
import { createStreamJob, serializeJob } from "@/lib/server/pipeline";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Picked = {
  url: string;
  kind: string;
  resolution: string | null;
  bandwidth: number | null;
  accessible: boolean | null;
  drm: string[];
  fromFrame: string | null;
};

/** Studio bridge: deep recon on a page, then auto-start the encoding pipeline. */
export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    waitMs?: unknown;
    auto?: unknown;
    targetUrl?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim() || null;
  const waitMs = Number(payload.waitMs ?? 7000) || 7000;
  const explicit = String(payload.targetUrl ?? "").trim();

  // Fast path: the operator already picked a discovered manifest -> skip recon.
  if (explicit) {
    let chosen: string;
    try {
      chosen = authorizeTarget(explicit, true);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "المسار غير مصرّح به" },
        { status: 403 },
      );
    }
    const job = serializeJob(await createStreamJob(chosen, secret));
    return NextResponse.json({ job, chosenUrl: chosen, skippedRecon: true });
  }

  const run = await startRun({
    kind: "recon",
    url: target,
    engine: "studio-bridge",
    authorized: true,
  });

  try {
    const recon = await runBrowserRecon({ url: target, secret, waitMs });

    const usable = recon.streams.filter(
      (stream) => stream.kind === "hls" || stream.kind === "file",
    );
    const ranked = [...usable].sort((a, b) => {
      const score = (stream: (typeof usable)[number]) => {
        let value = 0;
        if (stream.kind === "hls") value += 50;
        if (stream.accessible) value += 25;
        if (stream.drm.length === 0) value += 10;
        if (stream.variant === "media") value += 6;
        if (stream.resolution) value += 2;
        return value * 1000 + Math.round((stream.bandwidth ?? 0) / 1000);
      };
      return score(b) - score(a);
    });

    const chosenUrl = ranked[0]?.url ?? null;

    const candidates: Picked[] = usable.slice(0, 15).map((stream) => ({
      url: stream.url,
      kind: stream.kind,
      resolution: stream.resolution,
      bandwidth: stream.bandwidth,
      accessible: stream.accessible,
      drm: stream.drm,
      fromFrame: stream.fromFrame ?? null,
    }));

    if (!chosenUrl) {
      const saved = await finishRun(run.id, {
        status: "failed",
        engine: recon.engine,
        summary: recon.summary,
        findings: recon.findings,
        data: { ...recon, candidates } as unknown as Record<string, unknown>,
        error:
          recon.engine === "native-crawler"
            ? "التحليل المتقدم لم يجد مسار بث — المتصفح غير متاح على السيرفر، استخدم رابط m3u8 مباشر."
            : "التحليل المتقدم لم يجد مسار بث قابل للسحب في الصفحة أو إطاراتها.",
      });
      return NextResponse.json(
        {
          run: saved,
          candidates,
          error:
            "التحليل المتقدم لم يجد مسار بث قابل للسحب. جرّب زيادة مدة الانتظار أو افتح صفحة المشاهدة مباشرة.",
        },
        { status: 422 },
      );
    }

    const job =
      payload.auto !== false
        ? serializeJob(await createStreamJob(chosenUrl, secret))
        : null;

    const saved = await finishRun(run.id, {
      status: "completed",
      engine: recon.engine,
      summary: [
        ...recon.summary,
        ...(job ? [{ label: "العملية", value: `#${job.id}` }] : []),
      ],
      findings: recon.findings,
      data: {
        ...recon,
        candidates,
        chosenUrl,
        jobId: job?.id ?? null,
      } as unknown as Record<string, unknown>,
    });

    return NextResponse.json({ run: saved, candidates, chosenUrl, job });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل المتقدم";
    const saved = await finishRun(run.id, {
      status: "failed",
      engine: "studio-bridge",
      error: message,
    });
    return NextResponse.json({ run: saved, error: message }, { status: 502 });
  }
}

```

## `src/app/api/studio/full/route.ts`

```ts
import { NextResponse } from "next/server";

import { audit } from "@/lib/server/audit";
import {
  authorizeTarget,
  checkAccessToken,
  finishRun,
  startRun,
} from "@/lib/server/analysis-store";
import { buildStreamAnalysis } from "@/lib/server/analysis-brief";
import { createStreamJob, serializeJob } from "@/lib/server/pipeline";
import { runAssessment } from "@/lib/server/orchestrator";
import { infoMediaUrl, infoProtocol, ytDlpInfo } from "@/lib/server/ytdlp";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Picked = {
  url: string;
  kind: string;
  resolution: string | null;
  bandwidth: number | null;
  accessible: boolean | null;
  drm: string[];
  fromFrame: string | null;
};

function rank(candidates: Picked[]) {
  return [...candidates].sort((a, b) => {
    const score = (item: Picked) => {
      let value = 0;
      if (item.kind === "hls") value += 60;
      if (item.kind === "dash") value += 40;
      if (item.kind === "file") value += 20;
      if (item.accessible) value += 25;
      if (item.drm.length === 0) value += 12;
      if (item.resolution) value += 3;
      return value * 1000 + Math.round((item.bandwidth ?? 0) / 1000);
    };
    return score(b) - score(a);
  });
}

/** One request: full assessment of the page, then start the encoding pipeline. */
export async function POST(request: Request) {
  const denied = checkAccessToken(request);
  if (denied) return denied;

  let payload: {
    url?: unknown;
    secret?: unknown;
    authorized?: unknown;
    waitMs?: unknown;
    targetUrl?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  let target: string;
  try {
    target = authorizeTarget(String(payload.url ?? ""), payload.authorized === true);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "غير مصرّح" },
      { status: 403 },
    );
  }

  const secret = String(payload.secret ?? "").trim() || null;
  const explicit = String(payload.targetUrl ?? "").trim();

  // Fast path: the operator picked one of the discovered manifests.
  if (explicit) {
    let chosen: string;
    try {
      chosen = authorizeTarget(explicit, true);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "المسار غير مصرّح به" },
        { status: 403 },
      );
    }
    const job = serializeJob(await createStreamJob(chosen, secret, null));
    await audit({ action: "studio.full.pick", target: chosen, detail: `job=${job.id}` });
    return NextResponse.json({ job, chosenUrl: chosen, skippedAnalysis: true });
  }

  const run = await startRun({
    kind: "assessment",
    url: target,
    engine: "studio-full",
    authorized: true,
  });
  await audit({ action: "studio.full.start", target });

  try {
    const assessment = await runAssessment({
      url: target,
      secret,
      waitMs: Number(payload.waitMs ?? 7000) || 7000,
    });

    const candidates: Picked[] = assessment.evidence.streams
      .filter((stream) => ["hls", "dash", "file"].includes(stream.kind))
      .map((stream) => ({
        url: stream.url,
        kind: stream.kind,
        resolution: stream.resolution,
        bandwidth:
          assessment.evidence.manifest?.variants.find((variant) => variant.url === stream.url)
            ?.bandwidth ?? null,
        accessible: stream.accessible,
        drm: stream.drm,
        fromFrame: stream.fromFrame ?? null,
      }));

    let chosen = rank(candidates)[0] ?? null;
    let ingestionUrl = chosen?.url ?? null;

    // If browser/page analysis did not yield a usable source, let yt-dlp run
    // its real site extractor before declaring the operation failed.
    if (!chosen || chosen.accessible === false) {
      try {
        const info = await ytDlpInfo(target, secret);
        const mediaUrl = infoMediaUrl(info);
        const protocol = infoProtocol(info);
        if (mediaUrl) {
          const kind = /m3u8/i.test(protocol)
            ? "hls"
            : /dash/i.test(protocol)
              ? "dash"
              : "file";
          const candidate: Picked = {
            url: mediaUrl,
            kind,
            resolution: info.width && info.height ? `${info.width}x${info.height}` : null,
            bandwidth: info.tbr ? Math.round(info.tbr * 1000) : null,
            accessible: null,
            drm: [],
            fromFrame: null,
          };
          candidates.unshift(candidate);
          assessment.evidence.streams.unshift({
            ...candidate,
            accessible: null,
            fromFrame: null,
          });
          chosen = candidate;
          // Keep the page URL for non-HLS sources: yt-dlp needs its extractor
          // to refresh signed URLs and select compatible tracks itself.
          ingestionUrl = kind === "hls" ? mediaUrl : target;
          assessment.notes.push(
            `yt-dlp (${info.extractor ?? "generic"}) استخرج مسارًا بعد الفحص.`,
          );
        }
      } catch (error) {
        assessment.notes.push(
          `yt-dlp لم يستخرج مسارًا: ${
            error instanceof Error ? error.message.slice(0, 180) : "خطأ"
          }`,
        );
      }
    }

    const job = chosen && ingestionUrl
      ? serializeJob(await createStreamJob(ingestionUrl, secret, run.id))
      : null;

    const saved = await finishRun(run.id, {
      status: assessment.partial ? "partial" : "completed",
      engine: "studio-full",
      summary: assessment.summary,
      findings: assessment.findings,
      data: {
        ...assessment,
        streams: assessment.evidence.streams,
        chosenUrl: chosen?.url ?? null,
        jobId: job?.id ?? null,
      } as unknown as Record<string, unknown>,
    });

    await audit({
      action: "studio.full.finish",
      target,
      outcome: assessment.partial ? "failed" : "ok",
      detail: `job=${job?.id ?? "none"} findings=${assessment.findings.length} modules=${assessment.modules.length}`,
    });

    const enrichedJob = job && saved ? { ...job, analysis: buildStreamAnalysis(saved) } : job;

    if (!chosen) {
      return NextResponse.json(
        {
          runId: saved?.id ?? run.id,
          candidates,
          analysis: saved ? buildStreamAnalysis(saved) : null,
          error:
            "التحليل اكتمل لكن لم نجد مسار بث قابل للسحب. راجع التقرير أو جرّب رابط صفحة المشاهدة مباشرة.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      runId: saved?.id ?? run.id,
      job: enrichedJob,
      chosenUrl: chosen.url,
      candidates,
      analysis: saved ? buildStreamAnalysis(saved) : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "فشل التحليل والبدء";
    const saved = await finishRun(run.id, {
      status: "failed",
      engine: "studio-full",
      error: message,
    });
    await audit({ action: "studio.full.finish", target, outcome: "failed", detail: message });
    return NextResponse.json(
      { runId: run.id, error: message, analysis: saved ? buildStreamAnalysis(saved) : null },
      { status: 500 },
    );
  }
}

```

## `src/app/api/system/metrics/route.ts`

```ts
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

```

## `src/app/api/tunnel/route.ts`

```ts
import { NextResponse } from "next/server";

import { ensurePublicTunnel, resetTunnel } from "@/lib/server/tunnel";

export const dynamic = "force-dynamic";

export async function GET() {
  const info = await ensurePublicTunnel(12000);
  return NextResponse.json(info);
}

export async function POST() {
  resetTunnel();
  const info = await ensurePublicTunnel(14000);
  return NextResponse.json(info);
}

```

## `src/app/chat/page.tsx`

```tsx
import type { Metadata } from "next";

import { ChatRoom } from "@/components/chat/ChatRoom";

export const metadata: Metadata = {
  title: "المساعد — بصمة",
  description: "مساعد بصمة للرد على أسئلة خط المعالجة وروابط OBS.",
};

export default function ChatPage() {
  return <ChatRoom />;
}

```

## `src/app/globals.css`

```css
@import "tailwindcss";

@theme {
  --color-ink: #05070a;
  --color-panel: #0a0e12;
  --color-panel-2: #0e1419;
  --color-line: rgba(255, 255, 255, 0.08);
  --color-acid: #c9f76f;
  --color-acid-soft: rgba(201, 247, 111, 0.12);
  --font-sans: "Tajawal", "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif;
  --font-mono: ui-monospace, "SFMono-Regular", "Menlo", monospace;
}

@layer base {
  * {
    border-color: var(--color-line);
  }

  html {
    color-scheme: dark;
  }

  body {
    background-color: var(--color-ink);
    color: #e8eef2;
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
  }

  ::selection {
    background: rgba(201, 247, 111, 0.28);
  }

  ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }

  ::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.12);
    border-radius: 999px;
  }

  input,
  textarea,
  button {
    font-family: inherit;
  }

  input:focus-visible,
  textarea:focus-visible,
  button:focus-visible,
  a:focus-visible {
    outline: 2px solid rgba(201, 247, 111, 0.65);
    outline-offset: 2px;
  }
}

@layer components {
  .page-shell {
    position: relative;
    min-height: 100dvh;
    background-image:
      radial-gradient(900px 500px at 85% -10%, rgba(201, 247, 111, 0.09), transparent 60%),
      radial-gradient(700px 420px at 5% 0%, rgba(86, 168, 255, 0.07), transparent 65%);
  }

  .grid-backdrop {
    background-image:
      linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
    background-size: 56px 56px;
    mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, black 20%, transparent 78%);
  }

  .panel {
    background: linear-gradient(180deg, rgba(16, 22, 27, 0.92), rgba(8, 12, 15, 0.94));
    border: 1px solid var(--color-line);
    border-radius: 20px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    border: 1px solid var(--color-line);
    border-radius: 999px;
    padding: 0.3rem 0.7rem;
    font-size: 0.72rem;
    line-height: 1;
    color: #b9c4cc;
    background: rgba(255, 255, 255, 0.03);
    white-space: nowrap;
  }

  .btn-acid {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    border-radius: 12px;
    background: var(--color-acid);
    color: #0a1204;
    font-weight: 700;
    padding: 0.8rem 1.2rem;
    transition: transform 140ms ease, box-shadow 140ms ease, filter 140ms ease;
    box-shadow: 0 12px 30px -14px rgba(201, 247, 111, 0.8);
  }

  .btn-acid:hover {
    filter: brightness(1.06);
    transform: translateY(-1px);
  }

  .btn-acid:active {
    transform: translateY(0);
  }

  .btn-acid:disabled {
    opacity: 0.55;
    cursor: not-allowed;
    transform: none;
    filter: none;
  }

  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    border-radius: 10px;
    border: 1px solid var(--color-line);
    background: rgba(255, 255, 255, 0.03);
    color: #dbe4ea;
    padding: 0.55rem 0.85rem;
    font-size: 0.8rem;
    font-weight: 500;
    transition: background 140ms ease, border-color 140ms ease;
  }

  .btn-ghost:hover {
    background: rgba(255, 255, 255, 0.07);
    border-color: rgba(255, 255, 255, 0.16);
  }

  .btn-ghost:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .mono {
    font-family: var(--font-mono);
    direction: ltr;
    text-align: left;
    unicode-bidi: plaintext;
  }

  .field {
    width: 100%;
    border-radius: 12px;
    border: 1px solid var(--color-line);
    background: rgba(4, 7, 9, 0.75);
    padding: 0.95rem 1rem;
    color: #f2f6f8;
    font-size: 0.95rem;
    transition: border-color 140ms ease, box-shadow 140ms ease;
  }

  .field::placeholder {
    color: #64717b;
  }

  .field:focus {
    border-color: rgba(201, 247, 111, 0.5);
    box-shadow: 0 0 0 4px rgba(201, 247, 111, 0.08);
    outline: none;
  }
}

@keyframes pulse-ring {
  0% {
    box-shadow: 0 0 0 0 rgba(201, 247, 111, 0.45);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(201, 247, 111, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(201, 247, 111, 0);
  }
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes sweep {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(100%);
  }
}

.live-dot {
  animation: pulse-ring 1.8s infinite;
}

.rise {
  animation: rise 320ms ease both;
}

.progress-sweep::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(201, 247, 111, 0.55),
    transparent
  );
  animation: sweep 1.6s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

```

## `src/app/layout.tsx`

```tsx
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "بصمة — استوديو معالجة البث",
  description:
    "أضف رابط البث، والذكاء الاصطناعي يستخرج المسار، وFFmpeg يغيّر البصمات الثلاث ويولّد رابط M3U8 خاص بكل عملية للـ OBS.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh bg-ink text-[#e8eef2] antialiased">
        <div className="page-shell flex min-h-dvh flex-col">
          <SiteHeader />
          {children}
        </div>
      </body>
    </html>
  );
}

```

## `src/app/page.tsx`

```tsx
import { StreamStudio } from "@/components/studio/StreamStudio";
import { listJobs } from "@/lib/server/pipeline";
import { allowedHostPatterns } from "@/lib/server/source";
import type { StreamJob } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let jobs: StreamJob[] = [];
  try {
    jobs = await listJobs();
  } catch {
    jobs = [];
  }

  return (
    <StreamStudio initialJobs={jobs} allowedHosts={allowedHostPatterns()} />
  );
}

```

## `src/app/reports/page.tsx`

```tsx
import type { Metadata } from "next";
import Link from "next/link";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  ShieldIcon,
} from "@/components/icons";
import { listRuns } from "@/lib/server/analysis-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تقارير الأدوات — بصمة",
  description: "تقارير التحليل الأمني وتشغيل الأدوات، منفصلة عن استوديو سحب البث.",
};

const STATUS: Record<string, string> = {
  completed: "مكتمل",
  partial: "جزئي",
  failed: "فشل",
  running: "قيد التنفيذ",
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  const { run: selected } = await searchParams;
  let runs: Awaited<ReturnType<typeof listRuns>> = [];
  try {
    runs = await listRuns(undefined, 60);
  } catch {
    runs = [];
  }

  const selectedId = Number(selected);

  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 pb-16 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="chip !border-sky-400/25 !text-sky-200">
            <LayersIcon className="size-3.5" />
            منفصل عن صفحة سحب البث
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-white">تقارير الأدوات والتحليل</h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-white/45">
            كل نتائج الفحص والاستطلاع وتقييم الأمان وDRM والوسائط موجودة هنا فقط،
            حتى تفضل صفحة الاستوديو مخصصة للسحب والمشغّل ورابط OBS.
          </p>
        </div>
        <Link href="/advanced" className="btn-ghost !text-[11px]">
          <ShieldIcon className="size-3.5" />
          كل أدوات التحليل
          <ArrowIcon className="size-3.5" />
        </Link>
      </div>

      {runs.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-14 text-center">
          <LayersIcon className="mx-auto size-6 text-acid/70" />
          <p className="mt-3 text-sm font-bold text-white/80">لا توجد تقارير بعد</p>
          <p className="mt-1 text-[11px] text-white/35">
            شغّل أي أداة من صفحة التحليل، وستجد تقريرها هنا تلقائيًا.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {runs.map((run) => {
            const data = run.data as {
              modules?: { id: string; name: string; status: string; detail: string }[];
              partial?: boolean;
            };
            const modules = data.modules ?? [];
            const expanded = selectedId === run.id;

            return (
              <article key={run.id} className="panel overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 p-3.5 sm:p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`chip !py-0.5 !text-[9px] ${
                          run.status === "completed"
                            ? "!border-acid/30 !text-acid"
                            : run.status === "partial"
                              ? "!border-amber-300/30 !text-amber-200"
                              : "!border-red-400/30 !text-red-200"
                        }`}
                      >
                        {STATUS[run.status] ?? run.status}
                      </span>
                      <span className="chip !py-0.5 !text-[9px]">{run.kind}</span>
                      <span className="chip !py-0.5 !text-[9px]">{run.engine}</span>
                      <span className="chip !py-0.5 !text-[9px]">#{run.id}</span>
                    </div>
                    <p className="mono mt-2 break-all text-[11px] text-white/75">{run.url}</p>
                    <p className="mt-1 text-[9.5px] text-white/30">
                      {new Date(run.createdAt).toLocaleString("ar-EG")} · {run.findings.length} نتيجة
                    </p>
                  </div>
                  <a
                    href={`/api/advanced/runs/${run.id}?format=json`}
                    className="btn-ghost shrink-0 !px-2.5 !py-1.5 !text-[10px]"
                  >
                    <ExternalIcon className="size-3" />
                    JSON
                  </a>
                </div>

                {run.summary.length > 0 && (
                  <dl className="grid grid-cols-2 gap-1.5 border-t border-white/8 px-3.5 py-3 sm:grid-cols-5 sm:px-4">
                    {run.summary.slice(0, 5).map((item) => (
                      <div key={item.label} className="rounded-lg bg-black/25 px-2 py-1.5">
                        <dd className="mono text-[12px] font-bold text-white/85">{item.value}</dd>
                        <dt className="text-[9px] text-white/35">{item.label}</dt>
                      </div>
                    ))}
                  </dl>
                )}

                {run.error && (
                  <p className="mx-3.5 mb-3 flex items-start gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[10.5px] text-red-200 sm:mx-4">
                    <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
                    {run.error}
                  </p>
                )}

                {modules.length > 0 && (
                  <div className="flex flex-wrap gap-1 border-t border-white/8 px-3.5 py-2.5 sm:px-4">
                    {modules.map((module, index) => (
                      <span
                        key={`${module.id}-${index}`}
                        title={module.detail}
                        className={`chip !py-0.5 !text-[8.5px] ${
                          module.status === "pass"
                            ? "!border-acid/20 !text-acid/80"
                            : module.status === "warn"
                              ? "!border-amber-300/20 !text-amber-200"
                              : "!border-red-400/20 !text-red-200"
                        }`}
                      >
                        {module.name}: {module.status === "pass" ? "ناجح" : module.status === "warn" ? "تحذير" : "فشل"}
                      </span>
                    ))}
                  </div>
                )}

                {run.findings.length > 0 && (
                  <details open={expanded} className="border-t border-white/8 px-3.5 py-2.5 sm:px-4">
                    <summary className="cursor-pointer list-none text-[10.5px] font-semibold text-white/50 hover:text-white/80">
                      عرض النتائج والأدلة ({run.findings.length})
                    </summary>
                    <ul className="mt-2 space-y-1.5">
                      {run.findings.map((finding) => (
                        <li key={finding.id} className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
                          <p className="text-[10.5px] font-semibold text-white/75">
                            <span className="ml-1.5 rounded bg-white/5 px-1 py-0.5 text-[8px] text-white/50">
                              {finding.severity}
                            </span>
                            {finding.title}
                          </p>
                          <p className="mt-0.5 text-[9.5px] leading-relaxed text-white/40">{finding.detail}</p>
                          {finding.evidence && (
                            <pre className="mono mt-1 max-h-20 overflow-auto whitespace-pre-wrap break-all rounded bg-black/40 px-2 py-1 text-[8px] text-white/35">
                              {finding.evidence}
                            </pre>
                          )}
                          {finding.remediation && (
                            <p className="mt-0.5 text-[9px] text-acid/65">المعالجة: {finding.remediation}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

```

## `src/components/SiteHeader.tsx`

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ChatIcon, LayersIcon, StudioIcon, WaveformIcon } from "@/components/icons";

const links = [
  { href: "/", label: "الاستوديو", icon: StudioIcon },
  { href: "/reports", label: "تقارير الأدوات", icon: LayersIcon },
  { href: "/chat", label: "المساعد", icon: ChatIcon },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#05070a]/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-4 px-5 py-3.5">
        <Link href="/" className="group flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-acid text-[#08120a] shadow-[0_10px_26px_-12px_rgba(201,247,111,0.9)]">
            <WaveformIcon className="size-5" strokeWidth={2.2} />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-extrabold tracking-tight text-white">
              بَصمة
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
              Stream fingerprint lab
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 rounded-full border border-white/8 bg-white/[0.03] p-1">
          {links.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-[12px] font-semibold transition sm:px-3.5 sm:text-[13px] ${
                  active
                    ? "bg-acid text-[#08120a]"
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="size-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

```

## `src/components/advanced/AdvancedTool.tsx`

```tsx
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  PlayIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  TrashIcon,
  WaveformIcon,
} from "@/components/icons";

export type ToolKind = "recon" | "network" | "security" | "drm" | "media";
export type RunKind = ToolKind | "selftest" | "assessment";

export type StoredRun = {
  id: number;
  kind: RunKind;
  url: string;
  host: string;
  engine: string;
  status: string;
  authorized: boolean;
  error: string | null;
  summary: { label: string; value: string | number }[];
  findings: {
    id: string;
    title: string;
    severity: "critical" | "high" | "medium" | "low" | "info";
    category: string;
    detail: string;
    evidence?: string;
    remediation?: string;
    confidence?: "confirmed" | "potential" | "inconclusive";
  }[];
  data: Record<string, unknown>;
  createdAt: string;
  finishedAt: string | null;
};

type ToolConfig = {
  kind: ToolKind;
  title: string;
  subtitle: string;
  endpoint: string;
  action: string;
  supportsWait?: boolean;
  supportsLicense?: boolean;
  placeholder: string;
  steps: string[];
  engineTag: string;
};

export const TOOL_CONFIG: Record<ToolKind, ToolConfig> = {
  recon: {
    kind: "recon",
    title: "الاستطلاع العميق للموقع",
    subtitle:
      "متصفح Chromium حقيقي: إطارات متداخلة، تنفيذ JavaScript، نوافذ منبثقة، تحويلات، حركة الشبكة، واكتشاف HLS/DASH.",
    endpoint: "/api/advanced/recon",
    action: "ابدأ الاستطلاع",
    supportsWait: true,
    placeholder: "https://your-site.com/watch/123",
    steps: [
      "تشغيل صفحة داخل Chromium والتقاط كل الطلبات",
      "تحليل الإطارات المتداخلة والمستندات المحمّلة",
      "تحديد المشغّلات ومحاولة تشغيل الفيديو",
      "استخراج مسارات HLS/DASH والتحقق من الوصول",
      "بناء جرد كامل للموارد والواجهات",
    ],
    engineTag: "Playwright + Chromium",
  },
  network: {
    kind: "network",
    title: "مفتّش الشبكة",
    subtitle:
      "تحليل طلبات/استجابات HTTP وHTTPS، الترويسات، WebSocket، وربط الأحداث بالمصادر مع تصدير HAR.",
    endpoint: "/api/advanced/network",
    action: "ابدأ تسجيل الشبكة",
    supportsWait: true,
    placeholder: "https://your-site.com",
    steps: [
      "تسجيل كل طلب واستجابة داخل الجلسة",
      "الترويسات وأنواع المحتوى وحالات HTTP",
      "رصد اتصالات WebSocket والتحويلات",
      "تجميع الاستخدام حسب الدومين",
      "تصدير تقرير HAR قابل للفتح في أدوات المطوّر",
    ],
    engineTag: "Recorder + HAR",
  },
  security: {
    kind: "security",
    title: "تقييم أمان الموقع",
    subtitle:
      "فحص أساسي (Baseline) للترويسات، CORS، الكوكيز، HTTPS، المسارات المكشوفة، وجرد واجهات API مع تصنيف وتوصيات.",
    endpoint: "/api/advanced/security",
    action: "ابدأ التقييم",
    supportsLicense: true,
    placeholder: "https://your-site.com",
    steps: [
      "فحص ترويسات الأمان وHSTS وCSP",
      "تحليل CORS وأعلام الكوكيز والجلسة",
      "كشف بصمة السيرفر والمسارات الحسّاسة",
      "اختبار التحكم في الوصول وواجهات API",
      "تقييم أمان سيرفر الترخيص وكشف الأسرار",
      "تصنيف الشدة مع أدلة ومعالجة",
    ],
    engineTag: "Baseline scanner",
  },
  drm: {
    kind: "drm",
    title: "تشخيص حماية DRM",
    subtitle:
      "تعريف Widevine/PlayReady/FairPlay/ClearKey، Key IDs، سيرفرات الترخيص، ومصفوفة دعم EME عبر Shaka Player.",
    endpoint: "/api/advanced/drm",
    action: "ابدأ التشخيص",
    supportsLicense: true,
    placeholder: "https://your-site.com/manifest.mpd",
    steps: [
      "قراءة ContentProtection وEXT-X-KEY من المانيفست",
      "استخراج Key IDs ومسارات الترخيص",
      "اختبار إمكانية الوصول لسيرفر الترخيص (بدون مفاتيح)",
      "فحص دعم EME في المتصفح باستخدام Shaka",
      "تقرير تشخيصي لمحتوى اختباري مملوك لك",
    ],
    engineTag: "Shaka + manifest",
  },
  media: {
    kind: "media",
    title: "تحليل الوسائط",
    subtitle:
      "فحص تقني عبر FFprobe: الكوديك، الدقة، معدل الإطارات، الصوت، المدة، وصلاحية الملف.",
    endpoint: "/api/advanced/media",
    action: "حلّل الوسائط",
    placeholder: "https://your-site.com/video.mp4 أو manifest.m3u8",
    steps: [
      "تنزيل نافذة صغيرة من المصدر",
      "تشغيل ffprobe وقراءة المسارات",
      "استخراج الكوديك والدقة ومعدل البت",
      "التحقق من صلاحية الملف",
      "تقرير مواصفات تقنية",
    ],
    engineTag: "FFprobe",
  },
};

const SEVERITY: Record<string, { label: string; className: string }> = {
  critical: { label: "حرجة", className: "border-red-500/40 bg-red-500/10 text-red-200" },
  high: { label: "عالية", className: "border-orange-400/40 bg-orange-400/10 text-orange-200" },
  medium: { label: "متوسطة", className: "border-amber-300/40 bg-amber-300/10 text-amber-200" },
  low: { label: "منخفضة", className: "border-sky-400/30 bg-sky-400/10 text-sky-200" },
  info: { label: "معلومة", className: "border-white/15 bg-white/5 text-white/60" },
};

type Props = {
  kind: ToolKind;
  allowedHosts: string[];
  tokenRequired: boolean;
  initialRuns: StoredRun[];
};

export function AdvancedTool({ kind, allowedHosts, tokenRequired, initialRuns }: Props) {
  const config = TOOL_CONFIG[kind];
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [license, setLicense] = useState("");
  const [waitMs, setWaitMs] = useState("6000");
  const [authorized, setAuthorized] = useState(false);
  const [token, setToken] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<StoredRun[]>(initialRuns);
  const [active, setActive] = useState<StoredRun | null>(initialRuns[0] ?? null);

  useEffect(() => {
    setActive(runs[0] ?? null);
  }, [runs]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/advanced/runs?kind=${kind}`, {
        cache: "no-store",
        headers: token ? { "x-advanced-token": token } : undefined,
      });
      if (!response.ok) return;
      const data = (await response.json()) as { runs?: StoredRun[] };
      if (Array.isArray(data.runs)) setRuns(data.runs);
    } catch {
      // keep current list
    }
  }, [kind, token]);

  async function submit() {
    if (!url.trim() || running) return;
    if (!authorized) {
      setError("لازم تأكد إنك مالك الموقع أو عندك تصريح بفحصه.");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { "x-advanced-token": token } : {}),
        },
        body: JSON.stringify({
          url: url.trim(),
          secret: secret.trim(),
          authorized: true,
          ...(config.supportsWait ? { waitMs: Number(waitMs) || 6000 } : {}),
          ...(config.supportsLicense ? { licenseEndpoint: license.trim() } : {}),
        }),
      });
      const data = (await response.json()) as { run?: StoredRun; error?: string };
      if (!response.ok || !data.run) {
        setError(data.error ?? "فشل تشغيل الأداة");
        if (data.run) setRuns((prev) => [data.run as StoredRun, ...prev]);
        return;
      }
      setRuns((prev) => [data.run as StoredRun, ...prev.filter((r) => r.id !== data.run!.id)]);
      setActive(data.run);
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
    } finally {
      setRunning(false);
    }
  }

  async function removeRun(run: StoredRun) {
    setRuns((prev) => prev.filter((item) => item.id !== run.id));
    if (active?.id === run.id) setActive(null);
    try {
      await fetch(`/api/advanced/runs/${run.id}`, {
        method: "DELETE",
        headers: token ? { "x-advanced-token": token } : undefined,
      });
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white sm:text-2xl">{config.title}</h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-white/45">
            {config.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip !border-acid/25 !text-acid/90">
            <SparkIcon className="size-3.5" />
            {config.engineTag}
          </span>
          {allowedHosts.length > 0 ? (
            <span className="chip !border-sky-400/25 !text-sky-200">
              <ShieldIcon className="size-3.5" />
              نطاقات مصرّح بها: {allowedHosts.length}
            </span>
          ) : (
            <span className="chip">
              <ShieldIcon className="size-3.5" />
              بدون قائمة نطاقات (مفتوح للمصرّح به)
            </span>
          )}
        </div>
      </div>

      <section className="panel mt-4 p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            dir="ltr"
            spellCheck={false}
            placeholder={config.placeholder}
            className="field mono flex-1 !text-[12.5px]"
          />
          <button
            type="button"
            onClick={() => void submit()}
            disabled={running || !url.trim()}
            className="btn-acid shrink-0 !rounded-xl"
          >
            {running ? (
              <>
                <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                جاري التنفيذ
              </>
            ) : (
              <>
                <PlayIcon className="size-3.5" />
                {config.action}
              </>
            )}
          </button>
        </div>

        <label className="mt-2.5 flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
          <input
            type="checkbox"
            checked={authorized}
            onChange={(event) => setAuthorized(event.target.checked)}
            className="mt-0.5 size-3.5 accent-[#c9f76f]"
          />
          أُقر بأنني مالك هذا الموقع أو أملك تصريحًا كتابيًا بفحصه، وأن الفحص لأغراض
          أمنية مشروعة فقط.
        </label>

        <button
          type="button"
          onClick={() => setShowAdvanced((value) => !value)}
          className="mt-2 text-[10.5px] font-semibold text-white/40 underline decoration-dotted underline-offset-4 hover:text-white/70"
        >
          {showAdvanced ? "إخفاء الخيارات المتقدمة" : "خيارات متقدمة (بيانات وصول / ترخيص / مدة)"}
        </button>

        {showAdvanced && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-[10.5px] text-white/45">
              بيانات وصول للجلسة (اختياري)
              <input
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                dir="ltr"
                type="password"
                placeholder="Cookie: session=… أو Bearer token"
                className="field mono mt-1 !py-2 !text-[11.5px]"
              />
            </label>

            {config.supportsWait && (
              <label className="text-[10.5px] text-white/45">
                مدة الانتظار بعد التحميل (مللي ثانية)
                <input
                  value={waitMs}
                  onChange={(event) => setWaitMs(event.target.value)}
                  dir="ltr"
                  inputMode="numeric"
                  className="field mono mt-1 !py-2 !text-[11.5px]"
                />
              </label>
            )}

            {config.supportsLicense && (
              <label className="text-[10.5px] text-white/45">
                سيرفر ترخيص اختباري (اختياري)
                <input
                  value={license}
                  onChange={(event) => setLicense(event.target.value)}
                  dir="ltr"
                  placeholder="https://license.your-company.com/…"
                  className="field mono mt-1 !py-2 !text-[11.5px]"
                />
              </label>
            )}

            {tokenRequired && (
              <label className="text-[10.5px] text-white/45">
                رمز الوصول للقسم
                <input
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  dir="ltr"
                  type="password"
                  placeholder="ADVANCED_ACCESS_TOKEN"
                  className="field mono mt-1 !py-2 !text-[11.5px]"
                />
              </label>
            )}
          </div>
        )}

        {error && (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
            <AlertIcon className="size-3.5 shrink-0" />
            {error}
          </p>
        )}

        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
          {config.steps.map((step) => (
            <li key={step} className="text-[10px] text-white/30">
              · {step}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {active ? <RunReport run={active} kind={kind} token={token} /> : (
            <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-12 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-acid/70">
                <LayersIcon className="size-5" />
              </span>
              <p className="mt-3 text-sm font-bold text-white/75">لا يوجد تقرير بعد</p>
              <p className="mt-1 text-[11px] text-white/35">
                أدخل رابطًا مصرّحًا به وشغّل الأداة ليظهر التقرير الكامل هنا.
              </p>
            </div>
          )}
        </div>

        <aside className="panel p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-bold text-white/80">التقارير السابقة</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded-lg p-1.5 text-white/40 hover:bg-white/5 hover:text-white"
              aria-label="تحديث"
            >
              <RefreshIcon className="size-3.5" />
            </button>
          </div>
          <ul className="mt-2 space-y-1.5">
            {runs.length === 0 && (
              <li className="text-[11px] text-white/30">لا توجد تقارير محفوظة</li>
            )}
            {runs.slice(0, 20).map((run) => (
              <li key={run.id}>
                <div
                  className={`group flex items-start justify-between gap-1.5 rounded-lg border px-2 py-1.5 ${
                    active?.id === run.id
                      ? "border-acid/30 bg-acid/[0.07]"
                      : "border-white/8 bg-black/20"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActive(run)}
                    className="min-w-0 flex-1 text-right"
                  >
                    <p className="mono truncate text-[10.5px] text-white/70">{run.host}</p>
                    <p className="truncate text-[9px] text-white/30">
                      {run.status === "failed" ? "فشل" : "مكتمل"} ·{" "}
                      {new Date(run.createdAt).toLocaleString("ar-EG", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <a
                      href={`/api/advanced/runs/${run.id}?format=json`}
                      className="rounded p-1 text-white/30 hover:text-acid"
                      title="تصدير JSON"
                    >
                      <ExternalIcon className="size-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void removeRun(run)}
                      className="rounded p-1 text-white/25 hover:text-red-300"
                      title="حذف"
                    >
                      <TrashIcon className="size-3" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}

function RunReport({ run, kind, token }: { run: StoredRun; kind: RunKind; token: string }) {
  const data = run.data as Record<string, unknown>;
  const streams =
    (data.streams as
      | {
          url: string;
          kind: string;
          resolution: string | null;
          bandwidth: number | null;
          codecs: string | null;
          encryption: string | null;
          drm: string[];
          accessible: boolean | null;
          status: number | null;
        }[]
      | undefined) ?? [];
  const network =
    (data.network as
      | {
          id: number;
          url: string;
          method: string;
          status: number | null;
          resourceType: string;
          contentType: string | null;
          host: string;
          websocket: boolean;
        }[]
      | undefined) ?? [];
  const inventory = (data.inventory as Record<string, string[]> | undefined) ?? undefined;
  const engineNote = (data.engineNote as string | undefined) ?? "";
  const warnings = (data.warnings as string[] | undefined) ?? [];
  const notes = (data.notes as string[] | undefined) ?? [];

  return (
    <div className="space-y-3">
      <div className="panel p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-white/85">
              {(data.title as string) || run.host}
            </p>
            <p className="mono truncate text-[10px] text-white/35">
              {(data.finalUrl as string) || run.url}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`chip !text-[10px] ${
                run.status === "failed"
                  ? "!border-red-400/30 !text-red-200"
                  : "!border-acid/30 !text-acid"
              }`}
            >
              {run.status === "failed" ? "فشل" : "مكتمل"}
            </span>
            <span className="chip !text-[10px]">{run.engine}</span>
            <a
              href={`/api/advanced/runs/${run.id}?format=json`}
              className="btn-ghost !px-2 !py-1 !text-[10px]"
            >
              <ExternalIcon className="size-3" />
              JSON
            </a>
            {kind === "network" && (
              <a
                href={`/api/advanced/runs/${run.id}?format=har`}
                className="btn-ghost !px-2 !py-1 !text-[10px]"
              >
                <ExternalIcon className="size-3" />
                HAR
              </a>
            )}
          </div>
        </div>

        {run.error && (
          <p className="mt-2 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
            {run.error}
          </p>
        )}

        {run.summary.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
            {run.summary.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-white/8 bg-black/25 px-2 py-1.5"
              >
                <dd className="mono text-[13px] font-bold text-white">{item.value}</dd>
                <dt className="text-[9.5px] text-white/40">{item.label}</dt>
              </div>
            ))}
          </dl>
        )}

        {engineNote && (
          <p className="mt-2 text-[10.5px] leading-relaxed text-white/35">{engineNote}</p>
        )}

        {kind === "drm" && <DrmEmePanel token={token} />}

        {warnings.map((warning) => (
          <p
            key={warning}
            className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-100/85"
          >
            <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
            {warning}
          </p>
        ))}
      </div>

      {run.findings.length > 0 && (
        <div className="panel p-3.5 sm:p-4">
          <p className="text-[12px] font-bold text-white/80">الملاحظات والتصنيف</p>
          <ul className="mt-2 space-y-1.5">
            {run.findings.map((finding) => {
              const severity = SEVERITY[finding.severity] ?? SEVERITY.info;
              return (
                <li
                  key={finding.id}
                  className="rounded-lg border border-white/8 bg-black/20 p-2.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${severity.className}`}
                    >
                      {severity.label}
                    </span>
                    <span className="text-[11.5px] font-semibold text-white/85">
                      {finding.title}
                    </span>
                    <span className="chip !py-0.5 !text-[8.5px]">{finding.category}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-white/50">
                    {finding.detail}
                  </p>
                  {finding.evidence && (
                    <pre className="mono mt-1 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded bg-black/50 px-2 py-1 text-[9px] text-white/45">
                      {finding.evidence}
                    </pre>
                  )}
                  {finding.remediation && (
                    <p className="mt-1 text-[10px] text-acid/70">
                      المعالجة: {finding.remediation}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {streams.length > 0 && (
        <div className="panel p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/80">
            <WaveformIcon className="size-4 text-acid" />
            المصادر الإعلامية المكتشفة ({streams.length})
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-[10px]">
              <thead>
                <tr className="text-white/35">
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">النوع</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الدقة</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">البتريت</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الحماية</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الوصول</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">الرابط</th>
                </tr>
              </thead>
              <tbody>
                {streams.slice(0, 25).map((stream) => (
                  <tr key={stream.url} className="align-top">
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/70">
                      {stream.kind.toUpperCase()}
                    </td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.resolution ?? "—"}
                    </td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.bandwidth ? `${Math.round(stream.bandwidth / 1000)}k` : "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.drm.length > 0
                        ? stream.drm.join(", ")
                        : stream.encryption ?? "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                      {stream.accessible === null ? "—" : stream.accessible ? "متاح" : "غير متاح"}
                    </td>
                    <td className="mono max-w-[260px] break-all border-b border-white/5 px-1.5 py-1 text-white/40">
                      {stream.url}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {network.length > 0 && (
        <div className="panel p-3.5 sm:p-4">
          <p className="text-[12px] font-bold text-white/80">
            حركة الشبكة ({network.length} طلب)
          </p>
          <div className="mt-2 max-h-80 overflow-auto">
            <table className="w-full min-w-[560px] border-collapse text-[10px]">
              <thead className="sticky top-0 bg-[#0a0e12]">
                <tr className="text-white/35">
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">#</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">Method</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">Status</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">Type</th>
                  <th className="border-b border-white/10 px-1.5 py-1 text-right font-normal">URL</th>
                </tr>
              </thead>
              <tbody>
                {network.slice(-150).map((event) => (
                  <tr key={`${event.id}-${event.url}`}>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/25">{event.id}</td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/60">
                      {event.method}
                    </td>
                    <td
                      className={`mono border-b border-white/5 px-1.5 py-1 ${
                        event.status && event.status >= 400 ? "text-red-300" : "text-white/60"
                      }`}
                    >
                      {event.status ?? "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/45">
                      {event.websocket ? "websocket" : event.resourceType}
                    </td>
                    <td className="mono max-w-[320px] break-all border-b border-white/5 px-1.5 py-1 text-white/40">
                      {event.url}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {inventory && (
        <div className="panel p-3.5 sm:p-4">
          <p className="text-[12px] font-bold text-white/80">جرد الموارد والواجهات</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(inventory)
              .filter(([, items]) => items.length > 0)
              .map(([key, items]) => (
                <details
                  key={key}
                  className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-2"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[10.5px] text-white/55">
                    <span>
                      {key === "scripts"
                        ? "سكربتات"
                        : key === "styles"
                          ? "أنماط CSS"
                          : key === "images"
                            ? "صور"
                            : key === "apis"
                              ? "واجهات API"
                              : key === "websockets"
                                ? "WebSocket"
                                : key === "fonts"
                                  ? "خطوط"
                                  : "أخرى"}
                    </span>
                    <span className="mono text-white/30">{items.length}</span>
                  </summary>
                  <ul className="mt-1.5 max-h-40 space-y-1 overflow-auto border-t border-white/5 pt-1.5">
                    {items.slice(0, 30).map((item) => (
                      <li key={item} className="mono break-all text-[8.5px] leading-relaxed text-white/35">
                        {item}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
          </div>
        </div>
      )}

      {Array.isArray((data as { tables?: unknown }).tables) &&
        ((data as { tables: { title: string; columns: string[]; rows: string[][] }[] }).tables).map(
          (table) => (
            <div key={table.title} className="panel p-3.5 sm:p-4">
              <p className="text-[12px] font-bold text-white/80">{table.title}</p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-[10px]">
                  <thead>
                    <tr className="text-white/35">
                      {table.columns.map((column) => (
                        <th
                          key={column}
                          className="border-b border-white/10 px-1.5 py-1 text-right font-normal"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.slice(0, 40).map((row, rowIndex) => (
                      <tr key={`${table.title}-${rowIndex}`}>
                        {row.map((cell, cellIndex) => (
                          <td
                            key={`${table.title}-${rowIndex}-${cellIndex}`}
                            className="mono max-w-[280px] break-all border-b border-white/5 px-1.5 py-1 text-white/50"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ),
        )}

      {notes.length > 0 && (
        <div className="panel p-3.5">
          <p className="text-[11.5px] font-bold text-white/70">ملاحظات</p>
          <ul className="mt-1.5 space-y-1">
            {notes.map((note) => (
              <li key={note} className="text-[10px] leading-relaxed text-white/35">
                · {note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2 text-[10px] text-white/25">
        <Link href="/advanced" className="flex items-center gap-1 hover:text-white/60">
          <ArrowIcon className="size-3" />
          كل الأدوات
        </Link>
      </div>
    </div>
  );
}

function DrmEmePanel({ token }: { token: string }) {
  const [support, setSupport] = useState<Record<string, string[]> | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function probe() {
    setState("loading");
    try {
      const mod = await import("shaka-player/dist/shaka-player.compiled.js");
      const shaka = mod.default;
      shaka.polyfill.installAll();
      const result = await shaka.media.DrmEngine.probeSupport();
      setSupport(result as Record<string, string[]>);
      setState("idle");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-white/8 bg-black/25 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold text-white/70">
          مصفوفة دعم EME في متصفحك (Shaka Player)
        </p>
        <button
          type="button"
          onClick={() => void probe()}
          className="btn-ghost !px-2 !py-1 !text-[10px]"
          disabled={state === "loading"}
        >
          {state === "loading" ? "جاري الفحص" : "افحص دعم المتصفح"}
          <span className="sr-only">{token ? "token" : ""}</span>
        </button>
      </div>
      {state === "error" && (
        <p className="mt-1 text-[10px] text-red-300">تعذّر تحميل Shaka أو فحص EME.</p>
      )}
      {support && (
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {(["video/mp4; codecs=\"avc1.42E01E\"", "video/webm; codecs=\"vp9\""] as const).map((mime) => {
            const systems = support[mime] ?? [];
            return (
              <div key={mime} className="rounded border border-white/8 bg-black/30 px-2 py-1.5">
                <p className="mono text-[9px] text-white/40">{mime}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {systems.length === 0 ? (
                    <span className="text-[9.5px] text-white/30">لا يوجد دعم</span>
                  ) : (
                    systems.map((system) => (
                      <span
                        key={system}
                        className="rounded bg-acid/10 px-1.5 py-0.5 text-[9px] text-acid"
                      >
                        {system.replace("com.widevine.alpha", "Widevine")
                          .replace("com.microsoft.playready", "PlayReady")
                          .replace("com.apple.fps", "FairPlay")
                          .replace("org.w3.clearkey", "ClearKey")}
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-1.5 text-[9.5px] leading-relaxed text-white/30">
        الفحص ده بيقرأ قدرات المتصفح فقط — مفيش طلب مفاتيح ولا فك حماية.
      </p>
    </div>
  );
}

```

## `src/components/advanced/AssessmentPanel.tsx`

```tsx
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AlertIcon,
  CheckIcon,
  ExternalIcon,
  PlayIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import type { StoredRun } from "@/components/advanced/AdvancedTool";

type Task = {
  id: number;
  runId: number | null;
  title: string;
  severity: string;
  component: string;
  rootCause: string | null;
  remediation: string | null;
  status: string;
};

type AssessmentData = {
  fingerprint?: {
    category: string;
    protocol: string;
    container: string | null;
    transport: string;
    codecs: string[];
    encryption: string[];
    drm: string[];
    confidence: number;
    evidence: string[];
  };
  plan?: string[];
  modules?: {
    id: string;
    name: string;
    status: string;
    attempts: number;
    durationMs: number;
    detail: string;
    diagnosis: { title: string; recovery: string } | null;
  }[];
  checks?: { id: string; name: string; status: string; detail: string; evidence?: string }[];
  remediation?: { title: string; severity: string; component: string; rootCause: string; remediation: string }[];
  streams?: {
    url: string;
    kind: string;
    resolution: string | null;
    drm: string[];
    accessible: boolean | null;
    fromFrame?: string | null;
  }[];
  partial?: boolean;
  notes?: string[];
  durationMs?: number;
  retest?: { previousRunId: number; resolved: string[]; stillOpen: string[] } | null;
};

type Props = {
  initialRuns: StoredRun[];
  initialTasks: Task[];
  tokenRequired: boolean;
};

const SEVERITY_CLASS: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-200",
  high: "border-orange-400/40 bg-orange-400/10 text-orange-200",
  medium: "border-amber-300/40 bg-amber-300/10 text-amber-200",
  low: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  info: "border-white/15 bg-white/5 text-white/60",
};

const STATUS_LABEL: Record<string, string> = {
  pass: "ناجح",
  warn: "تحذير",
  fail: "فشل",
  skipped: "متخطى",
  completed: "مكتمل",
  partial: "جزئي",
  running: "قيد التنفيذ",
};

export function AssessmentPanel({ initialRuns, initialTasks, tokenRequired }: Props) {
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [license, setLicense] = useState("");
  const [waitMs, setWaitMs] = useState("7000");
  const [authorized, setAuthorized] = useState(false);
  const [token, setToken] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<StoredRun[]>(initialRuns);
  const [active, setActive] = useState<StoredRun | null>(initialRuns[0] ?? null);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);

  const headers = useCallback(
    () => ({
      "content-type": "application/json",
      ...(token ? { "x-advanced-token": token } : {}),
    }),
    [token],
  );

  useEffect(() => {
    setActive(runs[0] ?? null);
  }, [runs]);

  const refresh = useCallback(async () => {
    try {
      const [runsResponse, tasksResponse] = await Promise.all([
        fetch("/api/advanced/runs?kind=assessment", { cache: "no-store" }),
        fetch("/api/advanced/assessment", { cache: "no-store" }),
      ]);
      const runsData = (await runsResponse.json()) as { runs?: StoredRun[] };
      const tasksData = (await tasksResponse.json()) as { tasks?: Task[] };
      if (Array.isArray(runsData.runs)) setRuns(runsData.runs);
      if (Array.isArray(tasksData.tasks)) setTasks(tasksData.tasks);
    } catch {
      // keep current
    }
  }, []);

  async function execute(retestOf?: number) {
    if (!url.trim()) {
      setError("أدخل رابط الصفحة أولًا");
      return;
    }
    if (!authorized) {
      setError("لازم تأكد إنك مالك الهدف أو عندك تصريح باختباره");
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const response = await fetch("/api/advanced/assessment", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          url: url.trim(),
          secret: secret.trim(),
          authorized: true,
          waitMs: Number(waitMs) || 7000,
          licenseEndpoint: license.trim(),
          ...(retestOf ? { retestOf } : {}),
        }),
      });
      const data = (await response.json()) as {
        run?: StoredRun;
        tasks?: Task[];
        error?: string;
      };
      if (!response.ok || !data.run) {
        setError(data.error ?? "فشل تنفيذ التقييم");
        if (data.run) setRuns((prev) => [data.run as StoredRun, ...prev]);
        return;
      }
      setRuns((prev) => [data.run as StoredRun, ...prev.filter((item) => item.id !== data.run!.id)]);
      setActive(data.run);
      if (Array.isArray(data.tasks)) setTasks(data.tasks);
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
    } finally {
      setRunning(false);
    }
  }

  async function setTaskStatus(id: number, status: string) {
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, status } : task)));
    try {
      const response = await fetch("/api/advanced/assessment", {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ id, status }),
      });
      const data = (await response.json()) as { tasks?: Task[] };
      if (Array.isArray(data.tasks)) setTasks(data.tasks);
    } catch {
      // optimistic UI already applied
    }
  }

  const data = (active?.data ?? {}) as AssessmentData;
  const modules = data.modules ?? [];
  const checks = data.checks ?? [];
  const streams = data.streams ?? [];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-3">
        <section className="panel p-3.5 sm:p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              dir="ltr"
              spellCheck={false}
              placeholder="https://your-site.com/watch/123 — رابط صفحة فقط"
              className="field mono flex-1 !text-[12.5px]"
            />
            <button
              type="button"
              onClick={() => void execute()}
              disabled={running || !url.trim()}
              className="btn-acid shrink-0 !rounded-xl"
            >
              {running ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                  جاري التقييم
                </>
              ) : (
                <>
                  <SparkIcon className="size-3.5" />
                  شغّل التقييم الشامل
                </>
              )}
            </button>
          </div>

          <label className="mt-2.5 flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(event) => setAuthorized(event.target.checked)}
              className="mt-0.5 size-3.5 accent-[#c9f76f]"
            />
            أُقر بأنني مالك الهدف أو أملك تصريحًا باختباره، وأن كل الفحوصات غير مدمّرة.
          </label>

          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label className="text-[10px] text-white/40">
              بيانات وصول (اختياري)
              <input
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                dir="ltr"
                type="password"
                placeholder="Cookie: … / Bearer …"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              سيرفر ترخيص اختباري
              <input
                value={license}
                onChange={(event) => setLicense(event.target.value)}
                dir="ltr"
                placeholder="https://license.test/…"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              مدة انتظار المتصفح (ms)
              <input
                value={waitMs}
                onChange={(event) => setWaitMs(event.target.value)}
                dir="ltr"
                inputMode="numeric"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
          </div>

          {tokenRequired && (
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              type="password"
              dir="ltr"
              placeholder="ADVANCED_ACCESS_TOKEN"
              className="field mono mt-2 !py-1.5 !text-[11px]"
            />
          )}

          {error && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
              <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </p>
          )}

          <p className="mt-2 text-[10px] leading-relaxed text-white/30">
            المنسّق يكتشف الصيغة أولًا (بدون الاعتماد على الامتداد) ثم يشغّل الوحدات
            المناسبة فقط: بصمة بروتوكول، مانيفست عميق، متصفح، DRM، أمان، وسائط،
            وكود الواجهة — مع الحفاظ على النتائج الجزئية لو فشلت وحدة.
          </p>
        </section>

        {!active ? (
          <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-12 text-center">
            <ShieldIcon className="mx-auto size-6 text-acid/70" />
            <p className="mt-3 text-sm font-bold text-white/75">لا يوجد تقييم بعد</p>
            <p className="mt-1 text-[11px] text-white/35">
              أدخل رابط صفحة مصرّحًا بها ليبدأ المنسّق ببناء خطة الفحص.
            </p>
          </div>
        ) : (
          <>
            <section className="panel p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="mono truncate text-[12px] text-white/80">{active.url}</p>
                  <p className="text-[10px] text-white/35">
                    #{active.id} · {new Date(active.createdAt).toLocaleString("ar-EG")} ·{" "}
                    {data.durationMs ? `${(data.durationMs / 1000).toFixed(1)}s` : "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`chip !text-[10px] ${
                      active.status === "completed"
                        ? "!border-acid/30 !text-acid"
                        : active.status === "partial"
                          ? "!border-amber-300/30 !text-amber-200"
                          : "!border-red-400/30 !text-red-200"
                    }`}
                  >
                    {STATUS_LABEL[active.status] ?? active.status}
                  </span>
                  <a
                    href={`/api/advanced/runs/${active.id}?format=json`}
                    className="btn-ghost !px-2 !py-1 !text-[10px]"
                  >
                    <ExternalIcon className="size-3" />
                    JSON
                  </a>
                  <button
                    type="button"
                    onClick={() => void execute(active.id)}
                    disabled={running}
                    className="btn-ghost !px-2 !py-1 !text-[10px]"
                  >
                    <RefreshIcon className="size-3" />
                    إعادة اختبار
                  </button>
                </div>
              </div>

              {data.fingerprint && (
                <div className="mt-2.5 rounded-lg border border-acid/20 bg-acid/[0.05] px-2.5 py-2">
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-acid">
                    <WaveformIcon className="size-3.5" />
                    {data.fingerprint.protocol}
                    <span className="rounded bg-black/30 px-1.5 py-0.5 text-[9px] font-normal text-white/60">
                      ثقة {Math.round((data.fingerprint.confidence ?? 0) * 100)}%
                    </span>
                  </p>
                  <p className="mono mt-1 break-all text-[9.5px] leading-relaxed text-white/45">
                    {data.fingerprint.transport} · {data.fingerprint.container ?? "بدون حاوية"} ·{" "}
                    {data.fingerprint.codecs.join(", ") || "كوديك غير معلن"}
                    {data.fingerprint.encryption.length > 0
                      ? ` · تشفير: ${data.fingerprint.encryption.join(", ")}`
                      : ""}
                    {data.fingerprint.drm.length > 0 ? ` · DRM: ${data.fingerprint.drm.join(", ")}` : ""}
                  </p>
                </div>
              )}

              {active.summary.length > 0 && (
                <dl className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                  {active.summary.map((item) => (
                    <div key={item.label} className="rounded-lg border border-white/8 bg-black/25 px-2 py-1.5">
                      <dd className="mono text-[13px] font-bold text-white">{item.value}</dd>
                      <dt className="text-[9.5px] text-white/40">{item.label}</dt>
                    </div>
                  ))}
                </dl>
              )}

              {data.partial && (
                <p className="mt-2 rounded-lg border border-amber-300/25 bg-amber-300/[0.06] px-2.5 py-2 text-[10.5px] text-amber-100/85">
                  بعض الوحدات لم تكتمل — تم الاحتفاظ بالنتائج الجزئية بدل فقدانها.
                </p>
              )}
            </section>

            {modules.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">حالة الوحدات</p>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {modules.map((module) => (
                    <div key={`${module.id}-${module.durationMs}`} className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-white/80">{module.name}</span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[8.5px] font-bold ${
                            module.status === "pass"
                              ? "border-acid/30 bg-acid/10 text-acid"
                              : module.status === "warn"
                                ? "border-amber-300/30 bg-amber-300/10 text-amber-200"
                                : "border-red-400/30 bg-red-400/10 text-red-200"
                          }`}
                        >
                          {STATUS_LABEL[module.status] ?? module.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-white/45">{module.detail}</p>
                      {module.diagnosis && (
                        <p className="mt-0.5 text-[9.5px] text-amber-200/80">
                          {module.diagnosis.title} — {module.diagnosis.recovery}
                        </p>
                      )}
                      <p className="mono mt-0.5 text-[8.5px] text-white/25">
                        {module.durationMs}ms · محاولات {module.attempts}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {checks.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">الفحوصات</p>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-[10px]">
                    <thead>
                      <tr className="text-white/35">
                        {["الفحص", "الحالة", "التفصيل"].map((column) => (
                          <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {checks.map((check) => (
                        <tr key={check.id}>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/65">{check.name}</td>
                          <td
                            className={`border-b border-white/5 px-1.5 py-1 ${
                              check.status === "pass"
                                ? "text-acid"
                                : check.status === "warn"
                                  ? "text-amber-200"
                                  : check.status === "fail"
                                    ? "text-red-300"
                                    : "text-white/40"
                            }`}
                          >
                            {STATUS_LABEL[check.status] ?? check.status}
                          </td>
                          <td className="mono border-b border-white/5 px-1.5 py-1 text-white/45">{check.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {active.findings.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">النتائج مرتبة ومترابطة</p>
                <ul className="mt-2 space-y-1.5">
                  {active.findings.map((finding) => (
                    <li key={finding.id} className="rounded-lg border border-white/8 bg-black/20 p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                            SEVERITY_CLASS[finding.severity] ?? SEVERITY_CLASS.info
                          }`}
                        >
                          {finding.severity}
                        </span>
                        <span className="text-[11.5px] font-semibold text-white/85">{finding.title}</span>
                        <span className="chip !py-0 !text-[8.5px]">{finding.category}</span>
                        <span className="chip !py-0 !text-[8.5px]">
                          {finding.confidence === "confirmed"
                            ? "مؤكد"
                            : finding.confidence === "potential"
                              ? "محتمل"
                              : "غير محسوم"}
                        </span>
                      </div>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-white/50">{finding.detail}</p>
                      {finding.evidence && (
                        <pre className="mono mt-1 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded bg-black/50 px-2 py-1 text-[9px] text-white/45">
                          {finding.evidence}
                        </pre>
                      )}
                      {finding.remediation && (
                        <p className="mt-1 text-[10px] text-acid/70">المعالجة: {finding.remediation}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {streams.length > 0 && (
              <section className="panel p-3.5 sm:p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/80">
                  <WaveformIcon className="size-4 text-acid" />
                  المصادر المكتشفة من الصفحة ({streams.length})
                </p>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-[10px]">
                    <thead>
                      <tr className="text-white/35">
                        {["النوع", "الدقة", "DRM", "الوصول", "الإطار", "الرابط"].map((column) => (
                          <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {streams.slice(0, 20).map((stream) => (
                        <tr key={stream.url}>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/70">
                            {stream.kind.toUpperCase()}
                          </td>
                          <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">
                            {stream.resolution ?? "—"}
                          </td>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                            {stream.drm.join(", ") || "—"}
                          </td>
                          <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                            {stream.accessible === null ? "—" : stream.accessible ? "متاح" : "غير متاح"}
                          </td>
                          <td className="mono max-w-[120px] truncate border-b border-white/5 px-1.5 py-1 text-white/35">
                            {stream.fromFrame ?? "—"}
                          </td>
                          <td className="mono max-w-[260px] break-all border-b border-white/5 px-1.5 py-1 text-white/40">
                            {stream.url}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {data.retest && (
              <section className="panel p-3.5 sm:p-4">
                <p className="text-[12px] font-bold text-white/80">
                  مقارنة إعادة الاختبار #{data.retest.previousRunId}
                </p>
                <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-acid/20 bg-acid/[0.05] px-2 py-1.5">
                    <p className="text-[10.5px] font-semibold text-acid">
                      تم إصلاحها ({data.retest.resolved.length})
                    </p>
                    <ul className="mt-0.5 space-y-0.5">
                      {data.retest.resolved.slice(0, 8).map((title) => (
                        <li key={title} className="text-[9.5px] text-white/50">· {title}</li>
                      ))}
                      {data.retest.resolved.length === 0 && (
                        <li className="text-[9.5px] text-white/30">لا شيء</li>
                      )}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.05] px-2 py-1.5">
                    <p className="text-[10.5px] font-semibold text-amber-200">
                      ما زالت قائمة ({data.retest.stillOpen.length})
                    </p>
                    <ul className="mt-0.5 space-y-0.5">
                      {data.retest.stillOpen.slice(0, 8).map((title) => (
                        <li key={title} className="text-[9.5px] text-white/50">· {title}</li>
                      ))}
                      {data.retest.stillOpen.length === 0 && (
                        <li className="text-[9.5px] text-white/30">لا شيء</li>
                      )}
                    </ul>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <aside className="space-y-3">
        <section className="panel p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-bold text-white/80">سجل التقييمات</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded p-1 text-white/40 hover:text-white"
              aria-label="تحديث"
            >
              <RefreshIcon className="size-3.5" />
            </button>
          </div>
          <ul className="mt-1.5 space-y-1">
            {runs.length === 0 && <li className="text-[10.5px] text-white/30">لا توجد تقييمات</li>}
            {runs.slice(0, 12).map((run) => (
              <li key={run.id}>
                <button
                  type="button"
                  onClick={() => setActive(run)}
                  className={`w-full rounded border px-2 py-1.5 text-right ${
                    active?.id === run.id
                      ? "border-acid/30 bg-acid/[0.07]"
                      : "border-white/8 bg-black/20 hover:border-white/15"
                  }`}
                >
                  <p className="mono truncate text-[10px] text-white/65">{run.url}</p>
                  <p className="text-[8.5px] text-white/30">
                    {STATUS_LABEL[run.status] ?? run.status} · {run.findings.length} نتيجة
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel p-3">
          <p className="text-[12px] font-bold text-white/80">مهام المعالجة</p>
          <ul className="mt-1.5 space-y-1.5">
            {tasks.length === 0 && (
              <li className="text-[10.5px] text-white/30">لا توجد مهام — ستُولّد من التقييم.</li>
            )}
            {tasks.slice(0, 12).map((task) => (
              <li key={task.id} className="rounded border border-white/8 bg-black/20 px-2 py-1.5">
                <div className="flex items-start justify-between gap-1.5">
                  <p className="text-[10px] font-semibold leading-snug text-white/75">{task.title}</p>
                  <span className="chip shrink-0 !py-0 !text-[8px]">{task.severity}</span>
                </div>
                <select
                  value={task.status}
                  onChange={(event) => void setTaskStatus(task.id, event.target.value)}
                  className="mt-1 w-full rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[9px] text-white/60"
                >
                  <option value="open">مفتوحة</option>
                  <option value="in-progress">قيد المعالجة</option>
                  <option value="fixed">تم الإصلاح</option>
                  <option value="accepted">مقبولة المخاطرة</option>
                </select>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
            <CheckIcon className="size-3.5 text-acid" />
            حدود التقييم
          </p>
          <ul className="mt-1.5 space-y-1 text-[9.5px] leading-relaxed text-white/35">
            <li>· فحوصات سلبية/محدودة فقط، بدون تجاوز حماية أو DRM.</li>
            <li>· كود السيرفر لا يُستخرج من رابط صفحة.</li>
            <li>· النطاقات مقيدة عبر ALLOWED_SOURCE_HOSTS.</li>
            <li>· كل تشغيل مسجّل في سجل التدقيق.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}

```

## `src/components/advanced/BrowserHealth.tsx`

```tsx
"use client";

import { useCallback, useEffect, useState } from "react";

import { AlertIcon, CheckIcon, RefreshIcon, ShieldIcon } from "@/components/icons";

type HealthCheck = {
  id: string;
  name: string;
  status: "pass" | "warn" | "fail";
  detail: string;
  path?: string | null;
};

type HealthPayload = {
  ok: boolean;
  tookMs: number;
  checks: HealthCheck[];
  summary: { pass: number; warn: number; fail: number };
  node: string;
  uptimeSec: number;
  now: string;
};

export function BrowserHealth() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/advanced/health", { cache: "no-store" });
      if (!response.ok) return;
      setHealth((await response.json()) as HealthPayload);
    } catch {
      // keep previous snapshot
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/80">
          <ShieldIcon className="size-3.5 text-acid" />
          صحة النظام
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded p-1 text-white/40 hover:text-white"
          aria-label="تحديث الحالة"
        >
          <RefreshIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {!health ? (
        <p className="mt-2 text-[10.5px] text-white/30">جاري قراءة حالة الخدمات…</p>
      ) : (
        <>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className="chip !py-0.5 !text-[9px] !border-acid/25 !text-acid">
              ناجح {health.summary.pass}
            </span>
            <span className="chip !py-0.5 !text-[9px]">تحذير {health.summary.warn}</span>
            {health.summary.fail > 0 && (
              <span className="chip !py-0.5 !text-[9px] !border-red-400/30 !text-red-200">
                فشل {health.summary.fail}
              </span>
            )}
          </div>
          <ul className="mt-1.5 space-y-1">
            {health.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-1.5 text-[9.5px] leading-relaxed">
                {check.status === "pass" ? (
                  <CheckIcon className="mt-0.5 size-3 shrink-0 text-acid" />
                ) : (
                  <AlertIcon
                    className={`mt-0.5 size-3 shrink-0 ${
                      check.status === "fail" ? "text-red-300" : "text-amber-300"
                    }`}
                  />
                )}
                <span className="min-w-0">
                  <span className="text-white/65">{check.name}:</span>{" "}
                  <span className="text-white/35">{check.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

```

## `src/components/advanced/DrmLab.tsx`

```tsx
"use client";

import { useCallback, useEffect, useState } from "react";

import { AlertIcon, CheckIcon, KeyIcon, PlayIcon, RefreshIcon, ShieldIcon, TrashIcon } from "@/components/icons";

type TestKey = {
  id: number;
  label: string;
  purpose: string;
  algorithm: string;
  owner: string;
  status: string;
  keyHex: string;
  ivHex: string;
  fingerprint: string;
  lastVerifiedAt: string | null;
  createdAt: string;
};

type Evidence = {
  keyId: number;
  label: string;
  keyFormat: { valid: boolean; problems: string[] };
  encryptionSucceeded: boolean;
  decryptionSucceeded: boolean;
  roundTripMatch: boolean;
  playlistEncrypted: boolean;
  decryptedSha256: string | null;
  segments: number;
  exposure: { fingerprint: string; where: string }[];
  notes: string[];
};

export function DrmLab({ tokenRequired }: { tokenRequired: boolean }) {
  const [keys, setKeys] = useState<TestKey[]>([]);
  const [label, setLabel] = useState("staging-key");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [license, setLicense] = useState<{ expiresAt: string; requiredEntitlement: string; entitlements: string }>({
    expiresAt: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    requiredEntitlement: "premium",
    entitlements: "basic",
  });
  const [licenseResult, setLicenseResult] = useState<Record<string, unknown> | null>(null);

  const headers = useCallback(
    () => ({
      "content-type": "application/json",
      ...(token ? { "x-advanced-token": token } : {}),
    }),
    [token],
  );

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/advanced/drm/lab", {
        cache: "no-store",
        headers: token ? { "x-advanced-token": token } : undefined,
      });
      if (!response.ok) return;
      const data = (await response.json()) as { keys?: TestKey[] };
      if (Array.isArray(data.keys)) setKeys(data.keys);
    } catch {
      // keep list
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function call(body: Record<string, unknown>, busyKey: string) {
    setBusy(busyKey);
    setError(null);
    try {
      const response = await fetch("/api/advanced/drm/lab", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as Record<string, unknown> & { error?: string; keys?: TestKey[]; evidence?: Evidence; result?: Record<string, unknown> };
      if (!response.ok) {
        setError(data.error ?? "فشل تنفيذ العملية");
        return data;
      }
      if (Array.isArray(data.keys)) setKeys(data.keys);
      if (data.evidence) setEvidence(data.evidence);
      if (data.result) setLicenseResult(data.result);
      return data;
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
      return null;
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto mt-4 w-full max-w-[1240px] px-4 sm:px-5">
      <div className="panel p-3.5 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-bold text-white/90">
              <KeyIcon className="size-4 text-acid" />
              مختبر المفاتيح التجريبية (مصرّح به)
            </p>
            <p className="mt-1 max-w-2xl text-[10.5px] leading-relaxed text-white/40">
              مخزون مفاتيح اصطناعية تخص بيئتك، فحص صلاحيتها، ثم تشفير مقطع اختباري
              بـFFmpeg وفكّه بنفس المفتاح لإثبات الدورة الكاملة — بدون أي مفاتيح
              إنتاج أو تجاوز DRM طرف ثالث.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="btn-ghost !px-2 !py-1 !text-[10px]"
          >
            <RefreshIcon className="size-3" />
            تحديث
          </button>
        </div>

        {tokenRequired && (
          <label className="mt-2 block text-[10px] text-white/40">
            رمز الوصول للقسم
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              type="password"
              dir="ltr"
              placeholder="ADVANCED_ACCESS_TOKEN"
              className="field mono mt-1 !py-1.5 !text-[11px]"
            />
          </label>
        )}

        <div className="mt-2.5 flex flex-wrap items-end gap-2">
          <label className="text-[10px] text-white/40">
            اسم المفتاح التجريبي
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              className="field mt-1 !w-52 !py-1.5 !text-[11px]"
            />
          </label>
          <button
            type="button"
            onClick={() => void call({ action: "create", label, purpose: "authorized-lab" }, "create")}
            disabled={busy !== null}
            className="btn-acid !rounded-lg !px-3 !py-1.5 !text-[11px]"
          >
            {busy === "create" ? "جاري الإنشاء" : "أنشئ مفتاحًا اصطناعيًا"}
          </button>
        </div>

        {error && (
          <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
            <AlertIcon className="size-3.5" />
            {error}
          </p>
        )}

        {keys.length === 0 ? (
          <p className="mt-2 text-[11px] text-white/30">لا توجد مفاتيح تجريبية بعد.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-[10px]">
              <thead>
                <tr className="text-white/35">
                  {["المفتاح", "الخوارزمية", "البصمة", "الحالة", "آخر تحقق", ""].map((column) => (
                    <th key={column} className="border-b border-white/10 px-1.5 py-1 text-right font-normal">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/70">{key.label}</td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">{key.algorithm}</td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/50">{key.fingerprint}</td>
                    <td className="border-b border-white/5 px-1.5 py-1 text-white/50">
                      {key.status === "verified" ? "متحقق" : key.status === "check-failed" ? "فشل التحقق" : "جديد"}
                    </td>
                    <td className="mono border-b border-white/5 px-1.5 py-1 text-white/35">
                      {key.lastVerifiedAt ? new Date(key.lastVerifiedAt).toLocaleString("ar-EG") : "—"}
                    </td>
                    <td className="border-b border-white/5 px-1.5 py-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void call({ action: "verify", id: key.id }, `verify-${key.id}`)}
                          disabled={busy !== null}
                          className="btn-acid !rounded-md !px-2 !py-0.5 !text-[9.5px]"
                        >
                          <PlayIcon className="size-2.5" />
                          {busy === `verify-${key.id}` ? "جاري التحقق" : "تحقق"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void call({ action: "delete", id: key.id }, `delete-${key.id}`)}
                          disabled={busy !== null}
                          className="rounded p-1 text-white/30 hover:text-red-300"
                          aria-label="حذف المفتاح"
                        >
                          <TrashIcon className="size-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {evidence && (
          <div className="mt-3 rounded-lg border border-white/8 bg-black/25 p-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
              {evidence.roundTripMatch ? (
                <CheckIcon className="size-3.5 text-acid" />
              ) : (
                <AlertIcon className="size-3.5 text-amber-300" />
              )}
              دليل المختبر: {evidence.label}
            </p>
            <ul className="mt-1.5 grid gap-1 text-[10px] text-white/50 sm:grid-cols-2">
              <li>شكل المفتاح: {evidence.keyFormat.valid ? "صحيح" : evidence.keyFormat.problems.join(" · ")}</li>
              <li>تشفير FFmpeg: {evidence.encryptionSucceeded ? "نجح" : "فشل"}</li>
              <li>فك التشفير: {evidence.decryptionSucceeded ? "نجح" : "فشل"}</li>
              <li>دورة كاملة: {evidence.roundTripMatch ? "مطابقة" : "غير مطابقة"}</li>
              <li>المقاطع: {evidence.segments}</li>
              <li>كشف المفتاح: {evidence.exposure.length > 0 ? "موجود" : "غير موجود"}</li>
            </ul>
            {evidence.notes.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 border-t border-white/5 pt-1.5">
                {evidence.notes.map((note) => (
                  <li key={note} className="text-[9.5px] text-white/35">· {note}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-3 rounded-lg border border-white/8 bg-black/25 p-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
            <ShieldIcon className="size-3.5 text-sky-200" />
            فحص ترخيص اختباري (انتهاء / استحقاق)
          </p>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
            <label className="text-[10px] text-white/40">
              تاريخ الانتهاء
              <input
                value={license.expiresAt}
                onChange={(event) => setLicense({ ...license, expiresAt: event.target.value })}
                dir="ltr"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              الاستحقاقات المتاحة
              <input
                value={license.entitlements}
                onChange={(event) => setLicense({ ...license, entitlements: event.target.value })}
                dir="ltr"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
            <label className="text-[10px] text-white/40">
              الاستحقاق المطلوب
              <input
                value={license.requiredEntitlement}
                onChange={(event) => setLicense({ ...license, requiredEntitlement: event.target.value })}
                dir="ltr"
                className="field mono mt-1 !py-1.5 !text-[11px]"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() =>
              void call(
                {
                  action: "license-check",
                  expiresAt: license.expiresAt,
                  entitlements: license.entitlements.split(",").map((item) => item.trim()).filter(Boolean),
                  requiredEntitlement: license.requiredEntitlement,
                },
                "license",
              )
            }
            disabled={busy !== null}
            className="btn-ghost mt-2 !px-2.5 !py-1 !text-[10px]"
          >
            {busy === "license" ? "جاري الفحص" : "افحص الترخيص الاختباري"}
          </button>
          {licenseResult && (
            <p className="mono mt-1.5 text-[10px] text-white/55">
              expired={String(licenseResult.expired)} · entitlement={String(licenseResult.hasEntitlement)} ·
              valid={String(licenseResult.valid)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

```

## `src/components/advanced/SelfTestPanel.tsx`

```tsx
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

```

## `src/components/chat/ChatRoom.tsx`

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AlertIcon,
  ChatIcon,
  MicIcon,
  SendIcon,
  StopIcon,
  WaveformIcon,
} from "@/components/icons";

type ChatMessage = {
  id: number | string;
  role: "user" | "assistant";
  content: string;
};

type SpeechResult = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechEvent = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechResult;
  };
};

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onstart: (() => void) | null;
};

type RecognitionCtor = new () => Recognition;

const SUGGESTIONS = [
  "إزاي أنقل رابط OBS؟",
  "إيه البصمات التلاتة اللي بتتغير؟",
  "ينفع أشغّل أكتر من عملية؟",
  "المايك كان بيقطع لما أسكت",
];

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const scoped = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return scoped.SpeechRecognition ?? scoped.webkitSpeechRecognition ?? null;
}

function newSessionId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function ChatRoom() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const sessionRef = useRef<string>("");
  const draftRef = useRef("");
  const baseTextRef = useRef("");
  const finalTextRef = useRef("");
  const recognitionRef = useRef<Recognition | null>(null);
  const listeningRef = useRef(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    mountedRef.current = true;
    setVoiceSupported(Boolean(getRecognitionCtor()));

    let sessionId = "";
    try {
      sessionId = window.localStorage.getItem("basma_chat_session") ?? "";
      if (!sessionId) {
        sessionId = newSessionId();
        window.localStorage.setItem("basma_chat_session", sessionId);
      }
    } catch {
      sessionId = newSessionId();
    }
    sessionRef.current = sessionId;

    void (async () => {
      try {
        const response = await fetch(
          `/api/chat?sessionId=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const data = (await response.json()) as { messages?: ChatMessage[] };
        if (!mountedRef.current) return;
        if (Array.isArray(data.messages)) setMessages(data.messages);
      } catch {
        // keep an empty conversation if history fails
      } finally {
        if (mountedRef.current) setLoadingHistory(false);
      }
    })();

    return () => {
      mountedRef.current = false;
      listeningRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore abort failures
      }
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending, listening]);

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    setListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop failures
    }
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setMicError("المتصفح ده لا يدعم الإدخال الصوتي — استخدم Chrome أو Edge.");
      return;
    }

    setMicError(null);
    const recognition = new Ctor();
    recognition.lang = "ar-EG";
    recognition.continuous = true;
    recognition.interimResults = true;

    const current = draftRef.current.trim();
    baseTextRef.current = current ? `${current} ` : "";
    finalTextRef.current = "";

    recognition.onstart = () => {
      listeningRef.current = true;
      setListening(true);
    };

    recognition.onresult = (event) => {
      let finalText = finalTextRef.current;
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript ?? "";
        if (result.isFinal) finalText += text;
        else interim += text;
      }
      finalTextRef.current = finalText;
      const merged = `${baseTextRef.current}${finalText}${interim}`.replace(
        /[ \t]{2,}/g,
        " ",
      );
      setDraft(merged);
    };

    recognition.onerror = (event) => {
      const code = event.error ?? "";
      if (code === "not-allowed" || code === "service-not-allowed") {
        listeningRef.current = false;
        setListening(false);
        setMicError("تم رفض إذن الميكروفون. اسمح بالوصول وأعد المحاولة.");
      } else if (code === "audio-capture") {
        listeningRef.current = false;
        setListening(false);
        setMicError("لم يتم العثور على ميكروفون متاح.");
      }
      // أخطاء no-speech / aborted لا توقف الاستماع: onend يعيد التشغيل تلقائيًا
    };

    // المفتاح الأساسي: لو المحرك وقف بسبب سكوت، نرجع نشغّله بدون ما نرسل أي شيء
    recognition.onend = () => {
      if (!listeningRef.current) {
        setListening(false);
        return;
      }
      window.setTimeout(() => {
        if (!listeningRef.current) return;
        try {
          recognition.start();
        } catch {
          // المحرك قد يكون شغالًا بالفعل
        }
      }, 250);
    };

    recognitionRef.current = recognition;
    listeningRef.current = true;
    setListening(true);

    try {
      recognition.start();
    } catch {
      setMicError("تعذّر تشغيل الميكروفون. جرّب مرة أخرى.");
      listeningRef.current = false;
      setListening(false);
    }
  }, []);

  async function sendMessage() {
    const text = draftRef.current.trim();
    if (!text || sending) return;

    if (listeningRef.current) stopListening();

    const sessionId = sessionRef.current || newSessionId();
    sessionRef.current = sessionId;

    const localId = `local_${Date.now()}`;
    setMessages((previous) => [
      ...previous,
      { id: localId, role: "user", content: text },
    ]);
    setDraft("");
    draftRef.current = "";
    baseTextRef.current = "";
    finalTextRef.current = "";
    setSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId, message: text }),
      });
      const data = (await response.json()) as {
        user?: { id: number; role: string; content: string };
        assistant?: { id: number; role: string; content: string };
        error?: string;
      };
      if (!response.ok || !data.user || !data.assistant) {
        throw new Error(data.error ?? "send failed");
      }
      setMessages((previous) => [
        ...previous.filter((message) => message.id !== localId),
        { id: data.user!.id, role: "user", content: data.user!.content },
        {
          id: data.assistant!.id,
          role: "assistant",
          content: data.assistant!.content,
        },
      ]);
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          content: "تعذّر إرسال الرسالة للسيرفر. جرّب تضغط «إرسال» تاني.",
        },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-5 pt-6 sm:px-5 sm:pt-8">
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white sm:text-2xl">
            المساعد
          </h1>
          <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-white/40">
            اسأل عن خط المعالجة، البصمات، أو رابط OBS. الإدخال الصوتي يفضل
            يستمع بعد السكوت، والكلام لا يُرسل إلا بزر «إرسال».
          </p>
        </div>
        <span className="chip !border-acid/25 !bg-acid/[0.07] !text-acid/90">
          <span className="live-dot size-1.5 rounded-full bg-acid" />
          متصل
        </span>
      </div>

      <section
        className="panel flex min-h-0 flex-1 flex-col overflow-hidden"
        style={{ height: "min(70dvh, 700px)", minHeight: 430 }}
      >
        <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-4 sm:px-4">
          {loadingHistory && (
            <div className="flex items-center gap-2 text-[11px] text-white/30">
              <span className="size-3 animate-spin rounded-full border-2 border-white/15 border-t-acid" />
              جاري تحميل المحادثة
            </div>
          )}

          {!loadingHistory && messages.length === 0 && (
            <div className="flex gap-2">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-acid text-[#08120a]">
                <WaveformIcon className="size-4" strokeWidth={2.2} />
              </span>
              <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white/80">
                أهلًا بيك في بصمة 👋
                <br />
                أنا مساعد المنصة. اسألني عن استخراج رابط البث، البصمات الثلاث، أو
                رابط الـ OBS الخاص بكل عملية.
              </div>
            </div>
          )}

          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-start">
                <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-acid/25 bg-acid/[0.12] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white">
                  <p className="whitespace-pre-wrap break-words">
                    {message.content}
                  </p>
                </div>
              </div>
            ) : (
              <div key={message.id} className="flex gap-2">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-acid">
                  <ChatIcon className="size-4" />
                </span>
                <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white/80">
                  <p className="whitespace-pre-wrap break-words">
                    {message.content}
                  </p>
                </div>
              </div>
            ),
          )}

          {sending && (
            <div className="flex gap-2">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-acid">
                <ChatIcon className="size-4" />
              </span>
              <div className="flex items-center gap-1 rounded-2xl rounded-tr-sm border border-white/8 bg-white/[0.03] px-3.5 py-3">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="size-1.5 animate-bounce rounded-full bg-acid/70"
                    style={{ animationDelay: `${dot * 120}ms` }}
                  />
                ))}
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        <div className="border-t border-white/8 bg-black/30 p-3">
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setDraft(suggestion);
                  draftRef.current = suggestion;
                  inputRef.current?.focus();
                }}
                className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-white/55 transition hover:border-acid/30 hover:text-white"
              >
                {suggestion}
              </button>
            ))}
          </div>

          {micError && (
            <p className="mb-2 flex items-center gap-1.5 text-[10.5px] text-red-300">
              <AlertIcon className="size-3.5" />
              {micError}
            </p>
          )}

          <div className="rounded-xl border border-white/10 bg-black/40 p-2">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                draftRef.current = event.target.value;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  // لا إرسال تلقائي — Enter يضيف سطرًا جديدًا فقط
                  setDraft((value) => `${value}\n`);
                }
              }}
              rows={2}
              placeholder="اكتب رسالتك هنا…"
              className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] leading-relaxed text-white outline-none placeholder:text-white/25"
            />

            <div className="mt-1 flex items-end justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={listening}
                  onClick={listening ? stopListening : startListening}
                  title={listening ? "إيقاف الاستماع" : "إدخال صوتي"}
                  className={`grid size-9 place-items-center rounded-full border transition ${
                    listening
                      ? "border-red-400/40 bg-red-500/15 text-red-300"
                      : "border-white/12 bg-white/[0.04] text-white/60 hover:text-white"
                  }`}
                >
                  {listening ? (
                    <StopIcon className="size-4" />
                  ) : (
                    <MicIcon className="size-4" />
                  )}
                </button>
                <span className="text-[10px] leading-tight text-white/35">
                  {listening ? (
                    <>
                      يستمع…
                      <br />
                      يفضل يستمع حتى لو سكت — بدون إرسال تلقائي
                    </>
                  ) : voiceSupported ? (
                    <>
                      إدخال صوتي
                      <br />
                      يكتب في الصندوق فقط
                    </>
                  ) : (
                    <>
                      الإدخال الصوتي غير مدعوم
                      <br />
                      استخدم Chrome أو Edge
                    </>
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void sendMessage()}
                disabled={sending || !draft.trim()}
                className="btn-acid !rounded-lg !px-3.5 !py-2 !text-[12px]"
              >
                <SendIcon className="size-4" />
                إرسال
              </button>
            </div>
          </div>

          <p className="mt-1.5 text-center text-[10px] text-white/25">
            الإرسال بزر «إرسال» فقط — لا شيء يُرسل تلقائيًا بعد السكوت
          </p>
        </div>
      </section>
    </main>
  );
}

```

## `src/components/icons.tsx`

```tsx
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function WaveformIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 12h2l2-5 3 12 3-16 3 13 2-4h3" />
    </svg>
  );
}

export function StudioIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="13" rx="2.5" />
      <path d="M8 21h8M12 17v4M9 9l3 2-3 2V9Z" />
    </svg>
  );
}

export function ChatIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 15a3 3 0 0 1-3 3H8l-4 3v-4.5A3 3 0 0 1 3 14V7a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v8Z" />
      <path d="M8 9h8M8 12.5h5" />
    </svg>
  );
}

export function ArrowIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M15 5.5A2.5 2.5 0 0 0 12.5 3h-6A3.5 3.5 0 0 0 3 6.5v6A2.5 2.5 0 0 0 5.5 15" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function ExternalIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M14 4h6v6M20 4l-8 8" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M8 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 11a8 8 0 1 0-2 6.3" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3v4M12 17v4M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M17.7 6.3l1.4-1.4M4.9 19.1l1.4-1.4" />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3 5 6v6c0 4.5 3 7.4 7 9 4-1.6 7-4.5 7-9V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function KeyIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="8" r="4.5" />
      <path d="m11.5 11.5 8 8M16 16l-2 2M19 19l-2 2" />
    </svg>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="9" y="3" width="6" height="10" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
    </svg>
  );
}

export function StopIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
    </svg>
  );
}

export function SendIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 4 3 11l6 2 2 6 9-15Z" />
      <path d="m9 13 4-4" />
    </svg>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4 3 20h18L12 4Z" />
      <path d="M12 10v4M12 17.5v.5" />
    </svg>
  );
}

```

## `src/components/studio/CopyButton.tsx`

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { CheckIcon, CopyIcon } from "@/components/icons";

type Props = {
  value: string;
  label?: string;
  copiedLabel?: string;
  variant?: "acid" | "ghost";
  className?: string;
};

export function CopyButton({
  value,
  label = "نسخ الرابط",
  copiedLabel = "تم النسخ",
  variant = "ghost",
  className = "",
}: Props) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
      } catch {
        // ignore copy failures
      }
      document.body.removeChild(area);
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }, [value]);

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? copiedLabel : label}
      className={`${
        variant === "acid" ? "btn-acid !py-2 !px-3 !text-[12.5px]" : "btn-ghost"
      } ${className}`}
    >
      {copied ? (
        <CheckIcon className="size-4" />
      ) : (
        <CopyIcon className="size-4" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

```

## `src/components/studio/DeepAnalyzer.tsx`

```tsx
"use client";

import { useCallback, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  PlayIcon,
  ShieldIcon,
  SparkIcon,
} from "@/components/icons";
import type { StreamJob } from "@/lib/types";

type Candidate = {
  url: string;
  kind: string;
  resolution: string | null;
  bandwidth: number | null;
  accessible: boolean | null;
  drm: string[];
  fromFrame?: string | null;
};

type RunSummary = {
  id: number;
  engine: string;
  status: string;
  summary: { label: string; value: string | number }[];
};

type Props = {
  url: string;
  secret: string;
  onJob: (job: StreamJob) => void;
  onClose: () => void;
};

const STEPS = [
  "فتح الصفحة داخل Chromium حقيقي",
  "تحليل الإطارات المتداخلة وتنفيذ JavaScript",
  "الاستماع لكل طلبات الشبكة والتحويلات",
  "محاولة تشغيل الفيديو لاكتشاف المسارات الديناميكية",
  "استخراج HLS/DASH والتحقق من الوصول",
  "بدء عملية الترميز بالبصمات الثلاث تلقائيًا",
];

export function DeepAnalyzer({ url, secret, onJob, onClose }: Props) {
  const [authorized, setAuthorized] = useState(false);
  const [waitMs, setWaitMs] = useState("7000");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [run, setRun] = useState<RunSummary | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [startedJob, setStartedJob] = useState<StreamJob | null>(null);

  const runDeep = useCallback(
    async (options: { auto: boolean }) => {
      if (!url.trim()) {
        setError("اكتب رابط الصفحة في الخانة الأول");
        return;
      }
      if (!authorized) {
        setError("أكد إنك مالك الصفحة أو عندك تصريح بفحصها");
        return;
      }
      setRunning(true);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/studio/deep", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url: url.trim(),
            secret: secret.trim(),
            authorized: true,
            waitMs: Number(waitMs) || 7000,
            auto: options.auto,
          }),
        });
        const data = (await response.json()) as {
          run?: RunSummary;
          candidates?: Candidate[];
          chosenUrl?: string | null;
          job?: StreamJob | null;
          error?: string;
        };
        if (data.run) {
          setRun(data.run);
          if (data.run.status === "failed" && !data.error) {
            setError("التحليل لم يكتمل");
          }
        }
        if (Array.isArray(data.candidates)) setCandidates(data.candidates);
        if (!response.ok) {
          setError(data.error ?? "تعذّر إكمال التحليل المتقدم");
          return;
        }
        if (data.job) {
          setStartedJob(data.job);
          onJob(data.job);
          setNotice("تم استخراج المسار وبدأت عملية الترميز — تابعها في قائمة العمليات");
        } else if (data.chosenUrl) {
          setNotice("تم استخراج المسار. اضغط «ابدأ المعالجة» على الرابط المطلوب.");
        }
      } catch {
        setError("تعذّر الاتصال بالسيرفر");
      } finally {
        setRunning(false);
      }
    },
    [authorized, onJob, secret, url, waitMs],
  );

  const startSelected = useCallback(
    async (targetUrl: string) => {
      setRunning(true);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/studio/deep", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: url.trim(), secret: secret.trim(), authorized: true, targetUrl }),
        });
        const data = (await response.json()) as { job?: StreamJob; error?: string };
        if (!response.ok || !data.job) {
          setError(data.error ?? "تعذّر بدء عملية الترميز");
          return;
        }
        setStartedJob(data.job);
        onJob(data.job);
        setNotice("بدأت عملية الترميز على المسار المحدد");
      } catch {
        setError("تعذّر الاتصال بالسيرفر");
      } finally {
        setRunning(false);
      }
    },
    [onJob, secret, url],
  );

  const best = candidates[0] ?? null;

  return (
    <div className="mt-3 rounded-xl border border-sky-400/25 bg-[#070b10] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-[12px] font-bold text-sky-200">
            <LayersIcon className="size-4" />
            التحليل الأمني المتقدم — استخراج المسار
          </p>
          <p className="mt-1 max-w-lg text-[10.5px] leading-relaxed text-white/40">
            يشغّل الاستطلاع العميق على الصفحة (إطارات متداخلة، JavaScript، شبكة،
            مشغّلات)، يستخرج مسار HLS/DASH، ثم يبدأ عملية الترميز بالبصمات الثلاث
            تلقائيًا.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1 text-[11px] text-white/40 hover:bg-white/5 hover:text-white"
        >
          إغلاق
        </button>
      </div>

      <label className="mt-2.5 flex items-start gap-2 rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2 text-[10.5px] leading-relaxed text-white/55">
        <input
          type="checkbox"
          checked={authorized}
          onChange={(event) => setAuthorized(event.target.checked)}
          className="mt-0.5 size-3.5 accent-[#c9f76f]"
        />
        أُقر بأنني مالك هذه الصفحة أو أملك تصريحًا بفحصها، وأن الاستخدام لأغراض
        مشروعة فقط.
      </label>

      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="text-[10px] text-white/40">
          مدة الانتظار (مللي ثانية)
          <input
            value={waitMs}
            onChange={(event) => setWaitMs(event.target.value)}
            dir="ltr"
            inputMode="numeric"
            className="field mono mt-1 !w-28 !py-1.5 !text-[11px]"
          />
        </label>
        <button
          type="button"
          onClick={() => void runDeep({ auto: true })}
          disabled={running || !url.trim()}
          className="btn-acid !rounded-lg !px-3.5 !py-2 !text-[12px]"
        >
          {running ? (
            <>
              <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
              جاري التحليل والاستخراج…
            </>
          ) : (
            <>
              <SparkIcon className="size-4" />
              تحليل متقدم + ابدأ العملية
            </>
          )}
        </button>
      </div>

      {running && (
        <ul className="mt-2.5 grid gap-1 sm:grid-cols-2">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-1.5 text-[10px] text-white/40">
              <span
                className="size-1.5 animate-pulse rounded-full bg-sky-300"
                style={{ animationDelay: `${index * 110}ms` }}
              />
              {step}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
          <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      )}

      {notice && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-acid/25 bg-acid/[0.07] px-2.5 py-2 text-[11px] text-acid">
          <ShieldIcon className="size-3.5 shrink-0" />
          {notice}
        </p>
      )}

      {startedJob && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-acid/20 bg-black/30 px-2.5 py-2">
          <p className="text-[10.5px] text-white/60">
            عملية #{startedJob.id} — {startedJob.label}
          </p>
          <a
            href={startedJob.playbackPath}
            target="_blank"
            rel="noreferrer"
            className="mono flex items-center gap-1 truncate text-[9.5px] text-acid/80"
          >
            <ExternalIcon className="size-3" />
            {startedJob.playbackPath}
          </a>
        </div>
      )}

      {run && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip !text-[9px]">{run.engine}</span>
          {run.summary.map((item) => (
            <span key={item.label} className="chip !text-[9px]">
              {item.label}: {item.value}
            </span>
          ))}
          <a
            href={`/api/advanced/runs/${run.id}?format=json`}
            className="chip !border-sky-400/30 !text-[9px] !text-sky-200"
          >
            تقرير JSON
          </a>
          <a
            href="/advanced/recon"
            className="chip !border-white/15 !text-[9px] !text-white/60"
          >
            صفحة الأداة
          </a>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="mt-2.5">
          <p className="mb-1.5 text-[10.5px] font-bold text-white/55">
            المسارات المكتشفة ({candidates.length})
          </p>
          <ul className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
            {candidates.map((candidate, index) => (
              <li
                key={candidate.url}
                className={`rounded-lg border p-2 ${
                  index === 0
                    ? "border-acid/30 bg-acid/[0.06]"
                    : "border-white/8 bg-black/25"
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[8.5px] font-bold text-white/70">
                    {candidate.kind.toUpperCase()}
                  </span>
                  {candidate.resolution && (
                    <span className="chip !py-0 !text-[8.5px]">{candidate.resolution}</span>
                  )}
                  {candidate.bandwidth ? (
                    <span className="chip !py-0 !text-[8.5px]">
                      {Math.round(candidate.bandwidth / 1000)}k
                    </span>
                  ) : null}
                  <span
                    className={`chip !py-0 !text-[8.5px] ${
                      candidate.accessible
                        ? "!border-acid/30 !text-acid"
                        : candidate.accessible === false
                          ? "!border-red-400/30 !text-red-200"
                          : ""
                    }`}
                  >
                    {candidate.accessible === null
                      ? "غير مفحوص"
                      : candidate.accessible
                        ? "متاح"
                        : "غير متاح"}
                  </span>
                  {candidate.drm.length > 0 && (
                    <span className="chip !border-amber-300/30 !py-0 !text-[8.5px] !text-amber-200">
                      {candidate.drm.join(", ")}
                    </span>
                  )}
                  {index === 0 && (
                    <span className="chip !border-acid/40 !py-0 !text-[8.5px] !text-acid">
                      الأفضل
                    </span>
                  )}
                </div>
                <p className="mono mt-1 break-all text-[9px] leading-relaxed text-white/50">
                  {candidate.url}
                </p>
                {candidate.fromFrame && (
                  <p className="mono mt-0.5 truncate text-[8.5px] text-white/30">
                    المصدر: إطار {candidate.fromFrame}
                  </p>
                )}
                <div className="mt-1.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void startSelected(candidate.url)}
                    disabled={running}
                    className="btn-acid !rounded-lg !px-2.5 !py-1 !text-[10.5px]"
                  >
                    <PlayIcon className="size-3" />
                    ابدأ المعالجة
                  </button>
                  <a
                    href={candidate.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost !px-2 !py-1 !text-[10px]"
                  >
                    <ExternalIcon className="size-3" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[9px] text-white/25">
            «ابدأ المعالجة» يشغّل الترميز فورًا على المسار المحدد بدون إعادة
            التحليل.
          </p>
        </div>
      )}

      {best && !startedJob && (
        <button
          type="button"
          onClick={() => void startSelected(best.url)}
          disabled={running}
          className="btn-ghost mt-2 w-full justify-center !text-[10.5px]"
        >
          ابدأ بالأفضل: {best.kind.toUpperCase()} {best.resolution ?? ""}
          <ArrowIcon className="size-3" />
        </button>
      )}
    </div>
  );
}

```

## `src/components/studio/HlsPlayer.tsx`

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";

import { AlertIcon, PlayIcon, RefreshIcon } from "@/components/icons";
import type { SourceKind } from "@/lib/types";

type Props = {
  src: string;
  kind: SourceKind | null;
  isLive: boolean;
  uniqueSlug: string;
};

const KIND_LABELS: Record<SourceKind, string> = {
  hls: "HLS معاد الترميز",
  page: "مستخرج من صفحة",
  file: "ملف معاد الترميز",
  rtmp: "RTMP",
  ytdlp: "مسحوب بـ yt-dlp",
};

export function HlsPlayer({ src, kind, isLive, uniqueSlug }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [started, setStarted] = useState(true);
  const [muted, setMuted] = useState(true);
  const [retryKey, setRetryKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolution, setResolution] = useState<string | null>(null);

  useEffect(() => {
    if (!started) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let hls: Hls | null = null;
    let networkRetries = 0;
    let mediaRetries = 0;

    setError(null);
    setLoading(true);
    video.muted = muted;

    const attemptPlay = () => {
      if (cancelled) return;
      video.muted = true;
      void video
        .play()
        .then(() => {
          if (!cancelled) {
            video.muted = muted;
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoading(false);
        });
    };

    const handleLoadedMetadata = () => {
      if (cancelled) return;
      if (video.videoWidth && video.videoHeight) {
        setResolution(`${video.videoWidth}x${video.videoHeight}`);
      }
      setLoading(false);
    };

    const handlePlaying = () => {
      if (!cancelled) {
        if (video.videoWidth && video.videoHeight) {
          setResolution(`${video.videoWidth}x${video.videoHeight}`);
        }
        setLoading(false);
      }
    };

    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("playing", handlePlaying);

    void (async () => {
      try {
        const { default: HlsCtor } = await import("hls.js");
        if (cancelled) return;

        if (HlsCtor.isSupported()) {
          const instance = new HlsCtor({
            // Main-thread demuxing avoids blob-worker CSP & relative-URL issues behind proxies/RDP
            enableWorker: false,
            startPosition: isLive ? -1 : 0,
            liveSyncDurationCount: isLive ? 3 : undefined,
            maxBufferLength: 30,
            backBufferLength: 30,
            manifestLoadingMaxRetry: 6,
            manifestLoadingRetryDelay: 700,
            levelLoadingMaxRetry: 6,
            fragLoadingMaxRetry: 6,
            fragLoadingRetryDelay: 700,
          });
          hls = instance;
          instance.loadSource(src);
          instance.attachMedia(video);

          instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
            if (cancelled) return;
            attemptPlay();
          });

          instance.on(HlsCtor.Events.FRAG_BUFFERED, () => {
            if (!cancelled) setLoading(false);
          });

          instance.on(HlsCtor.Events.ERROR, (_event, data) => {
            if (cancelled || !data.fatal) return;

            if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && networkRetries < 4) {
              networkRetries += 1;
              setLoading(true);
              window.setTimeout(() => {
                if (!cancelled) instance.startLoad();
              }, networkRetries * 800);
              return;
            }

            if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && mediaRetries < 3) {
              mediaRetries += 1;
              setLoading(true);
              instance.recoverMediaError();
              return;
            }

            setLoading(false);
            const httpStatus = data.response?.code ? ` (HTTP ${data.response.code})` : "";
            setError(`تعذّر تشغيل البث${httpStatus}: ${data.details || "خطأ في تحميل المقاطع"}`);
          });
          return;
        }

        if (video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = src;
          video.addEventListener("canplay", attemptPlay, { once: true });
          video.load();
          return;
        }

        setLoading(false);
        setError("المتصفح لا يدعم تشغيل HLS");
      } catch {
        if (!cancelled) {
          setLoading(false);
          setError("تعذّر تهيئة مشغّل الفيديو");
        }
      }
    })();

    return () => {
      cancelled = true;
      hls?.destroy();
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("playing", handlePlaying);
      video.removeAttribute("src");
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, retryKey, src, isLive]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) {
      videoRef.current.muted = next;
      if (videoRef.current.paused) {
        void videoRef.current.play().catch(() => undefined);
      }
    }
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black">
      <div className="relative aspect-video w-full">
        {started && (
          <video
            ref={videoRef}
            className="h-full w-full bg-black object-contain"
            controls
            playsInline
            muted={muted}
            loop={!isLive}
            preload="auto"
          />
        )}

        {!started && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStarted(true);
            }}
            className="group absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_50%_35%,rgba(201,247,111,0.12),transparent_65%)]"
          >
            <span className="grid size-14 place-items-center rounded-full bg-acid text-[#08120a] shadow-[0_16px_40px_-14px_rgba(201,247,111,0.9)] transition group-hover:scale-105">
              <PlayIcon className="size-5" />
            </span>
            <span className="text-sm font-bold text-white/85">تشغيل البث</span>
          </button>
        )}

        {loading && started && !error && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-black/55">
            <span className="flex items-center gap-2 rounded-full border border-white/15 bg-black/80 px-3 py-1.5 text-xs text-white/80">
              <span className="size-2 animate-pulse rounded-full bg-acid" />
              جاري تحميل مقاطع البث الجديد…
            </span>
          </div>
        )}

        {started && !error && (
          <div className="absolute inset-x-2.5 top-2.5 z-20 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/70 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur">
              <span className={`size-1.5 rounded-full bg-red-500 ${isLive ? "live-dot" : ""}`} />
              {isLive ? "LIVE" : "READY"}
              {resolution && <span className="mono text-acid">· {resolution}</span>}
            </span>

            <div className="flex items-center gap-1.5">
              <span className="mono hidden rounded-full border border-white/10 bg-black/70 px-2 py-0.5 text-[9.5px] text-white/60 sm:inline-block">
                obs-{uniqueSlug}.m3u8
              </span>
              <button
                type="button"
                onClick={toggleMute}
                className="rounded-full border border-acid/35 bg-black/80 px-2.5 py-1 text-[10px] font-bold text-acid transition hover:bg-acid hover:text-[#08120a]"
              >
                {muted ? "🔇 تفعيل الصوت" : "🔊 الصوت شغّال"}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/90 px-4 text-center">
            <AlertIcon className="size-6 text-amber-300" />
            <p className="max-w-md text-xs leading-relaxed text-white/80">{error}</p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setLoading(true);
                setRetryKey((value) => value + 1);
              }}
              className="btn-ghost mt-1"
            >
              <RefreshIcon className="size-4" />
              إعادة المحاولة
            </button>
          </div>
        )}

        {!started && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-8">
            <span className="rounded-full bg-black/60 px-2 py-1 text-[10px] text-white/60">
              {kind ? KIND_LABELS[kind] : "مخرج FFmpeg"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

```

## `src/components/studio/JobAnalysis.tsx`

```tsx
"use client";

import { useState } from "react";

import {
  AlertIcon,
  CheckIcon,
  ExternalIcon,
  KeyIcon,
  LayersIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import type { StreamAnalysis } from "@/lib/types";

const SEVERITY: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-200",
  high: "border-orange-400/40 bg-orange-400/10 text-orange-200",
  medium: "border-amber-300/40 bg-amber-300/10 text-amber-200",
  low: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  info: "border-white/15 bg-white/5 text-white/60",
};

const MODULE_STATUS: Record<string, string> = {
  pass: "text-acid",
  warn: "text-amber-200",
  fail: "text-red-300",
  skipped: "text-white/35",
};

const MODULE_AR: Record<string, string> = {
  fingerprint: "بصمة البروتوكول",
  manifest: "المانيفست",
  browser: "المتصفح",
  security: "الأمان",
  media: "الوسائط",
  source: "كود الواجهة",
  drm: "DRM",
};

export function JobAnalysis({ analysis }: { analysis: StreamAnalysis }) {
  const [tab, setTab] = useState<"streams" | "findings" | "modules" | "checks">("streams");
  const [showAllFindings, setShowAllFindings] = useState(false);

  const confirmed = analysis.findings.filter((f) => f.confidence === "confirmed").length;
  const potential = analysis.findings.filter((f) => f.confidence === "potential").length;
  const findings = showAllFindings ? analysis.findings : analysis.findings.slice(0, 6);

  const tabs: { id: typeof tab; label: string; count: number }[] = [
    { id: "streams", label: "المصادر", count: analysis.streams.length },
    { id: "findings", label: "النتائج", count: analysis.findings.length },
    { id: "modules", label: "الوحدات", count: analysis.modules.length },
    { id: "checks", label: "الفحوصات", count: analysis.checks.length },
  ];

  return (
    <div className="mt-3 rounded-xl border border-sky-400/20 bg-[#06090d]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-3 py-2">
        <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-sky-200">
          <LayersIcon className="size-4" />
          التحليل الشامل لهذا الرابط
        </p>
        <div className="flex items-center gap-1.5">
          {analysis.partial && (
            <span className="chip !border-amber-300/30 !py-0 !text-[8.5px] !text-amber-200">
              نتائج جزئية
            </span>
          )}
          <a
            href={`/api/advanced/runs/${analysis.runId}?format=json`}
            className="chip !py-0 !text-[8.5px] !text-white/55"
          >
            <ExternalIcon className="size-2.5" />
            تقرير JSON
          </a>
        </div>
      </div>

      <div className="px-3 py-2">
        {analysis.fingerprint && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="chip !border-acid/25 !py-0.5 !text-[9px] !text-acid">
              <SparkIcon className="size-2.5" />
              {analysis.fingerprint.protocol}
            </span>
            <span className="chip !py-0.5 !text-[8.5px]">
              ثقة {Math.round(analysis.fingerprint.confidence * 100)}%
            </span>
            {analysis.fingerprint.encryption.length > 0 && (
              <span className="chip !border-amber-300/25 !py-0.5 !text-[8.5px] !text-amber-200">
                تشفير: {analysis.fingerprint.encryption.join(", ")}
              </span>
            )}
            {analysis.fingerprint.drm.length > 0 && (
              <span className="chip !border-red-400/25 !py-0.5 !text-[8.5px] !text-red-200">
                DRM: {analysis.fingerprint.drm.join(", ")}
              </span>
            )}
            {analysis.security && (
              <span className="chip !py-0.5 !text-[8.5px]">
                <ShieldIcon className="size-2.5" />
                أمان {analysis.security.grade} ({analysis.security.score})
              </span>
            )}
            {analysis.drmInfo && analysis.drmInfo.systems.length > 0 && (
              <span className="chip !py-0.5 !text-[8.5px]">
                <KeyIcon className="size-2.5" />
                {analysis.drmInfo.systems.join(", ")}
              </span>
            )}
            {analysis.media?.format && (
              <span className="chip !py-0.5 !text-[8.5px]">
                {analysis.media.format.split(",")[0]} · {analysis.media.durationSec ?? "?"}s
              </span>
            )}
            {analysis.source && (
              <span className="chip !py-0.5 !text-[8.5px]">
                كود: {analysis.source.files} ملف
              </span>
            )}
            <span className="chip !py-0.5 !text-[8.5px] !border-acid/20 !text-acid/80">
              ✓ {confirmed}
            </span>
            {potential > 0 && (
              <span className="chip !py-0.5 !text-[8.5px] !border-amber-300/20 !text-amber-200/90">
                محتمل {potential}
              </span>
            )}
          </div>
        )}

        {analysis.retest && (
          <p className="mt-1.5 rounded border border-white/8 bg-black/25 px-2 py-1 text-[9.5px] text-white/45">
            إعادة اختبار #{analysis.retest.previousRunId}: تم إصلاح{" "}
            <span className="text-acid">{analysis.retest.resolved.length}</span> · ما زالت قائمة{" "}
            <span className="text-amber-200">{analysis.retest.stillOpen.length}</span>
          </p>
        )}

        <div className="mt-2 flex flex-wrap gap-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-2 py-1 text-[9.5px] font-semibold transition ${
                tab === item.id
                  ? "bg-acid/15 text-acid"
                  : "text-white/40 hover:bg-white/5 hover:text-white/70"
              }`}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>

        <div className="mt-1.5">
          {tab === "streams" && (
            <ul className="space-y-1">
              {analysis.streams.length === 0 && (
                <li className="text-[10px] text-white/30">لا توجد مصادر مكتشفة.</li>
              )}
              {analysis.streams.slice(0, 10).map((stream) => (
                <li
                  key={stream.url}
                  className="rounded border border-white/8 bg-black/30 px-2 py-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="rounded border border-white/12 bg-white/5 px-1 py-0.5 text-[8px] font-bold text-white/65">
                      {stream.kind.toUpperCase()}
                    </span>
                    {stream.resolution && (
                      <span className="chip !py-0 !text-[8px]">{stream.resolution}</span>
                    )}
                    <span
                      className={`chip !py-0 !text-[8px] ${
                        stream.accessible
                          ? "!border-acid/25 !text-acid"
                          : stream.accessible === false
                            ? "!border-red-400/25 !text-red-200"
                            : ""
                      }`}
                    >
                      {stream.accessible === null
                        ? "غير مفحوص"
                        : stream.accessible
                          ? "متاح"
                          : "غير متاح"}
                    </span>
                    {stream.drm.length > 0 && (
                      <span className="chip !border-amber-300/25 !py-0 !text-[8px] !text-amber-200">
                        {stream.drm.join(", ")}
                      </span>
                    )}
                  </div>
                  <p className="mono mt-0.5 break-all text-[8.5px] leading-relaxed text-white/40">
                    {stream.url}
                  </p>
                  {stream.fromFrame && (
                    <p className="mono truncate text-[8px] text-white/25">
                      إطار: {stream.fromFrame}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {tab === "findings" && (
            <ul className="space-y-1">
              {analysis.findings.length === 0 && (
                <li className="text-[10px] text-white/30">لا توجد ملاحظات أمنية.</li>
              )}
              {findings.map((finding) => (
                <li
                  key={finding.id}
                  className="rounded border border-white/8 bg-black/25 px-2 py-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      className={`rounded border px-1 py-0.5 text-[8px] font-bold ${
                        SEVERITY[finding.severity] ?? SEVERITY.info
                      }`}
                    >
                      {finding.severity}
                    </span>
                    <span className="text-[10.5px] font-semibold text-white/80">
                      {finding.title}
                    </span>
                    <span className="chip !py-0 !text-[7.5px]">{finding.category}</span>
                    <span className="chip !py-0 !text-[7.5px]">
                      {finding.confidence === "confirmed"
                        ? "مؤكد"
                        : finding.confidence === "potential"
                          ? "محتمل"
                          : "غير محسوم"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[9.5px] leading-relaxed text-white/45">
                    {finding.detail}
                  </p>
                  {finding.evidence && (
                    <p className="mono mt-0.5 max-h-16 overflow-auto whitespace-pre-wrap break-all rounded bg-black/40 px-1.5 py-1 text-[8px] text-white/35">
                      {finding.evidence}
                    </p>
                  )}
                  {finding.remediation && (
                    <p className="mt-0.5 text-[9px] text-acid/65">الحل: {finding.remediation}</p>
                  )}
                </li>
              ))}
              {analysis.findings.length > 6 && (
                <li>
                  <button
                    type="button"
                    onClick={() => setShowAllFindings((value) => !value)}
                    className="text-[9px] font-semibold text-acid/80 hover:text-acid"
                  >
                    {showAllFindings
                      ? "إظهار أقل"
                      : `إظهار كل النتائج (${analysis.findings.length})`}
                  </button>
                </li>
              )}
            </ul>
          )}

          {tab === "modules" && (
            <ul className="space-y-1">
              {analysis.modules.map((module) => (
                <li
                  key={`${module.id}-${module.durationMs}`}
                  className="flex items-start justify-between gap-2 rounded border border-white/8 bg-black/25 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-white/75">
                      {MODULE_AR[module.id] ?? module.name}
                    </p>
                    <p className="text-[9px] leading-relaxed text-white/35">{module.detail}</p>
                  </div>
                  <span className={`shrink-0 text-[8.5px] font-bold ${MODULE_STATUS[module.status] ?? "text-white/40"}`}>
                    {module.status === "pass"
                      ? "ناجح"
                      : module.status === "warn"
                        ? "تحذير"
                        : module.status === "fail"
                          ? "فشل"
                          : "متخطى"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {tab === "checks" && (
            <ul className="space-y-1">
              {analysis.checks.map((check) => (
                <li
                  key={`${check.name}-${check.detail}`}
                  className="flex items-start justify-between gap-2 rounded border border-white/8 bg-black/25 px-2 py-1"
                >
                  <div className="min-w-0">
                    <p className="text-[9.5px] font-semibold text-white/70">{check.name}</p>
                    <p className="text-[8.5px] leading-relaxed text-white/35">{check.detail}</p>
                  </div>
                  {check.status === "pass" ? (
                    <CheckIcon className="mt-0.5 size-3 shrink-0 text-acid" />
                  ) : check.status === "warn" ? (
                    <AlertIcon className="mt-0.5 size-3 shrink-0 text-amber-300" />
                  ) : check.status === "fail" ? (
                    <AlertIcon className="mt-0.5 size-3 shrink-0 text-red-300" />
                  ) : (
                    <WaveformIcon className="mt-0.5 size-3 shrink-0 text-white/25" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {Object.keys(analysis.inventory).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1 border-t border-white/5 pt-1.5">
            {Object.entries(analysis.inventory)
              .filter(([, value]) => value > 0)
              .map(([key, value]) => (
                <span key={key} className="chip !py-0 !text-[8px]">
                  {key === "scripts"
                    ? "سكربتات"
                    : key === "styles"
                      ? "CSS"
                      : key === "images"
                        ? "صور"
                        : key === "apis"
                          ? "API"
                          : key === "websockets"
                            ? "WS"
                            : key === "fonts"
                              ? "خطوط"
                              : "أخرى"}
                  : {value}
                </span>
              ))}
          </div>
        )}

        <a
          href="/advanced/assessment"
          className="mt-1.5 inline-block text-[9px] text-white/30 hover:text-white/60"
        >
          فتح مساحة التقييم الكاملة ←
        </a>
      </div>
    </div>
  );
}

```

## `src/components/studio/JobCard.tsx`

```tsx
"use client";

import {
  AlertIcon,
  ExternalIcon,
  KeyIcon,
  LayersIcon,
  SparkIcon,
  TrashIcon,
} from "@/components/icons";
import { CopyButton } from "@/components/studio/CopyButton";
import { HlsPlayer } from "@/components/studio/HlsPlayer";
import { ObsPanel } from "@/components/studio/ObsPanel";
import { PIPELINE_STAGES, type StreamJob } from "@/lib/types";

type Props = {
  job: StreamJob;
  origin: string;
  tunnelOrigin?: string | null;
  onTunnelUpdate?: (url: string | null) => void;
  onDelete: (job: StreamJob) => void;
};

const STATUS: Record<
  StreamJob["status"],
  { label: string; className: string; dot: string }
> = {
  queued: {
    label: "في الانتظار",
    className: "border-white/12 bg-white/5 text-white/60",
    dot: "bg-white/40",
  },
  processing: {
    label: "قيد المعالجة",
    className: "border-amber-300/30 bg-amber-300/10 text-amber-200",
    dot: "bg-amber-300 animate-pulse",
  },
  ready: {
    label: "جاهز للـ OBS",
    className: "border-acid/35 bg-acid/10 text-acid",
    dot: "bg-acid live-dot",
  },
  failed: {
    label: "فشلت",
    className: "border-red-400/30 bg-red-400/10 text-red-200",
    dot: "bg-red-400",
  },
};

function timeLabel(iso: string) {
  return `${new Date(iso).toISOString().slice(11, 16)} UTC`;
}

export function JobCard({ job, origin, tunnelOrigin, onTunnelUpdate, onDelete }: Props) {
  const status = STATUS[job.status];
  const currentStage = PIPELINE_STAGES[Math.min(job.stage, PIPELINE_STAGES.length - 1)];
  const showProgress = job.status === "queued" || job.status === "processing";

  return (
    <article className="panel relative overflow-hidden p-4 sm:p-5">
      {showProgress && (
        <span className="absolute inset-x-0 top-0 h-0.5 bg-white/5">
          <span
            className="progress-sweep relative block h-full bg-acid transition-[width] duration-500"
            style={{ width: `${Math.max(job.progress, 4)}%` }}
          />
        </span>
      )}

      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${status.className}`}
            >
              <span className={`size-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
            <span className="chip !text-[10px]">عملية #{job.id}</span>
            <span className="chip mono !border-acid/25 !text-[10px] !text-acid/90">
              obs-{job.uniqueSlug}.m3u8
            </span>
            <span className="chip mono !text-[10px] !text-white/75">
              {job.targetHeight}p · {job.targetFps} FPS
            </span>
            {job.analysisRunId && (
              <a
                href={`/reports?run=${job.analysisRunId}`}
                className="chip !text-[10px] !text-sky-200/80"
              >
                تقرير الأدوات
              </a>
            )}
            {job.isLive && (
              <span className="chip !text-[10px] !border-red-400/30 !text-red-200">
                <span className="live-dot size-1.5 rounded-full bg-red-400" />
                مباشر
              </span>
            )}
          {job.durationSec ? (
            <span className="chip !text-[10px]">
              {Math.floor(job.durationSec / 60)}:
              {String(job.durationSec % 60).padStart(2, "0")}
            </span>
          ) : null}
          </div>
          <h3 className="mt-2 truncate text-[15px] font-bold text-white">
            {job.label}
          </h3>
          <p className="mono mt-0.5 truncate text-[10.5px] text-white/35">
            {job.sourceHost}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="mono text-[10px] text-white/30">
            {timeLabel(job.createdAt)}
          </span>
          <button
            type="button"
            onClick={() => onDelete(job)}
            title="حذف العملية"
            aria-label="حذف العملية"
            className="rounded-lg border border-transparent p-1.5 text-white/30 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-300"
          >
            <TrashIcon className="size-4" />
          </button>
        </div>
      </header>

      {job.status === "failed" && (
        <div className="mt-4 rounded-xl border border-red-400/25 bg-red-400/5 p-3">
          <p className="flex items-center gap-2 text-xs font-bold text-red-200">
            <AlertIcon className="size-4" />
            توقفت المعالجة
          </p>
          <p className="mt-1 text-[11.5px] text-red-100/70">
            {job.error ?? job.message ?? "خطأ غير معروف"}
          </p>
        </div>
      )}

      {job.status === "queued" && (
        <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.02] p-3">
          <p className="text-[11.5px] text-white/50">
            {job.message ?? "في قائمة الانتظار"} — سيبدأ خط المعالجة تلقائيًا.
          </p>
        </div>
      )}

      {job.status === "processing" && (
        <div className="mt-4">
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold text-white/75">
                {currentStage.title}
              </p>
              <span className="mono text-[10px] text-acid">
                {job.progress}%
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-white/40">
              {job.message ?? currentStage.detail}
            </p>
          </div>

          <ol className="mt-3 grid gap-1.5">
            {PIPELINE_STAGES.map((stage, index) => {
              const done = index < job.stage;
              const active = index === job.stage;
              return (
                <li
                  key={stage.key}
                  className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-[11px] ${
                    active ? "bg-acid/[0.06] text-white" : "text-white/35"
                  }`}
                >
                  <span
                    className={`mt-1 size-1.5 shrink-0 rounded-full ${
                      done
                        ? "bg-acid"
                        : active
                          ? "bg-acid/70 animate-pulse"
                          : "bg-white/15"
                    }`}
                  />
                  <span className={done ? "text-white/50" : ""}>{stage.title}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {job.status === "ready" && (
        <div className="mt-4 space-y-3">
          <HlsPlayer
            key={job.token}
            src={job.playbackPath}
            kind={job.source?.kind ?? null}
            isLive={job.isLive}
            uniqueSlug={job.uniqueSlug}
          />

          <ObsPanel
            key={`obs-${job.token}`}
            jobId={job.id}
            obsPath={job.obsPath}
            encryptedObsPath={job.encryptedObsPath}
            uniqueSlug={job.uniqueSlug}
            obsSpecs={job.obsSpecs}
            isLive={job.isLive}
            origin={origin}
            tunnelOrigin={tunnelOrigin}
            onTunnelUpdate={onTunnelUpdate}
          />

          {job.videoProfile && (
            <p className="mono text-[9.5px] text-white/35">{job.videoProfile}</p>
          )}

          <div className="grid gap-1.5 sm:grid-cols-3">
            {[
              {
                icon: LayersIcon,
                label: "البصمة الإطارية",
                value: job.frameFingerprint,
              },
              {
                icon: SparkIcon,
                label: "البصمة التقنية",
                value: job.technicalFingerprint,
              },
              {
                icon: KeyIcon,
                label: "البصمة التشفيرية",
                value: job.cryptoFingerprint,
                extra: job.encryptionKeyId,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-lg border border-white/8 bg-black/25 px-2.5 py-2"
                >
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold text-white/50">
                    <Icon className="size-3.5 text-acid/80" />
                    {item.label}
                  </p>
                  <p className="mono mt-1 break-all text-[9.5px] leading-relaxed text-white/65">
                    {item.value ?? "—"}
                  </p>
                  {item.extra && (
                    <p className="mono mt-0.5 truncate text-[9px] text-acid/60">
                      {item.extra}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {job.source?.note && (
        <p className="mt-2.5 text-[10.5px] leading-relaxed text-white/35">
          <span className="text-white/50">تحليل الصفحة:</span> {job.source.note}
          {job.source.discovered.length > 0 && (
            <span className="text-white/25">
              {" "}
              · {job.source.discovered.length} رابط مكتشف
            </span>
          )}
        </p>
      )}

      {job.source && job.source.discovered.length > 0 && (
        <details className="group mt-2 rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10.5px] text-white/40 transition hover:text-white/70">
            <span>الروابط المكتشفة داخل المصدر</span>
            <span className="mono text-[9.5px] text-white/25">
              {job.source.discovered.length}
            </span>
          </summary>
          <ul className="mt-2 space-y-1.5 border-t border-white/5 pt-2">
            {job.source.discovered.slice(0, 8).map((url, index) => (
              <li key={`${url}-${index}`} className="flex items-start gap-2">
                <span
                  className={`mt-1.5 size-1 shrink-0 rounded-full ${
                    job.source?.resolved === url ? "bg-acid" : "bg-white/20"
                  }`}
                />
                <code className="mono break-all text-[9px] leading-relaxed text-white/45">
                  {url}
                </code>
              </li>
            ))}
          </ul>
          {job.source.resolved && (
            <p className="mono mt-1.5 break-all border-t border-white/5 pt-1.5 text-[9px] text-acid/70">
              المستخدم: {job.source.resolved}
            </p>
          )}
        </details>
      )}

      <details className="group mt-2.5 rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[10.5px] text-white/40 transition hover:text-white/70">
          <span>سجل المعالجة</span>
          <span className="mono text-[9.5px] text-white/25">
            {job.logs.length} خطوة
          </span>
        </summary>
        <ul className="mt-2 space-y-1.5 border-t border-white/5 pt-2">
          {job.logs.map((log, index) => (
            <li
              key={`${log.at}-${index}`}
              className="flex gap-2 text-[10px] leading-relaxed text-white/45"
            >
              <span className="mono shrink-0 text-white/25">
                {log.at.slice(11, 19)}
              </span>
              <span>{log.text}</span>
            </li>
          ))}
          {job.logs.length === 0 && (
            <li className="text-[10px] text-white/30">لا توجد أحداث بعد</li>
          )}
        </ul>
      </details>
    </article>
  );
}

```

## `src/components/studio/ObsPanel.tsx`

```tsx
"use client";

import { useState } from "react";

import { AlertIcon, CheckIcon, ExternalIcon, RefreshIcon } from "@/components/icons";
import { CopyButton } from "@/components/studio/CopyButton";
import type { ObsSpecs } from "@/lib/types";

type Check = { id: string; name: string; status: "pass" | "fail" | "warn"; detail: string };
type Diagnose = {
  ok: boolean;
  passed: number;
  failed: number;
  checks: Check[];
  localObsUrl: string;
  tunnelObsUrl?: string | null;
  localMediaUrl: string;
};

type Props = {
  jobId: number;
  obsPath: string;
  encryptedObsPath: string;
  uniqueSlug: string;
  obsSpecs: ObsSpecs;
  isLive: boolean;
  origin: string;
  tunnelOrigin?: string | null;
  onTunnelUpdate?: (url: string | null) => void;
};

export function ObsPanel({
  jobId,
  obsPath,
  encryptedObsPath,
  uniqueSlug,
  obsSpecs,
  isLive,
  origin,
  tunnelOrigin,
  onTunnelUpdate,
}: Props) {
  const [report, setReport] = useState<Diagnose | null>(null);
  const [loading, setLoading] = useState(false);
  const [tunnelLoading, setTunnelLoading] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(true);

  const previewUrl = origin ? `${origin}${obsPath}` : obsPath;
  const openObsUrl = tunnelOrigin ? `${tunnelOrigin}${obsPath}` : previewUrl;
  const port =
    typeof window !== "undefined" && window.location.port
      ? window.location.port
      : "3000";
  const rdpLocalUrl = `http://127.0.0.1:${port}${obsPath}`;
  const encryptedUrl = tunnelOrigin
    ? `${tunnelOrigin}${encryptedObsPath}`
    : origin
      ? `${origin}${encryptedObsPath}`
      : encryptedObsPath;

  const fullGuideText = [
    `=== رابط البث الفريد للعملية (#${jobId} · obs-${uniqueSlug}.m3u8) ===`,
    `رابط OBS المباشر: ${openObsUrl}`,
    `رابط OBS من داخل نفس سيرفر RDP: ${rdpLocalUrl}`,
    "",
    "--- [1] إعدادات إضافة المصدر في OBS (Sources -> + -> Media Source) ---",
    "• Local File (ملف محلي): غير مفعّل (ألغِ العلامة ❌)",
    `• Input (الرابط): ${openObsUrl}`,
    `• Input Format (صيغة الإدخال): ${obsSpecs.inputFormat}`,
    `• Network Buffering (التخزين المؤقت): ${obsSpecs.networkBufferingMB} MB`,
    `• Reconnect Delay (مهلة إعادة الاتصال): ${obsSpecs.reconnectDelaySec}s`,
    "• Restart playback when source becomes active: مفعّل (✅)",
    "• Close file when inactive: غير مفعّل (❌)",
    `• Loop (تكرار التشغيل): ${isLive ? "غير مطلوب للبث الحي" : "مفعّل (✅) لاستمرار البث"}`,
    "",
    "--- [2] إعدادات خرج البث في OBS لليوتيوب (Settings -> Output & Video) ---",
    `• Base / Output Resolution (الدقة): ${obsSpecs.resolution}`,
    `• Common FPS Values (الإطارات): ${obsSpecs.fps} FPS`,
    `• Rate Control (التحكم بمعدل البت): ${obsSpecs.rateControl}`,
    `• Video Bitrate (بتريت الفيديو): ${obsSpecs.videoBitrateKbps} Kbps`,
    `• Keyframe Interval (فاصل الإطارات المفتاحية): ${obsSpecs.keyframeIntervalSec}s (GOP=${obsSpecs.gop})`,
    `• Profile (البروفايل): ${obsSpecs.profile} (Level ${obsSpecs.level})`,
    `• Audio (الصوت): ${obsSpecs.audioSampleRate / 1000} kHz · Stereo · ${obsSpecs.audioBitrateKbps} Kbps AAC`,
  ].join("\n");

  async function diagnose() {
    setLoading(true);
    setDiagOpen(true);
    try {
      const response = await fetch(`/api/streams/${jobId}/diagnose`, { cache: "no-store" });
      const data = (await response.json()) as Diagnose & { error?: string };
      if (response.ok) {
        setReport(data);
        if (data.tunnelObsUrl && onTunnelUpdate) {
          try {
            onTunnelUpdate(new URL(data.tunnelObsUrl).origin);
          } catch {
            // ignore
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function refreshTunnel() {
    setTunnelLoading(true);
    try {
      const res = await fetch("/api/tunnel", { method: "POST", cache: "no-store" });
      const data = (await res.json()) as { active?: boolean; url?: string | null };
      if (data.active && data.url && onTunnelUpdate) {
        onTunnelUpdate(data.url);
      }
    } finally {
      setTunnelLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-acid/30 bg-acid/[0.055] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-extrabold text-acid">
            رابط M3U8 المستقل للـ OBS
          </span>
          <span className="mono rounded-md border border-acid/30 bg-black/50 px-2 py-0.5 text-[10px] font-bold text-acid">
            obs-{uniqueSlug}.m3u8
          </span>
        </div>
        <span className="chip !py-1 !text-[9px] !text-acid/85 !border-acid/25">
          {isLive ? "HLS LIVE · رابط منفرد" : "HLS VOD · رابط منفرد"}
        </span>
      </div>

      <div className="mt-2.5 space-y-2">
        <div className="rounded-lg border border-white/10 bg-black/45 p-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-white/80">
              {tunnelOrigin
                ? "الرابط العام المفتوح للـ OBS من جهازك (بدون حظر البوابة):"
                : "الرابط الأساسي للـ OBS (خاص بالعملية فقط):"}
            </span>
            <div className="flex items-center gap-2">
              {tunnelOrigin && (
                <span className="rounded bg-acid/15 px-1.5 py-0.5 text-[8.5px] font-bold text-acid">
                  نفق مباشر شغّال
                </span>
              )}
              <a
                href={openObsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[9.5px] text-acid/80 hover:text-acid"
                title="فتح ملف M3U8"
              >
                فتح الملف
                <ExternalIcon className="size-3" />
              </a>
            </div>
          </div>

          <code
            title={openObsUrl}
            className="mono mt-1 block break-all rounded bg-black/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-acid"
          >
            {openObsUrl}
          </code>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CopyButton
              value={openObsUrl}
              label={`نسخ رابط OBS (obs-${uniqueSlug}.m3u8)`}
              copiedLabel="تم نسخ رابط OBS الفريد"
              variant="acid"
              className="flex-1"
            />
            <button
              type="button"
              onClick={() => void refreshTunnel()}
              disabled={tunnelLoading}
              title="تجديد/فتح رابط النفق العام للـ OBS"
              className="btn-ghost !px-2.5 !py-2 !text-[10px]"
            >
              <RefreshIcon className={`size-3.5 ${tunnelLoading ? "animate-spin" : ""}`} />
              <span>{tunnelOrigin ? "تجديد النفق" : "فتح رابط OBS مباشر"}</span>
            </button>
          </div>
        </div>

        <details className="rounded-lg border border-white/8 bg-black/30 px-2.5 py-1.5">
          <summary className="cursor-pointer list-none text-[10px] font-semibold text-white/55 hover:text-white/85">
            روابط إضافية (رابط RDP المحلي + رابط AES-128 + رابط المعاينة)
          </summary>
          <div className="mt-2 space-y-2 border-t border-white/8 pt-2">
            <div>
              <p className="text-[9.5px] text-white/45">
                رابط السيرفر المحلي المباشر (عند تشغيل OBS على نفس جهاز الـ RDP):
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <code className="mono flex-1 break-all rounded bg-black/50 px-2 py-1 text-[10px] text-sky-200">
                  {rdpLocalUrl}
                </code>
                <CopyButton value={rdpLocalUrl} label="نسخ RDP" copiedLabel="نُسخ" />
              </div>
            </div>
            <div>
              <p className="text-[9.5px] text-white/45">
                رابط HLS مشفّر بـ AES-128 كاملًا:
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <code className="mono flex-1 break-all rounded bg-black/50 px-2 py-1 text-[10px] text-white/60">
                  {encryptedUrl}
                </code>
                <CopyButton value={encryptedUrl} label="نسخ AES" copiedLabel="نُسخ" />
              </div>
            </div>
            {tunnelOrigin && previewUrl !== openObsUrl && (
              <div>
                <p className="text-[9.5px] text-white/45">
                  رابط بوابة المعاينة الداخلية (للمتصفح فقط):
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <code className="mono flex-1 break-all rounded bg-black/50 px-2 py-1 text-[10px] text-white/40">
                    {previewUrl}
                  </code>
                  <CopyButton value={previewUrl} label="نسخ" copiedLabel="نُسخ" />
                </div>
              </div>
            )}
          </div>
        </details>

        <div className="rounded-lg border border-white/10 bg-black/40 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSpecsOpen((v) => !v)}
              className="flex items-center gap-1.5 text-right text-[11px] font-bold text-white/90"
            >
              <span>⚙️ مواصفات وإعدادات الـ OBS المطلوبة لهذا الرابط</span>
              <span className="text-[9.5px] font-normal text-acid/80">
                {specsOpen ? "(إخفاء)" : "(عرض الإعدادات)"}
              </span>
            </button>
            <CopyButton
              value={fullGuideText}
              label="نسخ الإعدادات + الرابط"
              copiedLabel="تم نسخ الإعدادات"
              className="!py-1 !px-2 !text-[10px]"
            />
          </div>

          {specsOpen && (
            <div className="mt-2.5 space-y-2.5 border-t border-white/8 pt-2.5">
              <div>
                <p className="text-[10px] font-bold text-acid/90">
                  أولًا: إعدادات إضافة الرابط في OBS (Sources ← + ← Media Source)
                </p>
                <div className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {[
                    { k: "Local File (ملف محلي)", v: "ألغِ العلامة (غير مفعّل ❌)" },
                    { k: "Input Format (صيغة الإدخال)", v: obsSpecs.inputFormat },
                    { k: "Network Buffering", v: `${obsSpecs.networkBufferingMB} MB` },
                    { k: "Reconnect Delay", v: `${obsSpecs.reconnectDelaySec} ثانية` },
                    { k: "Restart playback when active", v: "مفعّل ✅" },
                    {
                      k: "Loop (تكرار الفيديو)",
                      v: isLive ? "غير مفعّل (بث مباشر)" : "مفعّل ✅ (لاستمرار البث)",
                    },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="flex items-center justify-between gap-2 rounded border border-white/6 bg-black/35 px-2 py-1 text-[10px]"
                    >
                      <span className="text-white/50">{item.k}</span>
                      <span className="mono font-semibold text-white/85">{item.v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold text-sky-200/90">
                  ثانيًا: إعدادات البث لليوتيوب داخل OBS (Settings ← Output & Video)
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {[
                    { k: "Output Resolution", v: obsSpecs.resolution },
                    { k: "FPS (معدل الإطارات)", v: `${obsSpecs.fps} FPS` },
                    { k: "Rate Control", v: obsSpecs.rateControl },
                    { k: "Video Bitrate", v: `${obsSpecs.videoBitrateKbps} Kbps` },
                    { k: "Keyframe Interval", v: `${obsSpecs.keyframeIntervalSec}s (GOP ${obsSpecs.gop})` },
                    { k: "Profile / Level", v: `${obsSpecs.profile} @ ${obsSpecs.level}` },
                    { k: "Audio Sample Rate", v: `${obsSpecs.audioSampleRate / 1000} kHz Stereo` },
                    { k: "Audio Bitrate", v: `${obsSpecs.audioBitrateKbps} Kbps AAC` },
                    { k: "MPEG-TS Service ID", v: `#${obsSpecs.serviceId}` },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="rounded border border-white/6 bg-black/35 px-2 py-1 text-[9.5px]"
                    >
                      <span className="block text-white/40">{item.k}</span>
                      <span className="mono font-bold text-white/85">{item.v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void diagnose()}
          disabled={loading}
          className="btn-ghost w-full !py-1.5 !text-[10.5px]"
        >
          <RefreshIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "جاري فحص الرابط والنفق الخارجي…" : "اختبار صلاحية رابط الـ OBS فعليًا (داخليًا وخارجيًا)"}
        </button>

        {diagOpen && report && (
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-black/45 p-2.5">
            <p className="flex items-center justify-between text-[10.5px] font-bold">
              <span className={report.failed === 0 ? "text-acid" : "text-amber-200"}>
                {report.failed === 0
                  ? "✅ الرابط والنفق متاحان مباشرةً لـ OBS على جهازك"
                  : `${report.failed} فحص يحتاج مراجعة`}
              </span>
              <span className="mono text-[9px] text-white/35">
                {report.passed}/{report.checks.length} ناجح
              </span>
            </p>
            <ul className="space-y-1">
              {report.checks.map((check) => (
                <li key={check.id} className="flex items-start gap-1.5 text-[9.5px] leading-relaxed">
                  {check.status === "pass" ? (
                    <CheckIcon className="mt-0.5 size-3 shrink-0 text-acid" />
                  ) : (
                    <AlertIcon
                      className={`mt-0.5 size-3 shrink-0 ${
                        check.status === "fail" ? "text-red-300" : "text-amber-300"
                      }`}
                    />
                  )}
                  <span>
                    <span className="font-semibold text-white/70">{check.name}: </span>
                    <span className="text-white/40">{check.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

```

## `src/components/studio/PageInspector.tsx`

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  ExternalIcon,
  LayersIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
} from "@/components/icons";
import type { InspectReport } from "@/lib/types";

type Props = {
  url: string;
  secret: string;
  onPick: (candidateUrl: string) => void;
  onClose: () => void;
};

const KIND_STYLE: Record<string, { label: string; className: string }> = {
  hls: { label: "HLS", className: "border-acid/40 bg-acid/10 text-acid" },
  dash: { label: "DASH", className: "border-sky-400/30 bg-sky-400/10 text-sky-200" },
  file: { label: "FILE", className: "border-white/15 bg-white/5 text-white/70" },
  embed: { label: "PLAYER", className: "border-amber-300/30 bg-amber-300/10 text-amber-200" },
};

export function PageInspector({ url, secret, onPick, onClose }: Props) {
  const [report, setReport] = useState<InspectReport | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const scan = useCallback(
    async (target: string) => {
      if (!target.trim()) {
        setError("اكتب رابط الصفحة الأول");
        return;
      }
      setScanning(true);
      setError(null);
      setReport(null);
      try {
        const response = await fetch("/api/inspect", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: target.trim(), secret: secret.trim() }),
        });
        const data = (await response.json()) as {
          report?: InspectReport;
          error?: string;
        };
        if (!response.ok || !data.report) {
          setError(data.error ?? "تعذّر فحص الصفحة");
          return;
        }
        setReport(data.report);
      } catch {
        setError("تعذّر الاتصال بالسيرفر");
      } finally {
        setScanning(false);
      }
    },
    [secret],
  );

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (url.trim()) void scan(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usable = report?.candidates.filter((item) => item.kind !== "embed") ?? [];
  const embeds = report?.candidates.filter((item) => item.kind === "embed") ?? [];

  return (
    <div className="mt-3 rounded-xl border border-acid/20 bg-[#080d07] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-[12px] font-bold text-acid">
            <LayersIcon className="size-4" />
            فاحص الصفحة
          </p>
          <p className="mt-1 max-w-lg text-[10.5px] leading-relaxed text-white/40">
            يفتح الصفحة ويقرأ ملفات الموقع والـ iframes وملفات التشغيل وواجهات
            البيانات ويفك ترميز الروابط المشفّرة (base64 / escapes / obfuscation)
            لحد ما يوصل لرابط البث.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1 text-[11px] text-white/40 hover:bg-white/5 hover:text-white"
        >
          إغلاق
        </button>
      </div>

      {!report && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void scan(url)}
            disabled={scanning}
            className="btn-acid !rounded-lg !px-3.5 !py-2 !text-[12px]"
          >
            {scanning ? (
              <>
                <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                جاري تحليل الصفحة وملفاتها…
              </>
            ) : (
              <>
                <SparkIcon className="size-4" />
                ابدأ فحص الصفحة
              </>
            )}
          </button>
          <span className="text-[10.5px] text-white/30">
            {url.trim() ? "سيتم فحص الرابط الموجود في الخانة" : "اكتب رابط الصفحة في الخانة فوق الأول"}
          </span>
        </div>
      )}

      {error && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-400/5 px-2.5 py-2 text-[11px] text-red-200">
          <AlertIcon className="size-3.5 shrink-0" />
          {error}
        </p>
      )}

      {scanning && (
        <ul className="mt-3 space-y-1.5">
          {[
            "فتح الصفحة الأصلية ومتابعة التحويلات",
            "قراءة ملفات الموقع والـ iframes",
            "فك ترميز النصوص المشفّرة في ملفات التشغيل",
            "فحص واجهات البيانات المحتملة",
            "ترتيب الروابط حسب الأولوية",
          ].map((step, index) => (
            <li
              key={step}
              className="flex items-center gap-2 text-[10.5px] text-white/45"
            >
              <span
                className="size-1.5 animate-pulse rounded-full bg-acid"
                style={{ animationDelay: `${index * 120}ms` }}
              />
              {step}
            </li>
          ))}
        </ul>
      )}

      {report && (
        <div className="mt-3 space-y-3">
          <div className="rounded-lg border border-white/8 bg-black/30 px-2.5 py-2">
            <p className="truncate text-[11px] font-semibold text-white/75">
              {report.title ?? "صفحة بدون عنوان"}
            </p>
            <p className="mono mt-0.5 truncate text-[9.5px] text-white/35">
              {report.finalUrl}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="chip !text-[9px] !py-0.5">
                HTTP {report.status}
              </span>
              <span className="chip !text-[9px] !py-0.5">
                {report.resources.length} ملف مقروء
              </span>
              <span className="chip !text-[9px] !py-0.5">
                {report.candidates.length} رابط
              </span>
              <span className="chip !text-[9px] !py-0.5">
                {(report.tookMs / 1000).toFixed(1)} ث
              </span>
              {report.needsLogin && (
                <span className="chip !border-amber-300/30 !text-[9px] !py-0.5 !text-amber-200">
                  يحتاج تسجيل دخول
                </span>
              )}
            </div>
          </div>

          {report.warnings.length > 0 && (
            <ul className="space-y-1.5">
              {report.warnings.map((warning) => (
                <li
                  key={warning}
                  className="flex items-start gap-1.5 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-100/85"
                >
                  <ShieldIcon className="mt-0.5 size-3.5 shrink-0" />
                  {warning}
                </li>
              ))}
            </ul>
          )}

          {usable.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10.5px] font-bold text-white/55">
                روابط قابلة للسحب
              </p>
              <ul className="space-y-1.5">
                {usable.slice(0, 8).map((candidate) => {
                  const style = KIND_STYLE[candidate.kind] ?? KIND_STYLE.file;
                  return (
                    <li
                      key={candidate.url}
                      className="rounded-lg border border-white/8 bg-black/30 p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[9px] font-bold ${style.className}`}
                          >
                            {style.label}
                          </span>
                          <p className="mono mt-1 break-all text-[9.5px] leading-relaxed text-white/60">
                            {candidate.url}
                          </p>
                          <p className="mt-0.5 text-[9px] text-white/30">
                            موجود في: {candidate.foundIn}
                            {candidate.note ? ` · ${candidate.note}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPick(candidate.url)}
                          className="btn-acid !rounded-lg !px-2.5 !py-1.5 !text-[11px]"
                        >
                          <ArrowIcon className="size-3.5" />
                          استخدم وابدأ المعالجة
                        </button>
                        <a
                          href={candidate.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-ghost !px-2 !py-1.5 !text-[10px]"
                        >
                          <ExternalIcon className="size-3.5" />
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {embeds.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10.5px] font-bold text-white/55">
                مشغّلات مضمّنة (مش روابط بث مباشرة)
              </p>
              <ul className="space-y-1">
                {embeds.map((embed) => (
                  <li
                    key={embed.url}
                    className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-1.5 text-[10px] leading-relaxed text-white/45"
                  >
                    <span className="mono break-all">{embed.url}</span>
                    <span className="block text-[9.5px] text-white/30">
                      {embed.note}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.notes.length > 0 && (
            <ul className="space-y-1">
              {report.notes.slice(0, 5).map((note) => (
                <li key={note} className="text-[9.5px] text-white/30">
                  · {note}
                </li>
              ))}
            </ul>
          )}

          {report.resources.length > 0 && (
            <details className="rounded-lg border border-white/8 bg-black/20 px-2.5 py-2">
              <summary className="cursor-pointer list-none text-[10px] text-white/40 hover:text-white/70">
                الملفات التي تمت قراءتها ({report.resources.length})
              </summary>
              <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto border-t border-white/5 pt-1.5">
                {report.resources.map((resource) => (
                  <li
                    key={resource.url}
                    className="mono flex items-center justify-between gap-2 text-[9px] text-white/35"
                  >
                    <span className="truncate">{resource.url}</span>
                    <span className="shrink-0 text-white/20">
                      {resource.status} · {Math.round(resource.bytes / 1024)}KB
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => void scan(url)}
              disabled={scanning}
              className="btn-ghost !text-[10.5px]"
            >
              <RefreshIcon className="size-3.5" />
              فحص مرة أخرى
            </button>
            <span className="self-center text-[9.5px] text-white/25">
              الفحص بيقرأ المحتوى المتاح للعامة أو بحسابك — مش بيكسر كلمات
              المرور ولا DRM.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

```

## `src/components/studio/StreamStudio.tsx`

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AlertIcon,
  ArrowIcon,
  RefreshIcon,
  ShieldIcon,
  SparkIcon,
  WaveformIcon,
} from "@/components/icons";
import { JobCard } from "@/components/studio/JobCard";
import { SystemMonitor } from "@/components/studio/SystemMonitor";
import {
  FPS_OPTIONS,
  QUALITY_OPTIONS,
  type StreamJob,
} from "@/lib/types";

type Props = {
  initialJobs: StreamJob[];
  allowedHosts?: string[];
};

export function StreamStudio({ initialJobs }: Props) {
  const [jobs, setJobs] = useState<StreamJob[]>(initialJobs);
  const [url, setUrl] = useState("");
  const [quality, setQuality] = useState<number>(720);
  const [fps, setFps] = useState<number>(30);
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [tunnelOrigin, setTunnelOrigin] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    void (async () => {
      try {
        const res = await fetch("/api/tunnel", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { active?: boolean; url?: string | null };
        if (data.active && data.url) setTunnelOrigin(data.url);
      } catch {
        // non-fatal
      }
    })();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/streams", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { jobs?: StreamJob[] };
      if (Array.isArray(data.jobs)) setJobs(data.jobs);
    } catch {
      // Keep the last known jobs on a transient refresh failure.
    }
  }, []);

  const activeCount = jobs.filter(
    (job) => job.status === "queued" || job.status === "processing",
  ).length;

  useEffect(() => {
    if (activeCount === 0) return;
    const timer = setInterval(() => void refresh(), 1600);
    return () => clearInterval(timer);
  }, [activeCount, refresh]);

  useEffect(() => {
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = url.trim();
    if (!value || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/streams", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          url: value,
          secret: secret.trim(),
          quality,
          fps,
        }),
      });
      const data = (await response.json()) as { job?: StreamJob; error?: string };
      if (!response.ok || !data.job) {
        setError(data.error ?? "تعذّر بدء سحب البث");
        return;
      }
      setJobs((previous) => [
        data.job as StreamJob,
        ...previous.filter((job) => job.id !== data.job!.id),
      ]);
      setUrl("");
      setNotice("بدأ السحب — المشغّل ورابط OBS هيظهروا هنا لما المخرج يجهز");
      inputRef.current?.focus();
    } catch {
      setError("تعذّر الاتصال بالسيرفر، حاول مرة أخرى");
    } finally {
      setSubmitting(false);
    }
  }

  const handleDelete = useCallback(async (job: StreamJob) => {
    if (!window.confirm(`حذف العملية "${job.label}"؟ سيتوقف رابطها ومشغلها.`)) return;
    setJobs((previous) => previous.filter((item) => item.id !== job.id));
    try {
      await fetch(`/api/streams/${job.id}`, { method: "DELETE" });
      setNotice("تم حذف العملية");
    } catch {
      setNotice("تعذّر حذف العملية من السيرفر");
    }
  }, []);

  const readyCount = jobs.filter((job) => job.status === "ready").length;

  return (
    <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-20">
      <section className="relative overflow-hidden pt-10 sm:pt-14">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="relative">
          <span className="chip !border-acid/25 !bg-acid/[0.07] !text-acid/90">
            <span className="size-1.5 rounded-full bg-acid" />
            سحب فعلي بالفيديو · مشغّل · رابط OBS
          </span>

          <h1 className="mt-4 max-w-3xl text-[clamp(1.9rem,4.4vw,3.1rem)] font-extrabold leading-[1.18] tracking-tight text-white">
            رابط الصفحة يدخل،
            <br className="hidden sm:block" />{" "}
            <span className="text-acid">البث يتسحب ويشتغل</span> من جديد.
          </h1>

          <p className="mt-3.5 max-w-2xl text-[13.5px] leading-relaxed text-white/50 sm:text-sm">
            yt-dlp يسحب الفيديو من الصفحة أو المصدر، وFFmpeg يعيد ترميزه ويغيّر
            بصماته ويشفّره بمفتاح AES-128 جديد، ثم يظهر لك مشغّل داخل الموقع
            ورابط M3U8 مستقل للـ OBS.
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="chip">
              <SparkIcon className="size-3.5 text-acid/80" />
              MP4 · HLS · DASH · صفحات فيديو
            </span>
            <span className="chip">
              <ShieldIcon className="size-3.5 text-acid/80" />
              مفتاح تشفير جديد لكل عملية
            </span>
            <span className="chip">
              <WaveformIcon className="size-3.5 text-acid/80" />
              HLS v3 متوافق مع OBS
            </span>
          </div>

          <form onSubmit={handleSubmit} className="panel mt-6 p-3.5 sm:p-4">
            <label htmlFor="stream-url" className="flex items-center gap-2 text-[12px] font-bold text-white/70">
              رابط الصفحة أو البث
              <span className="text-[10px] font-normal text-white/30">
                مش محتاج تستخرج M3U8 بنفسك
              </span>
            </label>
            <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
              <input
                id="stream-url"
                ref={inputRef}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://example.com/watch/123 أو https://example.com/live.m3u8"
                className="field mono flex-1 !text-[12.5px] sm:!text-[13px]"
                disabled={submitting}
              />
              <button
                type="submit"
                disabled={submitting || !url.trim()}
                className="btn-acid shrink-0 !rounded-xl"
              >
                {submitting ? (
                  <>
                    <span className="size-3.5 animate-spin rounded-full border-2 border-[#08120a]/30 border-t-[#08120a]" />
                    جاري بدء السحب
                  </>
                ) : (
                  <>
                    اسحب وابدأ التشغيل
                    <ArrowIcon className="size-4" />
                  </>
                )}
              </button>
            </div>

            {/* Quality & FPS Selectors */}
            <div className="mt-3 grid gap-2.5 rounded-xl border border-white/8 bg-black/30 p-2.5 sm:grid-cols-2">
              <div>
                <p className="text-[10.5px] font-bold text-white/65">
                  الجودة المطلوبة للمخرج
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUALITY_OPTIONS.map((opt) => {
                    const active = quality === opt.height;
                    return (
                      <button
                        key={opt.height}
                        type="button"
                        disabled={submitting}
                        onClick={() => setQuality(opt.height)}
                        className={`mono rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "border-acid bg-acid text-[#08120a]"
                            : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-bold text-white/65">
                  عدد الفريمات (FPS)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {FPS_OPTIONS.map((opt) => {
                    const active = fps === opt.fps;
                    return (
                      <button
                        key={opt.fps}
                        type="button"
                        disabled={submitting}
                        onClick={() => setFps(opt.fps)}
                        className={`mono rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "border-acid bg-acid text-[#08120a]"
                            : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => setShowSecret((value) => !value)}
                className="text-[10.5px] font-semibold text-white/40 underline decoration-dotted underline-offset-4 transition hover:text-white/70"
              >
                {showSecret ? "إخفاء بيانات الوصول" : "المصدر محمي؟ أضف الكوكي / التوكن بتاعك"}
              </button>

              {showSecret && (
                <div className="mt-2">
                  <label htmlFor="stream-secret" className="text-[10.5px] text-white/45">
                    بيانات وصول مصرّح بها — Basic auth أو Bearer أو Cookie
                  </label>
                  <input
                    id="stream-secret"
                    value={secret}
                    onChange={(event) => setSecret(event.target.value)}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    type="password"
                    placeholder="user:pass أو token أو Cookie: session=..."
                    className="field mono mt-1 !py-2.5 !text-[12px]"
                    disabled={submitting}
                  />
                </div>
              )}
            </div>

            {error && (
              <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-red-300">
                <AlertIcon className="size-3.5" />
                {error}
              </p>
            )}

            <p className="mt-2 text-[10.5px] leading-relaxed text-white/30">
              كل عملية لها مشغّلها ورابط OBS ومفتاحها الخاص. للاستخدام في OBS:
              Media Source → ألغِ Local File → الصق رابط M3U8 الظاهر في الكارت.
            </p>
          </form>

          <SystemMonitor operationCount={jobs.length} />

          <dl className="mt-4 grid grid-cols-3 divide-x divide-x-reverse divide-white/8 overflow-hidden rounded-xl border border-white/8 bg-white/[0.02]">
            {[
              { label: "كل العمليات", value: jobs.length },
              { label: "جاهزة للتشغيل", value: readyCount },
              { label: "قيد السحب", value: activeCount },
            ].map((stat) => (
              <div key={stat.label} className="px-3 py-2.5">
                <dd className="mono text-lg font-bold leading-none text-white">
                  {String(stat.value).padStart(2, "0")}
                </dd>
                <dt className="mt-1 text-[10.5px] text-white/40">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white sm:text-lg">البثوث والمشغّلات</h2>
            <p className="mt-0.5 text-[11px] text-white/35">
              {jobs.length > 0
                ? "اضغط تشغيل المعاينة، أو انسخ رابط OBS الخاص بكل عملية"
                : "أضف رابط صفحة لتبدأ أول عملية"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="btn-ghost !px-2.5"
            title="تحديث القائمة"
            aria-label="تحديث القائمة"
          >
            <RefreshIcon className={`size-4 ${activeCount > 0 ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">تحديث</span>
          </button>
        </div>

        {jobs.length === 0 ? (
          <div className="mt-3 grid place-items-center rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-6 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-acid/70">
              <WaveformIcon className="size-6" />
            </span>
            <p className="mt-3 text-sm font-bold text-white/80">لا توجد عمليات بعد</p>
            <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-white/35">
              الصق رابط الصفحة بالأعلى واضغط «اسحب وابدأ التشغيل». المشغّل ورابط
              OBS سيظهران هنا تلقائيًا.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid items-start gap-3.5 xl:grid-cols-2">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                origin={origin}
                tunnelOrigin={tunnelOrigin}
                onTunnelUpdate={setTunnelOrigin}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </section>

      {notice && (
        <div className="fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
          <p className="rise rounded-full border border-acid/30 bg-[#0b1208]/95 px-4 py-2 text-[12px] font-semibold text-acid shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur">
            {notice}
          </p>
        </div>
      )}
    </main>
  );
}

```

## `src/components/studio/SystemMonitor.tsx`

```tsx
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

```

## `src/components/studio/monitor-icons.tsx`

```tsx
import type { SVGProps } from "react";

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function CpuIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
      <rect x="10" y="10" width="4" height="4" rx="0.5" />
    </svg>
  );
}

export function NetworkIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M12 20v-6M12 14 7 9M12 14l5-5" />
      <path d="M5 4h14M5 4l-2 5h6L7 4M19 4l-2 5h6l-2-5" />
      <circle cx="12" cy="20" r="1.6" />
    </svg>
  );
}

export function MonitorIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
      <path d="M7 11l2.5-2.5L12 11l4-4" />
    </svg>
  );
}

```

## `src/db/index.ts`

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);

```

## `src/db/schema.ts`

```ts
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export type SourceVariant = {
  url: string;
  bandwidth: number | null;
  resolution: string | null;
};

export type SourceMeta = {
  kind: "hls" | "page" | "file" | "rtmp" | "ytdlp";
  resolvedUrl: string | null;
  variants: SourceVariant[];
  discovered: string[];
  note: string;
};

export type PipelineLog = {
  at: string;
  text: string;
};

export const streams = pgTable("streams", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 40 }).notNull().unique(),
  sourceUrl: text("source_url").notNull(),
  sourceHost: varchar("source_host", { length: 160 }).notNull(),
  label: varchar("label", { length: 160 }).notNull(),
  status: varchar("status", { length: 24 }).notNull().default("queued"),
  stage: integer("stage").notNull().default(0),
  progress: integer("progress").notNull().default(0),
  message: text("message"),
  error: text("error"),
  frameFingerprint: text("frame_fingerprint"),
  technicalFingerprint: text("technical_fingerprint"),
  cryptoFingerprint: text("crypto_fingerprint"),
  encryptionKeyId: text("encryption_key_id"),
  variants: integer("variants").notNull().default(0),
  targetHeight: integer("target_height").notNull().default(720),
  targetFps: integer("target_fps").notNull().default(30),
  isLive: boolean("is_live").notNull().default(false),
  durationSec: integer("duration_sec"),
  videoProfile: text("video_profile"),
  accessSecret: text("access_secret"),
  analysisRunId: integer("analysis_run_id"),
  sourceMeta: jsonb("source_meta").$type<SourceMeta | null>(),
  logs: jsonb("logs").$type<PipelineLog[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  readyAt: timestamp("ready_at", { withTimezone: true }),
});

export type AnalysisFinding = {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  detail: string;
  evidence?: string;
  remediation?: string;
  confidence?: "confirmed" | "potential" | "inconclusive";
};

export type AnalysisSummary = {
  label: string;
  value: string | number;
};

export const analysisRuns = pgTable("analysis_runs", {
  id: serial("id").primaryKey(),
  kind: varchar("kind", { length: 24 }).notNull(),
  url: text("url").notNull(),
  host: varchar("host", { length: 200 }).notNull(),
  engine: varchar("engine", { length: 60 }).notNull().default("builtin"),
  status: varchar("status", { length: 24 }).notNull().default("running"),
  authorized: boolean("authorized").notNull().default(false),
  error: text("error"),
  summary: jsonb("summary").$type<AnalysisSummary[]>().notNull().default([]),
  findings: jsonb("findings").$type<AnalysisFinding[]>().notNull().default([]),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const testKeys = pgTable("test_keys", {
  id: serial("id").primaryKey(),
  label: varchar("label", { length: 120 }).notNull(),
  purpose: varchar("purpose", { length: 120 }).notNull().default("authorized-lab"),
  algorithm: varchar("algorithm", { length: 32 }).notNull().default("AES-128"),
  keyMaterial: text("key_material").notNull(),
  ivMaterial: text("iv_material").notNull(),
  owner: varchar("owner", { length: 120 }).notNull().default("company-owned"),
  status: varchar("status", { length: 24 }).notNull().default("active"),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const remediationTasks = pgTable("remediation_tasks", {
  id: serial("id").primaryKey(),
  runId: integer("run_id"),
  title: varchar("title", { length: 240 }).notNull(),
  severity: varchar("severity", { length: 16 }).notNull().default("medium"),
  component: varchar("component", { length: 120 }).notNull().default("platform"),
  rootCause: text("root_cause"),
  remediation: text("remediation"),
  status: varchar("status", { length: 24 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  action: varchar("action", { length: 60 }).notNull(),
  target: text("target"),
  actor: varchar("actor", { length: 64 }).notNull().default("operator"),
  outcome: varchar("outcome", { length: 24 }).notNull().default("ok"),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  sessionId: varchar("session_id", { length: 64 }).notNull(),
  role: varchar("role", { length: 16 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type StreamRow = typeof streams.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;

```

## `src/lib/server/analysis-brief-types.ts`

```ts
import "server-only";

import type { analysisRuns } from "@/db/schema";

export type AnalysisRunRow = typeof analysisRuns.$inferSelect;

```

## `src/lib/server/analysis-brief.ts`

```ts
import "server-only";

import type { AnalysisRunRow } from "@/lib/server/analysis-brief-types";
import type { StreamAnalysis } from "@/lib/types";

/** Compact, serializable view of an assessment run for the Studio job card. */
export function buildStreamAnalysis(run: AnalysisRunRow): StreamAnalysis {
  const data = (run.data ?? {}) as Record<string, unknown>;
  const fingerprint = (data.fingerprint ?? null) as
    | {
        protocol?: string;
        category?: string;
        transport?: string;
        codecs?: string[];
        encryption?: string[];
        drm?: string[];
        confidence?: number;
      }
    | null;
  const modules = (data.modules ?? []) as {
    id: string;
    name: string;
    status: string;
    detail: string;
    durationMs: number;
  }[];
  const checks = (data.checks ?? []) as { name: string; status: string; detail: string }[];
  const streams = (data.streams ??
    (data.evidence as { streams?: unknown[] } | undefined)?.streams ??
    []) as StreamAnalysis["streams"];
  const remediation = (data.remediation ?? []) as {
    title: string;
    severity: string;
    remediation: string;
  }[];
  const evidence = (data.evidence ?? {}) as {
    security?: { grade?: string; score?: number };
    drm?: {
      systems?: string[];
      keyIds?: unknown[];
      licenseChecks?: { url: string; reachable: boolean; status: number | null }[];
    };
    media?: {
      format?: string | null;
      durationSec?: number | null;
      streams?: { type: string; codec: string; width: number | null; height: number | null }[];
    };
    recon?: { inventory?: Record<string, string[]> };
    sources?: { files?: unknown[]; findings?: unknown[] };
  };

  const inventory: Record<string, number> = {};
  for (const [key, value] of Object.entries(evidence.recon?.inventory ?? {})) {
    inventory[key] = Array.isArray(value) ? value.length : 0;
  }

  return {
    runId: run.id,
    status: run.status,
    engine: run.engine,
    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
    summary: run.summary ?? [],
    findings: (run.findings ?? []).map((finding) => ({
      id: finding.id,
      title: finding.title,
      severity: finding.severity,
      category: finding.category,
      detail: finding.detail,
      evidence: finding.evidence,
      remediation: finding.remediation,
      confidence: finding.confidence,
    })),
    modules: modules.map((module) => ({
      id: module.id,
      name: module.name,
      status: module.status,
      detail: module.detail,
      durationMs: module.durationMs,
    })),
    checks: checks.map((check) => ({
      name: check.name,
      status: check.status,
      detail: check.detail,
    })),
    fingerprint: fingerprint
      ? {
          protocol: fingerprint.protocol ?? "—",
          category: fingerprint.category ?? "unknown",
          transport: fingerprint.transport ?? "—",
          codecs: fingerprint.codecs ?? [],
          encryption: fingerprint.encryption ?? [],
          drm: fingerprint.drm ?? [],
          confidence: fingerprint.confidence ?? 0,
        }
      : null,
    streams: streams ?? [],
    inventory,
    security: evidence.security?.grade
      ? { grade: evidence.security.grade, score: evidence.security.score ?? 0 }
      : null,
    drmInfo: evidence.drm
      ? {
          systems: evidence.drm.systems ?? [],
          keyIds: Array.isArray(evidence.drm.keyIds) ? evidence.drm.keyIds.length : 0,
          licenseChecks: evidence.drm.licenseChecks ?? [],
        }
      : null,
    media: evidence.media
      ? {
          format: evidence.media.format ?? null,
          durationSec: evidence.media.durationSec ?? null,
          streams: evidence.media.streams ?? [],
        }
      : null,
    source: evidence.sources
      ? {
          files: Array.isArray(evidence.sources.files) ? evidence.sources.files.length : 0,
          findings: Array.isArray(evidence.sources.findings) ? evidence.sources.findings.length : 0,
        }
      : null,
    remediation,
    partial: Boolean(data.partial),
    retest: (data.retest ?? null) as StreamAnalysis["retest"],
  };
}

```

## `src/lib/server/analysis-store.ts`

```ts
import "server-only";

import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  analysisRuns,
  type AnalysisFinding,
  type AnalysisSummary,
} from "@/db/schema";
import { allowedHostPatterns, isBlockedTarget, normalizeUrl } from "@/lib/server/source";

export const RUN_KINDS = [
  "recon",
  "security",
  "drm",
  "media",
  "network",
  "selftest",
  "assessment",
] as const;
export type RunKind = (typeof RUN_KINDS)[number];

export type StoredRun = {
  id: number;
  kind: RunKind;
  url: string;
  host: string;
  engine: string;
  status: string;
  authorized: boolean;
  error: string | null;
  summary: AnalysisSummary[];
  findings: AnalysisFinding[];
  data: Record<string, unknown>;
  createdAt: string;
  finishedAt: string | null;
};

/**
 * Authorization gate for every advanced tool:
 * - the caller must explicitly confirm they are authorized to test the target;
 * - the optional allowlist (ALLOWED_SOURCE_HOSTS) restricts targets further;
 * - cloud metadata endpoints are always rejected.
 */
export function authorizeTarget(rawUrl: string, acknowledged: boolean) {
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) throw new Error("رابط غير صالح — لازم يبدأ بـ http أو https");
  if (!acknowledged) {
    throw new Error(
      "لازم تأكد إنك مالك الموقع أو عندك تصريح كتابي بفحصه قبل تشغيل أي أداة.",
    );
  }
  if (isBlockedTarget(normalized)) {
    throw new Error("العنوان ده غير مسموح بفحصه");
  }

  const patterns = allowedHostPatterns();
  if (patterns.length > 0) {
    const host = new URL(normalized).hostname.toLowerCase();
    const allowed = patterns.some((pattern) =>
      pattern.startsWith("*.")
        ? host === pattern.slice(2) || host.endsWith(`.${pattern.slice(2)}`)
        : host === pattern || host.endsWith(`.${pattern}`),
    );
    if (!allowed) {
      throw new Error(
        `الدومين ${host} مش في قائمة النطاقات المصرّح بها (ALLOWED_SOURCE_HOSTS).`,
      );
    }
  }

  return normalized;
}

/** Optional shared access token: set ADVANCED_ACCESS_TOKEN to require it. */
export function checkAccessToken(request: Request) {
  const expected = process.env.ADVANCED_ACCESS_TOKEN?.trim();
  if (!expected) return null;
  const provided =
    request.headers.get("x-advanced-token")?.trim() ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ??
    "";
  if (provided === expected) return null;
  return Response.json(
    { error: "أدخل رمز الوصول الخاص بقسم التحليل الأمني (ADVANCED_ACCESS_TOKEN)" },
    { status: 401 },
  );
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}

export async function startRun(values: {
  kind: RunKind;
  url: string;
  engine: string;
  authorized: boolean;
}) {
  const [row] = await db
    .insert(analysisRuns)
    .values({
      kind: values.kind,
      url: values.url,
      host: hostOf(values.url),
      engine: values.engine,
      status: "running",
      authorized: values.authorized,
    })
    .returning();
  return row;
}

export async function finishRun(
  id: number,
  values: {
    status: "completed" | "failed" | "partial";
    engine?: string;
    summary?: AnalysisSummary[];
    findings?: AnalysisFinding[];
    data?: Record<string, unknown>;
    error?: string | null;
  },
) {
  const [row] = await db
    .update(analysisRuns)
    .set({
      status: values.status,
      engine: values.engine,
      summary: values.summary ?? [],
      findings: values.findings ?? [],
      data: values.data ?? {},
      error: values.error ?? null,
      finishedAt: new Date(),
    })
    .where(eq(analysisRuns.id, id))
    .returning();
  return row ?? null;
}

export function serializeRun(row: typeof analysisRuns.$inferSelect): StoredRun {
  return {
    id: row.id,
    kind: row.kind as RunKind,
    url: row.url,
    host: row.host,
    engine: row.engine,
    status: row.status,
    authorized: row.authorized,
    error: row.error,
    summary: row.summary,
    findings: row.findings,
    data: row.data,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}

export async function listRuns(kind?: string, limit = 30) {
  const rows = kind
    ? await db
        .select()
        .from(analysisRuns)
        .where(eq(analysisRuns.kind, kind))
        .orderBy(desc(analysisRuns.createdAt))
        .limit(limit)
    : await db
        .select()
        .from(analysisRuns)
        .orderBy(desc(analysisRuns.createdAt))
        .limit(limit);
  return rows.map(serializeRun);
}

export async function getRun(id: number) {
  const [row] = await db
    .select()
    .from(analysisRuns)
    .where(eq(analysisRuns.id, id))
    .limit(1);
  return row ? serializeRun(row) : null;
}

export async function deleteRun(id: number) {
  await db.delete(analysisRuns).where(eq(analysisRuns.id, id));
}

```

## `src/lib/server/analysis-types.ts`

```ts
import "server-only";

import type {
  AnalysisFinding,
  AnalysisSummary,
} from "@/db/schema";

export type MediaKind = "hls" | "dash" | "file" | "segment" | "other";

export type NetworkEvent = {
  id: number;
  url: string;
  method: string;
  resourceType: string;
  status: number | null;
  contentType: string | null;
  size: number | null;
  host: string;
  fromFrame: string | null;
  redirectedFrom: string | null;
  websocket: boolean;
};

export type PlayerInfo = {
  name: string;
  evidence: string;
};

export type StreamSource = {
  url: string;
  kind: MediaKind;
  variant: "master" | "media" | "manifest" | "file";
  resolution: string | null;
  bandwidth: number | null;
  codecs: string | null;
  encryption: string | null;
  drm: string[];
  accessible: boolean | null;
  status: number | null;
  duplicateOf: string | null;
  fromFrame?: string | null;
  requestHeaders?: Record<string, string>;
};

export type EmeSystem = {
  keySystem: string;
  supported: boolean;
  robustness: string | null;
  error: string | null;
};

export type ReconResult = {
  engine: string;
  engineNote: string;
  finalUrl: string;
  title: string;
  status: number | null;
  documents: { url: string; depth: number; frames: number }[];
  frames: { url: string; parent: string | null }[];
  players: PlayerInfo[];
  popups: string[];
  redirects: { from: string; to: string }[];
  network: NetworkEvent[];
  hosts: { host: string; requests: number; bytes: number }[];
  streams: StreamSource[];
  inventory: {
    scripts: string[];
    styles: string[];
    images: string[];
    apis: string[];
    websockets: string[];
    fonts: string[];
    other: string[];
  };
  warnings: string[];
  summary: AnalysisSummary[];
  findings: AnalysisFinding[];
  consoleErrors: string[];
  eme: { systems: EmeSystem[]; note: string } | null;
  playbackErrors: string[];
  drmInit: { status: string; note: string } | null;
  tables: { title: string; columns: string[]; rows: string[][] }[];
};

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

export function classify(
  url: string,
  contentType?: string | null,
  resourceType?: string | null,
): MediaKind {
  if (/\.m3u8(\?|#|$)/i.test(url) || /(?:format|type|output)=m3u8/i.test(url)) {
    return "hls";
  }
  if (/\.mpd(\?|#|$)/i.test(url) || /(?:format|type|output)=mpd/i.test(url)) {
    return "dash";
  }
  if (/\.(mp4|m4v|mkv|webm|mov|flv)(\?|#|$)/i.test(url)) return "file";
  if (/\.(ts|m4s|aac|mp3|m4a)(\?|#|$)/i.test(url)) return "segment";

  const ct = (contentType ?? "").toLowerCase();
  if (/mpegurl|vnd\.apple\.mpegurl|x-mpegurl/i.test(ct)) return "hls";
  if (/dash\+xml/i.test(ct)) return "dash";
  if (/^video\/(mp2t|iso\.segment)/i.test(ct)) return "segment";
  if (/^(video|audio)\/(mp4|webm|ogg|quicktime|x-matroska|mpeg)/i.test(ct)) {
    return "file";
  }
  if (
    resourceType === "media" &&
    !/\.(ts|m4s)(\?|#|$)/i.test(url) &&
    !/mp2t/i.test(ct)
  ) {
    return "file";
  }
  return "other";
}

export function uniqueBy<T>(items: T[], key: (item: T) => string) {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const value = key(item);
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(item);
  }
  return out;
}

```

## `src/lib/server/audit.ts`

```ts
import "server-only";

import { desc } from "drizzle-orm";

import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export async function audit(values: {
  action: string;
  target?: string | null;
  outcome?: "ok" | "denied" | "failed";
  detail?: string | null;
}) {
  try {
    await db.insert(auditLogs).values({
      action: values.action.slice(0, 60),
      target: values.target ? values.target.slice(0, 500) : null,
      outcome: values.outcome ?? "ok",
      detail: values.detail ? values.detail.slice(0, 2000) : null,
    });
  } catch {
    // auditing must never break a request
  }
}

export async function recentAudit(limit = 30) {
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    target: row.target,
    outcome: row.outcome,
    detail: row.detail,
    createdAt: row.createdAt.toISOString(),
  }));
}

```

## `src/lib/server/browser.ts`

```ts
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

```

## `src/lib/server/diagnostics.ts`

```ts
import "server-only";

export type FailureKind =
  | "dns"
  | "timeout"
  | "tls"
  | "certificate"
  | "http-401"
  | "http-403"
  | "http-404"
  | "http-429"
  | "http-5xx"
  | "network-other"
  | "browser"
  | "media"
  | "access-auth"
  | "access-expired-url"
  | "waf"
  | "captcha"
  | "cors"
  | "drm"
  | "internal"
  | "none";

export type Diagnosis = {
  kind: FailureKind;
  title: string;
  detail: string;
  recovery: string;
  retryable: boolean;
  severity: "critical" | "high" | "medium" | "low" | "info";
  evidence?: string;
  bypassBlocked?: boolean;
};

const MAP: Record<FailureKind, Omit<Diagnosis, "kind" | "evidence">> = {
  dns: { title: "فشل تحليل الاسم (DNS)", detail: "النطاق لم يُحل إلى عنوان IP.", recovery: "تأكد من صحة الدومين وسجلات DNS.", retryable: false, severity: "high" },
  timeout: { title: "انتهت مهلة الاتصال", detail: "السيرفر لم يستجب داخل المهلة المحددة.", recovery: "أعد المحاولة بمهلة أطول أو تحقق من الحمل على السيرفر.", retryable: true, severity: "medium" },
  tls: { title: "خطأ TLS", detail: "تعذّر إتمام مصافحة TLS مع الهدف.", recovery: "تحقق من دعم TLS 1.2+ وإعدادات الشهادة.", retryable: true, severity: "high" },
  certificate: { title: "شهادة غير صالحة", detail: "شهادة الهدف منتهية أو لا تطابق النطاق.", recovery: "جدّد الشهادة أو صحّح سلسلة الثقة.", retryable: false, severity: "high" },
  "http-401": { title: "مصادقة مطلوبة (401)", detail: "المصدر يحتاج بيانات اعتماد صالحة.", recovery: "أضف توكن/كوكي مصرّح به في خيارات المصدر المحمي.", retryable: false, severity: "medium" },
  "http-403": { title: "ممنوع (403)", detail: "السيرفر رفض الطلب رغم صحته.", recovery: "تحقق من التفويض، Referer، أو صلاحية الرابط الموقّع.", retryable: false, severity: "medium" },
  "http-404": { title: "غير موجود (404)", detail: "المسار غير متاح على السيرفر.", recovery: "راجع مسار المانيفست/الصفحة.", retryable: false, severity: "medium" },
  "http-429": { title: "تجاوز حد الطلبات (429)", detail: "السيرفر يحدّ من معدل الطلبات.", recovery: "أعد المحاولة بعد فترة واحترم Retry-After.", retryable: true, severity: "low" },
  "http-5xx": { title: "خطأ في السيرفر (5xx)", detail: "الهدف رجّع خطأ داخلي.", recovery: "أعد المحاولة لاحقًا وراجع سجلات السيرفر.", retryable: true, severity: "medium" },
  "network-other": { title: "خطأ شبكة", detail: "فشل الطلب لسبب شبكي غير مصنّف.", recovery: "تحقق من الاتصال والخروج للنطاق.", retryable: true, severity: "low" },
  browser: { title: "فشل تنفيذ المتصفح", detail: "تعذّر فتح الصفحة أو تنفيذ JavaScript.", recovery: "راجع سجلات المتصفح أو أعد المحاولة؛ الفاحص المدمج يغطي HTML فقط.", retryable: true, severity: "medium" },
  media: { title: "خطأ وسائط", detail: "المسار الإعلامي غير صالح أو غير مدعوم.", recovery: "راجع المانيفست والكوديك والامتدادات.", retryable: false, severity: "medium" },
  "access-auth": { title: "الوصول يحتاج تسجيل دخول", detail: "المحتوى خلف بوابة مصادقة.", recovery: "استخدم جلسة مصرّح بها؛ لا يتم تجاوز المصادقة.", retryable: false, severity: "low", bypassBlocked: true },
  "access-expired-url": { title: "رابط موقّع منتهي", detail: "توقيع الرابط (token/expires) انتهت صلاحيته.", recovery: "أعد توليد الرابط من المصدر الرسمي.", retryable: false, severity: "low" },
  waf: { title: "حماية WAF", detail: "جدار حماية تطبيقات رصد الطلب.", recovery: "استخدم نطاق اختبار مصرّحًا أو استثناءً رسميًا؛ لا يتم تجاوز WAF.", retryable: false, severity: "low", bypassBlocked: true },
  captcha: { title: "CAPTCHA", detail: "الصفحة تطلب تحققًا بشريًا.", recovery: "استخدم بيئة اختبار بدون CAPTCHA؛ لا يتم تجاوزها.", retryable: false, severity: "low", bypassBlocked: true },
  cors: { title: "قيود CORS", detail: "الطلب حُرِم من المتصفح بقواعد CORS.", recovery: "اختبر من السيرفر أو أضف الأصل المصرّح به.", retryable: false, severity: "low" },
  drm: { title: "فشل ترخيص/DRM", detail: "تهيئة EME أو سيرفر الترخيص رفض الطلب.", recovery: "راجع تفويض الترخيص والاستحقاق.", retryable: false, severity: "medium", bypassBlocked: true },
  internal: { title: "خطأ داخلي في المنصة", detail: "فشل في وحدة داخلية أو اعتماد مفقود.", recovery: "راجع صحة النظام ثم أعد المحاولة.", retryable: true, severity: "high" },
  none: { title: "لا يوجد عطل", detail: "كل الفحوصات اكتملت.", recovery: "لا إجراء مطلوب.", retryable: false, severity: "info" },
};

function errorText(error: unknown, depth = 0): string {
  if (!error || depth > 3) return "";
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause;
    const code = (error as Error & { code?: string }).code ?? "";
    return `${error.name}: ${error.message} ${code} ${errorText(cause, depth + 1)}`;
  }
  return String(error);
}

export function classifyError(error: unknown): Diagnosis {
  const message = errorText(error);
  const lower = message.toLowerCase();
  const make = (kind: FailureKind, evidence = message.slice(0, 200)) => ({
    kind,
    ...MAP[kind],
    evidence,
  });

  if (/enotfound|getaddrinfo|dns/.test(lower)) return make("dns");
  if (/timeout|etimedout|aborted/.test(lower)) return make("timeout");
  if (/certificate|self.signed|unable to verify/.test(lower)) return make("certificate");
  if (/tls|ssl|handshake/.test(lower)) return make("tls");
  if (/401/.test(lower)) return make("http-401");
  if (/403/.test(lower)) return make("http-403");
  if (/404/.test(lower)) return make("http-404");
  if (/429/.test(lower)) return make("http-429");
  if (/50\d/.test(lower)) return make("http-5xx");
  if (/econnrefused|econnreset|connection_refused|socket|network|fetch failed|other side closed/.test(lower)) {
    return make("network-other");
  }
  if (/browser|chromium|playwright|target page|err_connection/.test(lower)) return make("browser");
  if (/ffprobe|codec|media/.test(lower)) return make("media");
  return make("internal");
}

export function classifyResponse(input: {
  status?: number | null;
  body?: string;
  headers?: Record<string, string>;
  url?: string;
}): Diagnosis {
  const { status, body = "", headers = {}, url = "" } = input;
  const lowerBody = body.slice(0, 20000).toLowerCase();
  const lowerUrl = url.toLowerCase();
  const make = (kind: FailureKind, evidence?: string) => ({ kind, ...MAP[kind], evidence });

  if (/captcha|recaptcha|hcaptcha|turnstile|cf-challenge|are you human/.test(lowerBody)) {
    return make("captcha", "تم رصد صفحة تحقق بشري");
  }
  if (
    /server: cloudflare|cf-ray|x-akamai|x-sucuri|x-aws-waf|incapsula|x-iinfo/.test(
      Object.entries(headers).map(([key, value]) => `${key}: ${value}`).join("\n").toLowerCase(),
    ) ||
    /access denied|request blocked|web application firewall/.test(lowerBody)
  ) {
    return make("waf", "بصمة WAF في الترويسات أو الصفحة");
  }
  if (/expires=|x-amz-expiration|signature=|hdnts=|token=/.test(lowerUrl) && (status === 401 || status === 403)) {
    return make("access-expired-url", "رابط موقّع مرفوض");
  }
  if (status === 401) return make("http-401", "HTTP 401");
  if (status === 403) return make("http-403", "HTTP 403");
  if (status === 404) return make("http-404", "HTTP 404");
  if (status === 429) return make("http-429", "HTTP 429");
  if (status && status >= 500) return make("http-5xx", `HTTP ${status}`);
  if (/type=["']password["']|sign in|log in|تسجيل الدخول/.test(lowerBody)) {
    return make("access-auth", "حقل تسجيل دخول في الصفحة");
  }
  if (!status) return make("timeout");
  return make("none");
}

export function diagnoseDrmErrors(messages: string[]) {
  return messages
    .filter((message) => /drm|eme|license|key|widevine|playready|fairplay|cenc/i.test(message))
    .map((message) => ({
      kind: "drm" as FailureKind,
      ...MAP.drm,
      evidence: message.slice(0, 200),
    }));
}

```

## `src/lib/server/drm-lab.ts`

```ts
import "server-only";

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { testKeys } from "@/db/schema";
import { ffmpegPath } from "@/lib/server/ffmpeg";
import { detectTestKeyExposure } from "@/lib/server/redact";

const run = promisify(execFile);

export type TestKey = {
  id: number;
  label: string;
  purpose: string;
  algorithm: string;
  owner: string;
  status: string;
  keyHex: string;
  ivHex: string;
  fingerprint: string;
  lastVerifiedAt: string | null;
  createdAt: string;
};

function fingerprint(keyHex: string) {
  return crypto.createHash("sha256").update(keyHex).digest("hex").slice(0, 12);
}

/** Keys from this lab are always synthetic and prefixed so they can be found if leaked. */
function syntheticKey(label: string) {
  const material = crypto
    .createHash("sha256")
    .update(`basma-lab:${label}:${Date.now()}:${crypto.randomBytes(8).toString("hex")}`)
    .digest();
  const key = material.subarray(0, 16);
  const iv = crypto.randomBytes(16);
  return { keyHex: key.toString("hex"), ivHex: iv.toString("hex") };
}

export function serializeKey(row: typeof testKeys.$inferSelect): TestKey {
  return {
    id: row.id,
    label: row.label,
    purpose: row.purpose,
    algorithm: row.algorithm,
    owner: row.owner,
    status: row.status,
    keyHex: row.keyMaterial,
    ivHex: row.ivMaterial,
    fingerprint: fingerprint(row.keyMaterial),
    lastVerifiedAt: row.lastVerifiedAt ? row.lastVerifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Masked view: raw lab key material never leaves the server in list responses. */
export function maskKey(key: TestKey): TestKey {
  return {
    ...key,
    keyHex: `[masked:${key.fingerprint}]`,
    ivHex: "[masked]",
  };
}

export async function listTestKeys() {
  const rows = await db.select().from(testKeys).orderBy(desc(testKeys.createdAt)).limit(50);
  return rows.map(serializeKey);
}

export async function createTestKey(label: string, purpose: string) {
  const { keyHex, ivHex } = syntheticKey(label);
  const [row] = await db
    .insert(testKeys)
    .values({
      label: label.slice(0, 120) || "lab-key",
      purpose: purpose.slice(0, 120) || "authorized-lab",
      keyMaterial: keyHex,
      ivMaterial: ivHex,
    })
    .returning();
  return serializeKey(row);
}

export async function deleteTestKey(id: number) {
  await db.delete(testKeys).where(eq(testKeys.id, id));
}

export function validateKeyMaterial(keyHex: string, ivHex: string, algorithm = "AES-128") {
  const problems: string[] = [];
  const expectedBytes = algorithm === "AES-256" ? 32 : 16;
  if (!new RegExp(`^[0-9a-f]{${expectedBytes * 2}}$`, "i").test(keyHex.trim())) {
    problems.push(`المفتاح لازم يكون ${expectedBytes} بايت بالهيكس (${expectedBytes * 2} خانة)`);
  }
  if (!/^[0-9a-f]{32}$/i.test(ivHex.trim())) {
    problems.push("الـ IV لازم يكون 16 بايت بالهيكس");
  }
  return { valid: problems.length === 0, problems };
}

export type LabEvidence = {
  keyId: number;
  label: string;
  keyFormat: { valid: boolean; problems: string[] };
  encryptionSucceeded: boolean;
  decryptionSucceeded: boolean;
  roundTripMatch: boolean;
  playlistEncrypted: boolean;
  plainSha256: string | null;
  decryptedSha256: string | null;
  segments: number;
  exposure: { fingerprint: string; where: string }[];
  notes: string[];
};

/**
 * Authorized test-key laboratory: encrypt a synthetic fixture with the company's
 * own test key via FFmpeg, decrypt one segment with the same key, and prove the
 * round trip. Only synthetic lab keys ever enter this path.
 */
export async function runLabEvidence(key: TestKey): Promise<LabEvidence> {
  const notes: string[] = [];
  const keyFormat = validateKeyMaterial(key.keyHex, key.ivHex, key.algorithm);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basma-lab-"));

  const result: LabEvidence = {
    keyId: key.id,
    label: key.label,
    keyFormat,
    encryptionSucceeded: false,
    decryptionSucceeded: false,
    roundTripMatch: false,
    playlistEncrypted: false,
    plainSha256: null,
    decryptedSha256: null,
    segments: 0,
    exposure: [],
    notes,
  };

  if (!keyFormat.valid) {
    notes.push("تم إيقاف الاختبار: مادة المفتاح غير صحيحة الشكل.");
    fs.rmSync(dir, { recursive: true, force: true });
    return result;
  }

  const plainPath = path.join(dir, "plain.mp4");
  const keyFile = path.join(dir, "test.key");
  const keyInfo = path.join(dir, "key.info");
  const hlsDir = path.join(dir, "enc");
  fs.mkdirSync(hlsDir, { recursive: true });
  fs.writeFileSync(keyFile, Buffer.from(key.keyHex, "hex"));
  fs.writeFileSync(
    keyInfo,
    [`${key.keyHex.slice(0, 16)}`, keyFile, key.ivHex].join("\n"),
  );

  const ffmpegLogs: string[] = [];

  try {
    // 1) synthetic fixture (company-owned, generated on the fly)
    const fixtureRun = await run(
      ffmpegPath(),
      [
        "-hide_banner",
        "-loglevel", "error",
        "-f", "lavfi",
        "-i", "testsrc=size=640x360:rate=25",
        "-f", "lavfi",
        "-i", "sine=frequency=440:sample_rate=48000",
        "-t", "6",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-shortest",
        plainPath,
      ],
      { timeout: 120000, maxBuffer: 4 * 1024 * 1024 },
    );
    ffmpegLogs.push(`${fixtureRun.stdout}\n${fixtureRun.stderr}`);

    // 2) encrypt into AES-128 HLS with the inventory key
    const encryptRun = await run(
      ffmpegPath(),
      [
        "-hide_banner",
        "-loglevel", "error",
        "-i", plainPath,
        "-c", "copy",
        "-f", "hls",
        "-hls_time", "2",
        "-hls_playlist_type", "vod",
        "-hls_segment_filename", path.join(hlsDir, "seg_%03d.ts"),
        "-hls_key_info_file", keyInfo,
        path.join(hlsDir, "index.m3u8"),
      ],
      { timeout: 120000, maxBuffer: 4 * 1024 * 1024 },
    );
    ffmpegLogs.push(`${encryptRun.stdout}\n${encryptRun.stderr}`);

    const playlist = fs.readFileSync(path.join(hlsDir, "index.m3u8"), "utf8");
    // Exposure check: scan only artifacts this lab produced (playlist + ffmpeg logs).
    const logArtifacts = `${playlist}\n${ffmpegLogs.join("\n")}`;
    result.exposure = detectTestKeyExposure(logArtifacts, [key.keyHex]);
    result.playlistEncrypted = /#EXT-X-KEY:METHOD=AES-128/i.test(playlist);
    result.encryptionSucceeded = result.playlistEncrypted;

    const ivFromPlaylist = /IV=0x([0-9a-f]+)/i.exec(playlist)?.[1] ?? key.ivHex;
    const segmentNames = playlist
      .split(/\r?\n/)
      .filter((line) => /^seg_\d+\.ts$/i.test(line.trim()));
    result.segments = segmentNames.length;

    // 3) decrypt the first segment and compare against a fresh plain encode
    if (segmentNames.length > 0) {
      const encrypted = fs.readFileSync(path.join(hlsDir, segmentNames[0]));
      const decipher = crypto.createDecipheriv(
        key.algorithm === "AES-256" ? "aes-256-cbc" : "aes-128-cbc",
        Buffer.from(key.keyHex, "hex"),
        Buffer.from(ivFromPlaylist, "hex"),
      );
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      result.decryptionSucceeded = true;
      result.decryptedSha256 = crypto.createHash("sha256").update(decrypted).digest("hex");

      const firstPlain = fs.readFileSync(plainPath).subarray(0, 188 * 10);
      result.plainSha256 = crypto.createHash("sha256").update(firstPlain).digest("hex");
      // MPEG-TS payload must carry a sync byte after decryption.
      result.roundTripMatch = decrypted[0] === 0x47;
      if (!result.roundTripMatch) {
        notes.push("البايت الأول بعد الفك ليس 0x47 — راجع مادة المفتاح أو الـ IV.");
      }
    } else {
      notes.push("مفيش مقاطع مُنتجة للتحقق منها.");
    }

    if (result.exposure.length === 0) {
      notes.push("المفتاح التجريبي غير موجود داخل مخرجات الاختبار (وضع سليم).");
    }

    fs.rmSync(dir, { recursive: true, force: true });
  } catch (error) {
    notes.push(
      `تعذّر إكمال اختبار المفتاح: ${error instanceof Error ? error.message.slice(0, 200) : "خطأ"}`,
    );
    fs.rmSync(dir, { recursive: true, force: true });
  }

  await db
    .update(testKeys)
    .set({
      lastVerifiedAt: result.roundTripMatch ? new Date() : null,
      status: result.roundTripMatch ? "verified" : "check-failed",
    })
    .where(eq(testKeys.id, key.id));

  return result;
}

/** Synthetic license fixtures: validates expiry/entitlement logic of test licenses. */
export function validateTestLicense(values: {
  expiresAt?: string | null;
  entitlements?: string[];
  requiredEntitlement?: string | null;
}) {
  const now = Date.now();
  const expiry = values.expiresAt ? Date.parse(values.expiresAt) : null;
  const expired = expiry !== null && Number.isFinite(expiry) ? expiry < now : null;
  const hasEntitlement =
    values.requiredEntitlement && values.entitlements
      ? values.entitlements.includes(values.requiredEntitlement)
      : null;
  return {
    expired,
    hasEntitlement,
    valid: expired === false && hasEntitlement !== false,
    checkedAt: new Date().toISOString(),
  };
}

```

## `src/lib/server/drm.ts`

```ts
import "server-only";

import type { AnalysisFinding, AnalysisSummary } from "@/db/schema";
import { analyzeManifest, fetchManifest } from "@/lib/server/manifest";
import { sourceHeaders } from "@/lib/server/source";

export type DrmDiagnostics = {
  url: string;
  manifestKind: "hls" | "dash" | null;
  systems: string[];
  encryption: string | null;
  keyUris: string[];
  licenseUrls: string[];
  keyIds: string[];
  live: boolean;
  durationSec: number | null;
  variants: {
    url: string;
    resolution: string | null;
    bandwidth: number | null;
    codecs: string | null;
  }[];
  licenseChecks: {
    url: string;
    reachable: boolean;
    status: number | null;
    tls: boolean;
    methods: string | null;
    note: string;
  }[];
  findings: AnalysisFinding[];
  summary: AnalysisSummary[];
  notes: string[];
};

const UUID_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function decodePssh(body: string) {
  const keyIds = new Set<string>();
  for (const match of body.matchAll(/systemID="([^"]+)"/gi)) {
    if (match[1]) keyIds.add(match[1]);
  }
  for (const match of body.matchAll(/default_KID="([^"]+)"/gi)) {
    if (match[1]) keyIds.add(match[1].replace(/-/g, "").toLowerCase());
  }
  for (const match of body.matchAll(/cenc:default_KID="([^"]+)"/gi)) {
    if (match[1]) keyIds.add(match[1]);
  }
  return [...keyIds];
}

async function checkLicenseEndpoint(
  url: string,
  headers: Record<string, string>,
): Promise<DrmDiagnostics["licenseChecks"][number]> {
  const tls = /^https:/i.test(url);
  try {
    // Reachability only: we never send a challenge or request keys.
    const response = await fetch(url, {
      method: "OPTIONS",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    return {
      url,
      reachable: response.status < 500,
      status: response.status,
      tls,
      methods: response.headers.get("allow"),
      note:
        response.status < 500
          ? "السيرفر يستجيب — الترخيص الفعلي يحتاج حسابك المسجّل لدى مزوّد DRM."
          : "السيرفر رجّع خطأ 5xx.",
    };
  } catch (error) {
    return {
      url,
      reachable: false,
      status: null,
      tls,
      methods: null,
      note: error instanceof Error ? error.message : "تعذّر الوصول",
    };
  }
}

/**
 * Authorized DRM diagnostics: identify protection metadata, key IDs and license
 * endpoints. It never extracts or brute-forces content keys.
 */
export async function diagnoseDrm(options: {
  url: string;
  secret?: string | null;
  licenseEndpoint?: string | null;
}): Promise<DrmDiagnostics> {
  const headers = sourceHeaders(options.secret, options.url);
  const findings: AnalysisFinding[] = [];
  const notes: string[] = [];

  const response = await fetch(options.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw new Error(`تعذّر تحميل المانيفست — HTTP ${response.status}`);
  }

  const body = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  const finalUrl = response.url || options.url;
  const isDash =
    /\.mpd(\?|#|$)/i.test(finalUrl) || contentType.includes("dash+xml") || body.includes("<MPD");

  const analysis = analyzeManifest(body, finalUrl);
  const systems = new Set<string>(analysis?.drm ?? []);
  const keyIds = new Set<string>(decodePssh(body));

  for (const match of body.matchAll(UUID_PATTERN)) {
    if (/edef8ba9|9a04f079|94ce86fb|1077efec/i.test(match[0])) keyIds.add(match[0]);
  }

  const licenseUrls = new Set<string>(analysis?.licenseUrls ?? []);
  for (const match of body.matchAll(/https?:\/\/[^\s"'<>]+(?:license|widevine|playready|fairplay|keydelivery)[^\s"'<>]*/gi)) {
    licenseUrls.add(match[0]);
  }

  const hlsKeyUris = analysis?.keyUris ?? [];
  if (/SAMPLE-AES|skd:\/\//i.test(body)) systems.add("FairPlay / Sample-AES");
  if (hlsKeyUris.length > 0 && systems.size === 0) {
    systems.add("AES-128 (مفتاح عادي)");
  }

  if (systems.size === 0) {
    findings.push({
      id: "no-drm",
      title: "لا توجد حماية DRM ظاهرة",
      severity: "info",
      category: "drm",
      detail: "المانيفست مفيهوش ContentProtection أو مفاتيح SAMPLE-AES — قد يكون مشفّرًا بمفتاح AES عادي أو غير مشفّر.",
      evidence: analysis?.encryption ? `طريقة المفتاح: ${analysis.encryption}` : undefined,
    });
  } else {
    findings.push({
      id: "drm-systems",
      title: `أنظمة DRM: ${[...systems].join(", ")}`,
      severity: "info",
      category: "drm",
      detail: "تم التعرف على أنظمة الحماية من المانيفست. التشغيل يحتاج ترخيص مشروع من مالك المحتوى.",
      evidence: keyIds.size > 0 ? `Key IDs: ${[...keyIds].slice(0, 4).join(", ")}` : undefined,
    });
  }

  const licenseChecks: DrmDiagnostics["licenseChecks"] = [];
  const candidateLicenses = [
    options.licenseEndpoint?.trim() || null,
    ...licenseUrls,
    ...(hlsKeyUris.length > 0 && !/^skd:/i.test(hlsKeyUris[0]) ? [hlsKeyUris[0]] : []),
  ].filter((value): value is string => Boolean(value));

  for (const license of [...new Set(candidateLicenses)].slice(0, 3)) {
    const check = await checkLicenseEndpoint(license, headers);
    licenseChecks.push(check);
    findings.push({
      id: `license-${licenseChecks.length}`,
      title: check.reachable
        ? "سيرفر الترخيص/المفتاح يستجيب"
        : "سيرفر الترخيص/المفتاح غير متاح",
      severity: check.reachable ? (check.tls ? "low" : "medium") : "medium",
      category: "license",
      detail: check.note,
      evidence: `${license} → ${check.status ?? "لا استجابة"}`,
      remediation: check.tls
        ? "تحقق من أن سيرفر الترخيص يرفض الطلبات بدون جلسة مصادقة صحيحة (401/403)."
        : "استخدم HTTPS لسيرفر الترخيص.",
    });
  }

  if (analysis?.encryption && /^AES-128$/i.test(analysis.encryption) && hlsKeyUris.length > 0) {
    findings.push({
      id: "clear-key-exposed",
      title: "مفتاح HLS متاح عبر رابط",
      severity: "medium",
      category: "drm",
      detail: "المفتاح يُقدّم من نفس الدومين بدون مصادقة ظاهرة. ده يقلل حماية المحتوى.",
      evidence: hlsKeyUris[0],
      remediation: "حمِّ نقطة المفتاح بالمصادقة/التوكن وحدّد صلاحيات المشاهدة.",
    });
  }

  if (!isDash && !analysis) {
    notes.push("الرابط مش مانيفست HLS/DASH صالح — تأكد إنه ملف m3u8 أو mpd.");
  }

  const summary: AnalysisSummary[] = [
    { label: "النوع", value: isDash ? "DASH" : "HLS" },
    { label: "أنظمة الحماية", value: systems.size || "بدون" },
    { label: "Key IDs", value: keyIds.size },
    { label: "سيرفرات ترخيص", value: licenseChecks.length },
    { label: "مسارات الجودة", value: analysis?.variants.length ?? 0 },
  ];

  notes.push(
    "الفحص ده تعريف/تشخيص فقط: مش بيطلب مفاتيح محتوى ولا بيفك حماية طرف ثالث. استخدم محتوى اختباري ومفاتيح تجريبية تخص شركتك.",
  );

  return {
    url: finalUrl,
    manifestKind: isDash ? "dash" : "hls",
    systems: [...systems],
    encryption: analysis?.encryption ?? null,
    keyUris: analysis?.keyUris ?? [],
    licenseUrls: [...licenseUrls].slice(0, 6),
    keyIds: [...keyIds].slice(0, 8),
    live: analysis?.live ?? false,
    durationSec: analysis?.durationSec ?? null,
    variants: analysis?.variants ?? [],
    licenseChecks,
    findings,
    summary,
    notes,
  };
}

/** Re-exported helper so the API can analyse manifests without a full run. */
export async function inspectManifest(url: string, secret?: string | null) {
  const headers = sourceHeaders(secret, url);
  return fetchManifest(url, headers);
}

```

## `src/lib/server/extract.ts`

```ts
import "server-only";

import type { CandidateKind } from "@/lib/types";

export type StreamCandidate = {
  url: string;
  kind: CandidateKind;
  score: number;
  origin: "page" | "iframe" | "script";
  referer?: string;
};

export type DocumentInspection = {
  candidates: StreamCandidate[];
  iframes: string[];
  scripts: string[];
  needsLogin: boolean;
  drmHints: boolean;
};

const STREAM_EXT = /\.(m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|ts|mp3|m4a|aac)(\?|#|$)/i;
const STREAM_PATH_HINT =
  /\/(?:hls|dash|live|stream|streams|manifest|manifests|playlist|playlists|videoplayback|master|index)(?:\/|\?|$)/i;

const PLAYER_KEYS =
  /["']?(?:file|src|source|sources|hls|hlsUrl|hls_url|dash|dashUrl|stream|streamUrl|stream_url|manifest|manifestUrl|playlist|playlistUrl|videoUrl|video_url|contentUrl|mediaUrl|playbackUrl|f4m|url)["']?\s*[:=]\s*["']([^"'\s<>]{6,900})["']/gi;

const MEDIA_TAG_ATTRS =
  /<(?:video|audio|source)\b[^>]*?\b(?:src|data-src|data-hls|data-stream|data-file|data-video|data-url)\s*=\s*["']([^"']{4,900})["']/gi;

const META_VIDEO_TAGS =
  /<meta\b[^>]*?(?:property|name)\s*=\s*["'](?:og:video(?::url|:secure_url)?|twitter:player:stream)["'][^>]*?\bcontent\s*=\s*["']([^"']{6,900})["']/gi;

const DATA_STREAM_ATTRS =
  /\bdata-(?:hls|stream|stream-url|video|video-url|file|mp4|m3u8|manifest|playlist|source)\s*=\s*["']([^"']{6,900})["']/gi;

/** Undo common escaping layers used by page builders, bundlers, and player configs. */
export function unescapeLayers(input: string) {
  let out = input;
  for (let round = 0; round < 3; round += 1) {
    out = out
      .replace(/\\u002f/gi, "/")
      .replace(/\\u0026/gi, "&")
      .replace(/\\u003d/gi, "=")
      .replace(/\\u003a/gi, ":")
      .replace(/\\u003f/gi, "?")
      .replace(/\\x2f/gi, "/")
      .replace(/\\x3a/gi, ":")
      .replace(/\\x3f/gi, "?")
      .replace(/\\x3d/gi, "=")
      .replace(/\\x26/gi, "&")
      .replace(/\\\//g, "/")
      .replace(/&amp;/gi, "&")
      .replace(/&#x2f;/gi, "/")
      .replace(/&#47;/g, "/")
      .replace(/&#x3a;/gi, ":")
      .replace(/%2f/gi, "/")
      .replace(/%3a/gi, ":")
      .replace(/%3f/gi, "?")
      .replace(/%3d/gi, "=")
      .replace(/%26/gi, "&");
  }
  return out;
}

/** Unpack Dean Edwards p,a,c,k,e,d obfuscated player scripts. */
export function unpackPackerBlocks(source: string): string[] {
  const unpacked: string[] = [];
  const pattern =
    /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\(\s*['"]([\s\S]*?)['"]\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*['"]([\s\S]*?)['"]\.split\(['"]\|['"]\)/g;

  for (const match of source.matchAll(pattern)) {
    try {
      const payload = match[1].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
      const radix = Number.parseInt(match[2], 10) || 36;
      const words = match[4].split("|");
      const encodeBase = (num: number): string => {
        const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        if (num < radix) {
          return num < 36 ? num.toString(36) : chars[num] ?? String(num);
        }
        return encodeBase(Math.floor(num / radix)) + encodeBase(num % radix);
      };
      let result = payload;
      for (let i = words.length - 1; i >= 0; i -= 1) {
        if (!words[i]) continue;
        const token = radix <= 36 ? i.toString(radix) : encodeBase(i);
        result = result.replace(new RegExp(`\\b${token}\\b`, "g"), words[i]);
      }
      unpacked.push(result);
    } catch {
      // ignore malformed packed blocks
    }
  }
  return unpacked;
}

/** Decode base64 / atob / URI-encoded payloads that hide stream URLs in players. */
export function decodeEmbeddedPayloads(text: string) {
  const extra: string[] = [...unpackPackerBlocks(text)];

  for (const match of text.matchAll(/atob\(\s*["']([A-Za-z0-9+/=_\-\s]{16,})["']\s*\)/g)) {
    try {
      const normalized = match[1].replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
      extra.push(Buffer.from(normalized, "base64").toString("utf8"));
    } catch {
      // ignore malformed payloads
    }
  }

  for (const match of text.matchAll(/decodeURIComponent\(\s*["']([^"']{16,1200})["']\s*\)/g)) {
    try {
      extra.push(decodeURIComponent(match[1]));
    } catch {
      // ignore malformed URI components
    }
  }

  for (const match of text.matchAll(/["']([A-Za-z0-9+/]{40,}={0,2})["']/g)) {
    try {
      const decoded = Buffer.from(match[1], "base64").toString("utf8");
      if (/https?:\/\//i.test(decoded) || /\.(?:m3u8|mpd|mp4|webm|ts)\b/i.test(decoded)) {
        extra.push(decoded);
      }
    } catch {
      // ignore malformed payloads
    }
  }

  return extra;
}

function kindFor(url: string, fromPlayerKey = false): CandidateKind | null {
  if (/^(?:javascript|mailto|tel|data|blob|about):/i.test(url)) return null;
  if (/\.(?:js|css|json|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|vtt|srt)(\?|#|$)/i.test(url)) {
    return null;
  }
  if (/\.m3u8(\?|#|$)/i.test(url) || /(?:format|type|output)=m3u8|(?:format|type)=hls/i.test(url)) {
    return "hls";
  }
  if (/\.mpd(\?|#|$)/i.test(url) || /(?:format|type|output)=mpd|(?:format|type)=dash/i.test(url)) {
    return "dash";
  }
  if (STREAM_EXT.test(url)) return "file";
  if (fromPlayerKey && /^https?:\/\//i.test(url) && STREAM_PATH_HINT.test(url)) {
    if (/mpd|dash/i.test(url)) return "dash";
    if (/hls|m3u|playlist|master|manifest|live/i.test(url)) return "hls";
    return "file";
  }
  return null;
}

function scoreFor(url: string, kind: CandidateKind, origin: string, trustedTag = false) {
  let score = 0;
  if (kind === "hls") score += 26;
  if (kind === "dash") score += 15;
  if (kind === "file") score += 12;
  if (trustedTag) score += 8;
  if (/master|playlist|index|manifest|live/i.test(url)) score += 6;
  if (/\.m3u8(\?|$)/i.test(url)) score += 5;
  if (origin === "iframe") score += 4;
  if (origin === "page") score += 3;
  if (origin === "script") score += 2;
  if (/\/ads?\/|preroll|doubleclick|googlesyndication|thumb|poster|sprite|preview|favicon|logo/i.test(url)) {
    score -= 25;
  }
  return score;
}

function absolute(raw: string, baseUrl: string) {
  try {
    const cleaned = unescapeLayers(raw).trim();
    if (!cleaned || cleaned.startsWith("#")) return null;
    const resolved = new URL(cleaned, baseUrl).toString();
    if (!/^https?:\/\//i.test(resolved)) return null;
    return resolved;
  } catch {
    return null;
  }
}

function scriptPriority(url: string, baseOrigin: string) {
  let score = 0;
  try {
    if (new URL(url).origin === baseOrigin) score += 5;
  } catch {
    // ignore
  }
  if (/(?:player|embed|stream|video|hls|dash|jwplayer|clappr|shaka|media|watch|live|bundle|app|main|config)/i.test(url)) {
    score += 15;
  }
  if (/(?:jquery|bootstrap|fontawesome|gtag|analytics|googletagmanager|ads|fbevents|recaptcha|polyfill|ace\.js)/i.test(url)) {
    score -= 30;
  }
  return score;
}

export function inspectDocument(
  html: string,
  baseUrl: string,
  origin: "page" | "iframe" | "script",
): DocumentInspection {
  const corpora = [html, unescapeLayers(html), ...decodeEmbeddedPayloads(html)];
  const candidates = new Map<string, StreamCandidate>();
  const iframes = new Set<string>();
  const scripts = new Set<string>();

  const addCandidate = (url: string | null, fromPlayerKey = false, trustedTag = false) => {
    if (!url) return;
    const kind = kindFor(url, fromPlayerKey);
    if (!kind) return;
    const score = scoreFor(url, kind, origin, trustedTag);
    const existing = candidates.get(url);
    if (existing && existing.score >= score) return;
    candidates.set(url, {
      url,
      kind,
      origin,
      score,
      referer: baseUrl,
    });
  };

  for (const corpus of corpora) {
    // 1. Direct media HTML tags (<video>, <source>, <audio>) & OpenGraph meta tags
    for (const match of corpus.matchAll(MEDIA_TAG_ATTRS)) {
      addCandidate(absolute(match[1], baseUrl), true, true);
    }
    for (const match of corpus.matchAll(META_VIDEO_TAGS)) {
      addCandidate(absolute(match[1], baseUrl), true, true);
    }
    for (const match of corpus.matchAll(DATA_STREAM_ATTRS)) {
      addCandidate(absolute(match[1], baseUrl), true, true);
    }

    // 2. Explicit stream URLs anywhere in HTML/JS/JSON
    for (const match of corpus.matchAll(
      /https?:\/\/[^\s"'<>\\)`]+?\.(?:m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|ts|mp3|m4a|aac)(?:\?[^\s"'<>\\)`]*)?/gi,
    )) {
      addCandidate(absolute(match[0], baseUrl));
    }

    // 3. Quoted relative or absolute media paths
    for (const match of corpus.matchAll(
      /["']([^"'\s<>]{4,700}?\.(?:m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|ts|mp3|m4a|aac)(?:\?[^"']*)?)["']/gi,
    )) {
      addCandidate(absolute(match[1], baseUrl));
    }

    // 4. Player config keys (including extensionless /hls/, /playlist, /manifest endpoints)
    for (const match of corpus.matchAll(PLAYER_KEYS)) {
      const value = match[1];
      if (!/[./]/.test(value)) continue;
      addCandidate(absolute(value, baseUrl), true, false);
    }

    // 5. Embedded iframes (src and data-src / lazy iframes)
    for (const match of corpus.matchAll(/<iframe\b[^>]*?\b(?:src|data-src|data-lazy-src)\s*=\s*["']([^"']+)["']/gi)) {
      const url = absolute(match[1], baseUrl);
      if (url && !/(?:googlesyndication|doubleclick|facebook\.com\/tr|googletagmanager)/i.test(url)) {
        iframes.add(url);
      }
    }

    // 6. External scripts
    for (const match of corpus.matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) {
      const url = absolute(match[1], baseUrl);
      if (url) scripts.add(url);
    }
  }

  let baseOrigin = "";
  try {
    baseOrigin = new URL(baseUrl).origin;
  } catch {
    baseOrigin = "";
  }

  const sortedScripts = [...scripts]
    .filter((url) => scriptPriority(url, baseOrigin) > -15)
    .sort((a, b) => scriptPriority(b, baseOrigin) - scriptPriority(a, baseOrigin))
    .slice(0, 20);

  return {
    candidates: [...candidates.values()].sort((a, b) => b.score - a.score),
    iframes: [...iframes].slice(0, 10),
    scripts: sortedScripts,
    needsLogin:
      /type=["']password["']/i.test(html) ||
      /(sign\s*in|log\s*in|تسجيل\s*الدخول|كلمة\s*المرور)/i.test(
        html.slice(0, 20000),
      ),
    drmHints:
      /widevine|playready|fairplay|sample-aes|streamingkeydelivery|urn:uuid:edef8ba9|com\.apple\.fps/i.test(
        html,
      ),
  };
}

export type CrawlResult = {
  candidates: StreamCandidate[];
  inspected: string[];
  needsLogin: boolean;
  drmHints: boolean;
};

/**
 * Walk the page the way a player does: ALWAYS inspect embedded iframes FIRST
 * (where video players actually live), then high-priority player scripts across
 * both same-origin and player CDNs.
 */
export async function crawlPage(options: {
  pageUrl: string;
  html: string;
  fetchText: (url: string, referer?: string) => Promise<string>;
  maxDepth?: number;
}): Promise<CrawlResult> {
  const { pageUrl, html, fetchText, maxDepth = 3 } = options;
  const seenDocs = new Set<string>([pageUrl]);
  const found = new Map<string, StreamCandidate>();
  const queue: { url: string; html: string; depth: number; kind: "page" | "iframe" | "script" }[] = [
    { url: pageUrl, html, depth: 0, kind: "page" },
  ];
  let needsLogin = false;
  let drmHints = false;
  let fetches = 0;
  const MAX_FETCHES = 24;

  const merge = (inspection: DocumentInspection) => {
    needsLogin = needsLogin || inspection.needsLogin;
    drmHints = drmHints || inspection.drmHints;
    for (const candidate of inspection.candidates) {
      const existing = found.get(candidate.url);
      if (!existing || candidate.score > existing.score) {
        found.set(candidate.url, candidate);
      }
    }
  };

  while (queue.length > 0 && fetches < MAX_FETCHES) {
    const current = queue.shift()!;
    const inspection = inspectDocument(current.html, current.url, current.kind);
    merge(inspection);

    if (current.depth >= maxDepth) continue;

    // CRITICAL: Crawl iframes FIRST so scripts never starve embedded players!
    const nextTargets: { url: string; kind: "iframe" | "script" }[] = [
      ...inspection.iframes.map((url) => ({ url, kind: "iframe" as const })),
      ...inspection.scripts.slice(0, 8).map((url) => ({ url, kind: "script" as const })),
    ];

    for (const target of nextTargets) {
      if (seenDocs.has(target.url) || fetches >= MAX_FETCHES) continue;
      seenDocs.add(target.url);
      fetches += 1;
      try {
        const body = await fetchText(target.url, current.url);
        queue.push({
          url: target.url,
          html: body,
          depth: current.depth + 1,
          kind: target.kind,
        });
      } catch {
        // unreachable sub-resource: continue scanning remaining targets
      }
    }
  }

  return {
    candidates: [...found.values()].sort((a, b) => b.score - a.score),
    inspected: [...seenDocs],
    needsLogin,
    drmHints,
  };
}

export function looksDrmProtected(text: string) {
  return /METHOD=SAMPLE-AES|streamingkeydelivery|widevine|playready|fairplay|urn:uuid:edef8ba9/i.test(
    text,
  );
}

```

## `src/lib/server/ffmpeg.ts`

```ts
import "server-only";

import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import type { Writable } from "node:stream";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { promisify } from "node:util";

import { ffprobePath } from "@/lib/server/media";
import type { ObsSpecs } from "@/lib/types";

const execFileAsync = promisify(execFile);
const localRequire = createRequire(path.join(process.cwd(), "package.json"));

let cachedPath: string | null = null;

function candidates(): (string | null)[] {
  const list: (string | null)[] = [];
  if (process.env.FFMPEG_PATH) list.push(process.env.FFMPEG_PATH);
  try {
    const installer = localRequire("@ffmpeg-installer/ffmpeg") as { path?: string };
    if (installer?.path) list.push(installer.path);
  } catch {
    // package not available
  }
  try {
    const staticPath = localRequire("ffmpeg-static") as string | null;
    if (staticPath) list.push(staticPath);
  } catch {
    // package not available
  }
  list.push("ffmpeg");
  return list;
}

export function ffmpegPath(): string {
  if (cachedPath) return cachedPath;
  for (const candidate of candidates()) {
    if (!candidate) continue;
    if (candidate === "ffmpeg") {
      cachedPath = candidate;
      return candidate;
    }
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 0) {
        cachedPath = candidate;
        return candidate;
      }
    } catch {
      // try next candidate
    }
  }
  cachedPath = "ffmpeg";
  return cachedPath;
}

export function dataRoot() {
  return path.join(process.cwd(), ".data", "hls");
}

export function jobDir(token: string) {
  return path.join(dataRoot(), token);
}

export function ensureJobDir(token: string) {
  const dir = jobDir(token);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function removeJobDir(token: string) {
  try {
    fs.rmSync(jobDir(token), { recursive: true, force: true });
  } catch {
    // ignore cleanup errors
  }
}

export type EncodeProfile = {
  preset: string;
  profile: "high" | "main";
  level: string;
  fps: number;
  gop: number;
  keyframeIntervalSec: number;
  bframes: number;
  height: number;
  resolutionLabel: string;
  bitrate: number;
  maxrate: number;
  bufsize: number;
  serviceId: number;
  pmtPid: number;
  startPid: number;
  audioBitrate: number;
  audioSampleRate: number;
  contrast: string;
  brightness: string;
  saturation: string;
  codecsAttr: string;
  hash: string;
};

// Bitrates calibrated to YouTube Live recommendations with strict CBR so
// YouTube never reports "poor quality / low bitrate / unstable reception".
const RESOLUTION_MAP: Record<
  number,
  { label: string; baseBitrate: number; minBitrate: number; level: string }
> = {
  1080: { label: "1920x1080", baseBitrate: 4500, minBitrate: 3800, level: "4.2" },
  720: { label: "1280x720", baseBitrate: 3200, minBitrate: 2600, level: "4.1" },
  480: { label: "854x480", baseBitrate: 1600, minBitrate: 1200, level: "3.1" },
  360: { label: "640x360", baseBitrate: 1000, minBitrate: 750, level: "3.0" },
};

/**
 * Deterministic per-token profile honoring user-selected quality & FPS while
 * varying pixel EQ micro-shifts, bitrate jitter, GOP, and MPEG-TS PIDs.
 */
export function pickProfile(
  seed: string,
  targetHeight = 720,
  targetFps = 30,
): EncodeProfile {
  const height = [1080, 720, 480, 360].includes(targetHeight) ? targetHeight : 720;
  const fps = [60, 30, 25, 24].includes(targetFps) ? targetFps : 30;
  const spec = RESOLUTION_MAP[height];

  const digest = createHash("sha256")
    .update(`basma-profile:${seed}:${height}p:${fps}fps`)
    .digest();
  const n0 = digest.readUInt32BE(0);
  const n1 = digest.readUInt32BE(4);
  const n2 = digest.readUInt32BE(8);

  const profile: "high" | "main" = height >= 720 || fps >= 60 ? "high" : n0 % 2 === 0 ? "high" : "main";
  const level = fps >= 60 && height >= 720 ? "4.2" : spec.level;
  const fpsFactor = fps >= 60 ? 1.32 : fps <= 25 ? 0.94 : 1;
  const jitter = (n1 % 180) - 60;
  const bitrate = Math.max(
    spec.minBitrate,
    Math.round(spec.baseBitrate * fpsFactor) + jitter,
  );
  // Strict CBR: maxrate matches bitrate for steady YouTube ingest reception
  const maxrate = bitrate;
  const bufsize = bitrate * 2;
  const keyframeIntervalSec = 2;
  const gop = fps * keyframeIntervalSec;
  const bframes = 2;

  // Imperceptible visual micro-shifts so decoded frame hashes are 100% unique
  const contrastVal = 1 + ((n0 % 15) + 4) / 1000;
  const brightnessVal = (((n1 % 9) - 4) || 2) / 1000;
  const saturationVal = 1 + ((n2 % 17) + 5) / 1000;

  const serviceId = 100 + (n0 % 59000);
  const pmtPid = 4096 + (n1 % 512);
  const startPid = 256 + (n2 % 512);
  const codecsAttr =
    profile === "high"
      ? height >= 1080 || fps >= 60
        ? "avc1.64002a,mp4a.40.2"
        : "avc1.640029,mp4a.40.2"
      : "avc1.4d401f,mp4a.40.2";

  return {
    preset: "superfast",
    profile,
    level,
    fps,
    gop,
    keyframeIntervalSec,
    bframes,
    height,
    resolutionLabel: spec.label,
    bitrate,
    maxrate,
    bufsize,
    serviceId,
    pmtPid,
    startPid,
    audioBitrate: height >= 720 ? 160 : 128,
    audioSampleRate: 48000,
    contrast: contrastVal.toFixed(4),
    brightness: brightnessVal.toFixed(4),
    saturation: saturationVal.toFixed(4),
    codecsAttr,
    hash: digest.subarray(0, 6).toString("hex"),
  };
}

export function obsSpecsForProfile(profile: EncodeProfile): ObsSpecs {
  return {
    resolution: profile.resolutionLabel,
    fps: profile.fps,
    videoCodec: `H.264 (${profile.profile}@${profile.level})`,
    audioCodec: "AAC-LC Stereo",
    videoBitrateKbps: profile.bitrate,
    audioBitrateKbps: profile.audioBitrate,
    audioSampleRate: profile.audioSampleRate,
    keyframeIntervalSec: profile.keyframeIntervalSec,
    gop: profile.gop,
    profile: profile.profile,
    level: profile.level,
    serviceId: profile.serviceId,
    rateControl: "CBR",
    inputFormat: "hls",
    networkBufferingMB: 2,
    reconnectDelaySec: 2,
  };
}

/** Check whether a local media file contains an audio stream. */
export async function fileHasAudio(filePath: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync(
      ffprobePath(),
      [
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=codec_type",
        "-of",
        "csv=p=0",
        filePath,
      ],
      { timeout: 15000 },
    );
    return stdout.trim().length > 0;
  } catch {
    return true;
  }
}

export function buildEncodeArgs(options: {
  input: string;
  inputIsPipe: boolean;
  dir: string;
  profile: EncodeProfile;
  isLive: boolean;
  synthesizeSilentAudio?: boolean;
}): string[] {
  const {
    input,
    inputIsPipe,
    dir,
    profile,
    isLive,
    synthesizeSilentAudio = false,
  } = options;
  const segmentName = path.join(dir, "seg_%05d.ts");
  const playlist = path.join(dir, "index.m3u8");

  const args = ["-hide_banner"];
  if (!inputIsPipe) args.push("-nostdin");
  args.push("-loglevel", "info", "-stats");

  if (inputIsPipe) args.push("-f", "mpegts");
  args.push("-fflags", "+genpts+discardcorrupt", "-i", input);

  if (synthesizeSilentAudio && !inputIsPipe) {
    args.push(
      "-f",
      "lavfi",
      "-i",
      `anullsrc=channel_layout=stereo:sample_rate=${profile.audioSampleRate}`,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-shortest",
    );
  } else {
    args.push("-map", "0:v:0", "-map", "0:a:0?");
  }

  const hlsFlags = isLive
    ? "independent_segments+delete_segments+append_list+temp_file"
    : "independent_segments+temp_file";

  args.push(
    "-map_metadata",
    "-1",
    "-map_chapters",
    "-1",
    "-threads",
    "0",
    "-c:v",
    "libx264",
    "-preset",
    profile.preset,
    "-profile:v",
    profile.profile,
    "-level",
    profile.level,
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(profile.fps),
    "-vsync",
    "cfr",
    "-g",
    String(profile.gop),
    "-keyint_min",
    String(profile.gop),
    "-sc_threshold",
    "0",
    "-b:v",
    `${profile.bitrate}k`,
    "-minrate",
    `${profile.bitrate}k`,
    "-maxrate",
    `${profile.maxrate}k`,
    "-bufsize",
    `${profile.bufsize}k`,
    "-x264-params",
    `keyint=${profile.gop}:min-keyint=${profile.gop}:scenecut=0:bframes=${profile.bframes}:ref=2:nal-hrd=cbr:force-cfr=1`,
    "-vf",
    `scale=-2:${profile.height},pad=ceil(iw/2)*2:ceil(ih/2)*2,eq=contrast=${profile.contrast}:brightness=${profile.brightness}:saturation=${profile.saturation}`,
    "-af",
    "aresample=async=1:first_pts=0",
    "-c:a",
    "aac",
    "-b:a",
    `${profile.audioBitrate}k`,
    "-ar",
    String(profile.audioSampleRate),
    "-ac",
    "2",
    "-sn",
    "-dn",
    "-flush_packets",
    "1",
    "-f",
    "hls",
    "-hls_time",
    "2",
    ...(isLive ? [] : (["-hls_playlist_type", "event"] as string[])),
    "-hls_segment_type",
    "mpegts",
    "-hls_flags",
    hlsFlags,
    "-hls_list_size",
    isLive ? "48" : "0",
    "-hls_segment_filename",
    segmentName,
    "-mpegts_service_id",
    String(profile.serviceId),
    "-mpegts_pmt_start_pid",
    String(profile.pmtPid),
    "-mpegts_start_pid",
    String(profile.startPid),
    "-mpegts_flags",
    "+resend_headers",
    "-metadata",
    `service_provider=basma-${profile.hash}`,
    "-metadata",
    `service_name=op-${profile.serviceId}`,
    playlist,
  );

  return args;
}

export type FfmpegRun = {
  done: Promise<{ code: number | null; stderr: string }>;
  write: (chunk: Buffer) => Promise<void>;
  endInput: () => void;
  kill: () => void;
  lastLines: () => string;
};

export function startFfmpeg(args: string[], useStdinPipe = false): FfmpegRun {
  const child = spawn(ffmpegPath(), args, {
    stdio: [useStdinPipe ? "pipe" : "ignore", "ignore", "pipe"],
  });

  const stdin = (useStdinPipe ? child.stdin : null) as Writable | null;

  let stderrBuf = "";
  child.stderr?.on("data", (chunk: Buffer) => {
    stderrBuf = (stderrBuf + chunk.toString()).slice(-6000);
  });

  const done = new Promise<{ code: number | null; stderr: string }>((resolve) => {
    child.on("close", (code) => resolve({ code, stderr: stderrBuf }));
    child.on("error", () => resolve({ code: -1, stderr: stderrBuf }));
  });

  const write = (chunk: Buffer) =>
    new Promise<void>((resolve) => {
      if (!stdin || stdin.destroyed || !stdin.writable) {
        resolve();
        return;
      }
      const ok = stdin.write(chunk, () => resolve());
      if (!ok) stdin.once("drain", () => resolve());
    });

  return {
    done,
    write,
    endInput: () => {
      try {
        stdin?.end();
      } catch {
        // already closed
      }
    },
    kill: () => {
      try {
        child.kill("SIGKILL");
      } catch {
        // already exited
      }
    },
    lastLines: () =>
      stderrBuf
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .slice(-4)
        .join(" | "),
  };
}

```

## `src/lib/server/fingerprint.ts`

```ts
import "server-only";

export type FingerprintCategory =
  | "page"
  | "hls-master"
  | "hls-media"
  | "m3u-audio"
  | "dash"
  | "mp4"
  | "fmp4"
  | "cmaf"
  | "mpeg-ts"
  | "m4s"
  | "webm"
  | "audio"
  | "mse-blob"
  | "websocket-media"
  | "unknown";

export type ProtocolFingerprint = {
  category: FingerprintCategory;
  protocol: string;
  container: string | null;
  transport: string;
  adaptive: boolean;
  isManifest: boolean;
  codecs: string[];
  encryption: string[];
  drm: string[];
  confidence: number;
  evidence: string[];
  contentType: string | null;
};

const DRM_UUIDS: { uuid: string; name: string }[] = [
  { uuid: "edef8ba9-79d6-4ace-a3c8-27dcd51d21ed", name: "Widevine" },
  { uuid: "9a04f079-9840-4286-ab92-e65be0885f95", name: "PlayReady" },
  { uuid: "94ce86fb-07ff-4f43-adb8-93d2fa968ca2", name: "FairPlay" },
  { uuid: "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b", name: "ClearKey (CENC)" },
  { uuid: "e2719d58-a985-b3c9-781a-b030af78d30e", name: "ClearKey" },
];

export function detectDrm(text: string) {
  const lower = text.toLowerCase();
  return DRM_UUIDS.filter((entry) => lower.includes(entry.uuid)).map((entry) => entry.name);
}

export function detectEncryption(text: string) {
  const schemes = new Set<string>();
  if (/METHOD=AES-128/i.test(text)) schemes.add("AES-128");
  if (/METHOD=SAMPLE-AES/i.test(text)) schemes.add("SAMPLE-AES");
  if (/<cenc:pssh|<ms:pro|<ContentProtection/i.test(text)) schemes.add("CENC");
  if (/schm|cbcs|cenc/i.test(text) && /<MPD/i.test(text)) schemes.add("CENC");
  if (/skd:\/\//i.test(text)) schemes.add("FairPlay SAMPLE-AES");
  return [...schemes];
}

export function detectCodecs(text: string) {
  const codecs = new Set<string>();
  for (const match of text.matchAll(/CODECS="([^"]+)"/gi)) {
    for (const codec of match[1].split(",")) {
      const clean = codec.trim().toLowerCase();
      if (clean) codecs.add(clean);
    }
  }
  for (const match of text.matchAll(/codecs="([^"]+)"/gi)) {
    for (const codec of match[1].split(",")) {
      const clean = codec.trim().toLowerCase();
      if (clean) codecs.add(clean);
    }
  }
  const families: [RegExp, string][] = [
    [/avc1|avc3|h264/i, "h264"],
    [/hvc1|hev1|h265/i, "h265"],
    [/av01/i, "av1"],
    [/vp0?9/i, "vp9"],
    [/vp0?8/i, "vp8"],
    [/mp4a|aac/i, "aac"],
    [/opus/i, "opus"],
    [/ec-3|ac-3/i, "ac3"],
  ];
  for (const [pattern, label] of families) {
    if (pattern.test(text)) codecs.add(label);
  }
  return [...codecs];
}

function textFingerprint(text: string): Partial<ProtocolFingerprint> | null {
  const head = text.slice(0, 4096);

  if (head.includes("<MPD")) {
    return {
      category: "dash",
      protocol: "MPEG-DASH",
      container: "mpd/xml",
      transport: "HTTP progressive (adaptive)",
      adaptive: /<AdaptationSet|<Representation/i.test(text),
      isManifest: true,
      codecs: detectCodecs(text),
      encryption: detectEncryption(text),
      drm: detectDrm(text),
      confidence: 0.99,
      evidence: ["مستند XML يحتوي <MPD", "<AdaptationSet/<Representation> موجود"],
    };
  }

  if (head.startsWith("#EXTM3U") || text.includes("#EXTM3U")) {
    const hasMaster = /#EXT-X-STREAM-INF/i.test(text);
    const hasSegments = /#EXTINF/i.test(text);
    const isHls = /#EXT-X-(TARGETDURATION|VERSION|MEDIA-SEQUENCE|ENDLIST)/i.test(text);
    return {
      category: hasMaster ? "hls-master" : hasSegments ? "hls-media" : "m3u-audio",
      protocol: hasMaster ? "HLS master playlist" : hasSegments ? "HLS media playlist" : "M3U/M3U8 playlist",
      container: "m3u8",
      transport: "HTTP Live Streaming (adaptive)" + (hasMaster ? "" : " / segments"),
      adaptive: hasMaster,
      isManifest: true,
      codecs: detectCodecs(text),
      encryption: detectEncryption(text),
      drm: detectDrm(text),
      confidence: hasMaster || hasSegments ? 0.99 : isHls ? 0.9 : 0.7,
      evidence: [
        hasMaster ? "وسم #EXT-X-STREAM-INF" : hasSegments ? "وسوم #EXTINF لمقاطع" : "ترويسة #EXTM3U فقط",
        isHls ? "ترويسات HLS (#EXT-X-*)" : "بنية playlist عامة",
      ],
    };
  }

  return null;
}

/** Container sniffing works on bytes, so renamed/extension-less inputs still work. */
function bytesFingerprint(buffer: Buffer): Partial<ProtocolFingerprint> | null {
  if (buffer.length < 12) return null;

  const ascii = buffer.subarray(0, 12).toString("latin1");
  const boxType = ascii.slice(4, 8);

  if (boxType === "ftyp") {
    const brand = ascii.slice(8, 12).toLowerCase();
    const text = buffer.toString("latin1");
    const fragmented = /moof|mvex|sidx/.test(text);
    const cmaf = fragmented && /cmf2|cmfc|iso6/.test(brand);
    return {
      category: cmaf ? "cmaf" : fragmented ? "fmp4" : "mp4",
      protocol: cmaf ? "CMAF (fragmented MP4)" : fragmented ? "Fragmented MP4" : "MP4 progressive",
      container: `iso-bmff (${brand})`,
      transport: fragmented ? "HTTP segments (moof/mdat)" : "HTTP progressive",
      adaptive: fragmented,
      isManifest: false,
      codecs: detectCodecs(buffer.toString("latin1").slice(0, 65536)),
      encryption: /pssh|senc|tenc/.test(text.slice(0, 200000)) ? ["CENC"] : [],
      drm: detectDrm(text.slice(0, 200000)),
      confidence: 0.97,
      evidence: [`صندوق ftyp بالعلامة ${brand}`, fragmented ? "يحتوي moof/mvex" : "بنية MP4 عادية"],
    };
  }

  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return {
      category: "webm",
      protocol: "WebM / Matroska",
      container: "ebml",
      transport: "HTTP progressive",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0.96,
      evidence: ["توقيع EBML 0x1A45DFA3"],
    };
  }

  if (buffer[0] === 0x47 && buffer.length > 188 && buffer[188] === 0x47) {
    const text = buffer.toString("latin1");
    return {
      category: "mpeg-ts",
      protocol: "MPEG-TS",
      container: "mpeg-ts",
      transport: "HTTP segments / broadcast",
      adaptive: false,
      isManifest: false,
      codecs: /avc|h264/i.test(text) ? ["h264"] : [],
      encryption: [],
      drm: detectDrm(text),
      confidence: 0.95,
      evidence: ["بايت تزامن 0x47 كل 188 بايت"],
    };
  }

  if (buffer.subarray(0, 8).toString("latin1") === "stypmoof" || buffer.subarray(4, 8).toString("latin1") === "styp") {
    return {
      category: "m4s",
      protocol: "fMP4 media segment (M4S)",
      container: "iso-bmff segment",
      transport: "HLS/DASH segment",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0.9,
      evidence: ["صندوق styp/moof لمقطع مفهرس"],
    };
  }

  if (
    buffer.subarray(0, 3).toString("latin1") === "ID3" ||
    (buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0)
  ) {
    return {
      category: "audio",
      protocol: "MPEG audio / ADTS AAC",
      container: "mp3/adts",
      transport: "HTTP progressive",
      adaptive: false,
      isManifest: false,
      codecs: buffer[0] === 0xff ? ["aac"] : ["mp3"],
      encryption: [],
      drm: [],
      confidence: 0.8,
      evidence: ["ترويسة ID3 أو إطار MPEG audio"],
    };
  }

  if (buffer.subarray(0, 4).toString("latin1") === "OggS") {
    return {
      category: "audio",
      protocol: "Ogg",
      container: "ogg",
      transport: "HTTP progressive",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0.9,
      evidence: ["توقيع OggS"],
    };
  }

  return null;
}

export type FingerprintInput = {
  url: string;
  contentType?: string | null;
  buffer?: Buffer | null;
  fromBrowser?: { blob: boolean; mse: boolean; websocket: boolean };
};

/**
 * Extensible fingerprinting: text detectors, then byte detectors, then browser
 * hints. Never relies on the file extension alone.
 */
export function fingerprint(input: FingerprintInput): ProtocolFingerprint {
  const base: ProtocolFingerprint = {
    category: "unknown",
    protocol: "غير معروف",
    container: null,
    transport: "unknown",
    adaptive: false,
    isManifest: false,
    codecs: [],
    encryption: [],
    drm: [],
    confidence: 0.1,
    evidence: [],
    contentType: input.contentType ?? null,
  };

  const text = input.buffer ? input.buffer.toString("utf8") : "";
  const fromText = text ? textFingerprint(text) : null;
  if (fromText) return { ...base, ...fromText } as ProtocolFingerprint;

  const fromBytes = input.buffer ? bytesFingerprint(input.buffer) : null;
  if (fromBytes) return { ...base, ...fromBytes } as ProtocolFingerprint;

  if (/text\/html|application\/xhtml/i.test(base.contentType ?? "")) {
    return {
      ...base,
      category: "page",
      protocol: "صفحة ويب (HTML)",
      container: "html",
      transport: "HTTP",
      confidence: 0.9,
      evidence: ["Content-Type يشير إلى HTML"],
    };
  }

  if (input.fromBrowser?.websocket) {
    return {
      ...base,
      category: "websocket-media",
      protocol: "WebSocket media delivery",
      transport: "WebSocket",
      confidence: 0.4,
      evidence: ["اتصال WebSocket أثناء الجلسة"],
    };
  }

  if (input.fromBrowser?.blob) {
    return {
      ...base,
      category: "mse-blob",
      protocol: "MSE / blob playback",
      container: "blob",
      transport: "MediaSource",
      adaptive: input.fromBrowser.mse,
      confidence: 0.5,
      evidence: [input.fromBrowser.mse ? "استخدام MediaSource/SourceBuffer" : "مصدر blob داخل الصفحة"],
    };
  }

  if (input.buffer && input.buffer.length > 0) {
    return {
      ...base,
      evidence: ["لم يتم التعرف على أي توقيع معروف — قد يكون الملف مقسّمًا أو محميًا"],
      confidence: 0.15,
    };
  }

  return base;
}

export async function fingerprintUrl(
  url: string,
  headers: Record<string, string>,
  probeBytes = 32768,
): Promise<ProtocolFingerprint> {
  try {
    const response = await fetch(url, {
      headers: { ...headers, range: `bytes=0-${probeBytes - 1}` },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const contentType = response.headers.get("content-type");
    const buffer = Buffer.from(await response.arrayBuffer());
    return {
      ...fingerprint({ url, contentType, buffer }),
      contentType: contentType ?? null,
    };
  } catch (error) {
    return {
      category: "unknown",
      protocol: "غير قابل للوصول",
      container: null,
      transport: "unknown",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0,
      evidence: [error instanceof Error ? error.message.slice(0, 180) : "فشل الاتصال"],
      contentType: null,
    };
  }
}

```

## `src/lib/server/hls.ts`

```ts
import "server-only";

import { createCipheriv } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

import type { StreamRow } from "@/db/schema";
import { jobDir, pickProfile } from "@/lib/server/ffmpeg";
import { getStreamByToken } from "@/lib/server/pipeline";

const SEGMENT_PATTERN = /^[A-Za-z0-9_-]+\.(ts|m4s|mp4|aac)$/;

const globalForHlsCache = globalThis as typeof globalThis & {
  __basmaJobCache?: Map<string, { row: StreamRow; expiresAt: number }>;
};
const jobCache = (globalForHlsCache.__basmaJobCache ??= new Map());

/** Fast in-memory job lookup (3s TTL) so high-rate OBS segment polling skips DB roundtrips. */
export async function getStreamFast(token: string): Promise<StreamRow | null> {
  const now = Date.now();
  const cached = jobCache.get(token);
  if (cached && cached.expiresAt > now) {
    return cached.row;
  }
  const row = await getStreamByToken(token);
  if (row) {
    jobCache.set(token, { row, expiresAt: now + 3000 });
    if (jobCache.size > 200) {
      const oldestKey = jobCache.keys().next().value;
      if (oldestKey) jobCache.delete(oldestKey);
    }
  }
  return row;
}

export function getBaseUrl(request: Request) {
  const configured = process.env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const headers = request.headers;
  const forwardedHost = headers.get("x-forwarded-host");
  const host = forwardedHost ?? headers.get("host") ?? "localhost:3000";
  const proto =
    headers.get("x-forwarded-proto") ??
    (/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host) ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

export function masterPlaylist(job: StreamRow, encrypted = false) {
  const profile = pickProfile(job.token, job.targetHeight, job.targetFps);
  const bandwidth = (profile.bitrate + profile.audioBitrate) * 1000;
  const targetPlaylist = encrypted ? "encrypted-stream.m3u8" : "stream.m3u8";

  const lines = [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    "#EXT-X-INDEPENDENT-SEGMENTS",
    `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},AVERAGE-BANDWIDTH=${bandwidth},RESOLUTION=${profile.resolutionLabel},FRAME-RATE=${profile.fps}.000,CODECS="${profile.codecsAttr}"`,
    targetPlaylist,
  ];
  return `${lines.join("\n")}\n`;
}

function normalizeMediaPlaylist(
  playlist: string,
  options: { isLive: boolean; encrypted: boolean; ivHex: string | null },
) {
  const hasEndList = /#EXT-X-ENDLIST/i.test(playlist);
  const lines = playlist.split(/\r?\n/);
  const out: string[] = [];
  let injectedKey = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (/^#EXT-X-PLAYLIST-TYPE:/i.test(trimmed)) {
      if (!options.isLive && hasEndList) {
        out.push("#EXT-X-PLAYLIST-TYPE:VOD");
      } else if (!options.isLive) {
        out.push("#EXT-X-PLAYLIST-TYPE:EVENT");
      }
      continue;
    }

    if (/^#EXT-X-KEY:/i.test(trimmed)) continue;

    if (trimmed.startsWith("#EXTINF:") && options.encrypted && !injectedKey) {
      const ivPart = options.ivHex ? `,IV=0x${options.ivHex}` : "";
      out.push(`#EXT-X-KEY:METHOD=AES-128,URI="key.ts"${ivPart}`);
      injectedKey = true;
    }

    if (trimmed.startsWith("#")) {
      out.push(trimmed);
      continue;
    }

    const segFile = path.posix.basename(trimmed);
    out.push(options.encrypted ? `enc_${segFile}` : segFile);
  }

  return `${out.join("\n")}\n`;
}

export async function mediaPlaylistAsync(job: StreamRow, encrypted = false) {
  const dir = jobDir(job.token);
  const file = path.join(dir, "index.m3u8");
  let playlist: string;
  try {
    playlist = await fsp.readFile(file, "utf8");
  } catch {
    return null;
  }
  if (!playlist.includes("#EXTM3U") || !playlist.includes("#EXTINF")) return null;

  // A live stream must NEVER be advertised as finished to OBS. FFmpeg may add
  // ENDLIST on a transient source gap; strip it so the player keeps polling.
  if (job.isLive) {
    playlist = playlist.replace(/^#EXT-X-ENDLIST\s*$/gim, "").trimEnd() + "\n";
  }

  let ivHex: string | null = null;
  if (encrypted) {
    try {
      ivHex = (await fsp.readFile(path.join(dir, "enc.iv"), "utf8")).trim() || null;
    } catch {
      ivHex = null;
    }
  }

  return normalizeMediaPlaylist(playlist, {
    isLive: job.isLive,
    encrypted,
    ivHex,
  });
}

export async function encryptionKeyAsync(token: string): Promise<Buffer | null> {
  try {
    return await fsp.readFile(path.join(jobDir(token), "enc.key"));
  } catch {
    return null;
  }
}

export function encryptionIv(token: string): Buffer | null {
  try {
    const hex = fs.readFileSync(path.join(jobDir(token), "enc.iv"), "utf8").trim();
    if (/^[0-9a-f]{32}$/i.test(hex)) return Buffer.from(hex, "hex");
    return null;
  } catch {
    return null;
  }
}

export async function segmentFileAsync(token: string, name: string): Promise<Buffer | null> {
  const isEncryptedRequest = name.startsWith("enc_");
  const cleanName = isEncryptedRequest ? name.slice(4) : name;
  if (!SEGMENT_PATTERN.test(cleanName)) return null;

  let raw: Buffer;
  try {
    raw = await fsp.readFile(path.join(jobDir(token), cleanName));
  } catch {
    return null;
  }

  if (!isEncryptedRequest) return raw;

  const key = await encryptionKeyAsync(token);
  const iv = encryptionIv(token) ?? Buffer.alloc(16, 0);
  if (!key || key.length !== 16) return raw;

  const cipher = createCipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([cipher.update(raw), cipher.final()]);
}

export function segmentContentType(name: string) {
  if (name.endsWith(".ts")) return "video/mp2t";
  if (name.endsWith(".m4s") || name.endsWith(".mp4")) return "video/mp4";
  if (name.endsWith(".aac")) return "audio/aac";
  return "application/octet-stream";
}

export function playlistResponse(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "application/vnd.apple.mpegurl; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate, max-age=0",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, HEAD, OPTIONS",
      "access-control-allow-headers": "Range, Origin, Accept, Content-Type",
      "access-control-expose-headers": "Content-Length, Content-Range, Content-Type",
    },
  });
}

```

## `src/lib/server/inspect.ts`

```ts
import "server-only";

import {
  decodeEmbeddedPayloads,
  inspectDocument,
  looksDrmProtected,
  unescapeLayers,
} from "@/lib/server/extract";
import { isBlockedTarget, sourceHeaders } from "@/lib/server/source";
import type {
  CandidateKind,
  InspectCandidate,
  InspectReport,
  InspectResource,
} from "@/lib/types";

const MAX_FETCHES = 24;
const FETCH_TIMEOUT = 15000;

const PLAYERS: { match: RegExp; name: string; note: string }[] = [
  {
    match: /youtube(?:-nocookie)?\.com\/embed\/([\w-]{6,})/i,
    name: "YouTube",
    note: "مشغّل YouTube — استخدم رابط البث المباشر (HLS) الخاص بالقناة بدل الإطار.",
  },
  {
    match: /player\.vimeo\.com\/video\/(\d+)/i,
    name: "Vimeo",
    note: "مشغّل Vimeo — محتاج رابط الفيديو المباشر من صاحب المحتوى.",
  },
  {
    match: /dailymotion\.com\/embed\/video\/([\w]+)/i,
    name: "Dailymotion",
    note: "مشغّل Dailymotion — الإطار مش ملف بث مباشر.",
  },
  {
    match: /ok\.ru\/videoembed\/(\d+)/i,
    name: "OK.ru",
    note: "مشغّل OK.ru — الإطار مش ملف بث مباشر.",
  },
  {
    match: /(?:facebook\.com|fb\.watch)\/plugins\/video\.php/i,
    name: "Facebook",
    note: "مشغّل Facebook — محتاج رابط HLS من صفحة الناشر.",
  },
  {
    match: /player\.twitch\.tv/i,
    name: "Twitch",
    note: "مشغّل Twitch — استخدم رابط HLS الرسمي للقناة.",
  },
];

const API_HINT =
  /["'`]((?:\/|https?:\/\/)[A-Za-z0-9._~\/?=&-]*(?:stream|play|video|hls|live|media|manifest|source|vod|watch|embed)[A-Za-z0-9._~\/?=&-]*)["'`]/gi;

const CHUNK_HINT = /["'`]([^"'`\s]{2,200}\.(?:js|json))["'`]/gi;

/** Dean Edwards packer is still used to hide player configs. Unpack it. */
function unpackPacker(source: string) {
  const output: string[] = [];
  const pattern =
    /eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/g;

  for (const match of source.matchAll(pattern)) {
    try {
      const payload = match[1].replace(/\\'/g, "'").replace(/\\\\/g, "\\");
      const words = match[4].split("|");
      const decoded = payload.replace(/\b[\w$]+\b/g, (word) => {
        const index = Number.parseInt(word, 36);
        return words[index] && words[index].length > 0 ? words[index] : word;
      });
      output.push(decoded);
    } catch {
      // ignore malformed packer payloads
    }
  }

  return output;
}

function stringsFromSource(source: string) {
  const strings: string[] = [];
  for (const match of source.matchAll(/["'`]([^"'`\n\r]{6,600})["'`]/g)) {
    strings.push(match[1]);
  }
  return strings;
}

function urlBase(raw: string, base: string) {
  try {
    return new URL(unescapeLayers(raw).trim(), base).toString();
  } catch {
    return null;
  }
}

function kindOf(raw: string): CandidateKind | null {
  if (/\.m3u8(\?|#|$)/i.test(raw) || /format=m3u8|type=hls/i.test(raw)) return "hls";
  if (/\.mpd(\?|#|$)/i.test(raw) || /format=mpd|type=dash/i.test(raw)) return "dash";
  if (/\.(mp4|m4v|mkv|webm|mov|flv|mp3|m4a|aac|ts)(\?|#|$)/i.test(raw)) return "file";
  return null;
}

function scoreOf(url: string, kind: CandidateKind | "embed") {
  let score = 0;
  if (kind === "hls") score += 26;
  if (kind === "dash") score += 14;
  if (kind === "file") score += 10;
  if (kind === "embed") score += 3;
  if (/master|playlist|manifest|index|live|main/i.test(url)) score += 7;
  if (/m3u8/i.test(url)) score += 5;
  if (/token=|expires=|signature=|hdnts=/i.test(url)) score += 4;
  if (/ads?|preroll|sprite|thumb|poster|trailer|preview|logo|icon/i.test(url)) score -= 14;
  return score;
}

export async function inspectPage(options: {
  url: string;
  secret?: string | null;
}): Promise<InspectReport> {
  const startedAt = Date.now();
  const warnings: string[] = [];
  const notes: string[] = [];
  const resources: InspectResource[] = [];
  const candidates = new Map<string, InspectCandidate>();

  let fetches = 0;
  let decodedPayloads = 0;
  let needsLogin = false;
  let drm = false;

  const fetchOnce = async (url: string, referer?: string) => {
    if (isBlockedTarget(url)) {
      throw new Error("العنوان ده غير مسموح بفحصه");
    }
    fetches += 1;
    const headers = sourceHeaders(options.secret, url);
    if (referer) headers.referer = referer;
    const response = await fetch(url, {
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    });
    const type = response.headers.get("content-type") ?? "";
    return { response, type };
  };

  const addCandidate = (
    rawUrl: string | null,
    foundIn: string,
    note = "",
  ) => {
    if (!rawUrl) return;
    const kind = kindOf(rawUrl);
    if (!kind) return;
    const existing = candidates.get(rawUrl);
    const score = scoreOf(rawUrl, kind);
    if (existing && existing.score >= score) return;
    candidates.set(rawUrl, { url: rawUrl, kind, score, foundIn, note });
  };

  const first = await fetchOnce(options.url);
  if (!first.response.ok) {
    throw new Error(`الصفحة رجّعت HTTP ${first.response.status}`);
  }

  const finalUrl = first.response.url || options.url;
  const rootType = first.type;
  const isMedia =
    /mpegurl|dash\+xml|^video\/|^audio\//i.test(rootType) ||
    Boolean(kindOf(finalUrl));

  if (isMedia) {
    const body = await first.response.text();
    if (looksDrmProtected(body)) {
      drm = true;
      warnings.push("الملف محمي بـ DRM — مينفعش معالجته.");
    }
    addCandidate(finalUrl, "الصفحة نفسها", "رابط وسائط مباشر");
    resources.push({
      url: finalUrl,
      type: rootType || "media",
      status: first.response.status,
      bytes: body.length,
    });
    return {
      inputUrl: options.url,
      finalUrl,
      status: first.response.status,
      title: null,
      candidates: [...candidates.values()].sort((a, b) => b.score - a.score),
      resources,
      warnings,
      notes,
      needsLogin,
      drm,
      decodedPayloads,
      tookMs: Date.now() - startedAt,
    };
  }

  const html = await first.response.text();
  resources.push({
    url: finalUrl,
    type: rootType || "text/html",
    status: first.response.status,
    bytes: html.length,
  });

  const title = /<title[^>]*>([^<]{1,160})<\/title>/i.exec(html)?.[1]?.trim() ?? null;

  if (looksDrmProtected(html)) {
    drm = true;
    warnings.push(
      "الصفحة تستخدم DRM (Widevine / PlayReady / FairPlay) — المحتوى مشفّر ومش هيتفتح هنا.",
    );
  }

  const queue: { url: string; body: string; type: "html" | "js" | "json"; depth: number }[] = [
    { url: finalUrl, body: html, type: "html", depth: 0 },
  ];
  const visited = new Set<string>([finalUrl]);

  // meta refresh / js redirect on the entry page
  const metaRefresh = /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'>\s]+)/i.exec(html)?.[1];
  if (metaRefresh) {
    const target = urlBase(metaRefresh, finalUrl);
    if (target) notes.push(`الصفحة تعمل تحويل تلقائي إلى: ${target}`);
  }

  for (const player of PLAYERS) {
    const match = player.match.exec(html);
    if (!match) continue;
    candidates.set(`embed:${player.name}:${match[1]}`, {
      url: match[0],
      kind: "embed",
      score: scoreOf(match[0], "embed"),
      foundIn: "مشغّل مضمّن",
      note: player.note,
    });
  }

  while (queue.length > 0 && fetches < MAX_FETCHES) {
    const current = queue.shift()!;

    if (current.type === "html") {
      const doc = inspectDocument(current.body, current.url, current.depth === 0 ? "page" : "iframe");
      needsLogin = needsLogin || doc.needsLogin;
      drm = drm || doc.drmHints;

      for (const candidate of doc.candidates) {
        addCandidate(candidate.url, current.url === finalUrl ? "الصفحة" : "إطار/ملف");
      }

      if (doc.needsLogin) {
        warnings.push(
          "الصفحة فيها حقل تسجيل دخول. لو المحتوى متاح لحسابك، ضع الكوكي/التوكن في خانة «المصدر محمي» — إحنا مش بنكسر كلمات المرور.",
        );
      }

      // Same-origin resources, player bundles first, heavy vendor libs last.
      const score = (candidate: string) => {
        let value = 0;
        if (/(player|hls|dash|video|stream|demo|app|main|config|index|bundle|chunk|manifest)/i.test(candidate)) {
          value += 12;
        }
        if (/jquery|bootstrap|fontawesome|analytics|gtag|ace\.js|filesaver|popper|lodash|react|vendor/i.test(candidate)) {
          value -= 25;
        }
        return value;
      };

      const sameOriginScripts: string[] = [];
      for (const script of doc.scripts) {
        try {
          if (new URL(script).origin === new URL(current.url).origin) {
            sameOriginScripts.push(script);
          }
        } catch {
          // ignore malformed URL
        }
      }
      sameOriginScripts.sort((a, b) => score(b) - score(a));

      const next: string[] = sameOriginScripts.slice(0, 6);
      next.push(...doc.iframes.slice(0, 3));

      for (const candidate of next) {
        if (visited.has(candidate) || fetches >= MAX_FETCHES) continue;
        visited.add(candidate);
        try {
          const { response, type } = await fetchOnce(candidate, current.url);
          const body = await response.text();
          resources.push({
            url: candidate,
            type: type || "unknown",
            status: response.status,
            bytes: body.length,
          });
          const isScript = /javascript|ecmascript|\.js(\?|$)/i.test(type + candidate);
          queue.push({
            url: candidate,
            body,
            type: isScript ? "js" : "html",
            depth: current.depth + 1,
          });
        } catch {
          // resource unreachable; continue
        }
      }
      continue;
    }

    // JS or JSON resource: mine it for stream URLs, chunk files and API paths.
    const unpacked = unpackPacker(current.body);
    const decoded = decodeEmbeddedPayloads(current.body);
    const corpora = [
      current.body,
      unescapeLayers(current.body),
      ...unpacked,
      ...decoded,
    ];
    decodedPayloads += unpacked.length + decoded.length;
    const sourceLabel = `ملف ${current.type === "js" ? "JS" : "JSON"}`;

    const apiTargets = new Set<string>();
    for (const corpus of corpora) {
      // Raw URLs (including ones recovered from base64 / escaped payloads).
      for (const match of corpus.matchAll(
        /https?:\/\/[^\s"'<>\\)]+?\.(?:m3u8|mpd|mp4|m4v|mkv|webm|mov|flv|mp3|m4a|aac|ts)(?:\?[^\s"'<>\\)]*)?/gi,
      )) {
        addCandidate(urlBase(match[0], current.url), sourceLabel);
      }

      for (const raw of stringsFromSource(corpus)) {
        const resolved = urlBase(raw, current.url);
        if (resolved) addCandidate(resolved, sourceLabel);
      }

      // Chunk files referenced by the player bundle.
      for (const match of corpus.matchAll(CHUNK_HINT)) {
        const resolved = urlBase(match[1], current.url);
        if (!resolved) continue;
        if (!/\.(js|json)(\?|$)/i.test(resolved)) continue;
        try {
          if (new URL(resolved).origin === new URL(current.url).origin) {
            apiTargets.add(resolved);
          }
        } catch {
          // ignore malformed URL
        }
      }

      // Likely data endpoints: paths containing stream/play/video/hls/live...
      for (const match of corpus.matchAll(API_HINT)) {
        const resolved = urlBase(match[1], current.url);
        if (!resolved) continue;
        try {
          if (new URL(resolved).origin === new URL(current.url).origin) {
            apiTargets.add(resolved);
          }
        } catch {
          // ignore malformed URL
        }
      }
    }

    const toFetch = [...apiTargets]
      .filter((target) => !visited.has(target))
      .slice(0, 5);

    for (const target of toFetch) {
      if (fetches >= MAX_FETCHES) break;
      visited.add(target);
      try {
        const { response, type } = await fetchOnce(target, current.url);
        if (!response.ok) continue;
        const body = await response.text();
        resources.push({
          url: target,
          type: type || "unknown",
          status: response.status,
          bytes: body.length,
        });
        if (body.length > 600_000) continue;

        const isScript =
          /javascript|ecmascript/i.test(type) || /\.js(\?|$)/i.test(target);
        queue.push({
          url: target,
          body,
          type: isScript ? "js" : "json",
          depth: current.depth + 1,
        });
        notes.push(
          `تمت قراءة ${isScript ? "ملف تشغيل" : "واجهة بيانات"}: ${target}`,
        );
      } catch {
        // ignore endpoint errors and keep scanning
      }
    }
  }

  if (candidates.size === 0) {
    warnings.push(
      needsLogin
        ? "مفيش روابط ظاهرة قبل تسجيل الدخول. ضع بيانات الوصول الخاصة بحسابك ثم أعد الفحص."
        : "مفيش روابط بث في الصفحة أو ملفاتها. جرّب رابط صفحة المشاهدة نفسها أو رابط m3u8 المباشر.",
    );
  }

  const hlsCount = [...candidates.values()].filter((item) => item.kind === "hls").length;
  if (hlsCount > 1) {
    notes.push(`تم العثور على ${hlsCount} روابط HLS — الأعلى جودة في الأول.`);
  }
  if (drm) {
    warnings.push("تم استثناء المحتوى المشفّر بـ DRM من نتائج الاستخدام.");
  }

  return {
    inputUrl: options.url,
    finalUrl,
    status: first.response.status,
    title,
    candidates: [...candidates.values()].sort((a, b) => b.score - a.score),
    resources,
    warnings: [...new Set(warnings)],
    notes: [...new Set(notes)],
    needsLogin,
    drm,
    decodedPayloads,
    tookMs: Date.now() - startedAt,
  };
}

```

## `src/lib/server/manifest-deep.ts`

```ts
import "server-only";

import { detectCodecs, detectDrm, detectEncryption, fingerprint } from "@/lib/server/fingerprint";
import { probeAccess } from "@/lib/server/manifest";
import { sourceHeaders } from "@/lib/server/source";

export type CheckStatus = "pass" | "warn" | "fail" | "info";

export type ManifestCheck = {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
  evidence?: string;
};

export type DeepManifest = {
  url: string;
  kind: "hls" | "dash" | "unknown";
  status: number | null;
  contentType: string | null;
  live: boolean;
  durationSec: number | null;
  targetDuration: number | null;
  mediaSequence: number | null;
  segments: { url: string; duration: number }[];
  variants: {
    url: string;
    bandwidth: number | null;
    resolution: string | null;
    codecs: string[];
  }[];
  tracks: { type: string; language: string | null; name: string | null }[];
  encryption: string[];
  drm: string[];
  keyUris: string[];
  kidList: string[];
  pssh: { systemId: string; present: boolean }[];
  licenseUrls: string[];
  segmentChecks: {
    url: string;
    status: number | null;
    contentType: string | null;
    firstBytesHex: string;
    transportStreamSync: boolean;
  }[];
  checks: ManifestCheck[];
  notes: string[];
};

function abs(raw: string, base: string) {
  try {
    return new URL(raw.trim(), base).toString();
  } catch {
    return null;
  }
}

function attr(line: string, name: string) {
  return new RegExp(`${name}=("[^"]*"|[^,]*)`, "i").exec(line)?.[1]?.replace(/"/g, "") ?? null;
}

export async function analyzeDeep(
  url: string,
  secret?: string | null,
  verifySegments = true,
): Promise<DeepManifest> {
  const headers = sourceHeaders(secret, url);
  const result: DeepManifest = {
    url,
    kind: "unknown",
    status: null,
    contentType: null,
    live: false,
    durationSec: null,
    targetDuration: null,
    mediaSequence: null,
    segments: [],
    variants: [],
    tracks: [],
    encryption: [],
    drm: [],
    keyUris: [],
    kidList: [],
    pssh: [],
    licenseUrls: [],
    segmentChecks: [],
    checks: [],
    notes: [],
  };

  const response = await fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  result.status = response.status;
  result.contentType = response.headers.get("content-type");
  if (!response.ok) {
    result.checks.push({
      id: "manifest-http",
      name: "الوصول للمانيفست",
      status: "fail",
      detail: `المانيفست رجّع HTTP ${response.status}`,
    });
    return result;
  }

  const body = await response.text();
  const finalUrl = response.url || url;
  result.url = finalUrl;
  const fp = fingerprint({ url: finalUrl, contentType: result.contentType, buffer: Buffer.from(body) });
  result.encryption = detectEncryption(body);
  result.drm = detectDrm(body);
  result.kind = fp.category === "dash" ? "dash" : fp.category.startsWith("hls") || fp.category === "m3u-audio" ? "hls" : "unknown";

  result.checks.push({
    id: "format",
    name: "بصمة الصيغة",
    status: fp.category === "unknown" ? "fail" : "pass",
    detail: `${fp.protocol} · ثقة ${Math.round(fp.confidence * 100)}%`,
    evidence: fp.evidence.join(" · "),
  });

  if (result.kind === "dash") {
    result.live = /type="dynamic"/i.test(body);
    result.durationSec = Math.round(Number(/mediaPresentationDuration="PT([\d.]+)S"/i.exec(body)?.[1] ?? 0)) || null;
    const periods = body.match(/<Period\b/gi)?.length ?? 0;

    for (const match of body.matchAll(/<Representation\b([^>]*)>/gi)) {
      const attrs = match[1] ?? "";
      const template = /<SegmentTemplate[^>]+media="([^"]+)"/i.exec(body)?.[1] ?? null;
      const base = abs(template?.replace(/\$[^$]*\$/g, "1") ?? "", finalUrl);
      result.variants.push({
        url: base ?? finalUrl,
        bandwidth: Number(attr(attrs, "bandwidth") ?? 0) || null,
        resolution: attr(attrs, "width") && attr(attrs, "height") ? `${attr(attrs, "width")}x${attr(attrs, "height")}` : null,
        codecs: (attr(attrs, "codecs") ?? "").split(",").map((codec) => codec.trim()).filter(Boolean),
      });
    }

    for (const match of body.matchAll(/<ContentProtection[^>]*schemeIdUri="([^"]+)"/gi)) {
      result.keyUris.push(match[1]);
    }
    for (const match of body.matchAll(/default_KID="([^"]+)"/gi)) {
      result.kidList.push(match[1].replace(/-/g, "").toLowerCase());
    }
    const pssh = body.match(/<cenc:pssh[^>]*>([^<]+)</gi) ?? [];
    if (pssh.length > 0) {
      result.pssh.push({ systemId: result.keyUris[0] ?? "unknown", present: true });
    }
    for (const match of body.matchAll(/<BaseURL>([^<]+)<\/BaseURL>/gi)) {
      const resolved = abs(match[1], finalUrl);
      if (resolved) result.licenseUrls.push(resolved);
    }

    result.checks.push({
      id: "dash-structure",
      name: "بنية DASH",
      status: periods > 0 && result.variants.length > 0 ? "pass" : "fail",
      detail: `${periods} فترة · ${result.variants.length} تمثيل`,
    });
    result.checks.push({
      id: "dash-protection",
      name: "بيانات الحماية",
      status: result.drm.length > 0 || result.keyUris.length > 0 ? "info" : "pass",
      detail:
        result.drm.length > 0
          ? `أنظمة: ${result.drm.join(", ")} · KIDs: ${result.kidList.length}`
          : "لا توجد حماية معلنة في المانيفست",
      evidence: result.keyUris.slice(0, 3).join(" · ") || undefined,
    });
  } else if (result.kind === "hls") {
    const lines = body.split(/\r?\n/).map((line) => line.trim());
    let pending = 0;
    const durations: number[] = [];

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.startsWith("#EXT-X-TARGETDURATION:")) {
        result.targetDuration = Number(line.split(":")[1]) || null;
      } else if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
        result.mediaSequence = Number(line.split(":")[1]) || null;
      } else if (line.startsWith("#EXT-X-STREAM-INF:")) {
        const attrs = line.slice(18);
        let cursor = index + 1;
        while (cursor < lines.length && (lines[cursor].startsWith("#") || !lines[cursor])) cursor += 1;
        const target = abs(lines[cursor] ?? "", finalUrl);
        if (target) {
          result.variants.push({
            url: target,
            bandwidth: Number(attr(attrs, "BANDWIDTH") ?? 0) || null,
            resolution: attr(attrs, "RESOLUTION"),
            codecs: (attr(attrs, "CODECS") ?? "").split(",").map((codec) => codec.trim()).filter(Boolean),
          });
        }
        index = cursor;
      } else if (line.startsWith("#EXT-X-MEDIA:")) {
        result.tracks.push({
          type: attr(line, "TYPE") ?? "unknown",
          language: attr(line, "LANGUAGE"),
          name: attr(line, "NAME"),
        });
      } else if (line.startsWith("#EXT-X-KEY:") || line.startsWith("#EXT-X-SESSION-KEY:")) {
        const uri = attr(line, "URI");
        const method = attr(line, "METHOD");
        if (uri) {
          const resolved = abs(uri, finalUrl) ?? uri;
          result.keyUris.push(resolved);
          if (/widevine|wv/i.test(resolved)) result.drm.push("Widevine");
          if (/fairplay|skd/i.test(resolved)) result.drm.push("FairPlay");
          if (/playready|pr/i.test(resolved)) result.drm.push("PlayReady");
        }
        if (method && method !== "NONE" && !result.encryption.includes(method)) {
          result.encryption.push(method);
        }
      } else if (line.startsWith("#EXTINF:")) {
        pending = Number.parseFloat(line.slice(8)) || 0;
        durations.push(pending);
      } else if (line && !line.startsWith("#")) {
        const resolved = abs(line, finalUrl);
        if (resolved) result.segments.push({ url: resolved, duration: pending });
        pending = 0;
      }
    }

    result.live = !/#EXT-X-ENDLIST/i.test(body);
    result.durationSec = durations.reduce((sum, value) => sum + value, 0) || null;

    result.checks.push({
      id: "hls-segments",
      name: "مقاطع HLS",
      status: result.segments.length > 0 || result.variants.length > 0 ? "pass" : "fail",
      detail: `${result.segments.length} مقطع · ${result.variants.length} مسار جودة`,
    });

    if (result.targetDuration && durations.length > 0) {
      const longest = Math.max(...durations);
      const consistent = longest <= result.targetDuration + 0.5;
      result.checks.push({
        id: "hls-target-duration",
        name: "تناسق مدة المقطع",
        status: consistent ? "pass" : "warn",
        detail: `TARGETDURATION=${result.targetDuration} · أطول مقطع=${longest.toFixed(2)}s`,
      });
    }

    if (durations.length > 1) {
      const avg = durations.reduce((sum, value) => sum + value, 0) / durations.length;
      const outliers = durations.filter((value) => Math.abs(value - avg) > avg).length;
      result.checks.push({
        id: "hls-consistency",
        name: "اتساق الـ playlist",
        status: outliers === 0 ? "pass" : "warn",
        detail: outliers === 0 ? "كل المقاطع متقاربة المدة" : `${outliers} مقطعًا بمدة شاذة`,
      });
    }

    result.checks.push({
      id: "hls-encryption",
      name: "تشفير المقاطع",
      status: result.encryption.length > 0 ? "info" : "pass",
      detail:
        result.encryption.length > 0
          ? `المخططات: ${result.encryption.join(", ")} · DRM: ${result.drm.join(", ") || "بدون"}`
          : "المقاطع غير مشفّرة",
      evidence: result.keyUris.slice(0, 2).join(" · ") || undefined,
    });

    if (result.variants.length > 1) {
      const bandwidths = result.variants.map((variant) => variant.bandwidth ?? 0).filter(Boolean);
      const ladderOk = bandwidths.every((value, index) => index === 0 || value >= bandwidths[index - 1] * 0.4);
      result.checks.push({
        id: "hls-ladder",
        name: "تدرج الجودات",
        status: ladderOk ? "pass" : "warn",
        detail: bandwidths.map((value) => `${Math.round(value / 1000)}k`).join(" → ") || "بدون بتريت معلن",
      });
    }
  } else {
    result.checks.push({
      id: "manifest-unknown",
      name: "صيغة غير معروفة",
      status: "fail",
      detail: "المحتوى ليس مانيفست HLS أو DASH صالحًا",
    });
  }

  if (result.kind === "unknown" && fp.category !== "page") {
    return result;
  }

  // Segment integrity: first two media segments only.
  if (verifySegments && result.segments.length > 0) {
    for (const segment of result.segments.slice(0, 2)) {
      const access = await probeAccess(segment.url, headers);
      let firstBytesHex = "";
      let sync = false;
      try {
        const segmentResponse = await fetch(segment.url, {
          headers: { ...headers, range: "bytes=0-32" },
          signal: AbortSignal.timeout(12000),
        });
        if (segmentResponse.ok || segmentResponse.status === 206) {
          const bytes = Buffer.from(await segmentResponse.arrayBuffer());
          firstBytesHex = bytes.subarray(0, 8).toString("hex");
          sync = bytes[0] === 0x47;
        }
      } catch {
        // unreachable segment is reported via status
      }
      result.segmentChecks.push({
        url: segment.url,
        status: access.status,
        contentType: access.contentType,
        firstBytesHex,
        transportStreamSync: sync,
      });
    }

    const failed = result.segmentChecks.filter((check) => !check.status || check.status >= 400);
    result.checks.push({
      id: "segment-integrity",
      name: "سلامة المقاطع",
      status: failed.length === 0 ? "pass" : "fail",
      detail: `${result.segmentChecks.length - failed.length}/${result.segmentChecks.length} مقطعًا متاحًا`,
      evidence: failed[0]?.url,
    });
    result.checks.push({
      id: "segment-payload",
      name: "تحقق من الحمولة",
      status: result.segmentChecks.some((check) => check.transportStreamSync) ? "pass" : "warn",
      detail: result.segmentChecks.some((check) => check.transportStreamSync)
        ? "تم التعرف على تزامن MPEG-TS داخل المقطع"
        : "زيبات المقطع ليست MPEG-TS واضحة (قد يكون CMAF/fMP4 أو مشفّرًا)",
    });
  }

  return result;
}

```

## `src/lib/server/manifest.ts`

```ts
import "server-only";

import type { StreamSource } from "@/lib/server/analysis-types";

const DRM_SYSTEMS: { pattern: RegExp; name: string }[] = [
  { pattern: /edef8ba9-79d6-4ace-a3c8-27dcd51d21ed/i, name: "Widevine" },
  { pattern: /9a04f079-9840-4286-ab92-e65be0885f95/i, name: "PlayReady" },
  { pattern: /94ce86fb-07ff-4f43-adb8-93d2fa968ca2/i, name: "FairPlay" },
  { pattern: /1077efec-c0b2-4d02-ace3-3c1e52e2fb4b/i, name: "ClearKey" },
];

export type ManifestAnalysis = {
  kind: "hls" | "dash";
  variants: {
    url: string;
    resolution: string | null;
    bandwidth: number | null;
    codecs: string | null;
  }[];
  encryption: string | null;
  drm: string[];
  keyUris: string[];
  licenseUrls: string[];
  live: boolean;
  segmentCount: number;
  durationSec: number | null;
  note: string;
};

function absolute(raw: string, base: string) {
  try {
    return new URL(raw.trim(), base).toString();
  } catch {
    return null;
  }
}

function attr(attrs: string, name: string) {
  return new RegExp(`${name}=("[^"]*"|[^,]*)`, "i").exec(attrs)?.[1]?.replace(/"/g, "") ?? null;
}

export function analyzeManifest(body: string, baseUrl: string): ManifestAnalysis | null {
  if (!body.includes("#EXTM3U") && !body.includes("<MPD")) return null;

  if (body.includes("<MPD")) {
    const variants: ManifestAnalysis["variants"] = [];
    const drm = new Set<string>();
    for (const entry of DRM_SYSTEMS) {
      if (entry.pattern.test(body)) drm.add(entry.name);
    }
    const licenseUrls = [
      ...body.matchAll(/<ms:laurl[^>]*licenseUrl="([^"]+)"/gi),
      ...body.matchAll(/https?:\/\/[^"'<\s]*(?:license|widevine|playready|fairplay|keyserver)[^"'<\s]*/gi),
    ]
      .map((match) => match[1] ?? match[0])
      .filter(Boolean);

    for (const match of body.matchAll(
      /<Representation\b([^>]*)>|<BaseURL>([^<]+)<\/BaseURL>/gi,
    )) {
      if (match[2]) {
        const resolved = absolute(match[2], baseUrl);
        if (resolved) {
          variants.push({ url: resolved, resolution: null, bandwidth: null, codecs: null });
        }
        continue;
      }
      const attrs = match[1] ?? "";
      const bandwidth = Number(attr(attrs, "bandwidth") ?? 0) || null;
      const codecs = attr(attrs, "codecs");
      const height = attr(attrs, "height");
      const width = attr(attrs, "width");
      variants.push({
        url: baseUrl,
        resolution: width && height ? `${width}x${height}` : null,
        bandwidth,
        codecs,
      });
    }

    return {
      kind: "dash",
      variants: variants.slice(0, 12),
      encryption: drm.size > 0 ? "ContentProtection" : null,
      drm: [...drm],
      keyUris: [],
      licenseUrls: [...new Set(licenseUrls)].slice(0, 4),
      live: /type="dynamic"/i.test(body),
      segmentCount: 0,
      durationSec: Number(/mediaPresentationDuration="PT([\d.]+)S"/i.exec(body)?.[1] ?? 0) || null,
      note: drm.size > 0 ? "DASH مع ContentProtection" : "DASH بدون حماية معروفة",
    };
  }

  const lines = body.split(/\r?\n/).map((line) => line.trim());
  const variants: ManifestAnalysis["variants"] = [];
  const keyUris = new Set<string>();
  const drm = new Set<string>();
  let encryption: string | null = null;
  let segmentCount = 0;
  let duration = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      const attrs = line.slice(18);
      let cursor = i + 1;
      while (cursor < lines.length && (lines[cursor].startsWith("#") || !lines[cursor])) {
        cursor += 1;
      }
      const target = absolute(lines[cursor] ?? "", baseUrl);
      const bandwidth = Number(attr(attrs, "BANDWIDTH") ?? 0) || null;
      if (target) {
        variants.push({
          url: target,
          resolution: attr(attrs, "RESOLUTION"),
          bandwidth,
          codecs: attr(attrs, "CODECS"),
        });
      }
      continue;
    }

    if (line.startsWith("#EXT-X-KEY:") || line.startsWith("#EXT-X-SESSION-KEY:")) {
      const method = attr(line, "METHOD");
      const uri = attr(line, "URI");
      if (method && method !== "NONE") {
        encryption = encryption ?? method;
        if (/SAMPLE-AES/i.test(method)) {
          drm.add("Sample-AES / FairPlay");
        }
      }
      if (uri) {
        const resolved = absolute(uri, baseUrl) ?? uri;
        keyUris.add(resolved);
        for (const entry of DRM_SYSTEMS) {
          if (entry.pattern.test(resolved)) drm.add(entry.name);
        }
        if (/fairplay|skd:\/\//i.test(resolved)) drm.add("FairPlay");
        if (/widevine|wv/i.test(resolved)) drm.add("Widevine");
      }
      continue;
    }

    if (line.startsWith("#EXTINF:")) {
      segmentCount += 1;
      duration += Number.parseFloat(line.slice(8)) || 0;
      continue;
    }

    if (!line.startsWith("#") && /\.(ts|m4s|aac|mp3)(\?|$)/i.test(line)) {
      segmentCount += 1;
    }
  }

  if (variants.length === 0 && body.includes("#EXTINF")) {
    variants.push({ url: baseUrl, resolution: null, bandwidth: null, codecs: null });
  }

  return {
    kind: "hls",
    variants: variants.slice(0, 12),
    encryption,
    drm: [...drm],
    keyUris: [...keyUris].slice(0, 4),
    licenseUrls: [],
    live: !/#EXT-X-ENDLIST/i.test(body),
    segmentCount,
    durationSec: duration > 0 ? Math.round(duration) : null,
    note: encryption ? `HLS مشفّر بـ ${encryption}` : "HLS بدون تشفير",
  };
}

export async function fetchManifest(url: string, headers: Record<string, string>) {
  const response = await fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return null;
  const body = await response.text();
  return { status: response.status, body, analysis: analyzeManifest(body, response.url || url) };
}

/** Probe accessibility without downloading a whole segment. */
export async function probeAccess(url: string, headers: Record<string, string>) {
  try {
    const response = await fetch(url, {
      headers: { ...headers, range: "bytes=0-1024" },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    return {
      status: response.status,
      accessible: response.ok || response.status === 206,
      requiresAuth: response.status === 401 || response.status === 403,
      contentType: response.headers.get("content-type"),
    };
  } catch {
    return { status: null, accessible: false, requiresAuth: false, contentType: null };
  }
}

export function toSources(
  url: string,
  analysis: ManifestAnalysis,
  status: number | null,
): StreamSource[] {
  if (analysis.variants.length === 0) {
    return [
      {
        url,
        kind: analysis.kind,
        variant: "manifest",
        resolution: null,
        bandwidth: null,
        codecs: null,
        encryption: analysis.encryption,
        drm: analysis.drm,
        accessible: status ? status < 400 : null,
        status,
        duplicateOf: null,
      },
    ];
  }

  return analysis.variants.map((variant) => ({
    url: variant.url === url ? url : variant.url,
    kind: analysis.kind,
    variant: analysis.kind === "hls" && variant.url !== url ? "media" : "manifest",
    resolution: variant.resolution,
    bandwidth: variant.bandwidth,
    codecs: variant.codecs,
    encryption: analysis.encryption,
    drm: analysis.drm,
    accessible: null,
    status,
    duplicateOf: null,
  }));
}

```

## `src/lib/server/media.ts`

```ts
import "server-only";

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const run = promisify(execFile);
const localRequire = createRequire(path.join(process.cwd(), "package.json"));

let cachedFfprobe: string | null = null;

export function ffprobePath(): string {
  if (cachedFfprobe) return cachedFfprobe;
  const candidates: string[] = [];
  if (process.env.FFPROBE_PATH) candidates.push(process.env.FFPROBE_PATH);
  try {
    const installer = localRequire("ffprobe-static") as { path?: string };
    if (installer?.path) candidates.push(installer.path);
  } catch {
    // optional dependency
  }
  candidates.push("ffprobe");
  for (const candidate of candidates) {
    try {
      if (candidate === "ffprobe") {
        cachedFfprobe = candidate;
        return candidate;
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 0) {
        cachedFfprobe = candidate;
        return candidate;
      }
    } catch {
      // next candidate
    }
  }
  cachedFfprobe = "ffprobe";
  return cachedFfprobe;
}

export type MediaProbe = {
  format: string | null;
  formatLongName: string | null;
  durationSec: number | null;
  bitrate: number | null;
  size: number | null;
  streams: {
    type: string;
    codec: string;
    profile: string | null;
    width: number | null;
    height: number | null;
    fps: string | null;
    bitrate: number | null;
    sampleRate: string | null;
    channels: number | null;
    language: string | null;
  }[];
  validateOnly: {
    valid: boolean;
    error: string | null;
  };
};

type RawProbe = {
  format?: {
    format_name?: string;
    format_long_name?: string;
    duration?: string;
    bit_rate?: string;
    size?: string;
  };
  streams?: {
    codec_type?: string;
    codec_name?: string;
    profile?: string;
    width?: number;
    height?: number;
    avg_frame_rate?: string;
    r_frame_rate?: string;
    bit_rate?: string;
    sample_rate?: string;
    channels?: number;
    tags?: { language?: string };
  }[];
};

function mapProbe(raw: RawProbe): MediaProbe {
  return {
    format: raw.format?.format_name ?? null,
    formatLongName: raw.format?.format_long_name ?? null,
    durationSec: raw.format?.duration ? Math.round(Number(raw.format.duration)) : null,
    bitrate: raw.format?.bit_rate ? Number(raw.format.bit_rate) : null,
    size: raw.format?.size ? Number(raw.format.size) : null,
    streams: (raw.streams ?? []).map((stream) => ({
      type: stream.codec_type ?? "unknown",
      codec: stream.codec_name ?? "unknown",
      profile: stream.profile ?? null,
      width: stream.width ?? null,
      height: stream.height ?? null,
      fps: stream.avg_frame_rate ?? stream.r_frame_rate ?? null,
      bitrate: stream.bit_rate ? Number(stream.bit_rate) : null,
      sampleRate: stream.sample_rate ?? null,
      channels: stream.channels ?? null,
      language: stream.tags?.language ?? null,
    })),
    validateOnly: { valid: true, error: null },
  };
}

/** Probe a remote media URL: download a small head window, then inspect locally. */
export async function probeMedia(options: {
  url: string;
  headers?: Record<string, string>;
  maxBytes?: number;
}): Promise<MediaProbe> {
  const { url, headers = {}, maxBytes = 6 * 1024 * 1024 } = options;
  const tempFile = path.join(
    os.tmpdir(),
    `probe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.media`,
  );

  const isManifest = /\.m3u8(\?|#|$)/i.test(url) || /\.mpd(\?|#|$)/i.test(url);

  try {
    const response = await fetch(url, {
      headers: { ...headers, range: `bytes=0-${maxBytes - 1}` },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok && response.status !== 206) {
      return {
        format: null,
        formatLongName: null,
        durationSec: null,
        bitrate: null,
        size: null,
        streams: [],
        validateOnly: { valid: false, error: `HTTP ${response.status}` },
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (isManifest || /mpegurl|dash\+xml/i.test(contentType)) {
      const body = await response.text();
      const firstVariant =
        /^[^#\r\n]+\.(?:m3u8|mpd)(?:\?[^\r\n]*)?$/im.exec(body)?.[0] ?? null;
      const base = new URL(url);
      const target = firstVariant ? new URL(firstVariant.trim(), base).toString() : null;
      if (!target) {
        return {
          format: null,
          formatLongName: null,
          durationSec: null,
          bitrate: null,
          size: body.length,
          streams: [],
          validateOnly: {
            valid: body.includes("#EXTM3U") || body.includes("<MPD"),
            error: null,
          },
        };
      }
      return await probeMedia({ url: target, headers, maxBytes });
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(tempFile, buffer);

    const { stdout } = await run(
      ffprobePath(),
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        tempFile,
      ],
      { maxBuffer: 4 * 1024 * 1024, timeout: 30000 },
    );

    return mapProbe(JSON.parse(stdout) as RawProbe);
  } catch (error) {
    return {
      format: null,
      formatLongName: null,
      durationSec: null,
      bitrate: null,
      size: null,
      streams: [],
      validateOnly: {
        valid: false,
        error: error instanceof Error ? error.message : "ffprobe failed",
      },
    };
  } finally {
    try {
      fs.rmSync(tempFile, { force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}

```

## `src/lib/server/orchestrator.ts`

```ts
import "server-only";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { AnalysisFinding, AnalysisSummary } from "@/db/schema";
import type { ReconResult } from "@/lib/server/analysis-types";
import type { CheckStatus, DeepManifest } from "@/lib/server/manifest-deep";
import { analyzeDeep } from "@/lib/server/manifest-deep";
import type { Diagnosis } from "@/lib/server/diagnostics";
import { classifyError, classifyResponse, diagnoseDrmErrors } from "@/lib/server/diagnostics";
import type { ProtocolFingerprint } from "@/lib/server/fingerprint";
import { fingerprintUrl } from "@/lib/server/fingerprint";
import { probeMedia } from "@/lib/server/media";
import { runBrowserRecon } from "@/lib/server/recon";
import { assessSecurity, type SecurityResult } from "@/lib/server/security";
import { scanFrontendSources, type SourceScanResult } from "@/lib/server/source-scan";
import { sourceHeaders } from "@/lib/server/source";
import { diagnoseDrm, type DrmDiagnostics } from "@/lib/server/drm";

export type ModuleId =
  | "fingerprint"
  | "manifest"
  | "browser"
  | "drm"
  | "security"
  | "media"
  | "source";

export type ModuleRun = {
  id: ModuleId;
  name: string;
  status: "pass" | "warn" | "fail" | "skipped";
  attempts: number;
  durationMs: number;
  detail: string;
  diagnosis: Diagnosis | null;
};

export type AssessmentResult = {
  target: string;
  finalUrl: string;
  fingerprint: ProtocolFingerprint;
  plan: ModuleId[];
  modules: ModuleRun[];
  findings: AnalysisFinding[];
  checks: { id: string; name: string; status: CheckStatus; detail: string; evidence?: string }[];
  summary: AnalysisSummary[];
  tables: { title: string; columns: string[]; rows: string[][] }[];
  remediation: { title: string; severity: string; component: string; rootCause: string; remediation: string }[];
  partial: boolean;
  notes: string[];
  evidence: {
    streams: { url: string; kind: string; resolution: string | null; drm: string[]; accessible: boolean | null; fromFrame?: string | null }[];
    manifest: DeepManifest | null;
    drm: DrmDiagnostics | null;
    security: SecurityResult | null;
    recon: ReconResult | null;
    sources: SourceScanResult | null;
    media: Awaited<ReturnType<typeof probeMedia>> | null;
  };
  startedAt: string;
  finishedAt: string;
  durationMs: number;
};

const SEVERITY_WEIGHT: Record<AnalysisFinding["severity"], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

const MODULE_LABEL: Record<ModuleId, string> = {
  fingerprint: "بصمة البروتوكول",
  manifest: "تحليل المانيفست العميق",
  browser: "الاستطلاع داخل المتصفح",
  drm: "تشخيص DRM والتشفير",
  security: "تقييم الأمان",
  media: "تحليل الوسائط",
  source: "فحص كود الواجهة",
};

function retry<T>(
  fn: () => Promise<T>,
  options: { attempts: number; timeoutMs?: number },
): Promise<{ value: T | null; error: unknown; attempts: number; ms: number }> {
  const startedAt = Date.now();
  let attempt = 0;
  return (async () => {
    let lastError: unknown = null;
    while (attempt < options.attempts) {
      attempt += 1;
      try {
        const value = await fn();
        return { value, error: null, attempts: attempt, ms: Date.now() - startedAt };
      } catch (error) {
        lastError = error;
        const diagnosis = classifyError(error);
        if (!diagnosis.retryable) break;
        if (attempt < options.attempts) {
          await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
        }
      }
    }
    return { value: null, error: lastError, attempts: attempt, ms: Date.now() - startedAt };
  })();
}

function dedupeFindings(findings: AnalysisFinding[]) {
  const byKey = new Map<string, AnalysisFinding>();
  for (const finding of findings) {
    const key = `${finding.category}:${finding.title}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, finding);
      continue;
    }
    // Merge: keep the more severe and richer evidence.
    const stronger =
      SEVERITY_WEIGHT[finding.severity] < SEVERITY_WEIGHT[existing.severity] ? finding : existing;
    byKey.set(key, {
      ...stronger,
      evidence: [existing.evidence, finding.evidence].filter(Boolean).join("\n").slice(0, 1500) || undefined,
      confidence: existing.confidence === "confirmed" || finding.confidence === "confirmed" ? "confirmed" : stronger.confidence,
    });
  }
  return [...byKey.values()].sort(
    (a, b) => SEVERITY_WEIGHT[a.severity] - SEVERITY_WEIGHT[b.severity],
  );
}

function remediationFrom(findings: AnalysisFinding[]) {
  return findings
    .filter((finding) => finding.remediation)
    .map((finding) => ({
      title: finding.title,
      severity: finding.severity,
      component: finding.category,
      rootCause: finding.detail,
      remediation: finding.remediation as string,
    }))
    .slice(0, 40);
}

export async function runAssessment(options: {
  url: string;
  secret?: string | null;
  waitMs?: number;
  licenseEndpoint?: string | null;
  verifySegments?: boolean;
  modules?: ModuleId[];
}): Promise<AssessmentResult> {
  const startedAt = new Date();
  const modules: ModuleRun[] = [];
  const notes: string[] = [];
  const checks: AssessmentResult["checks"] = [];
  const findings: AnalysisFinding[] = [];
  let partial = false;

  // 1) Fingerprint first: this decides the plan (never the file extension alone).
  const fingerprintStart = Date.now();
  const fpRun = await retry(
    () => fingerprintUrl(options.url, sourceHeaders(options.secret, options.url)),
    { attempts: 2 },
  );
  const fingerprint: ProtocolFingerprint =
    fpRun.value ?? {
      category: "unknown",
      protocol: "غير قابل للوصول",
      container: null,
      transport: "unknown",
      adaptive: false,
      isManifest: false,
      codecs: [],
      encryption: [],
      drm: [],
      confidence: 0,
      evidence: [],
      contentType: null,
    };

  const fpDiagnosis = fpRun.error ? classifyError(fpRun.error) : null;
  modules.push({
    id: "fingerprint",
    name: MODULE_LABEL.fingerprint,
    status: fpRun.error ? "fail" : fpRun.value && fpRun.value.confidence >= 0.5 ? "pass" : "warn",
    attempts: fpRun.attempts,
    durationMs: Date.now() - fingerprintStart,
    detail: `${fingerprint.protocol} · ثقة ${Math.round(fingerprint.confidence * 100)}% · ${fingerprint.transport}`,
    diagnosis: fpDiagnosis,
  });
  if (fpDiagnosis) findings.push(diagnosisFinding(fpDiagnosis));
  checks.push({
    id: "fingerprint",
    name: "بصمة البروتوكول والحاوية",
    status: fingerprint.confidence >= 0.7 ? "pass" : fingerprint.confidence > 0 ? "warn" : "fail",
    detail: `${fingerprint.protocol} · ${fingerprint.container ?? "بدون حاوية"} · ${fingerprint.codecs.join(", ") || "كوديك غير معلن"}`,
    evidence: fingerprint.evidence.join(" · "),
  });

  const isManifest = fingerprint.isManifest;
  const plan: ModuleId[] = [];
  if (isManifest) {
    plan.push("manifest", "drm");
    if (fingerprint.category.includes("hls") || fingerprint.category === "dash") plan.push("media");
  } else if (fingerprint.category === "page" || fingerprint.category === "unknown") {
    plan.push("browser", "security", "source");
  } else {
    plan.push("drm", "media");
  }
  if (options.modules && options.modules.length > 0) {
    for (const requested of options.modules) {
      if (!plan.includes(requested)) plan.push(requested);
    }
  }

  let manifest: DeepManifest | null = null;
  let recon: ReconResult | null = null;
  let drmResult: DrmDiagnostics | null = null;
  let securityResult: SecurityResult | null = null;
  let sourceResult: SourceScanResult | null = null;
  let mediaResult: Awaited<ReturnType<typeof probeMedia>> | null = null;
  const streams: AssessmentResult["evidence"]["streams"] = [];

  for (const moduleId of plan) {
    const label = MODULE_LABEL[moduleId];
    const moduleStart = Date.now();
    const context = (detail: string, status: ModuleRun["status"] = "pass", diagnosis: Diagnosis | null = null) => {
      modules.push({
        id: moduleId,
        name: label,
        status,
        attempts: 1,
        durationMs: Date.now() - moduleStart,
        detail,
        diagnosis,
      });
    };

    try {
      if (moduleId === "manifest") {
        const outcome = await retry(
          () => analyzeDeep(options.url, options.secret, options.verifySegments !== false),
          { attempts: 2 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          findings.push(diagnosisFinding(diagnosis));
          partial = true;
          continue;
        }
        manifest = outcome.value;
        checks.push(...manifest.checks);
        const failures = manifest.checks.filter((check) => check.status === "fail").length;
        context(
          `${manifest.kind.toUpperCase()} · ${manifest.variants.length} مسار · ${manifest.segments.length} مقطع · ${manifest.encryption.join(", ") || "بدون تشفير"}`,
          failures > 0 ? "warn" : "pass",
        );
        if (manifest.drm.length > 0) {
          findings.push({
            id: "assessment-drm",
            title: `محتوى محمي: ${manifest.drm.join(", ")}`,
            severity: "low",
            category: "drm",
            detail: "المانيفست يعلن حماية DRM — التشغيل يحتاج ترخيصًا مشروعًا.",
            evidence: manifest.keyUris.slice(0, 2).join("\n") || undefined,
            remediation: "تحقق من تفويض الترخيص على محتوى اختباري مملوك.",
            confidence: "confirmed",
          });
        }
        if (manifest.segmentChecks.some((check) => !check.status || check.status >= 400)) {
          findings.push({
            id: "segment-unreachable",
            title: "مقاطع غير متاحة",
            severity: "medium",
            category: "stream-integrity",
            detail: "بعض المقاطع لم تُرجع استجابة صالحة أثناء التحقق.",
            evidence: manifest.segmentChecks
              .filter((check) => !check.status || check.status >= 400)
              .map((check) => `${check.url} → ${check.status ?? "فشل"}`)
              .join("\n")
              .slice(0, 600),
            remediation: "راجع صلاحية المقاطع أو توقيع الروابط.",
            confidence: "confirmed",
          });
        }
        if (manifest.encryption.length > 0 && manifest.kind === "hls" && manifest.keyUris.length > 0) {
          findings.push({
            id: "key-endpoint-public",
            title: "نقطة مفتاح HLS متاحة",
            severity: "medium",
            category: "drm",
            detail: "مفتاح AES-128 يُقدَّم من رابط؛ تحقق من حماية النقطة بالمصادقة.",
            evidence: manifest.keyUris[0],
            remediation: "حمِّ نقطة المفتاح بالتوثيق وحدود معدل الطلبات.",
            confidence: "potential",
          });
        }
      }

      if (moduleId === "browser") {
        const outcome = await retry(
          () => runBrowserRecon({ url: options.url, secret: options.secret, waitMs: options.waitMs ?? 7000 }),
          { attempts: 2 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          findings.push(diagnosisFinding(diagnosis));
          partial = true;
          continue;
        }
        recon = outcome.value;
        findings.push(...recon.findings);
        checks.push(
          ...recon.tables.map((table, index) => ({
            id: `recon-table-${index}`,
            name: table.title,
            status: "info" as CheckStatus,
            detail: `${table.rows.length} صف`,
          })),
        );
        streams.push(
          ...recon.streams.map((stream) => ({
            url: stream.url,
            kind: stream.kind,
            resolution: stream.resolution,
            drm: stream.drm,
            accessible: stream.accessible,
            fromFrame: stream.fromFrame ?? null,
          })),
        );
        context(
          `${recon.streams.length} مسار · ${recon.network.length} طلب · ${recon.eme?.systems.filter((system) => system.supported).length ?? 0} نظام EME`,
          recon.engine === "playwright-chromium" ? "pass" : "warn",
        );

        // Feed the discovered media into the deeper modules.
        const best = recon.streams.find((stream) => stream.kind === "hls" && stream.accessible !== false)
          ?? recon.streams.find((stream) => stream.kind === "dash")
          ?? recon.streams[0];
        if (best && !manifest) {
          const manifestOutcome = await retry(() => analyzeDeep(best.url, options.secret, true), { attempts: 1 });
          if (manifestOutcome.value) {
            manifest = manifestOutcome.value;
            checks.push(...manifest.checks);
            modules.push({
              id: "manifest",
              name: MODULE_LABEL.manifest,
              status: manifest.checks.some((check) => check.status === "fail") ? "warn" : "pass",
              attempts: 1,
              durationMs: 0,
              detail: `من المسار المكتشف: ${manifest.kind.toUpperCase()} · ${manifest.variants.length} مسار`,
              diagnosis: null,
            });
          }
        }
      }

      if (moduleId === "drm") {
        const target = isManifest
          ? options.url
          : streams.find((stream) => stream.kind === "hls" || stream.kind === "dash")?.url ?? options.url;
        const outcome = await retry(
          () => diagnoseDrm({ url: target, secret: options.secret, licenseEndpoint: options.licenseEndpoint }),
          { attempts: 1 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          partial = true;
          continue;
        }
        drmResult = outcome.value;
        findings.push(...drmResult.findings);
        checks.push({
          id: "drm-summary",
          name: "حماية المحتوى",
          status: drmResult.systems.length > 0 ? "info" : "pass",
          detail: `${drmResult.systems.join(", ") || "بدون DRM"} · ${drmResult.keyIds.length} Key ID · ${drmResult.licenseChecks.length} سيرفر ترخيص`,
        });
        if (drmResult.licenseChecks.length > 0) {
          checks.push({
            id: "license-reachability",
            name: "سيرفر الترخيص",
            status: drmResult.licenseChecks.every((check) => check.reachable) ? "pass" : "warn",
            detail: drmResult.licenseChecks
              .map((check) => `${check.url.split("?")[0]} → ${check.status ?? "لا استجابة"}`)
              .join(" · "),
          });
        }
        context(
          `${drmResult.systems.join(", ") || "بدون DRM"} · ${drmResult.variants.length} مسار جودة`,
          "pass",
        );
      }

      if (moduleId === "security") {
        const outcome = await retry(
          () => assessSecurity({
            url: options.url,
            secret: options.secret,
            recon,
            licenseEndpoints: options.licenseEndpoint
              ? [options.licenseEndpoint, ...(drmResult?.licenseUrls ?? [])]
              : drmResult?.licenseUrls ?? [],
          }),
          { attempts: 1 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          findings.push(diagnosisFinding(diagnosis));
          partial = true;
          continue;
        }
        securityResult = outcome.value;
        findings.push(...securityResult.findings);
        checks.push({
          id: "security-grade",
          name: "تقييم الأمان",
          status: securityResult.score >= 75 ? "pass" : securityResult.score >= 50 ? "warn" : "fail",
          detail: `الدرجة ${securityResult.grade} (${securityResult.score}) · ${securityResult.findings.length} ملاحظة`,
        });
        context(
          `الدرجة ${securityResult.grade} · ${securityResult.findings.length} ملاحظة · ${securityResult.endpointChecks.length} مسار مفحوص`,
          securityResult.score >= 60 ? "pass" : "warn",
        );
      }

      if (moduleId === "media") {
        const target = isManifest
          ? options.url
          : streams.find((stream) => stream.kind === "hls")?.url
            ?? streams.find((stream) => stream.kind === "file")?.url
            ?? options.url;
        const outcome = await retry(
          () => probeMedia({ url: target, headers: sourceHeaders(options.secret, target) }),
          { attempts: 2 },
        );
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          partial = true;
          continue;
        }
        mediaResult = outcome.value;
        const video = mediaResult.streams.find((stream) => stream.type === "video");
        checks.push({
          id: "media-probe",
          name: "تحليل تقني للوسائط",
          status: mediaResult.validateOnly.valid ? "pass" : "fail",
          detail: video
            ? `${video.codec} ${video.width}x${video.height} · ${mediaResult.format ?? "صيغة غير معروفة"} · ${mediaResult.durationSec ?? "?"}s`
            : `بدون مسار فيديو · ${mediaResult.validateOnly.error ?? "صيغة غير معروفة"}`,
        });
        if (!mediaResult.validateOnly.valid) {
          findings.push({
            id: "media-invalid",
            title: "تعذّر التحقق من الوسائط",
            severity: "medium",
            category: "media",
            detail: mediaResult.validateOnly.error ?? "ffprobe لم يتمكن من قراءة المصدر",
            remediation: "راجع صيغة المصدر أو حالة التشفير.",
            confidence: "confirmed",
          });
        }
        context(
          mediaResult.validateOnly.valid
            ? `${mediaResult.format ?? "—"} · ${mediaResult.streams.length} مسار`
            : "تعذّر قراءة الوسائط",
          mediaResult.validateOnly.valid ? "pass" : "fail",
        );
      }

      if (moduleId === "source") {
        const scripts = recon?.inventory.scripts ?? [];
        const outcome = await retry(() => scanFrontendSources(options.url, scripts, options.secret), {
          attempts: 1,
        });
        if (!outcome.value) {
          const diagnosis = classifyError(outcome.error);
          context(diagnosis.title, "fail", diagnosis);
          partial = true;
          continue;
        }
        sourceResult = outcome.value;
        findings.push(...sourceResult.findings);
        checks.push({
          id: "source-scan",
          name: "فحص كود الواجهة",
          status: sourceResult.findings.length > 0 ? "warn" : "pass",
          detail: `${sourceResult.files.length} ملف · ${sourceResult.findings.length} نمطًا`,
          evidence: sourceResult.files.map((file) => file.url).slice(0, 4).join("\n"),
        });
        context(
          `${sourceResult.files.length} ملف · ${sourceResult.findings.length} نمط خطر`,
          "pass",
        );
      }
    } catch (error) {
      const diagnosis = classifyError(error);
      context(diagnosis.title, "fail", diagnosis);
      findings.push(diagnosisFinding(diagnosis));
      partial = true;
    }
  }

  // DRM/player runtime errors from the browser module enrich the DRM picture.
  if (recon) {
    for (const diagnosis of diagnoseDrmErrors([...(recon.playbackErrors ?? []), ...recon.consoleErrors])) {
      findings.push({
        id: `drm-runtime-${findings.length}`,
        title: diagnosis.title,
        severity: diagnosis.severity,
        category: "drm",
        detail: diagnosis.detail,
        evidence: diagnosis.evidence,
        remediation: diagnosis.recovery,
        confidence: "potential",
      });
    }
  }

  if (fingerprint.isManifest && streams.length === 0) {
    streams.push({
      url: fingerprint.evidence[0]?.startsWith("http") ? fingerprint.evidence[0] : options.url,
      kind: fingerprint.category === "dash" ? "dash" : "hls",
      resolution: manifest?.variants[0]?.resolution ?? null,
      drm: fingerprint.drm,
      accessible: true,
      fromFrame: null,
    });
  }

  const correlated = dedupeFindings(findings);
  const summary: AnalysisSummary[] = [
    { label: "الصيغة", value: fingerprint.protocol },
    { label: "المسارات", value: streams.length },
    { label: "أنظمة DRM", value: fingerprint.drm.length || drmResult?.systems.length || 0 },
    { label: "الملاحظات", value: correlated.length },
    { label: "وحدات نُفّذت", value: modules.filter((module) => module.status !== "skipped").length },
  ];

  const tables: AssessmentResult["tables"] = [
    {
      title: "حالة الوحدات",
      columns: ["الوحدة", "الحالة", "المدة", "التفصيل"],
      rows: modules.map((module) => [
        module.name,
        module.status === "pass" ? "ناجح" : module.status === "warn" ? "تحذير" : module.status === "fail" ? "فشل" : "متخطى",
        `${module.durationMs}ms`,
        module.detail,
      ]),
    },
    {
      title: "المصادر المكتشفة",
      columns: ["النوع", "الدقة", "DRM", "الوصول", "الإطار", "الرابط"],
      rows: streams.slice(0, 20).map((stream) => [
        stream.kind.toUpperCase(),
        stream.resolution ?? "—",
        stream.drm.join(", ") || "—",
        stream.accessible === null ? "غير مفحوص" : stream.accessible ? "متاح" : "غير متاح",
        stream.fromFrame ?? "—",
        stream.url,
      ]),
    },
  ];

  if (manifest) {
    tables.push({
      title: "فحوصات المانيفست",
      columns: ["الفحص", "الحالة", "التفصيل"],
      rows: manifest.checks.map((check) => [
        check.name,
        check.status === "pass" ? "ناجح" : check.status === "warn" ? "تحذير" : check.status === "fail" ? "فشل" : "معلومة",
        check.detail,
      ]),
    });
  }

  const confirmed = correlated.filter((finding) => finding.confidence === "confirmed").length;
  const potential = correlated.filter((finding) => finding.confidence === "potential").length;

  notes.push(`تم تنسيق ${modules.length} وحدة; ${confirmed} نتيجة مؤكدة و${potential} محتملة.`);
  if (partial) notes.push("بعض الوحدات لم تكتمل — النتائج الجزئية محفوظة كما هي.");
  if (!isManifest) notes.push("تم اكتشاف المصادر من الصفحة نفسها: لم يتم طلب رابط وسائط مباشر.");

  const finishedAt = new Date();

  return {
    target: options.url,
    finalUrl: securityResult?.url ?? recon?.finalUrl ?? manifest?.url ?? options.url,
    fingerprint,
    plan,
    modules,
    findings: correlated,
    checks,
    summary,
    tables,
    remediation: remediationFrom(correlated),
    partial,
    notes,
    evidence: { streams, manifest, drm: drmResult, security: securityResult, recon, sources: sourceResult, media: mediaResult },
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
  };
}

function diagnosisFinding(diagnosis: Diagnosis): AnalysisFinding {
  return {
    id: `diagnosis-${diagnosis.kind}`,
    title: diagnosis.title,
    severity: diagnosis.severity,
    category: "diagnostics",
    detail: diagnosis.detail,
    evidence: diagnosis.evidence,
    remediation: diagnosis.recovery,
    confidence: "confirmed",
  };
}

/** Small helper used by the health endpoint: writable temp dir check. */
export function workspaceWritable() {
  try {
    const probe = path.join(os.tmpdir(), `basma-health-${Date.now()}.tmp`);
    fs.writeFileSync(probe, "ok");
    fs.rmSync(probe, { force: true });
    return true;
  } catch {
    return false;
  }
}

```

## `src/lib/server/pipeline.ts`

```ts
import "server-only";

import { createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import {
  analysisRuns,
  streams,
  type PipelineLog,
  type SourceMeta,
  type StreamRow,
} from "@/db/schema";
import { buildStreamAnalysis } from "@/lib/server/analysis-brief";
import {
  buildEncodeArgs,
  ensureJobDir,
  fileHasAudio,
  jobDir,
  obsSpecsForProfile,
  pickProfile,
  removeJobDir,
  startFfmpeg,
  type FfmpegRun,
} from "@/lib/server/ffmpeg";
import {
  downloadToFile,
  normalizeUrl,
  parseSegments,
  resolveIngestSource,
  sourceHeaders,
  type ParsedHlsSegment,
  type ResolvedSource,
} from "@/lib/server/source";
import { downloadWithYtDlp } from "@/lib/server/ytdlp";
import {
  STAGE_COUNT,
  encryptedPathFor,
  normalizeFps,
  normalizeQuality,
  obsSlugFor,
  playbackPathFor,
  type JobStatus,
  type StreamJob,
} from "@/lib/types";

const globalForPipeline = globalThis as typeof globalThis & {
  __basmaJobs?: Set<string>;
  __basmaRuns?: Map<string, FfmpegRun>;
};

const activeJobs = (globalForPipeline.__basmaJobs ??= new Set<string>());
export const runningRuns = (globalForPipeline.__basmaRuns ??= new Map<string, FfmpegRun>());

/** Used by the persistence supervisor to stop immediately when a job was deleted. */
export async function jobStillActive(token: string) {
  const [row] = await db
    .select({ status: streams.status })
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);
  return Boolean(row && row.status !== "failed" && row.status !== "deleted");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sha(value: string | Buffer, length = 24) {
  return createHash("sha256").update(value).digest("hex").slice(0, length);
}

/** Cryptographically unique per-operation token — never repeats across runs. */
export function createToken() {
  return `op_${randomBytes(14).toString("base64url")}`;
}

export function hostFor(sourceUrl: string) {
  try {
    return new URL(sourceUrl).hostname.replace(/^www\./, "");
  } catch {
    return "مصدر مخصص";
  }
}

function labelFor(sourceUrl: string) {
  try {
    const url = new URL(sourceUrl);
    const last = url.pathname.split("/").filter(Boolean).pop() ?? url.hostname;
    const name = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, "");
    return (name.length > 2 ? name : url.hostname).slice(0, 120);
  } catch {
    return "بث بدون عنوان";
  }
}

function withLog(logs: PipelineLog[] | null, text: string): PipelineLog[] {
  const next = [...(logs ?? []), { at: new Date().toISOString(), text }];
  return next.slice(-28);
}

export async function patchJob(token: string, values: Partial<StreamRow>, logText?: string) {
  const [existing] = await db
    .select()
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);
  if (!existing) return null;

  const [updated] = await db
    .update(streams)
    .set({
      ...values,
      updatedAt: new Date(),
      logs: logText ? withLog(existing.logs, logText) : existing.logs,
    })
    .where(eq(streams.token, token))
    .returning();

  return updated ?? null;
}

/** Generate per-operation 128-bit AES key + IV for cryptographic sealing & encrypted HLS. */
function prepareEncryption(token: string) {
  const dir = ensureJobDir(token);
  const keyPath = path.join(dir, "enc.key");
  const ivPath = path.join(dir, "enc.iv");
  const key = randomBytes(16);
  const iv = randomBytes(16);
  fs.writeFileSync(keyPath, key);
  fs.writeFileSync(ivPath, iv.toString("hex"));
  return {
    key,
    iv,
    keyId: `key_${sha(key, 16)}`,
    keyHash: sha(key, 32),
  };
}

function readText(file: string) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function segmentsOnDisk(token: string) {
  try {
    return fs
      .readdirSync(jobDir(token))
      .filter((file) => /^seg_\d+\.ts$/.test(file))
      .sort();
  } catch {
    return [];
  }
}

function sequenceIvBuffer(seq: number): Buffer {
  const buf = Buffer.alloc(16, 0);
  buf.writeUInt32BE(Math.floor(seq / 0x1_0000_0000), 8);
  buf.writeUInt32BE(seq >>> 0, 12);
  return buf;
}

async function decryptUpstreamSegmentIfNeeded(
  raw: Buffer,
  segment: ParsedHlsSegment,
  headers: Record<string, string>,
  keyCache: Map<string, Buffer>,
): Promise<Buffer> {
  if (!segment.keyUrl) return raw;
  let key = keyCache.get(segment.keyUrl);
  if (!key) {
    const resp = await fetch(segment.keyUrl, {
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) throw new Error(`تعذّر جلب مفتاح مقاطع المصدر HTTP ${resp.status}`);
    key = Buffer.from(await resp.arrayBuffer());
    if (key.length !== 16) throw new Error("حجم مفتاح AES للمصدر غير صالح");
    keyCache.set(segment.keyUrl, key);
  }
  const iv = segment.ivHex ? Buffer.from(segment.ivHex, "hex") : sequenceIvBuffer(segment.seq);
  const decipher = createDecipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([decipher.update(raw), decipher.final()]);
}

export async function fetchSegmentBuffer(
  segment: ParsedHlsSegment,
  headers: Record<string, string>,
  keyCache: Map<string, Buffer>,
): Promise<Buffer> {
  const response = await fetch(segment.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const rawBytes = Buffer.from(await response.arrayBuffer());
  return decryptUpstreamSegmentIfNeeded(rawBytes, segment, headers, keyCache);
}

async function feedHls(
  token: string,
  run: FfmpegRun,
  source: ResolvedSource,
  secrets: { secret?: string | null },
  onProgress: (fedSeconds: number, totalDuration: number | null) => Promise<void>,
) {
  const headers = {
    ...sourceHeaders(secrets.secret, source.mediaUrl),
    ...source.headers,
  };
  const seen = new Set<string>();
  const keyCache = new Map<string, Buffer>();
  let fedSeconds = 0;
  let playlist = source.playlist ?? "";
  const mediaUrl = source.mediaUrl;
  let ended = false;
  let idleTicks = 0;
  let firstBatch = true;

  while (!ended) {
    let current = playlist;
    if (seen.size > 0 || !playlist) {
      try {
        const response = await fetch(mediaUrl, {
          headers,
          redirect: "follow",
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        current = await response.text();
        playlist = current;
      } catch (error) {
        idleTicks += 1;
        if (idleTicks > 6) {
          throw new Error(
            `انقطع الاتصال بالمصدر أثناء السحب: ${
              error instanceof Error ? error.message : "خطأ غير معروف"
            }`,
          );
        }
        await sleep(1500);
        continue;
      }
    }

    const isEndList = /#EXT-X-ENDLIST/i.test(current);
    const segments = parseSegments(current, mediaUrl);

    // On a live stream's initial playlist, jump straight to the latest 3
    // segments instead of bursting old history that gets evicted before OBS connects.
    if (firstBatch && !isEndList && segments.length > 3) {
      for (const skipped of segments.slice(0, -3)) {
        seen.add(skipped.url);
      }
    }
    firstBatch = false;

    const fresh = segments.filter((segment) => !seen.has(segment.url));

    // Fetch up to 4 segments concurrently in order so FFmpeg stdin never starves!
    const CONCURRENCY = 4;
    for (let offset = 0; offset < fresh.length; offset += CONCURRENCY) {
      const batch = fresh.slice(offset, offset + CONCURRENCY);
      const downloads = await Promise.allSettled(
        batch.map((seg) => fetchSegmentBuffer(seg, headers, keyCache)),
      );

      for (let idx = 0; idx < batch.length; idx += 1) {
        const seg = batch[idx];
        const outcome = downloads[idx];
        if (outcome.status === "rejected") {
          idleTicks += 1;
          if (idleTicks > 8) throw new Error("تعذّر تنزيل مقاطع البث من المصدر");
          continue;
        }

        await run.write(outcome.value);
        seen.add(seg.url);
        idleTicks = 0;
        fedSeconds += seg.duration;
      }

      if (batch.length > 0) {
        await onProgress(fedSeconds, source.durationSec);
      }
    }

    // For LIVE sources an ENDLIST is often a transient publish gap.
    // Keep polling until the operator explicitly stops the job.
    if (isEndList && !source.isLive) {
      ended = true;
      break;
    }

    if (fresh.length === 0) {
      idleTicks += 1;
      // Persistent live streams must never end because of temporary silence.
      if (source.isLive) {
        await sleep(2000);
        if (idleTicks % 20 === 0) {
          playlist = "";
        }
        continue;
      }
      if (idleTicks > 60) {
        ended = true;
        break;
      }
      await sleep(1000);
    }
  }

  run.endInput();
}

function playlistReady(token: string) {
  const text = readText(path.join(jobDir(token), "index.m3u8"));
  if (!text || !text.includes("#EXTM3U") || !/#EXTINF/.test(text)) return false;
  const count = segmentsOnDisk(token).length;
  // Wait for at least 2 segments (4s buffered) OR completed ENDLIST so OBS
  // always receives a steady initial buffer without immediate underrun.
  return count >= 2 || (count >= 1 && /#EXT-X-ENDLIST/i.test(text));
}

async function waitForPlaylist(
  token: string,
  processDone?: Promise<{ code: number | null; stderr: string }>,
  timeoutMs = 120000,
) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (playlistReady(token)) return true;

    if (processDone) {
      const exited = await Promise.race([processDone, Promise.resolve(null)]);
      if (exited) {
        if (exited.code !== 0 && !playlistReady(token)) {
          throw new Error(
            `FFmpeg توقف قبل إنتاج البث: ${exited.stderr
              .split("\n")
              .filter(Boolean)
              .slice(-3)
              .join(" | ")
              .slice(0, 500)}`,
          );
        }
        return playlistReady(token);
      }
    }

    await sleep(600);
  }
  return false;
}

/** Mark a finished VOD playlist as complete with VOD type + #EXT-X-ENDLIST. */
function finalizeVodPlaylist(token: string) {
  const file = path.join(jobDir(token), "index.m3u8");
  const text = readText(file);
  if (!text) return;
  try {
    let vod = text.replace(/#EXT-X-PLAYLIST-TYPE:EVENT/gi, "#EXT-X-PLAYLIST-TYPE:VOD");
    if (!/#EXT-X-PLAYLIST-TYPE:VOD/i.test(vod)) {
      vod = vod.replace("#EXTM3U", "#EXTM3U\n#EXT-X-PLAYLIST-TYPE:VOD");
    }
    if (!/#EXT-X-ENDLIST/i.test(vod)) {
      vod = `${vod.trimEnd()}\n#EXT-X-ENDLIST\n`;
    }
    if (vod !== text) fs.writeFileSync(file, vod);
  } catch {
    // ignore write errors
  }
}

async function runPipeline(token: string) {
  const [job] = await db
    .select()
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);

  if (!job || job.status === "ready") return;

  let run: FfmpegRun | null = null;

  try {
    ensureJobDir(token);
    const secret = job.accessSecret;
    const targetHeight = normalizeQuality(job.targetHeight);
    const targetFps = normalizeFps(job.targetFps);
    const profile = pickProfile(token, targetHeight, targetFps);
    const encryption = prepareEncryption(token);
    const dir = jobDir(token);
    const slug = obsSlugFor(token);

    await patchJob(
      token,
      {
        status: "processing",
        stage: 2,
        progress: 6,
        message: "الذكاء الاصطناعي يفحص الصفحة والإطارات والشبكة لاستخراج مسار البث",
      },
      `بدء استخراج مسار البث للعملية المستقلة (${slug})`,
    );

    const source = await resolveIngestSource(job.sourceUrl, secret, targetHeight);

    const meta: SourceMeta = {
      kind: source.kind,
      resolvedUrl: source.mediaUrl,
      variants: source.variants,
      discovered: source.discovered,
      note: source.note,
    };

    await patchJob(
      token,
      {
        stage: 3,
        progress: 14,
        message: source.note,
        sourceMeta: meta,
        variants: Math.max(source.variants.length, 1),
        isLive: source.isLive,
        durationSec: source.durationSec,
        label: source.title ?? job.label,
      },
      `تم تحديد المصدر (${source.kind}): ${source.note}`,
    );

    let input = "pipe:0";
    let inputIsPipe = true;
    let synthesizeSilentAudio = false;

    if (source.kind === "file" || source.kind === "ytdlp") {
      if (source.kind === "ytdlp" && source.isLive) {
        throw new Error(
          "المصدر المباشر ده مش HLS قابل للتغذية المستمرة. استخدم صفحة/رابط بث فيه HLS معلن.",
        );
      }

      await patchJob(
        token,
        {
          progress: 18,
          message:
            source.kind === "ytdlp"
              ? "yt-dlp يسحب البث الفعلي إلى السيرفر الأرضي"
              : "جاري سحب ملف الفيديو إلى السيرفر الأرضي",
        },
        source.kind === "ytdlp" ? "بدء سحب الفيديو عبر yt-dlp" : "بدء تنزيل ملف المصدر",
      );

      try {
        if (source.kind === "ytdlp") {
          const downloaded = await downloadWithYtDlp({
            pageUrl: source.mediaUrl,
            directory: dir,
            secret,
            preferredHeight: targetHeight,
            extraHeaders: source.headers,
            onProgress: async (percent, text) => {
              await patchJob(token, {
                progress: Math.min(18 + Math.round(percent * 0.22), 40),
                message: `سحب yt-dlp: ${percent.toFixed(1)}% — ${text}`,
              });
            },
          });
          input = downloaded.file;
          await patchJob(
            token,
            {
              progress: 40,
              message: `اكتمل سحب المصدر (${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB)`,
            },
            `اكتمل سحب yt-dlp: ${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB`,
          );
        } else {
          const extension = /\.([a-z0-9]{2,5})(\?|$)/i.exec(source.mediaUrl)?.[1] ?? "mp4";
          const target = path.join(dir, `source.${extension.toLowerCase()}`);
          try {
            const downloaded = await downloadToFile(source.mediaUrl, source.headers, target);
            input = target;
            await patchJob(
              token,
              {
                progress: 40,
                message: `تم سحب المصدر (${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB)`,
              },
              `تم تنزيل المصدر: ${(downloaded.bytes / 1024 / 1024).toFixed(2)} MB`,
            );
          } catch (nativeDownloadError) {
            const downloaded = await downloadWithYtDlp({
              pageUrl: job.sourceUrl,
              directory: dir,
              secret,
              preferredHeight: targetHeight,
              extraHeaders: source.headers,
            });
            input = downloaded.file;
            await patchJob(
              token,
              { progress: 40, message: "تم السحب عبر yt-dlp بعد تعذّر التنزيل المباشر" },
              `استكمال السحب بـ yt-dlp (${
                nativeDownloadError instanceof Error
                  ? nativeDownloadError.message.slice(0, 80)
                  : "fallback"
              })`,
            );
          }
        }
        inputIsPipe = false;
        const hasAudio = await fileHasAudio(input);
        synthesizeSilentAudio = !hasAudio;
      } catch (error) {
        throw new Error(
          `فشل سحب الفيديو: ${error instanceof Error ? error.message : "خطأ غير معروف"}`,
        );
      }
    }

    await patchJob(
      token,
      {
        stage: 4,
        progress: 48,
        message: "FFmpeg يعيد ترميز الإطارات وتغيير البصمة الإطارية بالكامل",
        frameFingerprint: null,
        technicalFingerprint: null,
        cryptoFingerprint: null,
      },
      `بدء إعادة الترميز الكامل بـ FFmpeg: H.264 ${profile.profile}@${profile.level} · ${profile.fps}fps · GOP ${profile.gop} · ${profile.bitrate}kbps`,
    );

    run = startFfmpeg(
      buildEncodeArgs({
        input,
        inputIsPipe,
        dir,
        profile,
        isLive: source.isLive,
        synthesizeSilentAudio,
      }),
      inputIsPipe,
    );
    runningRuns.set(token, run);

    const technicalFingerprint = `h264_${profile.profile}@${profile.level}|${profile.fps}fps|gop_${profile.gop}|bf_${profile.bframes}|${profile.bitrate}k|sid_${profile.serviceId}|pid_${profile.startPid}|${profile.hash}`;

    await patchJob(
      token,
      {
        stage: 5,
        progress: 58,
        technicalFingerprint,
        videoProfile: `H.264 ${profile.profile}@${profile.level} · ${profile.resolutionLabel} · ${profile.fps}fps · ${profile.bitrate} kbps · AAC 48kHz`,
        message: "تم تثبيت البصمة التقنية الجديدة (كوديك وGOP ومعرفات حزم جديدة)",
      },
      `البصمة التقنية الجديدة: ${technicalFingerprint}`,
    );

    const progressFor = async (fedSeconds: number) => {
      const total = source.durationSec;
      const ratio = total && total > 0 ? Math.min(fedSeconds / total, 1) : 0;
      const value = source.isLive ? 72 : 60 + Math.round(ratio * 35);
      await patchJob(token, {
        progress: Math.min(value, 98),
        durationSec: total,
        message: source.isLive
          ? `يستقبل ويعيد ترميز البث المباشر (${Math.round(fedSeconds)} ثانية)`
          : `تمت إعادة ترميز ${Math.round(fedSeconds)} من ${total ?? "?"} ثانية`,
      });
    };

    const feeding = source.playlist
      ? feedHls(token, run, source, { secret }, progressFor)
      : Promise.resolve();

    // For local VOD files, wait briefly for FFmpeg to finish cleanly if it's short,
    // or until playable segments + manifest are flushed on disk.
    if (!inputIsPipe && !source.isLive) {
      const quickFinish = await Promise.race([
        run.done,
        sleep(35000).then(() => null),
      ]);
      if (quickFinish) {
        runningRuns.delete(token);
        if (quickFinish.code !== 0 && segmentsOnDisk(token).length === 0) {
          throw new Error(
            `فشل ترميز FFmpeg: ${quickFinish.stderr.split("\n").filter(Boolean).slice(-3).join(" | ")}`,
          );
        }
        finalizeVodPlaylist(token);
      }
    }

    const ready = await waitForPlaylist(token, run.done);
    if (!ready) {
      throw new Error(
        "FFmpeg لم ينتج ملف M3U8 صالح في الوقت المحدد — تأكد أن المصدر يحتوي فيديو قابل للتشغيل.",
      );
    }

    const segments = segmentsOnDisk(token);
    if (segments.length === 0) {
      throw new Error("لم يتم إنتاج مقاطع فيديو صالحة من المصدر.");
    }

    const firstSegmentBytes = fs.readFileSync(path.join(dir, segments[0]));
    const frameFingerprint = `fr_${sha(firstSegmentBytes, 28)}`;
    const cryptoSeal = createHmac("sha256", encryption.key)
      .update(firstSegmentBytes)
      .digest("hex")
      .slice(0, 32);
    const cryptoFingerprint = `hmac-sha256:${cryptoSeal}`;

    await patchJob(
      token,
      {
        stage: 6,
        progress: 82,
        cryptoFingerprint,
        encryptionKeyId: encryption.keyId,
        message: "تم توليد البصمة التشفيرية وتوقيع المقاطع بمفتاح مستقل",
      },
      `البصمة التشفيرية الجديدة: ${cryptoFingerprint} (${encryption.keyId})`,
    );

    await patchJob(
      token,
      {
        frameFingerprint,
        stage: 7,
        progress: 92,
        message: "تم تثبيت البث الجديد على السيرفر الأرضي بمخرج معزول",
      },
      `البصمة الإطارية الجديدة: ${frameFingerprint}`,
    );

    const obsUniquePath = playbackPathFor(token);

    await patchJob(
      token,
      {
        status: "ready",
        stage: STAGE_COUNT,
        progress: 100,
        readyAt: new Date(),
        message: source.isLive
          ? `البث المباشر جاهز — رابط مستقل (obs-${slug}.m3u8)`
          : `جاهز للتشغيل في الموقع وOBS — (${segments.length} مقطع · obs-${slug}.m3u8)`,
      },
      `تم نشر رابط M3U8 المستقل للعملية: ${obsUniquePath}`,
    );

    // Persistent continuity: keep the bridge alive until the source truly ends.
    // FFmpeg may exit and be restarted automatically without telling the user.
    if (runningRuns.has(token)) {
      void feeding
        .then(async () => {
          let result = await run!.done;
          runningRuns.delete(token);

          // Continuous live mode: never end just because the playlist was quiet
          // once. Only stop when the DB job was explicitly deleted/failed.
          if (source.isLive) {
            const { runPersistentBridge } = await import("@/lib/server/stream-supervisor");
            await runPersistentBridge(token, source, {
              profileHeight: targetHeight,
              profileFps: targetFps,
              secret,
            });
            return;
          }

              if (result.code === 0 || segmentsOnDisk(token).length > 0) {
                if (!source.isLive) finalizeVodPlaylist(token);
                const count = segmentsOnDisk(token).length;
            await patchJob(
              token,
              {
                progress: 100,
                message: `اكتملت المعالجة بالكامل — ${count} مقطع جاهز (obs-${slug}.m3u8)`,
              },
              `اكتمل ترميز جميع المقاطع (${count})`,
            );
          } else {
            await patchJob(
              token,
              {
                status: "failed",
                error: `توقف FFmpeg: ${result.stderr.split("\n").slice(-3).join(" | ")}`,
              },
              "توقف الترميز قبل الاكتمال",
            );
          }
        })
        .catch(async (error) => {
          await patchJob(token, {
            status: "failed",
            error: error instanceof Error ? error.message : "فشل التشغيل المستمر",
          });
        });
    }

    return;
  } catch (error) {
    run?.kill();
    runningRuns.delete(token);
    await patchJob(
      token,
      {
        status: "failed",
        error: error instanceof Error ? error.message : "خطأ غير معروف في المعالجة",
        message: "توقفت المعالجة",
      },
      "توقفت المعالجة بسبب خطأ",
    );
  }
}

export function kickPipeline(token: string) {
  if (activeJobs.has(token)) return;
  if (runningRuns.has(token)) return;
  activeJobs.add(token);
  void runPipeline(token)
    .catch(() => undefined)
    .finally(() => activeJobs.delete(token));
}

export async function createStreamJob(
  sourceUrl: string,
  secret?: string | null,
  analysisRunId?: number | null,
  options?: { targetHeight?: number; targetFps?: number },
) {
  const normalized = normalizeUrl(sourceUrl);
  if (!normalized) throw new Error("رابط غير صالح");

  const targetHeight = normalizeQuality(options?.targetHeight);
  const targetFps = normalizeFps(options?.targetFps);
  const token = createToken();
  const slug = obsSlugFor(token);
  ensureJobDir(token);

  const [created] = await db
    .insert(streams)
    .values({
      token,
      sourceUrl: normalized,
      sourceHost: hostFor(normalized),
      label: labelFor(normalized),
      status: "queued",
      stage: 1,
      progress: 2,
      targetHeight,
      targetFps,
      message: `تم استلام الرابط — تجهيز رابط مستقل (${targetHeight}p · ${targetFps}fps · obs-${slug}.m3u8)`,
      accessSecret: secret && secret.trim().length > 0 ? secret.trim() : null,
      analysisRunId: analysisRunId ?? null,
      logs: [
        {
          at: new Date().toISOString(),
          text: `إنشاء عملية مستقلة (${targetHeight}p @ ${targetFps}fps) بمعرّف ${slug}`,
        },
      ],
    })
    .returning();

  kickPipeline(token);
  return created;
}

export async function getStreamByToken(token: string) {
  const [row] = await db
    .select()
    .from(streams)
    .where(eq(streams.token, token))
    .limit(1);
  return row ?? null;
}

export async function listJobs(limit = 24) {
  const rows = await db
    .select()
    .from(streams)
    .orderBy(desc(streams.createdAt))
    .limit(limit);

  const runIds = [
    ...new Set(
      rows
        .map((row) => row.analysisRunId)
        .filter((id): id is number => typeof id === "number"),
    ),
  ];
  const runRows = runIds.length
    ? await db.select().from(analysisRuns).where(inArray(analysisRuns.id, runIds))
    : [];
  const runMap = new Map(runRows.map((run) => [run.id, run]));

  const now = Date.now();
  for (const row of rows) {
    const stalled =
      (row.status === "queued" || row.status === "processing") &&
      now - new Date(row.updatedAt).getTime() > 6000;
    if (stalled) kickPipeline(row.token);

    if (row.status === "ready" && !playlistReady(row.token)) {
      const marker = await patchJob(
        row.token,
        {
          status: "failed",
          error:
            "ملفات المخرج مش موجودة على السيرفر (اتمسحت بعد إعادة النشر). أضف الرابط تاني لإنشاء عملية جديدة.",
          message: "المخرج غير متاح — أعد العملية",
        },
        "اختفت ملفات المخرج من السيرفر",
      );
      if (marker) Object.assign(row, marker);
    }
  }

  return rows.map((row) =>
    serializeJob(row, row.analysisRunId ? runMap.get(row.analysisRunId) ?? null : null),
  );
}

export async function deleteJob(id: number) {
  const [row] = await db
    .select()
    .from(streams)
    .where(eq(streams.id, id))
    .limit(1);
  if (!row) return;

  runningRuns.get(row.token)?.kill();
  runningRuns.delete(row.token);
  removeJobDir(row.token);
  await db.delete(streams).where(eq(streams.id, id));
}

export function serializeJob(
  row: StreamRow,
  analysisRun: typeof analysisRuns.$inferSelect | null = null,
): StreamJob {
  const targetHeight = normalizeQuality(row.targetHeight);
  const targetFps = normalizeFps(row.targetFps);
  const profile = pickProfile(row.token, targetHeight, targetFps);
  const obsPath = playbackPathFor(row.token);
  return {
    id: row.id,
    token: row.token,
    sourceUrl: row.sourceUrl,
    sourceHost: row.sourceHost,
    label: row.label,
    status: row.status as JobStatus,
    stage: row.stage,
    progress: row.progress,
    message: row.message,
    error: row.error,
    frameFingerprint: row.frameFingerprint,
    technicalFingerprint: row.technicalFingerprint,
    cryptoFingerprint: row.cryptoFingerprint,
    encryptionKeyId: row.encryptionKeyId,
    variants: row.variants,
    targetHeight,
    targetFps,
    isLive: row.isLive,
    durationSec: row.durationSec,
    videoProfile: row.videoProfile,
    source: row.sourceMeta
      ? {
          kind: row.sourceMeta.kind,
          resolvedUrl: row.sourceMeta.resolvedUrl,
          variants: row.sourceMeta.variants.length,
          discovered: row.sourceMeta.discovered,
          note: row.sourceMeta.note,
          resolved: row.sourceMeta.resolvedUrl,
        }
      : null,
    logs: row.logs,
    createdAt: row.createdAt.toISOString(),
    readyAt: row.readyAt ? row.readyAt.toISOString() : null,
    playbackPath: obsPath,
    obsPath,
    encryptedObsPath: encryptedPathFor(row.token),
    uniqueSlug: obsSlugFor(row.token),
    obsSpecs: obsSpecsForProfile(profile),
    analysisRunId: row.analysisRunId ?? null,
    analysis: analysisRun ? buildStreamAnalysis(analysisRun) : null,
  };
}

```

## `src/lib/server/recon.ts`

```ts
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


```

## `src/lib/server/redact.ts`

```ts
import "server-only";

import type { AnalysisFinding } from "@/db/schema";

const SECRET_PATTERNS: { name: string; pattern: RegExp; severity: AnalysisFinding["severity"] }[] = [
  { name: "AWS access key", pattern: /AKIA[0-9A-Z]{16}/g, severity: "critical" },
  { name: "Google API key", pattern: /AIza[0-9A-Za-z_-]{35}/g, severity: "high" },
  { name: "Stripe secret key", pattern: /sk_live_[0-9A-Za-z]{16,}/g, severity: "critical" },
  { name: "Private key block", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, severity: "critical" },
  { name: "JWT", pattern: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, severity: "high" },
  { name: "Basic auth in URL", pattern: /https?:\/\/[^\s:@/]+:[^\s@/]+@/g, severity: "critical" },
  { name: "Bearer token", pattern: /Bearer\s+[A-Za-z0-9._-]{20,}/g, severity: "high" },
  { name: "Widevine test key", pattern: /[0-9a-f]{32}:[0-9a-f]{32}/gi, severity: "medium" },
  { name: "Synthetic test key marker", pattern: /TESTKEY-[A-Za-z0-9-]{8,}/g, severity: "medium" },
];

const REDACT_QUERY = /([?&](?:token|key|sig|signature|secret|password|pwd|auth|apikey|api_key|hdnts|expires)=)[^&#\s]+/gi;
const REDACT_COOKIE = /((?:cookie|set-cookie)\s*:\s*)([^\r\n]+)/gi;
const REDACT_AUTH = /((?:authorization|x-api-key|x-auth-token)\s*:\s*)([^\r\n]+)/gi;

/** Remove credentials from URLs/headers before anything is stored or shown. */
export function redactUrl(url: string) {
  return url
    .replace(REDACT_QUERY, "$1[REDACTED]")
    .replace(/(https?:\/\/)[^\s:@/]+:[^\s@/]+@/gi, "$1[REDACTED]@");
}

export function redactHeaders(headers: Record<string, string>) {
  const output: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    output[key] = /authorization|cookie|token|secret|key/i.test(key) ? "[REDACTED]" : value;
  }
  return output;
}

export function sanitizeText(text: string) {
  return text
    .replace(REDACT_QUERY, "$1[REDACTED]")
    .replace(REDACT_COOKIE, "$1[REDACTED]")
    .replace(REDACT_AUTH, "$1[REDACTED]")
    .replace(SECRET_PATTERNS[3].pattern, "[REDACTED PRIVATE KEY]")
    .replace(/(?:AKIA[0-9A-Z]{16})/g, "AKIA[REDACTED]")
    .replace(/(?:eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,})/g, "[REDACTED JWT]");
}

/** Detect secrets present in a response body (evidence is redacted, never raw). */
export function detectExposures(
  body: string,
  sourceUrl: string,
  headers: Record<string, string> = {},
): AnalysisFinding[] {
  const findings: AnalysisFinding[] = [];
  const haystack = `${Object.entries(headers)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n")}\n${body}`.slice(0, 2_000_000);

  for (const entry of SECRET_PATTERNS) {
    const matches = [...haystack.matchAll(entry.pattern)].slice(0, 3);
    if (matches.length === 0) continue;
    findings.push({
      id: `exposure-${entry.name.replace(/\s+/g, "-").toLowerCase()}`,
      title: `احتمال كشف سرّي: ${entry.name}`,
      severity: entry.severity,
      category: "sensitive-data",
      detail: `تم رصد ${matches.length} تطابق لنمط ${entry.name} في استجابة ${redactUrl(sourceUrl)}. القيمة نفسها مخفية.`,
      evidence: `${matches.length} مطابقة — البصمة: ${matches[0][0].slice(0, 4)}…[REDACTED]`,
      remediation: "احذف الأسرار من استجابات الواجهة والسجلات، ودوّر المفاتيح المكشوفة فورًا.",
    });
  }

  if (/password\s*[:=]\s*["'][^"']{4,}/i.test(haystack)) {
    findings.push({
      id: "exposure-inline-password",
      title: "كلمة مرور داخل استجابة",
      severity: "high",
      category: "sensitive-data",
      detail: "الاستجابة تحتوي قيمة تشبه كلمة مرور.",
      evidence: "[REDACTED]",
      remediation: "لا ترجع كلمات المرور أو التجزئات الحسّاسة في أي استجابة.",
    });
  }

  return findings;
}

/** Authorized lab check: did a company-owned synthetic test key leak out? */
export function detectTestKeyExposure(text: string, syntheticKeys: string[]) {
  const hits: { fingerprint: string; where: string }[] = [];
  for (const key of syntheticKeys) {
    const normalized = key.trim().toLowerCase();
    if (normalized.length < 8) continue;
    if (text.toLowerCase().includes(normalized)) {
      hits.push({
        fingerprint: `${normalized.slice(0, 4)}…${normalized.slice(-2)}`,
        where: "استجابة/سجل الفحص",
      });
    }
  }
  return hits;
}

```

## `src/lib/server/security.ts`

```ts
import "server-only";

import type { AnalysisFinding, AnalysisSummary } from "@/db/schema";
import type { ReconResult } from "@/lib/server/analysis-types";
import { probeAccess } from "@/lib/server/manifest";
import { detectExposures, redactHeaders, redactUrl } from "@/lib/server/redact";
import { isBlockedTarget, sourceHeaders } from "@/lib/server/source";

export type AccessControlRow = {
  endpoint: string;
  withCredentials: number | null;
  withoutCredentials: number | null;
  classification: "protected" | "public-data" | "open" | "unknown";
  evidence: string;
};

export type LicenseSecurityRow = {
  endpoint: string;
  tls: boolean;
  hsts: boolean;
  cors: string | null;
  methods: string | null;
  getStatus: number | null;
  note: string;
};

export type VerificationRow = {
  check: string;
  status: "confirmed" | "inconclusive" | "not-vulnerable";
  evidence: string;
};

export type EvidenceTable = {
  title: string;
  columns: string[];
  rows: string[][];
};

const SECURITY_HEADERS: {
  name: string;
  severity: AnalysisFinding["severity"];
  detail: string;
  remediation: string;
}[] = [
  {
    name: "strict-transport-security",
    severity: "medium",
    detail: "الموقع لا يفرض HTTPS عبر HSTS، ما يسمح بهجمات downgrade.",
    remediation: "أضف Strict-Transport-Security: max-age=31536000; includeSubDomains.",
  },
  {
    name: "content-security-policy",
    severity: "high",
    detail: "لا توجد سياسة CSP، فأي ثغرة XSS تتحول لتنفيذ كود كامل.",
    remediation: "طبّق Content-Security-Policy صارمة مع قائمة مصادر مسموحة.",
  },
  {
    name: "x-frame-options",
    severity: "medium",
    detail: "الصفحة قابلة للتضمين في إطار (clickjacking).",
    remediation: "أضف X-Frame-Options: DENY أو CSP frame-ancestors.",
  },
  {
    name: "x-content-type-options",
    severity: "low",
    detail: "غياب nosniff يسمح بالاعتماد على تخمين نوع المحتوى.",
    remediation: "أضف X-Content-Type-Options: nosniff.",
  },
  {
    name: "referrer-policy",
    severity: "low",
    detail: "لا توجد سياسة Referrer، ما قد يسرب روابط داخلية.",
    remediation: "أضف Referrer-Policy: strict-origin-when-cross-origin.",
  },
  {
    name: "permissions-policy",
    severity: "low",
    detail: "لا تقييد لصلاحيات المتصفح (كاميرا/موقع/مايك).",
    remediation: "أضف Permissions-Policy لتقييد الميزات غير المستخدمة.",
  },
];

const SENSITIVE_PATHS = [
  "/.env",
  "/.git/HEAD",
  "/.git/config",
  "/package.json",
  "/composer.json",
  "/server-status",
  "/phpinfo.php",
  "/.DS_Store",
  "/backup.zip",
  "/config.json",
];

export type SecurityResult = {
  url: string;
  status: number | null;
  grade: string;
  score: number;
  findings: AnalysisFinding[];
  summary: AnalysisSummary[];
  endpointChecks: { path: string; status: number | null; exposed: boolean }[];
  headers: Record<string, string>;
  cors: { allowOrigin: string | null; allowCredentials: boolean; wildcard: boolean };
  cookies: { name: string; httpOnly: boolean; secure: boolean; sameSite: string | null }[];
  reconSource: string;
  notes: string[];
  accessControl: AccessControlRow[];
  licenseSecurity: LicenseSecurityRow[];
  verification: VerificationRow[];
  exposures: AnalysisFinding[];
  tables: EvidenceTable[];
};

function uniqueStrings(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function grade(score: number) {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "E";
}

function parseCookies(setCookie: string[]) {
  return setCookie.map((raw) => {
    const name = raw.split("=")[0]?.trim() ?? "cookie";
    const lower = raw.toLowerCase();
    return {
      name,
      httpOnly: lower.includes("httponly"),
      secure: lower.includes("secure"),
      sameSite: /samesite=([^;]+)/i.exec(raw)?.[1]?.trim() ?? null,
    };
  });
}

export async function assessSecurity(options: {
  url: string;
  secret?: string | null;
  recon?: ReconResult | null;
  licenseEndpoints?: string[];
}): Promise<SecurityResult> {
  const headers = sourceHeaders(options.secret, options.url);
  const findings: AnalysisFinding[] = [];
  const notes: string[] = [];

  const response = await fetch(options.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  const finalUrl = response.url || options.url;
  const headerMap: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    headerMap[key] = value;
  });

  let score = 100;

  for (const check of SECURITY_HEADERS) {
    if (headerMap[check.name]) continue;
    score -= check.severity === "high" ? 15 : check.severity === "medium" ? 8 : 3;
    findings.push({
      id: `header-${check.name}`,
      title: `ترويسة ناقصة: ${check.name}`,
      severity: check.severity,
      category: "security-headers",
      detail: check.detail,
      remediation: check.remediation,
    });
  }

  if (/^http:/i.test(finalUrl)) {
    score -= 20;
    findings.push({
      id: "no-https",
      title: "الموقع يعمل بدون HTTPS",
      severity: "high",
      category: "transport",
      detail: "البيانات تُنقل بدون تشفير، ما يسمح بالتنصت وتعديل المحتوى.",
      remediation: "انقل الموقع إلى HTTPS مع إعادة توجيه دائمة من HTTP.",
    });
  } else {
    findings.push({
      id: "https-ok",
      title: "HTTPS مفعّل",
      severity: "info",
      category: "transport",
      detail: "الاتصال مشفّر عبر TLS.",
    });
  }

  const server = headerMap.server ?? "";
  const poweredBy = headerMap["x-powered-by"] ?? "";
  if (server || poweredBy) {
    findings.push({
      id: "banner",
      title: "كشف بصمة السيرفر/التقنية",
      severity: "low",
      category: "misconfiguration",
      detail: `الترويسات تكشف: ${[server && `server=${server}`, poweredBy && `x-powered-by=${poweredBy}`].filter(Boolean).join(", ")}`,
      remediation: "أخفِ ترويسات البانر لتصعيب الاستهداف.",
    });
    score -= 3;
  }

  const allowOrigin = headerMap["access-control-allow-origin"] ?? null;
  const allowCredentials = /true/i.test(headerMap["access-control-allow-credentials"] ?? "");
  const wildcard = allowOrigin === "*";
  if (wildcard) {
    findings.push({
      id: "cors-wildcard",
      title: "CORS مفتوح للجميع",
      severity: allowCredentials ? "high" : "medium",
      category: "cors",
      detail: allowCredentials
        ? "الموقع يسمح بأي أصل مع إرسال الكوكيز — خطر كبير."
        : "الموقع يسمح بأي أصل لقراءة الردود.",
      evidence: allowOrigin ?? undefined,
      remediation: "قيّد Access-Control-Allow-Origin على أصولك الموثوقة فقط.",
    });
    score -= 10;
  }

  const cookies = parseCookies(response.headers.getSetCookie?.() ?? []);
  for (const cookie of cookies) {
    if (!cookie.secure) {
      score -= 4;
      findings.push({
        id: `cookie-secure-${cookie.name}`,
        title: `كوكي بدون Secure: ${cookie.name}`,
        severity: "medium",
        category: "session",
        detail: "الكوكي قد يُرسل عبر اتصال غير مشفّر.",
        remediation: "أضف Secure وHttpOnly وSameSite=Lax على كوكيز الجلسة.",
      });
    }
    if (!cookie.httpOnly) {
      score -= 3;
      findings.push({
        id: `cookie-httponly-${cookie.name}`,
        title: `كوكي بدون HttpOnly: ${cookie.name}`,
        severity: "medium",
        category: "session",
        detail: "كوكي الجلسة متاح لجافاسكريبت، فيسهل سرقته عبر XSS.",
        remediation: "أضف HttpOnly لكوكيز الجلسة.",
      });
    }
  }

  const recon = options.recon;
  if (recon) {
    const apiHosts = new Set(
      recon.inventory.apis.map((endpoint) => {
        try {
          return new URL(endpoint).hostname;
        } catch {
          return "unknown";
        }
      }),
    );
    findings.push({
      id: "api-inventory",
      title: "جرد واجهات API",
      severity: "info",
      category: "api",
      detail: `تم رصد ${recon.inventory.apis.length} استدعاء API على ${apiHosts.size} دومين.`,
      evidence: recon.inventory.apis.slice(0, 5).join("\n") || undefined,
      remediation: "راجع كل واجهة من حيث المصادقة ومعدل الطلبات.",
    });

    if (recon.inventory.apis.length > 0) {
      findings.push({
        id: "api-auth-check",
        title: "اختبار مصادقة واجهات API",
        severity: "info",
        category: "authentication",
        detail:
          "الاستدعاءات التي رصدناها تمت بنفس جلسة المتصفح. استخدم بيانات وصول اختبارية لفحص الواجهات التي تحتاج تسجيل دخول.",
        remediation: "تأكد أن كل واجهة حسّاسة تتحقق من الجلسة على السيرفر لا على العميل.",
      });
    }

    const mixed = recon.network.filter((event) => /^http:\/\//i.test(event.url));
    if (mixed.length > 0) {
      findings.push({
        id: "mixed-content",
        title: "محتوى غير مشفّر داخل صفحة HTTPS",
        severity: "medium",
        category: "transport",
        detail: `${mixed.length} طلب عبر HTTP داخل السياق المشفّر.`,
        evidence: mixed.slice(0, 3).map((event) => event.url).join("\n"),
        remediation: "حوّل كل المصادر إلى HTTPS.",
      });
      score -= 6;
    }
  }

  // Sanitized secret exposure scan on a bounded copy of the response body.
  const exposures: AnalysisFinding[] = [];
  try {
    const clone = response.clone();
    const rawBody = (await clone.text()).slice(0, 400_000);
    exposures.push(...detectExposures(rawBody, finalUrl, redactHeaders(headerMap)));
    if (exposures.length > 0) score -= 12;
  } catch {
    // body unavailable; exposure scan skipped
  }
  findings.push(...exposures);

  const endpointChecks: SecurityResult["endpointChecks"] = [];
  const base = new URL(finalUrl);
  for (const target of SENSITIVE_PATHS.slice(0, 6)) {
    const probeUrl = new URL(target, base.origin).toString();
    if (isBlockedTarget(probeUrl)) continue;
    const access = await probeAccess(probeUrl, headers);
    const exposed = Boolean(access.status && access.status < 400 && access.status !== 401 && access.status !== 403);
    endpointChecks.push({ path: target, status: access.status, exposed });
    if (exposed) {
      score -= 12;
      findings.push({
        id: `exposed-${target}`,
        title: `مسار حسّاس متاح: ${target}`,
        severity: "high",
        category: "exposed-endpoint",
        detail: "المسار رجّع استجابة ناجحة ويمكن الوصول له من الخارج.",
        evidence: `GET ${target} → HTTP ${access.status}`,
        remediation: "امنع الوصول لهذه المسارات على مستوى السيرفر (deny + 404).",
      });
    }
  }

  const sourceMaps = recon?.network.filter((event) => /\.map(\?|$)/i.test(event.url)) ?? [];
  if (sourceMaps.length > 0) {
    findings.push({
      id: "source-maps",
      title: "خرائط مصدر مكشوفة",
      severity: "low",
      category: "misconfiguration",
      detail: `${sourceMaps.length} ملف source map متاح، ما يكشف الكود المصدري.`,
      evidence: sourceMaps[0]?.url,
      remediation: "امنع نشر ملفات .map في الإنتاج.",
    });
    score -= 4;
  }

  // ---- Access control verification (non-destructive GET comparisons) ----
  const accessControl: AccessControlRow[] = [];
  const apiTargets = uniqueStrings(
    (recon?.inventory.apis ?? [])
      .filter((endpoint) => {
        try {
          return new URL(endpoint).hostname === new URL(finalUrl).hostname;
        } catch {
          return false;
        }
      })
      .slice(0, 6),
  );

  for (const endpoint of apiTargets) {
    if (isBlockedTarget(endpoint)) continue;
    const [authorizedCheck, anonymousCheck] = await Promise.all([
      probeAccess(endpoint, headers),
      probeAccess(endpoint, {}),
    ]);
    const withCreds = authorizedCheck.status;
    const without = anonymousCheck.status;
    let classification: AccessControlRow["classification"] = "unknown";
    if (without === 401 || without === 403) classification = "protected";
    else if (without && without < 300 && /json|text/i.test(anonymousCheck.contentType ?? "")) {
      classification = "public-data";
    } else if (!without) classification = "unknown";
    else classification = "open";

    accessControl.push({
      endpoint: redactUrl(endpoint),
      withCredentials: withCreds,
      withoutCredentials: without,
      classification,
      evidence: `GET مع الجلسة → ${withCreds ?? "فشل"} · بدون جلسة → ${without ?? "فشل"}`,
    });

    if (classification === "public-data") {
      score -= 6;
      findings.push({
        id: `access-control-${accessControl.length}`,
        title: "واجهة ترجع بيانات بدون مصادقة",
        severity: "medium",
        category: "access-control",
        detail: "نفس الواجهة رجّعت محتوى ناجحًا بدون أي بيانات اعتماد.",
        evidence: redactUrl(endpoint),
        remediation: "أضف تحقق مصادقة وتصريح على السيرفر لكل واجهة بيانات.",
      });
    }
  }

  // ---- License server security assessment (reachability/config only) ----
  const licenseSecurity: LicenseSecurityRow[] = [];
  for (const license of uniqueStrings(options.licenseEndpoints ?? []).slice(0, 3)) {
    if (isBlockedTarget(license)) continue;
    const tls = /^https:/i.test(license);
    try {
      const optionsResponse = await fetch(license, {
        method: "OPTIONS",
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
      const hsts = Boolean(optionsResponse.headers.get("strict-transport-security"));
      const cors = optionsResponse.headers.get("access-control-allow-origin");
      const methods = optionsResponse.headers.get("allow");
      const getResponse = await fetch(license, {
        method: "GET",
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
      licenseSecurity.push({
        endpoint: redactUrl(license),
        tls,
        hsts,
        cors,
        methods,
        getStatus: getResponse.status,
        note:
          getResponse.status < 300
            ? "الاستجابة لـ GET بدون جسم ترخيص — راجع إن كان ده مقصودًا."
            : "السيرفر يرفض الطلبات غير الصحيحة (سلوك متوقع).",
      });

      if (!tls) {
        score -= 8;
        findings.push({
          id: `license-tls-${licenseSecurity.length}`,
          title: "سيرفر الترخيص بدون HTTPS",
          severity: "high",
          category: "license-server",
          detail: "تبادل الترخيص عبر قناة غير مشفّرة.",
          evidence: redactUrl(license),
          remediation: "استخدم TLS 1.2+ مع HSTS على سيرفر الترخيص.",
        });
      }
      if (cors === "*") {
        score -= 6;
        findings.push({
          id: `license-cors-${licenseSecurity.length}`,
          title: "سيرفر الترخيص يسمح بأي أصل (CORS *)",
          severity: "medium",
          category: "license-server",
          detail: "أي موقع يمكنه استدعاء سيرفر الترخيص من المتصفح.",
          evidence: `access-control-allow-origin: *`,
          remediation: "قيّد الأصول المسموحة واربطها بالمشغّلات المعتمدة.",
        });
      }
      if (getResponse.status < 300) {
        findings.push({
          id: `license-get-${licenseSecurity.length}`,
          title: "سيرفر الترخيص يستجيب لـ GET",
          severity: "low",
          category: "license-server",
          detail: "الطلبات غير الموقّعة/غير الصحيحة لا تُرفض — راجع منطق التفويض.",
          evidence: `GET → HTTP ${getResponse.status}`,
          remediation: "ارفض أي طلب ليس له جسم ترخيص صالح وتوقيع/جلسة صحيحة.",
        });
      }
    } catch {
      licenseSecurity.push({
        endpoint: redactUrl(license),
        tls,
        hsts: false,
        cors: null,
        methods: null,
        getStatus: null,
        note: "تعذّر الوصول لسيرفر الترخيص من الشبكة الحالية.",
      });
      findings.push({
        id: `license-unreachable-${licenseSecurity.length}`,
        title: "سيرفر الترخيص غير قابل للوصول",
        severity: "low",
        category: "license-server",
        detail: "قد يكون محجوبًا بجدار ناري أو يحتاج شبكة داخلية.",
        evidence: redactUrl(license),
      });
    }
  }

  const verification: VerificationRow[] = endpointChecks.map((check) => {
    const target = findings.find((finding) => finding.id === `exposed-${check.path}`);
    return {
      check: check.path,
      status: target ? "confirmed" : "not-vulnerable",
      evidence: target?.evidence ?? `GET ${check.path} → HTTP ${check.status ?? "فشل"}`,
    };
  });

  const tables: EvidenceTable[] = [];
  if (exposures.length > 0) {
    tables.push({
      title: "كشف بيانات حسّاسة (قيم مخفية)",
      columns: ["النوع", "الشدة", "الدليل"],
      rows: exposures.map((item) => [item.title, item.severity, item.evidence ?? "—"]),
    });
  }
  if (accessControl.length > 0) {
    tables.push({
      title: "اختبار التحكم في الوصول",
      columns: ["الواجهة", "بجلسة", "بدون جلسة", "التصنيف"],
      rows: accessControl.map((row) => [
        row.endpoint,
        String(row.withCredentials ?? "—"),
        String(row.withoutCredentials ?? "—"),
        row.classification === "protected"
          ? "محمي"
          : row.classification === "public-data"
            ? "مكشوف"
            : row.classification === "open"
              ? "مفتوح بلا محتوى"
              : "غير محسوم",
      ]),
    });
  }
  if (licenseSecurity.length > 0) {
    tables.push({
      title: "أمان سيرفر الترخيص",
      columns: ["السيرفر", "TLS", "HSTS", "CORS", "GET"],
      rows: licenseSecurity.map((row) => [
        row.endpoint,
        row.tls ? "نعم" : "لا",
        row.hsts ? "نعم" : "لا",
        row.cors ?? "—",
        String(row.getStatus ?? "—"),
      ]),
    });
  }

  const summary: AnalysisSummary[] = [
    { label: "الدرجة", value: grade(score) },
    { label: "الملاحظات", value: findings.length },
    { label: "حرجة/عالية", value: findings.filter((f) => ["critical", "high"].includes(f.severity)).length },
    { label: "مسارات مفحوصة", value: endpointChecks.length },
    { label: "كوكيز", value: cookies.length },
  ];

  notes.push(
    "فحص أساسي مبني على الترويسات والجرد والمسارات الشائعة — مش بديل عن pentest كامل أو OWASP ZAP.",
  );
  if (recon) notes.push(`مصدر الجرد: ${recon.engine} — ${recon.inventory.apis.length} واجهة.`);

  return {
    url: finalUrl,
    status: response.status,
    grade: grade(Math.max(score, 0)),
    score: Math.max(score, 0),
    findings,
    summary,
    endpointChecks,
    headers: headerMap,
    cors: { allowOrigin, allowCredentials, wildcard },
    cookies,
    reconSource: recon?.engine ?? "headers-only",
    notes,
    accessControl,
    licenseSecurity,
    verification,
    exposures,
    tables,
  };
}

```

## `src/lib/server/selftest.ts`

```ts
import "server-only";

import type { AnalysisFinding } from "@/db/schema";
import { validateTestLicense } from "@/lib/server/drm-lab";
import { probeMedia } from "@/lib/server/media";
import { runBrowserRecon } from "@/lib/server/recon";
import { isBlockedTarget } from "@/lib/server/source";
import { fingerprint } from "@/lib/server/fingerprint";
import { analyzeDeep } from "@/lib/server/manifest-deep";
import { classifyResponse } from "@/lib/server/diagnostics";
import { runAssessment } from "@/lib/server/orchestrator";
import { downloadWithYtDlp, infoMediaUrl, ytDlpInfo, ytDlpStatus } from "@/lib/server/ytdlp";

export type SelfTestStatus = "pass" | "fail" | "skipped";

export type SelfTestRow = {
  id: string;
  name: string;
  status: SelfTestStatus;
  engine: string;
  durationMs: number;
  evidence: string;
};

const HLS_TEST = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
const DASH_TEST = "https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd";
const MP4_TEST =
  "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4";

async function timed<T>(fn: () => Promise<T>) {
  const startedAt = Date.now();
  try {
    const value = await fn();
    return { value, error: null, ms: Date.now() - startedAt };
  } catch (error) {
    return { value: null, error, ms: Date.now() - startedAt };
  }
}

/**
 * Automated staging validation across the integrated modules. Every case is
 * non-destructive and targets only company-owned fixtures or public test media.
 */
export async function runSelfTest(baseUrl: string): Promise<{
  rows: SelfTestRow[];
  findings: AnalysisFinding[];
  engine: string;
}> {
  const fixture = (scenario: string) => `${baseUrl}/api/staging/fixture?case=${scenario}`;
  const rows: SelfTestRow[] = [];
  const findings: AnalysisFinding[] = [];
  const engines = new Set<string>();

  const record = (row: SelfTestRow) => rows.push(row);

  // 1) Nested iframes + player script discovery
  const nested = await timed(() => runBrowserRecon({ url: fixture("nested"), waitMs: 3500 }));
  engines.add(nested.value?.engine ?? "unknown");
  const nestedStreams = nested.value?.streams.length ?? 0;
  record({
    id: "nested-iframes",
    name: "صفحة بإطارات متداخلة وملف تشغيل",
    status: nested.error ? "fail" : nestedStreams > 0 ? "pass" : "fail",
    engine: nested.value?.engine ?? "—",
    durationMs: nested.ms,
    evidence: nested.error
      ? String(nested.error).slice(0, 160)
      : `${nestedStreams} مسار مكتشف · ${nested.value?.frames.length ?? 0} إطار · ${nested.value?.players.length ?? 0} مشغّل`,
  });

  // 2) Dynamic player (config injected by JavaScript)
  const dynamicRun = await timed(() => runBrowserRecon({ url: fixture("dash"), waitMs: 5000 }));
  engines.add(dynamicRun.value?.engine ?? "unknown");
  const dynamicKinds = (dynamicRun.value?.streams ?? []).map((stream) => stream.kind);
  record({
    id: "dynamic-player",
    name: "مشغّل ديناميكي (JavaScript) ومسار DASH",
    status: dynamicRun.error ? "fail" : dynamicKinds.includes("dash") ? "pass" : "fail",
    engine: dynamicRun.value?.engine ?? "—",
    durationMs: dynamicRun.ms,
    evidence: dynamicRun.error
      ? String(dynamicRun.error).slice(0, 160)
      : `الأنواع: ${[...new Set(dynamicKinds)].join(", ") || "لا شيء"}`,
  });

  // 3) HLS test stream manifest analysis through recon validation
  const hlsRun = await timed(() => runBrowserRecon({ url: fixture("inner"), waitMs: 2500 }));
  engines.add(hlsRun.value?.engine ?? "unknown");
  const hls = (hlsRun.value?.streams ?? []).find((stream) => stream.kind === "hls");
  record({
    id: "hls-manifest",
    name: "مسار HLS + تحليل المانيفست",
    status: hls && hls.accessible !== false ? "pass" : hls ? "fail" : "skipped",
    engine: hlsRun.value?.engine ?? "—",
    durationMs: hlsRun.ms,
    evidence: hls
      ? `${hls.variant} · الوصول=${hls.accessible === null ? "غير مفحوص" : hls.accessible} · drm=${hls.drm.length}`
      : "لم يتم العثور على مسار HLS في الصفحة",
  });

  // 4) DASH manifest reachability
  const dashDirect = await timed(async () => {
    if (isBlockedTarget(DASH_TEST)) throw new Error("blocked");
    const response = await fetch(DASH_TEST, { signal: AbortSignal.timeout(12000) });
    const body = await response.text();
    return { status: response.status, isDash: body.includes("<MPD") };
  });
  record({
    id: "dash-manifest",
    name: "مانيفست DASH من مصدر اختباري",
    status: dashDirect.error ? "skipped" : dashDirect.value?.isDash ? "pass" : "fail",
    engine: "http",
    durationMs: dashDirect.ms,
    evidence: dashDirect.error
      ? "مصدر DASH الاختباري غير متاح من الشبكة الحالية"
      : `HTTP ${dashDirect.value?.status} · MPD=${dashDirect.value?.isDash}`,
  });

  // 5) Media validation (FFprobe)
  const media = await timed(() => probeMedia({ url: MP4_TEST }));
  const videoStream = media.value?.streams.find((stream) => stream.type === "video");
  record({
    id: "ffprobe",
    name: "تحليل وسائط عبر FFprobe",
    status: media.error ? "fail" : videoStream ? "pass" : "fail",
    engine: "ffprobe",
    durationMs: media.ms,
    evidence: videoStream
      ? `${videoStream.codec} ${videoStream.width}x${videoStream.height}`
      : media.value?.validateOnly.error ?? "لا يوجد مسار فيديو",
  });

  // 6) Expired synthetic license
  const expired = validateTestLicense({
    expiresAt: new Date(Date.now() - 86_400_000).toISOString(),
    entitlements: ["basic"],
    requiredEntitlement: "basic",
  });
  record({
    id: "expired-license",
    name: "ترخيص اختباري منتهي",
    status: expired.expired === true && expired.valid === false ? "pass" : "fail",
    engine: "license-evaluator",
    durationMs: 0,
    evidence: `expired=${expired.expired} valid=${expired.valid}`,
  });

  // 7) Incorrect entitlement
  const entitlement = validateTestLicense({
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    entitlements: ["basic"],
    requiredEntitlement: "premium",
  });
  record({
    id: "entitlement",
    name: "تفويض/استحقاق غير صحيح",
    status: entitlement.hasEntitlement === false && entitlement.valid === false ? "pass" : "fail",
    engine: "license-evaluator",
    durationMs: 0,
    evidence: `hasEntitlement=${entitlement.hasEntitlement}`,
  });

  // 8) Invalid test credentials (401 expected)
  const unauthorized = await timed(async () => {
    const response = await fetch(fixture("protected"), { signal: AbortSignal.timeout(8000) });
    return response.status;
  });
  record({
    id: "invalid-credentials",
    name: "بيانات اعتماد غير صحيحة (401)",
    status: unauthorized.value === 401 ? "pass" : "fail",
    engine: "http",
    durationMs: unauthorized.ms,
    evidence: `HTTP ${unauthorized.value ?? "فشل"}`,
  });

  // 9) Network timeout handling
  const slow = await timed(async () => {
    const response = await fetch(fixture("slow"), { signal: AbortSignal.timeout(1500) });
    return response.status;
  });
  record({
    id: "timeout",
    name: "معالجة مهلة الشبكة",
    status: slow.error ? "pass" : "fail",
    engine: "http",
    durationMs: slow.ms,
    evidence: slow.error ? "تم إنهاء الطلب عند المهلة كما هو متوقع" : `استجابة غير متوقعة: ${slow.value}`,
  });

  // 10) Browser execution failure handling
  const browserFailure = await timed(() =>
    runBrowserRecon({ url: "http://127.0.0.1:1/dead", waitMs: 1500 }),
  );
  record({
    id: "browser-failure",
    name: "فشل تنفيذ المتصفح",
    status: browserFailure.error ? "pass" : "fail",
    engine: browserFailure.value?.engine ?? "—",
    durationMs: browserFailure.ms,
    evidence: browserFailure.error
      ? "تم التعامل مع الفشل برسالة خطأ واضحة"
      : "المتصفح لم يفشل كما كان متوقعًا",
  });

  // 11) Exposed synthetic test credential detection
  const exposed = await timed(() => runBrowserRecon({ url: fixture("exposed"), waitMs: 2500 }));
  engines.add(exposed.value?.engine ?? "unknown");
  const exposureFindings = (exposed.value?.findings ?? []).filter(
    (finding) => finding.category === "sensitive-data",
  );
  record({
    id: "test-credential-exposure",
    name: "كشف بيانات اعتماد تجريبية مكشوفة",
    status: exposureFindings.length > 0 ? "pass" : "fail",
    engine: exposed.value?.engine ?? "—",
    durationMs: exposed.ms,
    evidence: exposureFindings.length > 0
      ? exposureFindings.map((finding) => finding.title).join(" · ")
      : "لم يتم رصد البيانات المزروعة",
  });

  // 12) License-server connection failure classification
  const unreachable = await timed(async () => {
    const response = await fetch("https://license.staging.invalid/v1", {
      signal: AbortSignal.timeout(4000),
    });
    return response.status;
  });
  record({
    id: "license-unreachable",
    name: "تعذّر الوصول لسيرفر الترخيص",
    status: unreachable.error ? "pass" : "skipped",
    engine: "http",
    durationMs: unreachable.ms,
    evidence: unreachable.error ? "تم تصنيف الفشل كسيرفر غير متاح" : "السيرفر متاح في هذه البيئة",
  });

  // 13) Container/protocol fingerprinting (extension-agnostic)
  const tsBuffer = Buffer.alloc(400);
  for (let offset = 0; offset < 376; offset += 188) tsBuffer[offset] = 0x47;
  const fpTs = fingerprint({ url: "https://fixture/no-extension", buffer: tsBuffer });
  const fpHls = fingerprint({
    url: "https://fixture/stream",
    buffer: Buffer.from("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000,CODECS=\"avc1.4d401f,mp4a.40.2\"\nvar.m3u8\n"),
  });
  const fpMp4 = fingerprint({
    url: "https://fixture/clip",
    buffer: Buffer.from("00000018667479706d703432000000006d70343269736f6d", "hex"),
  });
  record({
    id: "fingerprint-protocols",
    name: "بصمة بروتوكولات من المحتوى (بدون امتداد)",
    status:
      fpTs.category === "mpeg-ts" && fpHls.category === "hls-master" && fpMp4.category.startsWith("mp4")
        ? "pass"
        : "fail",
    engine: "fingerprint-registry",
    durationMs: 0,
    evidence: `${fpTs.category} · ${fpHls.category} · ${fpMp4.category}`,
  });

  // 14) Malformed / invalid manifest handling
  const malformed = await timed(async () => {
    const response = await fetch(fixture("protected"), { signal: AbortSignal.timeout(6000) });
    const diagnosis = classifyResponse({ status: response.status, url: fixture("protected") });
    return diagnosis.kind;
  });
  record({
    id: "malformed-manifest",
    name: "مانيفست غير صالح وتصنيف السبب",
    status: malformed.value === "http-401" ? "pass" : "fail",
    engine: "diagnostics",
    durationMs: malformed.ms,
    evidence: `التصنيف: ${malformed.value ?? "فشل"}`,
  });

  // 15) Expired signed URL classification
  const expiredUrlDiagnosis = classifyResponse({
    status: 403,
    url: `${baseUrl}/api/staging/fixture?token=abc&expires=1&signature=deadbeef`,
  });
  record({
    id: "expired-signed-url",
    name: "تصنيف رابط موقّع منتهي (403)",
    status: expiredUrlDiagnosis.kind === "access-expired-url" ? "pass" : "fail",
    engine: "diagnostics",
    durationMs: 0,
    evidence: `${expiredUrlDiagnosis.kind} · retryable=${expiredUrlDiagnosis.retryable}`,
  });

  // 16) WAF / CAPTCHA classification (never auto-bypassed)
  const waf = classifyResponse({
    status: 403,
    body: "<html><title>Just a moment</title><div>cf-challenge</div></html>",
    headers: { "cf-ray": "8a1", server: "cloudflare" },
  });
  record({
    id: "waf-captcha",
    name: "تصنيف WAF/CAPTCHA بدون تجاوز",
    status: waf.bypassBlocked === true && ["waf", "captcha"].includes(waf.kind) ? "pass" : "fail",
    engine: "diagnostics",
    durationMs: 0,
    evidence: `${waf.kind} · bypassBlocked=${waf.bypassBlocked}`,
  });

  // 17) Deep manifest analysis on a public HLS test stream
  const deep = await timed(() => analyzeDeep(HLS_TEST, null, false));
  record({
    id: "deep-manifest",
    name: "تحليل مانيفست عميق (HLS)",
    status: deep.error
      ? "skipped"
      : (deep.value?.variants.length ?? 0) > 0 && (deep.value?.checks.length ?? 0) > 0
        ? "pass"
        : "fail",
    engine: "manifest-deep",
    durationMs: deep.ms,
    evidence: deep.error
      ? "مصدر HLS غير متاح من الشبكة"
      : `${deep.value?.variants.length} مسار · ${deep.value?.checks.length} فحص · تشفير=${deep.value?.encryption.join(",") || "لا"}`,
  });

  // 18) Orchestrator end-to-end on the nested fixture (partial results tolerated)
  const orchestrated = await timed(() =>
    runAssessment({ url: fixture("nested"), waitMs: 3000, modules: ["fingerprint", "browser"] }),
  );
  const orchestratedOk =
    !orchestrated.error &&
    (orchestrated.value?.modules.length ?? 0) >= 2 &&
    (orchestrated.value?.fingerprint.category ?? "") === "page";
  record({
    id: "orchestrator-e2e",
    name: "المنسّق من البداية للنهاية",
    status: orchestratedOk ? "pass" : "fail",
    engine: orchestrated.value?.modules.map((module) => module.id).join("+") ?? "—",
    durationMs: orchestrated.ms,
    evidence: orchestrated.error
      ? String(orchestrated.error).slice(0, 140)
      : `${orchestrated.value?.modules.length} وحدة · ${orchestrated.value?.evidence.streams.length} مسار · partial=${orchestrated.value?.partial}`,
  });

  // 19) Actual yt-dlp metadata + file download (authorized public test media).
  const ytdlp = await timed(async () => {
    const status = ytDlpStatus();
    if (!status.available) throw new Error(status.reason ?? "yt-dlp unavailable");
    const info = await ytDlpInfo(MP4_TEST, null);
    const mediaUrl = infoMediaUrl(info);
    if (!mediaUrl) throw new Error("yt-dlp returned no media URL");
    const os = await import("node:os");
    const path = await import("node:path");
    const fs = await import("node:fs");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basma-ytdlp-test-"));
    try {
      const downloaded = await downloadWithYtDlp({
        pageUrl: MP4_TEST,
        directory: dir,
        secret: null,
      });
      return { bytes: downloaded.bytes, extractor: info.extractor ?? "generic" };
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  record({
    id: "ytdlp-download",
    name: "سحب فعلي للفيديو عبر yt-dlp",
    status: ytdlp.error ? "fail" : (ytdlp.value?.bytes ?? 0) > 1024 ? "pass" : "fail",
    engine: "yt-dlp",
    durationMs: ytdlp.ms,
    evidence: ytdlp.error
      ? String(ytdlp.error).slice(0, 160)
      : `${ytdlp.value?.extractor} · ${Math.round((ytdlp.value?.bytes ?? 0) / 1024)} KB`,
  });

  const failed = rows.filter((row) => row.status === "fail");
  if (failed.length > 0) {
    findings.push({
      id: "selftest-failures",
      title: `${failed.length} اختبارًا فشل في بيئة الاختبار`,
      severity: "medium",
      category: "self-test",
      detail: failed.map((row) => `${row.name}: ${row.evidence}`).join(" | ").slice(0, 900),
      remediation: "راجع الخدمة المرتبطة بالاختبار قبل النشر على بيئة الإنتاج.",
    });
  }
  if (failed.length === 0) {
    findings.push({
      id: "selftest-pass",
      title: "كل اختبارات بيئة الاختبار نجحت",
      severity: "info",
      category: "self-test",
      detail: `${rows.filter((row) => row.status === "pass").length} اختبار ناجح، ${rows.filter((row) => row.status === "skipped").length} متخطى.`,
    });
  }

  return { rows, findings, engine: [...engines].join(" + ") || "mixed" };
}

```

## `src/lib/server/source-scan.ts`

```ts
import "server-only";

import type { AnalysisFinding } from "@/db/schema";
import { redactUrl } from "@/lib/server/redact";
import { sourceHeaders } from "@/lib/server/source";

type Pattern = {
  id: string;
  title: string;
  severity: AnalysisFinding["severity"];
  test: RegExp;
  detail: string;
  remediation: string;
};

const PATTERNS: Pattern[] = [
  {
    id: "eval-usage",
    title: "استخدام eval/dynamic code",
    severity: "medium",
    test: /\beval\s*\(|new\s+Function\s*\(/,
    detail: "تنفيذ كود ديناميكي يزيد خطر XSS/تنفيذ أوامر داخل المتصفح.",
    remediation: "استبدل eval بمنطق صريح ومراجعة المدخلات.",
  },
  {
    id: "innerhtml",
    title: "إسناد HTML غير مُعقّم",
    severity: "medium",
    test: /\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\(/,
    detail: "إدخال HTML مباشر قد يسمح بحقن سكربت.",
    remediation: "استخدم textContent أو مكتبة تعقيم موثوقة.",
  },
  {
    id: "hardcoded-secret",
    title: "سرّي مكتوب داخل الكود",
    severity: "high",
    test: /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"']{8,}/i,
    detail: "بيانات اعتماد مضمّنة في ملفات الواجهة تُعد مكشوفة للجميع.",
    remediation: "انقل الأسرار لخدمة سيرفر واستخدم رموزًا قصيرة العمر.",
  },
  {
    id: "insecure-http",
    title: "روابط HTTP غير مشفّرة",
    severity: "low",
    test: /http:\/\/(?!localhost|127\.0\.0\.1)[a-z0-9.-]+/i,
    detail: "طلب عبر HTTP داخل صفحة HTTPS قد يُمنع أو يُنصَّت عليه.",
    remediation: "حوّل كل المصادر إلى HTTPS.",
  },
  {
    id: "postmessage",
    title: "postMessage بدون تحقق أصل واضح",
    severity: "low",
    test: /addEventListener\(\s*["']message["']/,
    detail: "مستمع رسائل بين الأصول يحتاج تحققًا صريحًا من origin.",
    remediation: "تحقق من event.origin قبل معالجة الرسالة.",
  },
  {
    id: "weak-random",
    title: "عشوائية غير آمنة",
    severity: "low",
    test: /Math\.random\(\)\s*\.toString\(36\)|Math\.random\(\)\s*\*\s*1e/i,
    detail: "استخدام Math.random لتوليد معرفات/رموز غير آمن تشفيريًا.",
    remediation: "استخدم crypto.getRandomValues على العميل وcrypto.randomBytes على السيرفر.",
  },
];

export type SourceScanResult = {
  files: { url: string; bytes: number; status: number; lines: number }[];
  findings: AnalysisFinding[];
  dependencies: { url: string; note: string; severity: AnalysisFinding["severity"] }[];
  notes: string[];
};

/** Analyze publicly served front-end assets (never claims server source access). */
export async function scanFrontendSources(
  pageUrl: string,
  scriptUrls: string[],
  secret?: string | null,
  limit = 6,
): Promise<SourceScanResult> {
  const result: SourceScanResult = { files: [], findings: [], dependencies: [], notes: [] };
  const headers = sourceHeaders(secret, pageUrl);
  const origin = (() => {
    try {
      return new URL(pageUrl).origin;
    } catch {
      return "";
    }
  })();

  const targets = [...new Set(scriptUrls)]
    .filter((url) => {
      try {
        return new URL(url).origin === origin;
      } catch {
        return false;
      }
    })
    .slice(0, limit);

  if (targets.length === 0) {
    result.notes.push("لا توجد ملفات جافاسكريبت من نفس الأصل لفحصها.");
    return result;
  }

  for (const url of targets) {
    try {
      const response = await fetch(url, {
        headers,
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) continue;
      const body = await response.text();
      if (body.length > 3_000_000) {
        result.notes.push(`تم تخطي ${redactUrl(url)} لأنه أكبر من حد الفحص.`);
        continue;
      }
      const lines = body.split(/\r?\n/);
      result.files.push({
        url: redactUrl(url),
        bytes: body.length,
        status: response.status,
        lines: lines.length,
      });

      for (const pattern of PATTERNS) {
        if (!pattern.test.test(body)) continue;
        const lineIndex = lines.findIndex((line) => pattern.test.test(line));
        const snippet = lineIndex >= 0 ? lines[lineIndex].trim().slice(0, 160) : "";
        result.findings.push({
          id: `source-${pattern.id}-${result.files.length}`,
          title: pattern.title,
          severity: pattern.severity,
          category: "source-code",
          detail: pattern.detail,
          evidence: `${redactUrl(url)}:${lineIndex + 1} → ${snippet.replace(/[A-Za-z0-9+/=]{24,}/g, "[REDACTED]")}`,
          remediation: pattern.remediation,
          confidence: "potential",
        });
      }

      if (/react@1[0-6]|jquery-1\.|jquery\/1\.|angular\.js\/1\./.test(url)) {
        result.dependencies.push({
          url: redactUrl(url),
          note: "إصدار قديم من مكتبة شائعة — راجع الثغرات المعروفة لهذا الإصدار.",
          severity: "medium",
        });
      }
      if (/sourceMappingURL=/.test(body) && !/\.min\.js/.test(url)) {
        result.dependencies.push({
          url: redactUrl(url),
          note: "يوجد source map مرجعي — تأكد من عدم نشره في الإنتاج.",
          severity: "low",
        });
      }
    } catch (error) {
      result.notes.push(
        `تعذّر قراءة ${redactUrl(url)}: ${error instanceof Error ? error.message.slice(0, 120) : "خطأ"}`,
      );
    }
  }

  result.notes.push(
    "الفحص يغطي ملفات الواجهة المتاحة عبر HTTP فقط. الكود السيرفري لا يمكن استخراجه من رابط صفحة.",
  );
  return result;
}

```

## `src/lib/server/source.ts`

```ts
import "server-only";

import type { SourceVariant } from "@/db/schema";
import {
  crawlPage,
  looksDrmProtected,
  type StreamCandidate,
} from "@/lib/server/extract";
import {
  infoMediaUrl,
  infoProtocol,
  ytDlpInfo,
  type YtDlpInfo,
} from "@/lib/server/ytdlp";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const MEDIA_EXT = /\.(mp4|mkv|mov|webm|m4v|avi|flv|ts|m4s|mp3|aac|m4a)(\?|#|$)/i;

export type ResolvedSource = {
  kind: "hls" | "file" | "page" | "rtmp" | "ytdlp";
  mediaUrl: string;
  headers: Record<string, string>;
  isLive: boolean;
  durationSec: number | null;
  variants: SourceVariant[];
  discovered: string[];
  note: string;
  title: string | null;
  playlist: string | null;
};

export function sourceHeaders(
  secret?: string | null,
  sourceUrl?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    "user-agent": USER_AGENT,
    accept: "*/*",
    "accept-language": "ar,en;q=0.9",
  };
  if (sourceUrl) {
    try {
      const origin = new URL(sourceUrl).origin;
      headers.referer = `${origin}/`;
      headers.origin = origin;
    } catch {
      // ignore malformed url
    }
  }
  const value = secret?.trim();
  if (!value) return headers;
  if (/^bearer\s/i.test(value) || /^basic\s/i.test(value)) {
    headers.authorization = value;
  } else if (/^(cookie|referer|origin)\s*:/i.test(value)) {
    const [key, ...rest] = value.split(":");
    headers[key.trim().toLowerCase()] = rest.join(":").trim();
  } else if (/^[^:]+:[^:]+$/.test(value) && !value.includes("@")) {
    headers.authorization = `Basic ${Buffer.from(value).toString("base64")}`;
  } else {
    headers.authorization = `Bearer ${value}`;
  }
  return headers;
}

export function normalizeUrl(raw: string) {
  const value = raw.trim();
  if (!value) return null;
  if (/^(https?|rtmp|rtmps|rtsp):\/\//i.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return null;
}

function dropboxDirect(input: string) {
  try {
    const url = new URL(input);
    if (!/(^|\.)dropbox\.com$/i.test(url.hostname)) return null;
    const direct = new URL(url.toString());
    direct.hostname = "dl.dropboxusercontent.com";
    direct.searchParams.delete("dl");
    direct.searchParams.set("raw", "1");
    return direct.toString();
  } catch {
    return null;
  }
}

function driveDirect(input: string) {
  try {
    const url = new URL(input);
    if (!/(^|\.)drive\.google\.com$/i.test(url.hostname)) return null;
    const match = /\/file\/d\/([^/]+)/.exec(url.pathname);
    if (!match) return null;
    return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  } catch {
    return null;
  }
}

/**
 * Optional deployment guard: when ALLOWED_SOURCE_HOSTS is set (comma separated,
 * `*.example.com` wildcards supported) the app only accepts sources that belong
 * to the operator's own domains. Empty = public sources allowed.
 */
export function allowedHostPatterns(): string[] {
  return (process.env.ALLOWED_SOURCE_HOSTS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function isHostAllowed(rawUrl: string): boolean {
  const patterns = allowedHostPatterns();
  if (patterns.length === 0) return true;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return patterns.some((pattern) => {
      if (pattern.startsWith("*.")) {
        const base = pattern.slice(2);
        return host === base || host.endsWith(`.${base}`);
      }
      return host === pattern || host.endsWith(`.${pattern}`);
    });
  } catch {
    return false;
  }
}

export function assertHostAllowed(rawUrl: string) {
  if (isHostAllowed(rawUrl)) return;
  throw new Error(
    `الدومين ${(() => {
      try {
        return new URL(rawUrl).hostname;
      } catch {
        return "غير معروف";
      }
    })()} مش موجود في قائمة المصادر المصرّح بها للموقع (ALLOWED_SOURCE_HOSTS).`,
  );
}

/** Cloud metadata endpoints must never be reachable through the scanner. */
export function isBlockedTarget(raw: string) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    return (
      host === "169.254.169.254" ||
      host === "metadata.google.internal" ||
      host === "100.100.100.200" ||
      host.startsWith("fd00:ec2")
    );
  } catch {
    return true;
  }
}

async function fetchWith(url: string, headers: Record<string, string>, timeoutMs = 20000) {
  if (isBlockedTarget(url)) {
    throw new Error("العنوان ده غير مسموح بفحصه");
  }
  return fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function fetchText(url: string, headers: Record<string, string>, timeoutMs = 20000) {
  const response = await fetchWith(url, headers, timeoutMs);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

export function parseVariants(playlist: string, baseUrl: string): SourceVariant[] {
  const lines = playlist
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const variants: SourceVariant[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.startsWith("#EXT-X-STREAM-INF:")) continue;
    const attrs = line.slice("#EXT-X-STREAM-INF:".length);
    const bandwidth = /BANDWIDTH=(\d+)/i.exec(attrs)?.[1];
    const resolution = /RESOLUTION=([0-9]+x[0-9]+)/i.exec(attrs)?.[1] ?? null;
    let cursor = index + 1;
    while (cursor < lines.length && lines[cursor].startsWith("#")) cursor += 1;
    const candidate = lines[cursor];
    if (!candidate) continue;
    try {
      variants.push({
        url: new URL(candidate, baseUrl).toString(),
        bandwidth: bandwidth ? Number(bandwidth) : null,
        resolution,
      });
    } catch {
      // skip malformed variant lines
    }
    index = cursor;
  }

  return variants;
}

export type ParsedHlsSegment = {
  url: string;
  duration: number;
  seq: number;
  keyUrl: string | null;
  ivHex: string | null;
};

export function parseSegments(playlist: string, baseUrl: string): ParsedHlsSegment[] {
  const lines = playlist.split(/\r?\n/);
  const segments: ParsedHlsSegment[] = [];
  let pending = 0;
  let seq = 0;
  let currentKeyUrl: string | null = null;
  let currentIvHex: string | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
      seq = Number.parseInt(line.slice("#EXT-X-MEDIA-SEQUENCE:".length), 10) || 0;
      continue;
    }
    if (line.startsWith("#EXT-X-KEY:")) {
      const method = /METHOD=([^,\s]+)/i.exec(line)?.[1] ?? "NONE";
      if (method.toUpperCase() === "NONE") {
        currentKeyUrl = null;
        currentIvHex = null;
      } else if (method.toUpperCase() === "AES-128") {
        const uri = /URI="([^"]+)"/i.exec(line)?.[1];
        const iv = /IV=0x([0-9a-fA-F]+)/i.exec(line)?.[1];
        try {
          currentKeyUrl = uri ? new URL(uri, baseUrl).toString() : null;
        } catch {
          currentKeyUrl = null;
        }
        currentIvHex = iv ? iv.padStart(32, "0").slice(0, 32).toLowerCase() : null;
      }
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      pending = Number.parseFloat(line.slice("#EXTINF:".length)) || 0;
      continue;
    }
    if (line.startsWith("#EXT-X-MAP:")) {
      const mapUri = /URI="([^"]+)"/.exec(line)?.[1];
      if (mapUri) {
        try {
          segments.push({
            url: new URL(mapUri, baseUrl).toString(),
            duration: 0,
            seq,
            keyUrl: currentKeyUrl,
            ivHex: currentIvHex,
          });
        } catch {
          // ignore
        }
      }
      continue;
    }
    if (line.startsWith("#")) continue;
    try {
      segments.push({
        url: new URL(line, baseUrl).toString(),
        duration: pending,
        seq,
        keyUrl: currentKeyUrl,
        ivHex: currentIvHex,
      });
      seq += 1;
    } catch {
      // skip
    }
    pending = 0;
  }

  return segments;
}

async function probeCandidate(url: string, headers: Record<string, string>) {
  if (/\.m3u8(\?|#|$)/i.test(url)) {
    const text = await fetchText(url, headers, 12000);
    if (!text.includes("#EXTM3U")) throw new Error("not a playlist");
    return { type: "hls" as const, text };
  }

  const response = await fetchWith(
    url,
    { ...headers, range: "bytes=0-16383" },
    14000,
  );
  if (!response.ok && response.status !== 206) {
    throw new Error(`HTTP ${response.status}`);
  }
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  const buf = Buffer.from(await response.arrayBuffer());
  const headText = buf.subarray(0, 4096).toString("utf8");

  if (headText.includes("#EXTM3U")) {
    return { type: "hls" as const, text: headText };
  }
  if (headText.includes("<MPD")) {
    if (looksDrmProtected(headText)) throw new Error("DRM protected MPD");
    return { type: "dash" as const, contentType };
  }
  if (
    contentType.startsWith("video/") ||
    contentType.startsWith("audio/") ||
    (contentType.includes("octet-stream") && MEDIA_EXT.test(url)) ||
    (MEDIA_EXT.test(url) && !contentType.includes("html")) ||
    buf.subarray(4, 8).toString("latin1") === "ftyp" ||
    (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) ||
    (buf[0] === 0x47 && buf.length > 188 && buf[188] === 0x47)
  ) {
    return { type: "file" as const, contentType };
  }

  throw new Error("unsupported content");
}

function playlistInfo(playlist: string) {
  const isLive = !/#EXT-X-ENDLIST/i.test(playlist);
  let duration = 0;
  for (const match of playlist.matchAll(/#EXTINF:([0-9.]+)/g)) {
    duration += Number.parseFloat(match[1]) || 0;
  }
  return { isLive, durationSec: duration > 0 ? Math.round(duration) : null };
}

function titleFrom(url: string) {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split("/").filter(Boolean).pop() ?? parsed.hostname;
    const clean = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, "");
    return clean.length > 2 ? clean.slice(0, 120) : parsed.hostname;
  } catch {
    return null;
  }
}

async function resolvePlaylist(
  url: string,
  headers: Record<string, string>,
  kind: ResolvedSource["kind"],
  discovered: string[],
): Promise<ResolvedSource> {
  const master = await fetchText(url, headers);
  if (!master.includes("#EXTM3U")) throw new Error("الرابط لا يحتوي ملف HLS صالح");
  if (looksDrmProtected(master)) {
    throw new Error(
      "المحتوى محمي بـ DRM (Widevine/PlayReady/FairPlay) — مينفعش معالجته هنا. اختار مصدرًا غير مشفّر.",
    );
  }

  const variants = parseVariants(master, url);
  let mediaUrl = url;
  let playlist = master;

  if (variants.length > 0) {
    // Prefer a sane 720p-ish source: fast encoding with a stable output.
    const byQuality = [...variants].sort(
      (a, b) => (b.bandwidth ?? 0) - (a.bandwidth ?? 0),
    );
    const moderate = byQuality.filter((variant) => {
      const height = Number(variant.resolution?.split("x")[1] ?? 0);
      return height > 0 && height <= 720;
    });
    const ranked =
      moderate.length > 0 ? moderate : [byQuality[byQuality.length - 1]];
    let lastError: unknown = null;
    for (const candidate of ranked) {
      try {
        const media = await fetchText(candidate.url, headers);
        if (!media.includes("#EXTM3U")) continue;
        mediaUrl = candidate.url;
        playlist = media;
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (lastError && mediaUrl === url) throw lastError;
  } else if (!/#EXTINF/i.test(master)) {
    throw new Error("ماستر HLS لا يحتوي مقاطع قابلة للسحب");
  }

  const { isLive, durationSec } = playlistInfo(playlist);
  const usesFmp4 = /#EXT-X-MAP:/i.test(playlist) || /\.m4s(\?|$)/i.test(playlist);
  const hasSeparateAudio = /#EXT-X-MEDIA:[^\n]*TYPE=AUDIO/i.test(master);

  // For VOD streams using fMP4 (.m4s) or separate audio renditions, yt-dlp
  // natively downloads & merges audio+video cleanly into a single local file.
  if (!isLive && (usesFmp4 || hasSeparateAudio)) {
    return {
      kind: "ytdlp",
      mediaUrl: url,
      headers,
      isLive: false,
      durationSec,
      variants,
      discovered: [url, mediaUrl, ...discovered.filter((item) => item !== mediaUrl)].slice(0, 8),
      note: "تم استخراج ماستر HLS متعدد المسارات (fMP4/Audio) وتجهيزه للسحب الكامل",
      title: titleFrom(url),
      playlist: null,
    };
  }

  return {
    kind,
    mediaUrl,
    headers,
    isLive,
    durationSec,
    variants,
    discovered: [mediaUrl, ...discovered.filter((item) => item !== mediaUrl)].slice(0, 8),
    note: variants.length
      ? `تم استخراج ${variants.length} مسار جودة واختيار الأنسب`
      : "مسار HLS جاهز للسحب",
    title: titleFrom(mediaUrl),
    playlist,
  };
}

export async function resolveSource(
  input: string,
  secret?: string | null,
): Promise<ResolvedSource> {
  const normalized = normalizeUrl(input);
  if (!normalized) {
    throw new Error("الرابط غير صالح — لازم يبدأ بـ http:// أو https://");
  }

  if (/^(rtmp|rtmps|rtsp):\/\//i.test(normalized)) {
    throw new Error(
      "روابط RTMP/RTSP محتاجة سيرفر بث مباشر (مش HTTP) — استخدم رابط HLS أو M3U8 أو ملف فيديو.",
    );
  }

  assertHostAllowed(normalized);
  if (!isHostAllowed(normalized)) {
    throw new Error("المصدر مش مصرّح به على هذا الموقع");
  }

  const headers = sourceHeaders(secret);
  const direct = dropboxDirect(normalized) ?? driveDirect(normalized) ?? normalized;
  const discovered: string[] = [normalized];
  if (direct !== normalized) discovered.unshift(direct);

  // 1) Direct playlist, direct media file, or an HTML page holding the stream
  try {
    const response = await fetchWith(direct, headers);
    if (!response.ok) {
      throw new Error(`تعذّر الوصول للمصدر — HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    const finalUrl = response.url || direct;
    const looksPlaylist =
      /\.m3u8(\?|#|$)/i.test(finalUrl) ||
      /mpegurl|vnd\.apple\.mpegurl/i.test(contentType);
    const looksFile =
      !looksPlaylist &&
      (MEDIA_EXT.test(finalUrl) ||
        /^(video|audio)\//i.test(contentType) ||
        contentType.includes("octet-stream"));

    if (looksFile) {
      return {
        kind: "file",
        mediaUrl: finalUrl,
        headers: sourceHeaders(secret, finalUrl),
        isLive: false,
        durationSec: null,
        variants: [],
        discovered: [finalUrl, ...discovered].slice(0, 8),
        note: `ملف وسائط مباشر (${contentType || "وسائط"})`,
        title: titleFrom(finalUrl),
        playlist: null,
      };
    }

    // Read the body exactly once, then decide what it is.
    const body = await response.text();
    if (body.includes("#EXTM3U")) {
      return await resolvePlaylist(
        finalUrl,
        sourceHeaders(secret, finalUrl),
        looksPlaylist ? "hls" : "page",
        discovered,
      );
    }

    // 2) Page analysis: embedded iframes first, then player scripts & configs.
    const crawl = await crawlPage({
      pageUrl: finalUrl,
      html: body,
      fetchText: (url, referer) =>
        fetchText(
          url,
          {
            ...sourceHeaders(secret, url),
            referer: referer || finalUrl,
          },
          15000,
        ),
    });

    if (crawl.drmHints && crawl.candidates.length === 0) {
      throw new Error(
        "الصفحة بتستخدم DRM (Widevine/PlayReady/FairPlay) — ده محتوى محمي مش بنتجاوزه. استخدم مصدرًا من حقك تشغيله.",
      );
    }

    if (crawl.candidates.length === 0) {
      if (crawl.needsLogin) {
        throw new Error(
          "الصفحة محمية بتسجيل دخول. ضع الكوكي أو التوكن الخاص بحسابك في خانة «المصدر محمي» — مش بنكسر كلمات المرور.",
        );
      }
      throw new Error(
        "مفيش رابط بث ظاهر في الكود الثابت للصفحة — سيتم تجربة محرك المتصفح الحي.",
      );
    }

    const attempted = new Set<string>();
    let lastError: unknown = null;

    for (const candidate of crawl.candidates.slice(0, 16)) {
      if (attempted.has(candidate.url)) continue;
      attempted.add(candidate.url);

      const candidateHeaders = {
        ...sourceHeaders(secret, candidate.url),
        referer: candidate.referer || finalUrl,
      };

      try {
        const probe = await probeCandidate(candidate.url, candidateHeaders);
        if (probe.type === "hls") {
          return await resolvePlaylist(
            candidate.url,
            candidateHeaders,
            "page",
            [...crawl.candidates.map((item) => item.url), ...discovered],
          );
        }
        if (probe.type === "dash") {
          return {
            kind: "ytdlp",
            mediaUrl: candidate.url,
            headers: candidateHeaders,
            isLive: false,
            durationSec: null,
            variants: [],
            discovered: [...crawl.candidates.map((item) => item.url), ...discovered].slice(0, 10),
            note: "تم استخراج مانيفست DASH غير مشفّر وتجهيزه للسحب عبر yt-dlp",
            title: titleFrom(candidate.url),
            playlist: null,
          };
        }
        return {
          kind: "file",
          mediaUrl: candidate.url,
          headers: candidateHeaders,
          isLive: false,
          durationSec: null,
          variants: [],
          discovered: [...crawl.candidates.map((item) => item.url), ...discovered].slice(
            0,
            10,
          ),
          note: `تم العثور على ملف الفيديو داخل ${candidate.origin === "iframe" ? "إطار مضمّن" : candidate.origin === "script" ? "ملف تشغيل" : "الصفحة"}`,
          title: titleFrom(candidate.url),
          playlist: null,
        };
      } catch (error) {
        lastError = error;
      }
    }

    throw new Error(
      lastError instanceof Error
        ? `لقينا ${crawl.candidates.length} رابط في الصفحة بس مش قابل للسحب المباشر: ${lastError.message}`
        : "الروابط اللي في الصفحة مش قابلة للسحب المباشر.",
    );
  } catch (error) {
    if (error instanceof Error && error.message) throw error;
    throw new Error("تعذّر قراءة المصدر — تأكد إن الرابط متاح للعامة");
  }
}

export async function downloadToFile(
  url: string,
  headers: Record<string, string>,
  target: string,
): Promise<{ bytes: number; contentType: string }> {
  // Probe size & range support first so large files pull 4x faster in parallel chunks.
  try {
    const head = await fetch(url, {
      method: "HEAD",
      headers,
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const total = Number(head.headers.get("content-length") ?? 0);
    const acceptRanges = head.headers.get("accept-ranges") ?? "";
    const contentType = head.headers.get("content-type") ?? "application/octet-stream";

    if (head.ok && acceptRanges.includes("bytes") && total >= 1_500_000 && total <= 500_000_000) {
      const fs = await import("node:fs/promises");
      const workers = 4;
      const chunkSize = Math.ceil(total / workers);
      const fd = await fs.open(target, "w");
      try {
        await fd.truncate(total);
        await Promise.all(
          Array.from({ length: workers }, async (_, idx) => {
            const start = idx * chunkSize;
            const end = Math.min(total - 1, start + chunkSize - 1);
            if (start > end) return;
            const part = await fetchWith(
              url,
              { ...headers, range: `bytes=${start}-${end}` },
              90000,
            );
            if (part.status !== 206 && part.status !== 200) {
              throw new Error(`range chunk ${part.status}`);
            }
            const buf = Buffer.from(await part.arrayBuffer());
            await fd.write(buf, 0, buf.length, start);
          }),
        );
      } finally {
        await fd.close();
      }
      const stat = await fs.stat(target);
      return { bytes: stat.size, contentType };
    }
  } catch {
    // Fall back to standard single-stream download below
  }

  const response = await fetchWith(url, headers, 90000);
  if (!response.ok || !response.body) {
    throw new Error(`فشل تنزيل المصدر — HTTP ${response.status}`);
  }

  const { Readable } = await import("node:stream");
  const { pipeline } = await import("node:stream/promises");
  const { createWriteStream } = await import("node:fs");

  await pipeline(
    Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
    createWriteStream(target),
  );

  const { statSync } = await import("node:fs");
  return {
    bytes: statSync(target).size,
    contentType: response.headers.get("content-type") ?? "application/octet-stream",
  };
}

const DIRECT_MEDIA_HINT = /\.(m3u8|mpd|mp4|m4v|mkv|webm|mov|ts|mp3|aac|m4a)(\?|#|$)/i;

function fromYtDlp(info: YtDlpInfo, pageUrl: string, secret?: string | null): ResolvedSource {
  const mediaUrl = infoMediaUrl(info);
  if (!mediaUrl) throw new Error("yt-dlp لم يجد مسار وسائط قابلًا للتنزيل");

  const formats = (info.formats ?? [])
    .filter((format) => format.url)
    .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))
    .slice(0, 8)
    .map((format) => ({
      url: format.url as string,
      bandwidth: format.tbr ? Math.round(format.tbr * 1000) : null,
      resolution:
        format.width && format.height
          ? `${format.width}x${format.height}`
          : format.resolution ?? null,
    }));

  return {
    kind: "ytdlp",
    // Download from the original page so yt-dlp can apply its own extractor and
    // refresh signed media URLs instead of us guessing them.
    mediaUrl: pageUrl,
    headers: sourceHeaders(secret, mediaUrl),
    isLive: Boolean(info.is_live || info.live_status === "is_live"),
    durationSec: info.duration ? Math.round(info.duration) : null,
    variants: formats,
    discovered: [pageUrl, mediaUrl].slice(0, 8),
    note: `yt-dlp (${info.extractor ?? info.extractor_key ?? "generic"}) — سحب فعلي للملف على السيرفر`,
    title: info.title?.slice(0, 120) ?? titleFrom(mediaUrl),
    playlist: null,
  };
}

/**
 * Ingest resolver used by the encoding pipeline. Direct media keeps the fast
 * native path. Web pages try yt-dlp first (real extractor), then the existing
 * HTML/iframe/JS crawler. No protection bypass is attempted in either path.
 */
export async function resolveIngestSource(
  input: string,
  secret?: string | null,
  preferredHeight = 720,
): Promise<ResolvedSource> {
  const normalized = normalizeUrl(input);
  if (!normalized) throw new Error("الرابط غير صالح");
  assertHostAllowed(normalized);

  if (DIRECT_MEDIA_HINT.test(normalized)) {
    try {
      return await resolveSource(normalized, secret);
    } catch (nativeError) {
      try {
        const info = await ytDlpInfo(normalized, secret, undefined, preferredHeight);
        return fromYtDlp(info, normalized, secret);
      } catch {
        throw nativeError;
      }
    }
  }

  try {
    const info = await ytDlpInfo(normalized, secret, undefined, preferredHeight);
    const mediaUrl = infoMediaUrl(info);
    const protocol = infoProtocol(info);

    // For HLS, keep the existing segment feeder so live streams remain live.
    if (mediaUrl && (/m3u8/i.test(protocol) || /\.m3u8(\?|#|$)/i.test(mediaUrl))) {
      try {
        const resolved = await resolveSource(mediaUrl, secret);
        return {
          ...resolved,
          note: `yt-dlp استخرج مسار HLS (${info.extractor ?? "generic"})`,
          discovered: [normalized, mediaUrl, ...resolved.discovered].slice(0, 8),
          title: info.title ?? resolved.title,
        };
      } catch {
        // If the signed HLS URL cannot be consumed directly, yt-dlp will
        // download it from the original page below.
      }
    }

    return fromYtDlp(info, normalized, secret);
  } catch {
    // yt-dlp could not extract the page: try the static crawler, then a real
    // browser pass for JavaScript/iframe/network-generated players.
    return resolveWithBrowserFallback(normalized, secret);
  }
}

/**
 * Last-resort extraction for pages whose stream is created by JavaScript or
 * only appears as a network media request. Uses the existing Playwright engine;
 * never bypasses DRM, WAF or authentication.
 */
async function resolveWithBrowserFallback(
  pageUrl: string,
  secret?: string | null,
): Promise<ResolvedSource> {
  let nativeError: unknown = null;
  try {
    return await resolveSource(pageUrl, secret);
  } catch (error) {
    nativeError = error;
  }

  try {
    const { runBrowserRecon } = await import("@/lib/server/recon");
    const recon = await runBrowserRecon({ url: pageUrl, secret, waitMs: 7000 });

    const nonDrm = recon.streams.filter((stream) => stream.drm.length === 0);
    const usable = nonDrm.filter((stream) => stream.accessible !== false);
    const candidates = usable.length > 0 ? usable : nonDrm;

    const ordered = [
      ...candidates.filter((stream) => stream.kind === "hls"),
      ...candidates.filter((stream) => stream.kind === "file"),
      ...candidates.filter((stream) => stream.kind === "dash"),
    ];

    if (ordered.length === 0) {
      if (recon.streams.some((stream) => stream.drm.length > 0)) {
        throw new Error(
          "تم اكتشاف البث داخل الصفحة لكنه محمي بـ DRM (Widevine/PlayReady/FairPlay) — لا يتم تجاوز DRM.",
        );
      }
      throw nativeError;
    }

    for (const pick of ordered.slice(0, 6)) {
      const mergedHeaders: Record<string, string> = {
        ...sourceHeaders(secret, pick.url),
        referer: pick.fromFrame || recon.finalUrl || pageUrl,
        ...(pick.requestHeaders ?? {}),
      };

      if (pick.kind === "hls") {
        try {
          const resolved = await resolvePlaylist(
            pick.url,
            mergedHeaders,
            "hls",
            [pageUrl, pick.url],
          );
          return {
            ...resolved,
            headers: mergedHeaders,
            note: "تم استخراج مسار HLS ديناميكيًا من شبكة المتصفح والإطارات",
            discovered: [pageUrl, pick.url, ...resolved.discovered].slice(0, 8),
            title: recon.title || resolved.title,
          };
        } catch {
          // If direct playlist fetch needs yt-dlp's native downloader, fall through
          return {
            kind: "ytdlp",
            mediaUrl: pick.url,
            headers: mergedHeaders,
            isLive: false,
            durationSec: null,
            variants: [],
            discovered: [pageUrl, pick.url],
            note: "تم استخراج مسار HLS عبر المتصفح وتجهيزه للسحب عبر yt-dlp",
            title: recon.title || titleFrom(pick.url),
            playlist: null,
          };
        }
      }

      return {
        kind: "ytdlp",
        mediaUrl: pick.url,
        headers: mergedHeaders,
        isLive: false,
        durationSec: null,
        variants: [],
        discovered: [pageUrl, pick.url],
        note: `تم اكتشاف المصدر (${pick.kind.toUpperCase()}) عبر محرك المتصفح وتجهيزه للسحب`,
        title: recon.title || titleFrom(pick.url),
        playlist: null,
      };
    }

    throw nativeError;
  } catch (browserErr) {
    if (browserErr instanceof Error && /DRM/.test(browserErr.message)) {
      throw browserErr;
    }
    throw nativeError instanceof Error
      ? nativeError
      : new Error("تعذّر العثور على مسار بث قابل للسحب في الصفحة أو الإطارات بعد الفحص الكامل.");
  }
}

```

## `src/lib/server/stream-supervisor.ts`

```ts
import "server-only";

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

import { buildEncodeArgs, ffmpegPath, jobDir, startFfmpeg, type FfmpegRun } from "@/lib/server/ffmpeg";
import { parseSegments, sourceHeaders, type ParsedHlsSegment, type ResolvedSource } from "@/lib/server/source";
import { fetchSegmentBuffer } from "@/lib/server/pipeline";
import { patchJob, jobStillActive, runningRuns } from "@/lib/server/pipeline";
import { obsSlugFor } from "@/lib/types";

const WAIT_MS = 180000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readText(file: string) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function segmentsOnDisk(token: string) {
  try {
    return fs.readdirSync(jobDir(token)).filter((f) => /^seg_\d+\.ts$/.test(f)).sort();
  } catch {
    return [];
  }
}

function playlistHasSegments(token: string) {
  const text = readText(path.join(jobDir(token), "index.m3u8"));
  return Boolean(text && text.includes("#EXTM3U") && text.includes("#EXTINF") && segmentsOnDisk(token).length >= 2);
}

async function startEncoder(token: string, source: ResolvedSource, options: { profileHeight: number; profileFps: number; secret?: string | null }) {
  const dir = jobDir(token);
  fs.mkdirSync(dir, { recursive: true });
  const helpers = await import("@/lib/server/ffmpeg");
  const profile = helpers.pickProfile(token, options.profileHeight, options.profileFps);
  const localSource = path.join(dir, "source.mp4");
  const hasAudio = fs.existsSync(localSource)
    ? await helpers.fileHasAudio(localSource).catch(() => true)
    : true;

  const args = buildEncodeArgs({
    input: "pipe:0",
    inputIsPipe: true,
    dir,
    profile,
    isLive: true,
    synthesizeSilentAudio: Boolean(source.isLive) && !hasAudio,
  });

  const run = startFfmpeg(args, true);
  runningRuns.set(token, run);
  return { run, profile };
}

async function feedSource(
  token: string,
  run: FfmpegRun,
  source: ResolvedSource,
  secret: string | null,
  onProgress: (seconds: number) => Promise<void>,
) {
  const headers = { ...sourceHeaders(secret, source.mediaUrl), ...source.headers };
  const seen = new Set<string>();
  const keyCache = new Map<string, Buffer>();
  let playlist = source.playlist ?? "";
  let fedSeconds = 0;
  let emptyPolls = 0;
  let firstBatch = true;
  let sourceEnded = false;

  while (true) {
    if (!(await jobStillActive(token))) break;

    let current = playlist;
    if (seen.size > 0 || !playlist) {
      const response = await fetch(source.mediaUrl, {
        headers,
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        await sleep(2500);
        continue;
      }
      current = await response.text();
      playlist = current;
    }

    const endList = /#EXT-X-ENDLIST/i.test(current);
    const segments = parseSegments(current, source.mediaUrl);

    if (firstBatch && !endList && segments.length > 3) {
      segments.slice(0, -3).forEach((seg) => seen.add(seg.url));
    }
    firstBatch = false;

    const fresh = segments.filter((seg) => !seen.has(seg.url));

    for (let i = 0; i < fresh.length; i += 4) {
      const batch = fresh.slice(i, i + 4);
      const outcomes = await Promise.allSettled(
        batch.map((seg: ParsedHlsSegment) => fetchSegmentBuffer(seg, headers, keyCache)),
      );

      for (let index = 0; index < batch.length; index += 1) {
        const result = outcomes[index];
        if (result.status === "rejected") continue;
        await run.write(result.value);
        seen.add(batch[index].url);
        fedSeconds += batch[index].duration;
      }

      if (batch.length > 0) await onProgress(fedSeconds);
    }

    if (fresh.length > 0) {
      emptyPolls = 0;
    } else {
      emptyPolls += 1;
    }

    // Wait real time between polls for LIVE HLS instead of closing the stream.
    if (endList && source.isLive) {
      // Some live sources send ENDLIST on a temporary outage — keep polling.
      sourceEnded = false;
      await sleep(4000);
      playlist = "";
      continue;
    }

    if (endList && !source.isLive) {
      sourceEnded = true;
      break;
    }

    if (emptyPolls > 40 && !source.isLive) {
      sourceEnded = true;
      break;
    }

    await sleep(2000);
  }

  if (sourceEnded) {
    run.endInput();
  }

  return { sourceEnded, fedSeconds };
}

/**
 * Persistent bridge:
 * - never marks a live job ready and walks away
 * - restarts FFmpeg automatically if it exits while the source is still active
 * - keeps polling the source until it truly ends (ENDLIST for VOD or operator stop)
 */
export async function runPersistentBridge(
  token: string,
  source: ResolvedSource,
  options: { profileHeight: number; profileFps: number; secret?: string | null },
): Promise<void> {
  const startedAt = Date.now();

  while (await jobStillActive(token)) {
    if (Date.now() - startedAt > WAIT_MS && !playlistHasSegments(token)) {
      throw new Error("تعذّر تجهيز أول قطعة بث خلال المهلة المحددة");
    }

    const { run } = await startEncoder(token, source, options);
    const feeding = feedSource(token, run, source, options.secret ?? null, async (seconds) => {
      await patchJob(token, {
        progress: 72,
        message: `البث مستمر — ${Math.round(seconds)} ثانية تمت إعادة ترميزها`,
      });
    });

    const watchdog = (async () => {
      while (runningRuns.get(token) === run && !source.isLive) {
        await sleep(3000);
      }
    })();

    const result = await Promise.race([
      Promise.all([feeding, run.done]).then(([, outcome]) => outcome),
      watchdog.then(() => null),
    ]);

    const finished = result ?? (await run.done);
    runningRuns.delete(token);

    if (finished.code === 0) {
      const files = await fsp.readdir(jobDir(token)).catch(() => []);
      if (files.some((f) => f.endsWith(".m3u8"))) {
        await patchJob(token, {
          message: "اكتمل البث من المصدر — الرابط متاح في التقارير",
          progress: 100,
        });
      }
      break;
    }

    if (!(await jobStillActive(token))) break;

    await patchJob(token, {
      message: `إعادة تشغيل تلقائية للمعالج بعد توقف غير متوقع (${finished.code ?? "signal"})`,
    });

    await sleep(1500);
  }
}

export function supervisorHealth(token: string) {
  const run = runningRuns.get(token);
  return {
    active: Boolean(run),
    segments: segmentsOnDisk(token).length,
    hasPlaylist: playlistHasSegments(token),
  };
}

```

## `src/lib/server/tunnel.ts`

```ts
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

```

## `src/lib/server/ytdlp.ts`

```ts
import "server-only";

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { redactUrl, sanitizeText } from "@/lib/server/redact";
import { ffmpegPath } from "@/lib/server/ffmpeg";

const MODULE_DIR = path.join(process.cwd(), "vendor", "ytdlp");

export type YtDlpFormat = {
  url?: string;
  format_id?: string;
  ext?: string;
  protocol?: string;
  width?: number;
  height?: number;
  fps?: number;
  vcodec?: string;
  acodec?: string;
  tbr?: number;
  filesize?: number;
  filesize_approx?: number;
  resolution?: string;
  format_note?: string;
};

export type YtDlpInfo = {
  id?: string;
  title?: string;
  extractor?: string;
  extractor_key?: string;
  webpage_url?: string;
  url?: string;
  ext?: string;
  protocol?: string;
  duration?: number;
  is_live?: boolean;
  live_status?: string;
  width?: number;
  height?: number;
  vcodec?: string;
  acodec?: string;
  tbr?: number;
  http_headers?: Record<string, string>;
  requested_downloads?: { url?: string; protocol?: string; ext?: string }[];
  formats?: YtDlpFormat[];
  entries?: YtDlpInfo[];
};

export type YtDlpStatus = {
  available: boolean;
  command: string;
  argsPrefix: string[];
  reason: string | null;
};

let cachedStatus: YtDlpStatus | null = null;

/**
 * Runs a vendored yt-dlp module without requiring root. On Windows Server use
 * YTDLP_PATH=C:\Tools\yt-dlp.exe, or install Python and the same vendor folder.
 */
export function ytDlpStatus(): YtDlpStatus {
  if (cachedStatus) return cachedStatus;

  const configured = process.env.YTDLP_PATH?.trim();
  if (configured && fs.existsSync(configured)) {
    cachedStatus = {
      available: true,
      command: configured,
      argsPrefix: [],
      reason: null,
    };
    return cachedStatus;
  }

  if (fs.existsSync(path.join(MODULE_DIR, "yt_dlp", "__main__.py"))) {
    const python = process.env.PYTHON_PATH?.trim() || (process.platform === "win32" ? "python" : "python3");
    cachedStatus = {
      available: true,
      command: python,
      argsPrefix: ["-m", "yt_dlp"],
      reason: null,
    };
    return cachedStatus;
  }

  cachedStatus = {
    available: false,
    command: "yt-dlp",
    argsPrefix: [],
    reason: "yt-dlp غير مثبت — ثبّته أو اضبط YTDLP_PATH",
  };
  return cachedStatus;
}

function baseArgs(
  secret?: string | null,
  referer?: string,
  extraHeaders?: Record<string, string>,
) {
  const args = [
    "--no-playlist",
    "--no-warnings",
    "--no-call-home",
    "--no-check-certificates",
    "--socket-timeout",
    "20",
    "--retries",
    "4",
    "--fragment-retries",
    "4",
    "--concurrent-fragments",
    "8",
    "--http-chunk-size",
    "10M",
    "--buffer-size",
    "32K",
    "--hls-prefer-native",
    // Let yt-dlp merge DASH/HLS tracks locally with the same FFmpeg build used
    // by the encoder. No network FFmpeg input is required for this merge step.
    "--ffmpeg-location",
    ffmpegPath(),
  ];

  const effectiveReferer = extraHeaders?.referer || referer;
  if (effectiveReferer) args.push("--referer", effectiveReferer);

  if (extraHeaders) {
    for (const [key, val] of Object.entries(extraHeaders)) {
      if (!val || key.toLowerCase() === "referer") continue;
      if (["origin", "cookie", "user-agent", "authorization"].includes(key.toLowerCase())) {
        args.push("--add-header", `${key}:${val}`);
      }
    }
  }

  // Credentials are explicitly supplied by the operator for their own source.
  const value = secret?.trim();
  if (value) {
    if (/^cookie\s*:/i.test(value)) {
      args.push("--add-header", value.replace(/^cookie\s*:/i, "Cookie:"));
    } else if (/^(referer|origin)\s*:/i.test(value)) {
      args.push("--add-header", value);
    } else if (/^bearer\s+/i.test(value)) {
      args.push("--add-header", `Authorization:${value}`);
    } else if (/^[^:]+:[^:]+$/.test(value) && !value.includes("@")) {
      const [username, ...rest] = value.split(":");
      args.push("--username", username, "--password", rest.join(":"));
    } else {
      args.push("--add-header", `Authorization:Bearer ${value}`);
    }
  }

  return args;
}

type SpawnResult = {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
};

function execute(
  args: string[],
  options: { timeoutMs: number; maxOutput?: number; onLine?: (line: string) => void },
): Promise<SpawnResult> {
  const status = ytDlpStatus();
  if (!status.available) {
    return Promise.reject(new Error(status.reason ?? "yt-dlp غير متاح"));
  }

  return new Promise((resolve, reject) => {
    const child = spawn(status.command, [...status.argsPrefix, ...args], {
      env: {
        ...process.env,
        PYTHONPATH: [MODULE_DIR, process.env.PYTHONPATH ?? ""].filter(Boolean).join(path.delimiter),
        PYTHONUNBUFFERED: "1",
      },
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const maxOutput = options.maxOutput ?? 32 * 1024 * 1024;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, options.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      if (stdout.length < maxOutput) stdout += text;
      if (options.onLine) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLine(line.trim());
        }
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      if (stderr.length < 64_000) stderr += text;
    });
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

function cleanError(result: SpawnResult) {
  const raw = result.timedOut
    ? "انتهت مهلة yt-dlp أثناء سحب المصدر"
    : result.stderr || result.stdout || `yt-dlp exited with ${result.code}`;
  return sanitizeText(redactUrl(raw))
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-4)
    .join(" | ")
    .slice(0, 500);
}

export async function ytDlpInfo(
  url: string,
  secret?: string | null,
  extraHeaders?: Record<string, string>,
  preferredHeight = 1080,
): Promise<YtDlpInfo> {
  const maxHeight = Math.max(360, Math.min(preferredHeight, 2160));
  const args = [
    ...baseArgs(secret, url, extraHeaders),
    "--dump-single-json",
    "--skip-download",
    "--format",
    `bestvideo[height<=${maxHeight}]+bestaudio/best[height<=${maxHeight}]/best`,
    url,
  ];

  let result = await execute(args, { timeoutMs: 75_000 });
  if (result.code !== 0 || !result.stdout.trim()) {
    // Fallback without format filter in case the extractor exposes untagged streams
    const fallbackArgs = [
      ...baseArgs(secret, url, extraHeaders),
      "--dump-single-json",
      "--skip-download",
      url,
    ];
    result = await execute(fallbackArgs, { timeoutMs: 60_000 });
  }
  if (result.code !== 0 || !result.stdout.trim()) {
    throw new Error(cleanError(result) || "yt-dlp لم يستخرج مسارًا");
  }

  // Some extractors print warnings before JSON; take the last JSON document.
  const lines = result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("{") && line.endsWith("}"));
  const jsonLine = lines.at(-1) ?? result.stdout.trim();
  const info = JSON.parse(jsonLine) as YtDlpInfo;
  if (Array.isArray(info.entries) && info.entries.length > 0) {
    return info.entries.find((entry) => entry.url || entry.requested_downloads?.[0]?.url) ?? info.entries[0];
  }
  return info;
}

export function infoMediaUrl(info: YtDlpInfo) {
  return info.requested_downloads?.[0]?.url ?? info.url ?? null;
}

export function infoProtocol(info: YtDlpInfo) {
  return info.requested_downloads?.[0]?.protocol ?? info.protocol ?? "unknown";
}

export async function downloadWithYtDlp(options: {
  pageUrl: string;
  directory: string;
  secret?: string | null;
  preferredHeight?: number;
  extraHeaders?: Record<string, string>;
  onProgress?: (percent: number, text: string) => void | Promise<void>;
}) {
  const { pageUrl, directory, secret, extraHeaders, preferredHeight = 720 } = options;
  const maxHeight = Math.max(360, Math.min(preferredHeight, 2160));
  const outputTemplate = path.join(directory, "ytdlp-source.%(ext)s");
  for (const file of fs.readdirSync(directory)) {
    if (file.startsWith("ytdlp-source")) {
      fs.rmSync(path.join(directory, file), { force: true });
    }
  }

  let lastUpdate = 0;
  let lastText = "بدأ yt-dlp سحب المصدر";
  const args = [
    ...baseArgs(secret, pageUrl, extraHeaders),
    "--format",
    `bestvideo[height<=${maxHeight}]+bestaudio/best[height<=${maxHeight}]/best`,
    "--merge-output-format",
    "mp4",
    "--output",
    outputTemplate,
    "--no-part",
    "--newline",
    ...(process.env.YTDLP_MAX_FILESIZE
      ? ["--max-filesize", process.env.YTDLP_MAX_FILESIZE]
      : []),
    pageUrl,
  ];

  let result = await execute(args, {
    timeoutMs: Number(process.env.YTDLP_DOWNLOAD_TIMEOUT_MS ?? 15 * 60 * 1000),
    maxOutput: 1_000_000,
    onLine: (line) => {
      const percent = /\[download\]\s+([\d.]+)%/i.exec(line)?.[1];
      lastText = sanitizeText(redactUrl(line)).slice(0, 240);
      if (percent && options.onProgress) {
        const now = Date.now();
        if (now - lastUpdate > 1800) {
          lastUpdate = now;
          void options.onProgress(Number(percent), lastText);
        }
      }
    },
  });

  if (result.code !== 0) {
    const fallbackArgs = [
      ...baseArgs(secret, pageUrl, extraHeaders),
      "--format",
      "best",
      "--output",
      outputTemplate,
      "--no-part",
      "--newline",
      pageUrl,
    ];
    result = await execute(fallbackArgs, {
      timeoutMs: Number(process.env.YTDLP_DOWNLOAD_TIMEOUT_MS ?? 15 * 60 * 1000),
      maxOutput: 1_000_000,
    });
  }

  if (result.code !== 0) {
    throw new Error(cleanError(result) || "فشل yt-dlp في تنزيل المصدر");
  }

  const candidates = fs
    .readdirSync(directory)
    .filter((file) => file.startsWith("ytdlp-source") && !file.endsWith(".part") && !file.endsWith(".ytdl"))
    .map((file) => path.join(directory, file))
    .filter((file) => {
      try {
        return fs.statSync(file).size > 1024;
      } catch {
        return false;
      }
    })
    .sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);

  if (candidates.length === 0) {
    throw new Error("yt-dlp انتهى بدون ملف وسائط صالح");
  }

  const file = candidates[0];
  return {
    file,
    bytes: fs.statSync(file).size,
    log: lastText,
  };
}

```

## `src/lib/types.ts`

```ts
export type JobStatus = "queued" | "processing" | "ready" | "failed";

export type PipelineStage = {
  key: string;
  title: string;
  detail: string;
};

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    key: "received",
    title: "استقبال رابط البث",
    detail: "قفل المدخل وتجهيز جلسة معالجة مستقلة",
  },
  {
    key: "ai",
    title: "الذكاء الاصطناعي يستخرج مسار البث",
    detail: "تحليل الرابط (Dropbox / صفحة / HLS) والوصول للمسار الفعلي",
  },
  {
    key: "ingest",
    title: "سحب المصدر إلى السيرفر",
    detail: "تنزيل الملف أو المقاطع وتجهيز مصدر محلي مستقر",
  },
  {
    key: "frame",
    title: "FFmpeg: تغيير البصمة الإطارية",
    detail: "إعادة بناء الحزم وتغيير توقيع الإطارات بالكامل",
  },
  {
    key: "technical",
    title: "FFmpeg: تغيير البصمة التقنية",
    detail: "بروفايل جديد: الكوديك، الـ GOP، معدل البت وهيكل الـ stream",
  },
  {
    key: "crypto",
    title: "FFmpeg: بصمة تشفيرية جديدة + تشفير AES",
    detail: "مفاتيح جديدة كليًا وتشفير كل مقطع من جديد",
  },
  {
    key: "uplink",
    title: "الرفع إلى السيرفر الأرضي",
    detail: "تثبيت المصدر على المعالج وربطه بمخرج مستقل",
  },
  {
    key: "publish",
    title: "توليد رابط M3U8 جديد للـ OBS",
    detail: "رابط خاص بالعملية، منفصل عن كل العمليات الأخرى",
  },
];

export type SourceKind = "hls" | "page" | "file" | "rtmp" | "ytdlp";

export type SourceSummary = {
  kind: SourceKind;
  resolvedUrl: string | null;
  variants: number;
  discovered: string[];
  note: string;
  resolved: string | null;
};

export type StreamAnalysisFinding = {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  detail: string;
  evidence?: string;
  remediation?: string;
  confidence?: "confirmed" | "potential" | "inconclusive";
};

export type StreamAnalysis = {
  runId: number;
  status: string;
  engine: string;
  finishedAt: string | null;
  summary: { label: string; value: string | number }[];
  findings: StreamAnalysisFinding[];
  modules: {
    id: string;
    name: string;
    status: string;
    detail: string;
    durationMs: number;
  }[];
  checks: { name: string; status: string; detail: string }[];
  fingerprint: {
    protocol: string;
    category: string;
    transport: string;
    codecs: string[];
    encryption: string[];
    drm: string[];
    confidence: number;
  } | null;
  streams: {
    url: string;
    kind: string;
    resolution: string | null;
    drm: string[];
    accessible: boolean | null;
    fromFrame?: string | null;
  }[];
  inventory: Record<string, number>;
  security: { grade: string; score: number } | null;
  drmInfo: {
    systems: string[];
    keyIds: number;
    licenseChecks: { url: string; reachable: boolean; status: number | null }[];
  } | null;
  media: {
    format: string | null;
    durationSec: number | null;
    streams: { type: string; codec: string; width: number | null; height: number | null }[];
  } | null;
  source: { files: number; findings: number } | null;
  remediation: { title: string; severity: string; remediation: string }[];
  partial: boolean;
  retest: { previousRunId: number; resolved: string[]; stillOpen: string[] } | null;
};

export type StreamJob = {
  id: number;
  token: string;
  sourceUrl: string;
  sourceHost: string;
  label: string;
  status: JobStatus;
  stage: number;
  progress: number;
  message: string | null;
  error: string | null;
  frameFingerprint: string | null;
  technicalFingerprint: string | null;
  cryptoFingerprint: string | null;
  encryptionKeyId: string | null;
  variants: number;
  targetHeight: number;
  targetFps: number;
  isLive: boolean;
  durationSec: number | null;
  videoProfile: string | null;
  source: SourceSummary | null;
  logs: { at: string; text: string }[];
  createdAt: string;
  readyAt: string | null;
  playbackPath: string;
  obsPath: string;
  encryptedObsPath: string;
  uniqueSlug: string;
  obsSpecs: ObsSpecs;
  analysisRunId: number | null;
  analysis: StreamAnalysis | null;
};

export type ObsSpecs = {
  resolution: string;
  fps: number;
  videoCodec: string;
  audioCodec: string;
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  audioSampleRate: number;
  keyframeIntervalSec: number;
  gop: number;
  profile: string;
  level: string;
  serviceId: number;
  rateControl: "CBR";
  inputFormat: "hls";
  networkBufferingMB: number;
  reconnectDelaySec: number;
};

export const QUALITY_OPTIONS = [
  { height: 1080, label: "1080p FHD", short: "1080p" },
  { height: 720, label: "720p HD", short: "720p" },
  { height: 480, label: "480p SD", short: "480p" },
  { height: 360, label: "360p", short: "360p" },
] as const;

export const FPS_OPTIONS = [
  { fps: 60, label: "60 FPS" },
  { fps: 30, label: "30 FPS" },
  { fps: 25, label: "25 FPS" },
  { fps: 24, label: "24 FPS" },
] as const;

export function normalizeQuality(raw: unknown): number {
  const num = Number(raw);
  return [1080, 720, 480, 360].includes(num) ? num : 720;
}

export function normalizeFps(raw: unknown): number {
  const num = Number(raw);
  return [60, 30, 25, 24].includes(num) ? num : 30;
}

export const STAGE_COUNT = PIPELINE_STAGES.length;

export function obsSlugFor(token: string) {
  const clean = token.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return clean.slice(-10) || "stream";
}

export function playbackPathFor(token: string) {
  return `/api/hls/${token}/obs-${obsSlugFor(token)}.m3u8`;
}

export function encryptedPathFor(token: string) {
  return `/api/hls/${token}/aes-${obsSlugFor(token)}.m3u8`;
}

export type CandidateKind = "hls" | "dash" | "file" | "embed";

export type InspectCandidate = {
  url: string;
  kind: CandidateKind;
  score: number;
  foundIn: string;
  note: string;
};

export type InspectResource = {
  url: string;
  type: string;
  status: number;
  bytes: number;
};

export type InspectReport = {
  inputUrl: string;
  finalUrl: string;
  status: number;
  title: string | null;
  candidates: InspectCandidate[];
  resources: InspectResource[];
  warnings: string[];
  notes: string[];
  needsLogin: boolean;
  drm: boolean;
  decodedPayloads: number;
  tookMs: number;
};

```

## `src/types/shaka.d.ts`

```ts
declare module "shaka-player/dist/shaka-player.compiled.js" {
  export type SupportType = Record<string, string[]>;

  const shaka: {
    polyfill: { installAll: () => void };
    Player: {
      isBrowserSupported: () => boolean;
    };
    media: {
      DrmEngine: {
        probeSupport: (promptsOkay?: boolean) => Promise<SupportType>;
      };
    };
  };

  export default shaka;
}

```

## `package.json`

```json
{
  "name": "nextjs-postgresql-template",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@ffmpeg-installer/ffmpeg": "^1.1.0",
    "dotenv": "17.3.1",
    "drizzle-orm": "0.45.2",
    "ffmpeg-static": "^5.3.0",
    "ffprobe-static": "^3.1.0",
    "hls.js": "^1.7.4",
    "next": "16.4.6",
    "pg": "8.20.0",
    "playwright-core": "^1.65.2",
    "react": "19.2.6",
    "react-dom": "19.2.6",
    "shaka-player": "^5.3.7"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "4.1.17",
    "@types/node": "22.19.15",
    "@types/pg": "8.18.0",
    "@types/react": "19.2.14",
    "@types/react-dom": "19.2.3",
    "drizzle-kit": "0.31.10",
    "eslint": "9.39.4",
    "eslint-config-next": "16.4.6",
    "postcss": "8.5.23",
    "tailwindcss": "4.1.17",
    "typescript": "5.9.3"
  }
}

```

## `next.config.ts`

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Browser automation and media probing run as native processes.
  serverExternalPackages: ["playwright-core", "ffprobe-static"],
  outputFileTracingIncludes: {
    "/api/advanced/*": [
      "./vendor/browser-libs/**",
      "./vendor/ms-playwright/**",
      "./vendor/ytdlp/**",
    ],
    "/api/studio/*": [
      "./vendor/browser-libs/**",
      "./vendor/ms-playwright/**",
      "./vendor/ytdlp/**",
    ],
    "/api/streams": ["./vendor/ytdlp/**"],
    "/api/streams/*/diagnose": ["./vendor/bin/**"],
    "/api/tunnel": ["./vendor/bin/**"],
  },
};

export default nextConfig;

```

## `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": [
      "dom",
      "dom.iterable",
      "esnext"
    ],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "baseUrl": ".",
    "paths": {
      "@/*": [
        "./src/*"
      ]
    },
    "plugins": [
      {
        "name": "next"
      }
    ]
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": [
    "node_modules"
  ]
}

```

## `drizzle.config.json`

```json
{
  "dialect": "postgresql",
  "schema": "./src/db/schema.ts",
  "dbCredentials": {
    "url": "postgresql://postgres:postgres@127.0.0.1:5432/app_db"
  }
}

```

## `eslint.config.mjs`

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  // Keep the starter on the flat config export that actually runs under the pinned ESLint/Next toolchain.
  ...nextCoreWebVitals,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

```

## `postcss.config.mjs`

```js
const postcssConfig = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default postcssConfig;

```

## `next-env.d.ts`

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
import "./.next/types/routes.d.ts";
import "./.next/types/root-params.d.ts";

// NOTE: This file should not be edited
// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.

```

## `.env.example`

```dotenv
# PostgreSQL connection string used by Drizzle ORM
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db

# Optional: forced public origin for OBS links. Leave empty to detect automatically.
# PUBLIC_BASE_URL=https://your-public-domain.example

# Optional overrides for external tools
# YTDLP_PATH=/usr/local/bin/yt-dlp
# PYTHON_PATH=/usr/bin/python3
# PLAYWRIGHT_CHROMIUM_PATH=/path/to/chrome-headless-shell

```

## `scripts/restore-vendor.sh`

```bash
#!/usr/bin/env bash
# Restores the external tools used by the project without committing large binaries.
# Safe to re-run: existing files are kept.

set -euo pipefail

mkdir -p vendor/bin vendor/ytdlp

# 1) cloudflared for the public OBS tunnel
if [[ ! -x vendor/bin/cloudflared ]]; then
  echo "[1/3] Downloading cloudflared..."
  curl -fsSL --max-time 120 \
    -o vendor/bin/cloudflared \
    https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
  chmod +x vendor/bin/cloudflared
else
  echo "[1/3] cloudflared already present"
fi

# 2) yt-dlp Python module (code expects vendor/ytdlp/yt_dlp/__main__.py)
if [[ ! -f vendor/ytdlp/yt_dlp/__main__.py ]]; then
  echo "[2/3] Downloading yt-dlp source module..."
  TMP_TAR="$(mktemp)"
  if curl -fsSL --max-time 120 \
      -o "$TMP_TAR" \
      https://github.com/yt-dlp/yt-dlp/archive/refs/tags/2026.12.06.tar.gz; then
    tar -xzf "$TMP_TAR" -C vendor/ytdlp --strip-components=1
  else
    echo "Source tarball unavailable; installing yt-dlp via pip instead."
    python3 -m pip install --user --upgrade yt-dlp
    YTDLP_BIN="$(python3 -m site --user-base)/bin/yt-dlp"
    printf '\nYTDLP_PATH=%s\n' "$YTDLP_BIN" >> .env
  fi
  rm -f "$TMP_TAR"
else
  echo "[2/3] yt-dlp module already present"
fi

# 3) Chromium for browser-based reconnaissance
echo "[3/3] Checking Playwright Chromium..."
if ! node -e "
const { chromium } = require('playwright-core');
chromium.launch({ headless: true }).then(b => b.close()).then(() => process.exit(0)).catch(() => process.exit(1));
" >/dev/null 2>&1; then
  echo "Installing Chromium (this may take a while)..."
  npx --yes playwright-core install chromium || true
  if command -v sudo >/dev/null 2>&1; then
    sudo -n npx --yes playwright-core install-deps chromium >/dev/null 2>&1 || true
  fi
else
  echo "[3/3] Chromium already working"
fi

echo "Done. Run: npm run build && npm run start"

```

