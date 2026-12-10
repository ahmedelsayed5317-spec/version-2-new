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
