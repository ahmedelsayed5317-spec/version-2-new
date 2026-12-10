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
