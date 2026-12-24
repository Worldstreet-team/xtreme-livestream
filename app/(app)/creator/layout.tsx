"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CREATOR_TOOLS } from "@/components/app/creator/creator-nav";
import { cn } from "@/lib/utils";

/**
 * The creator tools (Figma 10): a 240px column of the tools beside the page, the page a 912px column centred in
 * what's left. Phones reach the tools from the bar's More, so the column is desktop only.
 */
export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-[calc(100dvh-4rem-1px)] bg-canvas">
      <aside className="hidden w-60 shrink-0 bg-canvas-subtle md:block">
        <div className="sticky top-[calc(4rem+1px)] px-4 pt-6">
          <p className="px-3 pb-[19px] text-base font-semibold text-foreground">Creator tools</p>
          <nav aria-label="Creator tools" className="flex flex-col gap-1">
            {CREATOR_TOOLS.map((t) => {
              const active = pathname === t.href;
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "press flex h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors",
                    active ? "bg-surface-hover text-foreground" : "text-subtle hover:bg-surface-hover/60 hover:text-foreground"
                  )}
                >
                  <Icon size={20} weight={active ? "fill" : "regular"} />
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 flex-1 px-4 pt-6 pb-16 md:px-8 md:pt-8">
        <div className="mx-auto w-full max-w-[912px]">{children}</div>
      </div>
    </div>
  );
}
