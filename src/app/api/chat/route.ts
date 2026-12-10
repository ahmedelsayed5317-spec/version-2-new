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
