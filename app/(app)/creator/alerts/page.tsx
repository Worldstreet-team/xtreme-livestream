"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field, PageTitle, SavedMark } from "@/components/app/creator/creator-ui";
import { readTestAlert, saveTestAlert, TEST_ALERT_DEFAULT, TEST_ALERT_MAX } from "@/lib/test-alert";
import { cn } from "@/lib/utils";

/**
 * Alerts (Figma 10, 19): the private test alert. Write the message, play it here; the Control Room's Quick actions
 * play the same one over your own preview. Only you see it.
 */
export default function CreatorAlertsPage() {
  const [message, setMessage] = useState(TEST_ALERT_DEFAULT);
  const [saved, setSaved] = useState(false);
  const [playing, setPlaying] = useState(0);
  const loaded = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setMessage(readTestAlert());
      loaded.current = true;
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Saves as you type, a moment after you stop.
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      saveTestAlert(message.trim() ? message : TEST_ALERT_DEFAULT);
      setSaved(true);
    }, 500);
    const off = setTimeout(() => setSaved(false), 2300);
    return () => {
      clearTimeout(t);
      clearTimeout(off);
    };
  }, [message]);

  const shown = message.trim() || TEST_ALERT_DEFAULT;
  return (
    <div>
      <PageTitle title="Alerts" action={<SavedMark show={saved} />} />
      <h2 className="mt-8 text-base font-semibold text-foreground">Private test alert</h2>
      <p className="mt-2 text-xs font-medium text-muted-foreground">Test the message from Quick actions. Only you can see it.</p>
      <div className="relative mt-5 flex h-[78px] items-center justify-center overflow-hidden rounded-[10px] bg-surface">
        <p key={playing} className={cn("flex items-center gap-2 px-4 text-center text-sm font-semibold text-chili-hi", playing > 0 && "animate-alert-pop")}>
          <Bell size={16} weight="fill" className="shrink-0" />
          <span className="truncate">{shown}</span>
        </p>
      </div>
      <div className="mt-4">
        <Field label="Private test message" value={message} onChange={(v) => setMessage(v.slice(0, TEST_ALERT_MAX))} maxLength={TEST_ALERT_MAX} />
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {message.length} / {TEST_ALERT_MAX}
        </span>
        <Button variant="live" size="sm" className="font-medium" onClick={() => setPlaying((n) => n + 1)}>
          <Bell size={16} />
          Test alert
        </Button>
      </div>
    </div>
  );
}
