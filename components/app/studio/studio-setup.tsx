"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Bell, CameraRotate, CaretDown, ChatText, Check, Eye, EyeSlash, Lock, Microphone, MicrophoneSlash, Monitor, PencilSimple, SignalStream, VideoCamera, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Switch as SwitchPrimitive } from "radix-ui";
import { CategoryChooser } from "@/components/app/category-chooser";
import { CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";

/**
 * The Studio before going live, on a computer (Figma 09, 02): the session header with Change source, Stream info and
 * Review stream; scenes, on-screen overlays and layers on the left; the source switch under the stage; Stream info
 * (Figma 13) and Before you go live (Figma 03) as dialogs. Presentation only: the Studio's own state and its go-live
 * (POST /api/streams, the 3·2·1) are unchanged.
 */

export type StudioSource = "camera" | "screen" | "obs";

/* ── Session header ───────────────────────────────────────────────────── */

export function SetupBar({
  title,
  category,
  practice,
  saved,
  onChangeSource,
  onStreamInfo,
  review,
}: {
  title: string;
  category: string;
  practice: boolean;
  saved: boolean;
  onChangeSource: () => void;
  onStreamInfo: () => void;
  review: { counting: boolean; count: number; connecting: boolean; disabled: boolean; onClick: () => void };
}) {
  return (
    <div className="flex h-[78px] shrink-0 items-center gap-4 border-b border-line-subtle bg-canvas-subtle px-6">
      <div className="min-w-0 flex-1">
        <h1 className={cn("truncate text-xl font-semibold", title.trim() ? "text-foreground" : "text-muted-foreground")}>{title.trim() || "Untitled stream"}</h1>
        <p className="mt-1 flex items-center gap-3 text-sm font-medium text-subtle">
          <span className="truncate">
            {category} · {practice ? "Practice run" : "Public"}
          </span>
          <span aria-hidden className="h-4 w-px shrink-0 bg-line" />
          <span aria-live="polite" className={cn("flex shrink-0 items-center gap-1 text-xs text-muted-foreground transition-opacity", saved ? "opacity-100" : "opacity-0")}>
            <Check size={16} />
            Saved
          </span>
        </p>
      </div>
      <Button variant="ghost" size="sm" onClick={onChangeSource} className="font-medium">
        Change source
      </Button>
      <Button variant="secondary" size="sm" onClick={onStreamInfo} className="font-medium">
        <PencilSimple size={18} />
        Stream info
      </Button>
      <Button
        variant="live"
        onClick={review.onClick}
        disabled={!review.counting && (review.disabled || review.connecting)}
        aria-label={review.counting ? `Going live in ${review.count}, tap to cancel` : undefined}
        className="min-w-[175px] font-medium"
      >
        {review.connecting ? (
          <>
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Going live…
          </>
        ) : review.counting ? (
          <>
            <span className="font-mono tabular-nums">{review.count}</span>
            <span aria-hidden className="text-white/60">·</span>
            Cancel
          </>
        ) : (
          <>
            Review stream
            <ArrowRight size={20} />
          </>
        )}
      </Button>
    </div>
  );
}

/* ── Left column: scenes, on-screen overlays, layers ──────────────────── */

/** Figma's 40×24 switch. */
function Switch({ checked, onCheckedChange, "aria-label": label }: { checked: boolean; onCheckedChange: (v: boolean) => void; "aria-label": string }) {
  return (
    <SwitchPrimitive.Root checked={checked} onCheckedChange={onCheckedChange} aria-label={label} className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-control px-0.5 transition-colors data-[state=checked]:bg-chili">
      <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-200 data-[state=checked]:translate-x-4 motion-reduce:transition-none" />
    </SwitchPrimitive.Root>
  );
}

function Heading({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="flex h-6 items-center justify-between">
      <h2 className="text-base font-semibold text-foreground">{children}</h2>
      {trailing}
    </div>
  );
}

function SceneThumb({ tone, children }: { tone: "card" | "main" | "brb"; children?: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-9 w-16 shrink-0 items-center justify-center rounded-[6px] text-center text-[10px] leading-[12px] font-semibold",
        tone === "card" && "bg-surface-hover text-subtle",
        tone === "brb" && "bg-chili/25 text-chili-hi",
        tone === "main" && "bg-black text-white/70",
      )}
    >
      {children}
    </span>
  );
}

