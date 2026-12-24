"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SwitchField } from "@/components/ui/selection-controls";
import { PageTitle, SavedMark, SectionHeading } from "@/components/app/creator/creator-ui";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

/**
 * Community (Figma 10, 18): the channel rules everyone in the room meets, then the room's own switches, saved the
 * way Settings → Chat saves them (PATCH /api/user/me { settings }). The full moderation tools stay in Settings.
 */
const RULES = [
  { title: "Make room for everyone", body: "No harassment, hate speech or attacks on another person." },
  { title: "Keep private information private", body: "Never share addresses, contact details or other personal information." },
  { title: "Keep the conversation useful", body: "No spam, impersonation, scams or unsolicited promotion." },
  { title: "Respect the stream", body: "Follow the host's topic and the moderators' guidance. Report concerns rather than escalating them in chat." },
];

export default function CreatorCommunityPage() {
  const { user, refreshUser } = useAuth();
  const [values, setValues] = useState(() => ({
    slowMode: user?.settings.slowMode ?? false,
    subscriberOnly: user?.settings.subscriberOnly ?? false,
  }));
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = async (k: keyof typeof values, v: boolean) => {
    setValues((s) => ({ ...s, [k]: v }));
    setError(null);
    try {
      await apiFetch("/api/user/me", { method: "PATCH", body: JSON.stringify({ settings: { [k]: v } }) });
      void refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch (e) {
      setValues((s) => ({ ...s, [k]: !v }));
      setError(e instanceof Error ? e.message : "Couldn't save that");
    }
  };

  return (
    <div>
      <PageTitle
        title="Community"
        action={
          <Button asChild variant="live" className="font-medium">
            <Link href="/studio">
              Open Studio
              <ArrowRight size={20} />
            </Link>
          </Button>
        }
      />
      <div className="mt-8 flex items-center justify-between gap-4">
        <SectionHeading>Channel rules</SectionHeading>
        <Button asChild variant="secondary" size="sm" className="font-medium">
          <Link href="/settings#chat">
            <ArrowUpRight size={16} />
            Moderation settings
          </Link>
        </Button>
      </div>
      <ol className="mt-4">
        {RULES.map((r, i) => (
          <li key={r.title} className="flex gap-6 py-[15px]">
            <span className="w-5 shrink-0 font-mono text-xs font-semibold text-chili-hi tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{r.title}</p>
              <p className="mt-1.5 text-xs font-medium text-muted-foreground">{r.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex items-center justify-between gap-4 border-t border-line-subtle pt-7">
        <SectionHeading>Your room</SectionHeading>
        <SavedMark show={saved} />
      </div>
      <div className="mt-3 divide-y divide-line-subtle">
        <div className="py-3">
          <SwitchField label="Slow mode" description="Thirty seconds between messages. You and your moderators are exempt." checked={values.slowMode} onCheckedChange={(v) => void set("slowMode", v)} />
        </div>
        <div className="py-3">
          <SwitchField label="Followers-only chat" description="Only your allies can send messages." checked={values.subscriberOnly} onCheckedChange={(v) => void set("subscriberOnly", v)} />
        </div>
      </div>
      {error && <p className="mt-3 text-xs font-medium text-chili-hi">{error}</p>}
    </div>
  );
}
