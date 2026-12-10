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
