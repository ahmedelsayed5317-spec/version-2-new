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
