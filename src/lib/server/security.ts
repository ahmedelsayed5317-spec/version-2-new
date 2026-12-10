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
