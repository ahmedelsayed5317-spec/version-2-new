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
