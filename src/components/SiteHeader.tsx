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