export function SetupColumn({
  openOnCard,
  onOpenOnCard,
  chat,
  alerts,
  layers,
}: {
  openOnCard: boolean;
  onOpenOnCard: (v: boolean) => void;
  chat: { on: boolean; set: (v: boolean) => void };
  alerts: { on: boolean; set: (v: boolean) => void };
  layers: { id: string; label: string; icon: ReactNode; visible: boolean; onToggle?: () => void }[];
}) {
  const scene = (id: "card" | "main" | "brb", label: string, thumb: ReactNode, selected: boolean, onClick?: () => void) => (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={selected}
      title={onClick ? undefined : "Switch to it from the Control Room once you're live"}
      className={cn(
        "press flex h-14 w-full items-center gap-3 rounded-[10px] px-2 text-left text-sm font-medium transition-colors",
        selected ? "bg-surface-hover text-foreground" : "text-subtle hover:bg-surface hover:text-foreground",
        !onClick && "cursor-default opacity-60 hover:bg-transparent",
      )}
    >
      <SceneThumb tone={id}>{thumb}</SceneThumb>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {selected && <Check size={20} className="shrink-0 text-foreground" />}
    </button>
  );
  const overlay = (label: string, icon: ReactNode, on: boolean, set: (v: boolean) => void, hint: string) => (
    <div className="flex h-10 items-center gap-3 rounded-[10px] px-2 text-sm font-medium text-foreground" title={hint}>
      <span className="text-subtle">{icon}</span>
      <span className="flex-1">{label}</span>
      <Switch checked={on} onCheckedChange={set} aria-label={label} />
    </div>
  );
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 pt-5 pb-4 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
      <Heading>Scenes</Heading>
      <p className="mt-1 text-xs font-medium text-muted-foreground">What viewers see first.</p>
      <div className="mt-3 flex flex-col gap-1">
        {scene("card", "Starting soon", <>Starting<br />soon</>, openOnCard, () => onOpenOnCard(true))}
        {scene("main", "Main", <VideoCamera size={14} weight="fill" />, !openOnCard, () => onOpenOnCard(false))}
        {scene("brb", "Be right back", <>Be right<br />back</>, false)}
      </div>
      <div className="mt-5 border-t border-line-subtle pt-4">
        <Heading>On-screen overlays</Heading>
        <div className="mt-2.5 flex flex-col gap-1">
          {overlay("Chat", <ChatText size={20} />, chat.on, chat.set, "The chat over your preview. Only you see it.")}
          {overlay("Alerts", <Bell size={20} />, alerts.on, alerts.set, "Gift alerts over your preview. Only you see them.")}
        </div>
        <p className="mt-2 px-2 text-xs font-medium text-muted-foreground">On your preview only.</p>
      </div>
      <div className="mt-5 border-t border-line-subtle pt-4">
        <Heading>Layers</Heading>
        <div className="mt-2.5 flex flex-col gap-1">
          {layers.map((l) => (
            <div key={l.id} className={cn("flex h-10 items-center gap-3 rounded-[10px] px-2 text-sm font-medium", l.visible ? "text-foreground" : "text-muted-foreground")}>
              <span className={l.visible ? "text-chili-hi" : "text-muted-foreground"}>{l.icon}</span>
              <span className="flex-1">{l.label}</span>
              {l.onToggle ? (
                <button type="button" onClick={l.onToggle} aria-label={l.visible ? `Hide ${l.label}` : `Show ${l.label}`} aria-pressed={l.visible} className="press flex size-8 items-center justify-center rounded-full text-subtle hover:bg-surface-hover hover:text-foreground">
                  {l.visible ? <Eye size={20} /> : <EyeSlash size={20} />}
                </button>
              ) : (
                <Lock size={18} className="mr-1.5 text-muted-foreground" aria-label="Fixed" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── The source switch under the stage ────────────────────────────────── */

const SOURCES: { id: StudioSource; label: string; icon: ReactNode }[] = [
  { id: "camera", label: "Camera", icon: <VideoCamera size={20} /> },
  { id: "screen", label: "Screen", icon: <Monitor size={20} /> },
  { id: "obs", label: "Encoder", icon: <SignalStream size={20} /> },
];

export function SourceSwitch({ value, onChange }: { value: StudioSource; onChange: (s: StudioSource) => void }) {
  return (
    <div role="radiogroup" aria-label="Source" className="flex h-10 items-center gap-1 rounded-full bg-canvas-subtle p-1">
      {SOURCES.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={value === s.id}
          onClick={() => onChange(s.id)}
          className={cn("press flex h-8 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors", value === s.id ? "bg-surface-hover text-foreground" : "text-subtle hover:text-foreground")}
        >
          {s.icon}
          {s.label}
        </button>
      ))}
    </div>
  );
}

/* ── Dialog frame ─────────────────────────────────────────────────────── */

function Dialog({ open, onClose, title, width, children }: { open: boolean; onClose: () => void; title: string; width: string; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={id} className={cn("max-h-[calc(100dvh-2rem)] w-full animate-rise overflow-y-auto rounded-[16px] bg-surface p-6 text-foreground shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]", width)}>
        <div className="flex items-center justify-between gap-3">
          <h2 id={id} className="text-xl font-semibold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="press flex size-8 items-center justify-center rounded-full text-subtle hover:bg-surface-hover hover:text-foreground">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const INPUT = "mt-2 h-11 w-full rounded-2xl border border-line-control bg-surface px-[13px] text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40";

/* ── Stream info (Figma 13) ───────────────────────────────────────────── */

export function StreamInfoDialog({
  open,
  onClose,
  title,
  onTitle,
  category,
  onCategory,
  tags,
  onTags,
  practice,
  onPractice,
  saved,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  onTitle: (v: string) => void;
  category: string;
  onCategory: (v: string) => void;
  tags: string;
  onTags: (v: string) => void;
  practice: boolean;
  onPractice: (v: boolean) => void;
  saved: boolean;
}) {
  const ids = { title: useId(), category: useId(), tags: useId(), list: useId(), vis: useId() };
  return (
    <Dialog open={open} onClose={onClose} title="Edit stream info" width="max-w-[466px]">
      <div className="mt-7 flex flex-col gap-[18px]">
        <div>
          <label htmlFor={ids.title} className="text-sm font-medium text-subtle">
            Stream title
          </label>
          <input id={ids.title} value={title} onChange={(e) => onTitle(e.target.value)} maxLength={100} placeholder="What's the stream about?" className={INPUT} />
        </div>
        <div>
          <label htmlFor={ids.category} className="text-sm font-medium text-subtle">
            Category
          </label>
          <input id={ids.category} value={category} onChange={(e) => onCategory(e.target.value)} maxLength={48} list={ids.list} placeholder="Just Chatting" className={INPUT} />
          <datalist id={ids.list}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor={ids.tags} className="text-sm font-medium text-subtle">
            Tags
          </label>
          <input id={ids.tags} value={tags} onChange={(e) => onTags(e.target.value)} placeholder="football, replay" className={INPUT} />
        </div>
        <div>
          <label htmlFor={ids.vis} className="text-sm font-medium text-subtle">
            Visibility
          </label>
          <div className="relative mt-2">
            <select id={ids.vis} value={practice ? "practice" : "public"} onChange={(e) => onPractice(e.target.value === "practice")} className="h-10 w-full appearance-none rounded-[9px] border border-line-control bg-surface pr-10 pl-[14px] text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
              <option value="public">Public</option>
              <option value="practice">Practice run (private)</option>
            </select>
            <CaretDown size={20} className="pointer-events-none absolute top-1/2 right-[14px] -translate-y-1/2 text-subtle" />
          </div>
        </div>
        <p className="text-xs leading-[17px] font-medium text-muted-foreground">
          {practice ? "A practice run is private: nobody's told, nothing's listed, and chat and gifts are simulated." : "Viewers see the title, category and tags once you go live."}
        </p>
      </div>
      <div className="mt-8 flex items-center justify-between">
        <span aria-live="polite" className={cn("text-xs font-medium text-muted-foreground transition-opacity", saved ? "opacity-100" : "opacity-0")}>
          Saved
        </span>
        <Button variant="secondary" onClick={onClose} className="font-medium">
          Done
        </Button>
      </div>
    </Dialog>
  );
}

/* ── Before you go live (Figma 03) ────────────────────────────────────── */

export function PreflightDialog({
  open,
  onClose,
  snapshot,
  portrait,
  title,
  meta,
  mic,
  note,
  blocker,
  onGoLive,
}: {
  open: boolean;
  onClose: () => void;
  /** A still of the preview, taken as the dialog opens. */
  snapshot: string | null;
  portrait: boolean;
  title: string;
  meta: string;
  mic: string;
  note: string;
  blocker: { why: string; fix?: string; onFix?: () => void } | null;
  onGoLive: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Before you go live" width="max-w-[1056px]">
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,632px)_minmax(0,1fr)]">
        <div>
          <p className="relative inline-flex h-8 items-center gap-2 text-sm font-medium text-chili-hi">
            <Lock size={20} />
            Private preview
            <span aria-hidden className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-chili" />
          </p>
          <div className={cn("mt-px flex items-center justify-center overflow-hidden bg-black", portrait ? "aspect-video" : "aspect-video")}>
            {snapshot ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local still of the host's own preview
              <img src={snapshot} alt="Your preview" className="size-full object-contain" />
            ) : (
              <span className="text-sm text-white/60">Your preview shows here.</span>
            )}
          </div>
        </div>
        <div className="md:pt-11">
          <p className={cn("text-xl font-semibold", title.trim() ? "text-foreground" : "text-muted-foreground")}>{title.trim() || "Untitled stream"}</p>
          <p className="mt-5 text-base font-medium text-foreground">{meta}</p>
          <p className="mt-5 text-sm text-subtle">{mic}</p>
          <p className="mt-8 text-sm text-subtle">{note}</p>
          {blocker && (
            <div className="mt-6 rounded-[10px] bg-chili/12 px-4 py-3 text-sm text-chili-hi">
              {blocker.why}
              {blocker.fix && blocker.onFix && (
                <button type="button" onClick={blocker.onFix} className="ml-1 font-semibold underline underline-offset-2">
                  {blocker.fix}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="mt-10 flex items-center justify-between">
        <Button variant="outline" onClick={onClose} className="font-medium">
          Back to Studio
        </Button>
        <Button variant="live" onClick={onGoLive} disabled={Boolean(blocker)} className="font-medium">
          Go live
        </Button>
      </div>
    </Dialog>
  );
}

/* ── Phones: the camera broadcast (Figma 11, IRL) ─────────────────────── */

/** The title and category over the camera before going live (Figma IRL 01): the title types in place, the category opens the chooser. */
export function PhoneDetailsCard({ title, onTitle, category, onCategory }: { title: string; onTitle: (v: string) => void; category: string; onCategory: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const id = useId();
  return (
    <div className="rounded-[10px] bg-surface/92 px-3.5 py-3 text-foreground backdrop-blur-sm">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Stream title
      </label>
      <input
        id={id}
        value={title}
        onChange={(e) => onTitle(e.target.value)}
        maxLength={100}
        placeholder="Name your stream"
        enterKeyHint="done"
        className="mt-1 block w-full bg-transparent text-xl font-semibold text-foreground outline-none placeholder:text-muted-foreground"
      />
      <div className="mt-3 border-t border-line-subtle pt-2">
        <button ref={anchor} type="button" onClick={() => setOpen(true)} className="press flex h-9 w-full items-center justify-between text-sm">
          <span className="font-medium text-muted-foreground">Category</span>
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            {category}
            <CaretDown size={18} className="text-subtle" />
          </span>
        </button>
      </div>
      <CategoryChooser open={open} onOpenChange={setOpen} value={category} onChange={onCategory} anchor={anchor} recent label="Category" />
    </div>
  );
}

/** The bottom row of the phone broadcast: Flip and Mute as pills, then the one big action (Go live or End stream). */
export function PhoneActionRow({ flip, micOn, onMic, children, panel = false }: { flip?: () => void; micOn: boolean; onMic?: () => void; children: ReactNode; /** On the room's drawer rather than over the picture. */ panel?: boolean }) {
  const quiet = panel ? "bg-control text-foreground hover:bg-control-hover" : "bg-black/55 text-white backdrop-blur-sm hover:bg-black/65";
  return (
    <div className="flex items-center gap-2">
      {flip && (
        <button type="button" onClick={flip} className={cn("press flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-base font-medium", quiet)}>
          <CameraRotate size={20} />
          Flip
        </button>
      )}
      {onMic && (
        <button type="button" onClick={onMic} aria-pressed={!micOn} className={cn("press flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-base font-medium", micOn ? quiet : "bg-chili/25 text-chili-hi")}>
          {micOn ? <Microphone size={20} weight="fill" /> : <MicrophoneSlash size={20} weight="fill" />}
          {micOn ? "Mute" : "Unmute"}
        </button>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** The top corners of the phone broadcast: what it is on the left, the connection on the right. */
export function PhoneStatus({ connected, children }: { connected: "good" | "waiting" | "reconnecting"; children?: ReactNode }) {
  return (
    <span className={cn("flex h-7 items-center gap-1.5 rounded-full bg-black/45 px-2.5 text-[13px] font-medium backdrop-blur-sm", connected === "good" ? "text-white" : "text-ember-hi")}>
      {connected === "good" ? <Check size={16} className="text-tone-green-ink" /> : <span className="size-1.5 animate-pulse rounded-full bg-ember" />}
      {children ?? (connected === "good" ? "Connected" : connected === "waiting" ? "Waiting for camera" : "Reconnecting")}
    </span>
  );
}
