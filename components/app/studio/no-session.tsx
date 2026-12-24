"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SignalStream } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * The Control Room with nothing on air (Figma 10, 25): it says so and points back to the Studio. Shown over the
 * Studio's setup when it's opened as /studio?view=control before going live.
 */
export function NoSessionNotice() {
  return (
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}

function Notice() {
  const view = useSearchParams().get("view");
  if (view !== "control") return null;
  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-canvas text-foreground">
      <div className="mx-auto max-w-[912px] px-6 pt-[115px]">
        <p className="flex items-center gap-2 text-sm font-medium text-chili-hi">
          <SignalStream size={20} />
          Control Room
        </p>
        <h1 className="mt-6 text-[32px] leading-[42px] font-semibold">No active session</h1>
        <p className="mt-4 text-base text-subtle">Open Studio to check your source and preview a scene before you go live.</p>
        <Button asChild variant="live" className="mt-8 font-medium">
          <Link href="/studio">Open Studio</Link>
        </Button>
      </div>
    </div>
  );
}
