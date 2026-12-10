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
