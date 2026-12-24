"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CaretDown,
  ChatText,
  Check,
  ClockCounterClockwise,
  Lock,
  Eye,
  Flag,
  Gift,
  SquaresFour,
  HandWaving,
  Lightning,
  Microphone,
  MicrophoneSlash,
  MonitorArrowUp,
  Pause,
  PencilSimple,
  Play,
  Pulse,
  SignalStream,
  Faders,
  Users,
  VideoCamera,
  VideoCameraSlash,
  X,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tip";
import type { HealthSample, HealthVerdict } from "@/lib/stream-health";
import { cn } from "@/lib/utils";

/**
 * The Control Room (Figma 09, 05–08): the Studio's live screen on a computer. The session bar (LIVE, the clock, the
 * stream's name, End), the stage with what's on air and the capture controls, stream health, the live chat, quick
 * actions and live activity — in a workspace the host can rearrange (Edit workspace), kept on this device.
 *
 * Everything here is presentation over the Studio's own state and calls: going live, ending, scenes and chat work
 * exactly as before. Markers, the test alert and the workspace are the host's alone and never leave the browser.
 */

/* ── Time ─────────────────────────────────────────────────────────────── */

/** hh:mm:ss since a start, as Figma prints the on-air clock. */
export function onAirClock(since: Date | null, now = Date.now()) {
  const s = since ? Math.max(0, Math.floor((now - since.getTime()) / 1000)) : 0;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/* ── Session bar ──────────────────────────────────────────────────────── */

export function SessionBar({
  practice,
  recording,
  clock,
  title,
  category,
  viewers,
  reconnecting,
  onEdit,
  onViewers,
  onEditWorkspace,
  editingWorkspace,
  onEnd,
}: {
  practice: boolean;
  recording: boolean;
  clock: string;
  title: string;
  category: string;
  viewers: number;
  reconnecting: boolean;
  onEdit: () => void;
  onViewers: () => void;
  onEditWorkspace: () => void;
  editingWorkspace: boolean;
  onEnd: () => void;
}) {
  return (
    <div className="flex h-[73px] shrink-0 items-center gap-3 border-b border-line-subtle bg-canvas-subtle px-6">
      {practice ? (
        <span className="flex h-8 items-center rounded-full bg-ember px-3.5 text-xs font-bold tracking-[0.06em] text-on-ember" title="A practice run: nobody can find or join this room">
          PRACTICE
        </span>
      ) : reconnecting ? (
        // Figma 07: the LIVE pill says what's happening while the signal is out.
        <span className="flex h-8 items-center rounded-full bg-ember/15 px-3.5 text-sm font-medium text-ember-hi">Reconnecting</span>
      ) : (
        <span className="flex h-8 w-16 items-center justify-center rounded-full bg-chili text-sm font-semibold text-white">LIVE</span>
      )}
      <span className="font-mono text-base font-semibold text-foreground tabular-nums">{clock}</span>
      {recording && !practice && (
        <span className="flex items-center gap-1 font-mono text-[11px] font-bold tracking-[0.06em] text-chili-hi" title="This broadcast is being recorded for a replay">
          <span className="size-1.5 rounded-full bg-chili" />
          REC
        </span>
      )}
      <div className="ml-3 flex min-w-0 items-center gap-3">
        <h1 className="truncate text-xl font-semibold text-foreground">{title.trim() || "Untitled stream"}</h1>
        <span aria-hidden className="h-4 w-px shrink-0 bg-line" />
        <span className="shrink-0 text-sm font-medium text-subtle">{category}</span>
        <Tip label="Edit stream info">
          <button type="button" onClick={onEdit} aria-label="Edit stream info" className="press flex size-8 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-surface-hover hover:text-foreground">
            <PencilSimple size={20} />
          </button>
        </Tip>
      </div>
      <span className="flex-1" />
      <button type="button" onClick={onViewers} className="press flex h-8 shrink-0 items-center gap-2 rounded-full px-2 text-xs font-medium text-muted-foreground hover:text-foreground">
        <Users size={20} />
        <span className="tabular-nums">
          {viewers.toLocaleString()} watching
        </span>
      </button>
      <Button variant="secondary" size="sm" onClick={onEditWorkspace} aria-pressed={editingWorkspace} className="hidden shrink-0 font-medium xl:inline-flex">
        <SquaresFour size={20} />
        Edit workspace
      </Button>
      <Button variant="live" onClick={onEnd} className="shrink-0 font-medium">
        End stream
      </Button>
    </div>
  );
}

/* ── Stage header and capture controls ────────────────────────────────── */

export function StageHeader({
  sceneName,
  onPreview,
  privateMode = false,
  reconnecting = false,
}: {
  sceneName: string;
  onPreview: () => void;
  /** Before going live (Figma 02): only you see it. */
  privateMode?: boolean;
  /** Figma 07: the signal is out for a moment. */
  reconnecting?: boolean;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between">
      <div className="relative flex h-full items-center gap-3">
        <span className={cn("flex items-center gap-2 text-sm font-medium", reconnecting ? "text-ember-hi" : "text-chili-hi")}>
          {privateMode ? <Lock size={20} /> : <SignalStream size={20} />}
          {privateMode ? "Private preview" : reconnecting ? "Reconnecting" : "On air"}
        </span>
        <span aria-hidden className="h-5 w-px bg-line" />
        <span className="text-base font-semibold text-foreground">{sceneName}</span>
        {/* The tally: what's under it is what viewers see. */}
        <span aria-hidden className={cn("absolute right-0 bottom-0 left-0 h-0.5 rounded-full", reconnecting ? "bg-ember" : "bg-chili")} />
      </div>
      <Button variant="ghost" size="sm" onClick={onPreview} className="font-medium">
        <Eye size={20} />
        Viewer preview
      </Button>
    </div>
  );
}

function CaptureButton({ on, onClick, label, offLabel, icon, offIcon, children }: { on: boolean; onClick: () => void; label: string; offLabel: string; icon: ReactNode; offIcon: ReactNode; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "press flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
        on ? "bg-canvas-subtle text-foreground shadow-[inset_0_0_0_1px_var(--ws-border-subtle)] hover:bg-surface-hover" : "bg-chili/15 text-chili-hi hover:bg-chili/25",
      )}
    >
      {on ? icon : offIcon}
      {on ? label : offLabel}
      {children}
    </button>
  );
}

/** An 8px level meter (Figma's mic level): a track and a fill. */
export function LevelMeter({ level, className }: { level: number; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block h-2 overflow-hidden rounded-full bg-surface-hover", className)}>
      <span className="absolute inset-y-0 left-0 rounded-full bg-tone-green-ink transition-[width] duration-100" style={{ width: `${Math.round(Math.min(1, Math.max(0, level)) * 100)}%` }} />
    </span>
  );
}

export function CaptureControls({
  encoder,
  camera,
  micOn,
  camOn,
  sharing,
  level,
  onMic,
  onCam,
  onShare,
  onDevices,
  tools,
  status,
  footer,
}: {
  /** An encoder feed: the computer's camera and mic aren't on air, so only the tools show. */
  encoder: boolean;
  /** A camera source: it can share a screen beside the camera. */
  camera: boolean;
  micOn: boolean;
  camOn: boolean;
  sharing: boolean;
  level: number;
  onMic: () => void;
  onCam: () => void;
  onShare: () => void;
  onDevices: () => void;
  /** The Studio's other live tools (audio desk, run of show, prompter, flip, share link), as small keys. */
  tools: ReactNode;
  status: string;
  /** Under the controls, right of the status line (the setup's source switch). */
  footer?: ReactNode;
}) {
  return (
    <div className="shrink-0 rounded-b-[10px] bg-surface px-2 pt-2 pb-2.5">
      <div className="flex items-center gap-2">
        {!encoder && (
          <>
            <CaptureButton on={camOn} onClick={onCam} label="Camera on" offLabel="Camera off" icon={<VideoCamera size={20} weight="fill" />} offIcon={<VideoCameraSlash size={20} weight="fill" />} />
            <CaptureButton on={micOn} onClick={onMic} label="Mic on" offLabel="Mic off" icon={<Microphone size={20} weight="fill" />} offIcon={<MicrophoneSlash size={20} weight="fill" />}>
              {micOn && <LevelMeter level={level} className="ml-1 w-10" />}
            </CaptureButton>
            {camera && (
              <>
                <span aria-hidden className="mx-1 h-6 w-px bg-line" />
                <Button variant={sharing ? "secondary" : "ghost"} onClick={onShare} className="font-medium">
                  <MonitorArrowUp size={20} />
                  {sharing ? "Stop sharing" : "Share screen"}
                </Button>
              </>
            )}
          </>
        )}
        <span className="flex min-w-0 flex-1 items-center justify-end gap-1">{tools}</span>
        {!encoder && (
          <Button variant="ghost" onClick={onDevices} className="font-medium">
            <Faders size={20} />
            Devices
          </Button>
        )}
      </div>
      {footer ? (
        <div className="mt-2 flex items-center gap-3 border-t border-line-subtle px-2 pt-2.5">
          <p className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground">{status}</p>
          {footer}
        </div>
      ) : (
        <p className="mt-2 truncate px-2 text-xs font-medium text-muted-foreground">{status}</p>
      )}
    </div>
  );
}

/** One of the small keys in the capture row. */
export function CaptureTool({ label, on = false, onClick, children }: { label: string; on?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tip label={label}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={on}
        className={cn("press flex size-10 shrink-0 items-center justify-center rounded-full transition-colors", on ? "bg-inverse text-on-inverse" : "text-subtle hover:bg-surface-hover hover:text-foreground")}
      >
        {children}
      </button>
    </Tip>
  );
}

/* ── Stream health ────────────────────────────────────────────────────── */

const LEVEL_TONE = { good: "text-tone-green-ink", fair: "text-ember-hi", poor: "text-chili-hi" } as const;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-[5px] text-sm font-medium">
      <span className="text-subtle">{label}</span>
      <span className="font-mono text-foreground tabular-nums">{value}</span>
    </div>
  );
}

function ColumnHead({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line-subtle px-4">
      <span className="text-subtle">{icon}</span>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <span className="flex-1" />
      {children}
    </div>
  );
}

export function HealthColumn({
  verdict,
  sample,
  encoder,
  inputLabel,
  connected,
  micOn,
  level,
  viewers,
  peak,
  gifts,
}: {
  verdict: HealthVerdict | null;
  sample: HealthSample | null;
  encoder: boolean;
  inputLabel: string;
  connected: boolean;
  micOn: boolean;
  level: number;
  viewers: number;
  peak: number;
  gifts: string;
}) {
  const state = !connected ? { tone: "text-ember-hi", text: "Reconnecting" } : verdict ? { tone: LEVEL_TONE[verdict.level], text: verdict.level === "good" ? "Connected" : verdict.label } : { tone: "text-tone-green-ink", text: "Connected" };
  return (
    <section aria-label="Stream health" className="flex h-full min-h-0 flex-col">
      <ColumnHead icon={<Pulse size={20} />} title="Stream health" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
        <p className={cn("mt-4 flex items-center gap-2 text-sm font-medium", state.tone)}>
          <SignalStream size={20} />
          {state.text}
        </p>
        <div className="mt-2">
          {sample ? (
            <>
              <Row label={inputLabel} value={sample.height ? `${sample.height}p` : "—"} />
              <Row label="Frame rate" value={`${Math.round(sample.fps)} fps`} />
              <Row label="Bitrate" value={sample.kbps >= 1000 ? `${(sample.kbps / 1000).toFixed(1)} Mbps` : `${Math.round(sample.kbps)} kbps`} />
              {sample.rttMs != null && <Row label="Round trip" value={`${Math.round(sample.rttMs)} ms`} />}
              <Row label="Packet loss" value={`${sample.lossPct.toFixed(1)}%`} />
            </>
          ) : (
            <p className="py-1 text-xs font-medium text-muted-foreground">{encoder ? "Readings show once your encoder is sending." : "Readings show a few seconds after you go live."}</p>
          )}
        </div>
        {verdict && verdict.level !== "good" && (
          <p className="mt-2 text-xs leading-[17px] font-medium text-muted-foreground">
            {verdict.headline}
            {verdict.fix ? ` ${verdict.fix}` : ""}
          </p>
        )}
        {!encoder && (
          <div className="mt-4 border-t border-line-subtle pt-4">
            <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Microphone size={20} className="text-subtle" />
              Audio
            </h3>
            <LevelMeter level={micOn ? level : 0} className="mt-5" />
            <p className="mt-4 text-xs font-medium text-muted-foreground">{micOn ? "Mic on" : "Mic off"}</p>
          </div>
        )}
        <div className="mt-4 border-t border-line-subtle pt-3">
          <Row label="Watching" value={viewers.toLocaleString()} />
          <Row label="Peak" value={peak.toLocaleString()} />
          <Row label="Gifts" value={gifts} />
        </div>
      </div>
    </section>
  );
}

/* ── Live chat column head ────────────────────────────────────────────── */

export interface RoomTool<T extends string> {
  id: T;
  label: string;
  icon: (p: { size?: number }) => ReactNode;
  badge?: number;
}

/**
 * Figma's "Live chat · Pause" head, and the room's other tools (guests, requests, scenes, battle, games, more) one
 * tap away under Tools, so none of them is lost.
 */
export function ChatColumnHead<T extends string>({
  tools,
  value,
  onChange,
  chatId,
  paused,
  onPause,
}: {
  tools: RoomTool<T>[];
  value: T;
  onChange: (id: T) => void;
  chatId: T;
  paused: boolean;
  onPause: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = tools.find((t) => t.id === value) ?? tools[0];
  const waiting = tools.reduce((n, t) => n + (t.id !== value ? (t.badge ?? 0) : 0), 0);

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const Icon = value === chatId ? ChatText : current.icon;
  return (
    <div className="relative flex h-14 shrink-0 items-center gap-2 border-b border-line-subtle px-4" ref={ref}>
      <span className="text-subtle">
        <Icon size={20} />
      </span>
      <h2 className="text-base font-semibold text-foreground">{value === chatId ? "Live chat" : current.label}</h2>
      <span className="flex-1" />
      {value === chatId ? (
        <Button variant="ghost" size="sm" onClick={onPause} aria-pressed={paused} className="font-medium">
          {paused ? <Play size={20} /> : <Pause size={20} />}
          {paused ? "Resume" : "Pause"}
        </Button>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => onChange(chatId)} className="font-medium">
          <ChatText size={20} />
          Chat
        </Button>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Room tools"
        className="press relative flex h-8 items-center gap-1 rounded-full px-2.5 text-[13px] font-medium text-subtle hover:bg-surface-hover hover:text-foreground"
      >
        Tools
        <CaretDown size={16} className={cn("transition-transform", open && "rotate-180")} />
        {waiting > 0 && <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-chili text-[10px] font-bold text-white tabular-nums">{waiting > 9 ? "9+" : waiting}</span>}
      </button>
      {open && (
        <div role="menu" aria-label="Room tools" className="absolute top-12 right-3 z-40 w-56 animate-rise rounded-[12px] bg-surface-elevated p-1.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              role="menuitemradio"
              aria-checked={t.id === value}
              onClick={() => {
                onChange(t.id);
                setOpen(false);
              }}
              className={cn("flex h-10 w-full items-center gap-3 rounded-[8px] px-3 text-left text-sm font-medium", t.id === value ? "bg-surface-hover text-foreground" : "text-subtle hover:bg-surface-hover hover:text-foreground")}
            >
              <t.icon size={18} />
              <span className="flex-1">{t.label}</span>
              {t.badge ? <span className="rounded-full bg-chili px-1.5 text-[11px] font-bold text-white tabular-nums">{t.badge}</span> : t.id === value ? <Check size={16} /> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Quick actions ────────────────────────────────────────────────────── */

function ActionButton({ icon, children, onClick, on = false }: { icon: ReactNode; children: ReactNode; onClick: () => void; on?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn("press flex h-10 min-w-0 items-center gap-3 rounded-[10px] px-4 text-left text-sm font-medium transition-colors", on ? "bg-chili/15 text-chili-hi hover:bg-chili/25" : "bg-surface text-foreground hover:bg-surface-hover")}
    >
      <span className={on ? undefined : "text-subtle"}>{icon}</span>
      <span className="truncate">{children}</span>
    </button>
  );
}

export function QuickActions({ brb, onEdit, onTestAlert, onMarker, onBrb }: { brb: boolean; onEdit: () => void; onTestAlert: () => void; onMarker: () => void; onBrb: () => void }) {
  return (
    <section aria-label="Quick actions" className="flex h-full min-h-0 flex-col px-4 pt-3.5 pb-4">
      <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Lightning size={20} className="text-subtle" />
        Quick actions
      </h2>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <ActionButton icon={<PencilSimple size={20} />} onClick={onEdit}>
          Edit stream info
        </ActionButton>
        <ActionButton icon={<Bell size={20} />} onClick={onTestAlert}>
          Test alert · Private
        </ActionButton>
        <ActionButton icon={<Flag size={20} />} onClick={onMarker}>
          Add marker
        </ActionButton>
        <ActionButton icon={brb ? <Play size={20} /> : <Pause size={20} />} onClick={onBrb} on={brb}>
          {brb ? "Back to Main" : "Switch to BRB"}
        </ActionButton>
      </div>
    </section>
  );
}

/* ── Live activity ────────────────────────────────────────────────────── */

export type ActivityKind = "start" | "marker" | "scene" | "gift" | "alert" | "guest" | "signal";
export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  label: string;
  /** On-air time, hh:mm:ss. */
  at: string;
}

const FILTERS: { id: "all" | ActivityKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "gift", label: "Gifts" },
  { id: "marker", label: "Markers" },
  { id: "scene", label: "Scenes" },
];

const KIND_ICON: Record<ActivityKind, (p: { size?: number; className?: string }) => ReactNode> = {
  start: SignalStream,
  marker: Flag,
  scene: SquaresFour,
  gift: Gift,
  alert: Bell,
  guest: HandWaving,
  signal: Pulse,
};

export function LiveActivity({ items }: { items: ActivityItem[] }) {
  const [filter, setFilter] = useState<"all" | ActivityKind>("all");
  const shown = useMemo(() => (filter === "all" ? items : items.filter((i) => i.kind === filter)), [items, filter]);
  return (
    <section aria-label="Live activity" className="flex h-full min-h-0 flex-col px-4 pt-3">
      <div className="flex h-8 shrink-0 items-center gap-2">
        <ClockCounterClockwise size={20} className="text-subtle" />
        <h2 className="text-base font-semibold text-foreground">Live activity</h2>
        <span className="flex-1" />
        <label className="relative">
          <span className="sr-only">Show</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-8 appearance-none rounded-[9px] bg-transparent pr-8 pl-3 text-sm font-medium text-foreground shadow-[inset_0_0_0_1px_var(--ws-border-subtle)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ring)]">
            {FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <CaretDown size={16} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-subtle" />
        </label>
      </div>
      <div className="mt-2 min-h-0 flex-1 overflow-y-auto border-t border-line-subtle scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
        {shown.length === 0 ? (
          <p className="py-3 text-xs font-medium text-muted-foreground">{filter === "all" ? "Gifts, markers and scene changes show here." : "Nothing here yet."}</p>
        ) : (
          <ul>
            {shown.map((i) => {
              const Icon = KIND_ICON[i.kind];
              return (
                <li key={i.id} className="flex h-10 items-center gap-2.5 border-b border-line-subtle last:border-b-0">
                  <Icon size={16} className="shrink-0 text-subtle" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{i.label}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{i.at}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ── The private test alert, over the host's own preview ──────────────── */

export function TestAlertBanner({ message, playKey }: { message: string; playKey: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!playKey) return;
    const on = setTimeout(() => setShown(true), 0);
    const off = setTimeout(() => setShown(false), 4200);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [playKey]);
  if (!shown) return null;
  return (
    <div key={playKey} role="status" className="pointer-events-none absolute top-4 left-1/2 z-30 flex -translate-x-1/2 animate-alert-pop flex-col items-center">
      <span className="flex items-center gap-2 rounded-full bg-black/80 px-4 py-2 text-sm font-semibold text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]">
        <Bell size={16} weight="fill" className="text-chili-hi" />
        {message}
      </span>
      <span className="mt-1.5 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white/75">Private test · only you see this</span>
    </div>
  );
}

/* ── Devices ──────────────────────────────────────────────────────────── */

export function DevicesDialog({
  open,
  onClose,
  camOn,
  micOn,
  onCam,
  onMic,
  onPick,
  level,
}: {
  open: boolean;
  onClose: () => void;
  camOn: boolean;
  micOn: boolean;
  onCam: () => void;
  onMic: () => void;
  /** Switch the capture to this device (the Studio restarts its track on it). */
  onPick: (kind: "videoinput" | "audioinput", deviceId: string) => Promise<void>;
  level: number;
}) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [picked, setPicked] = useState<{ videoinput?: string; audioinput?: string }>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let off = false;
    const load = () =>
      navigator.mediaDevices
        ?.enumerateDevices()
        .then((list) => !off && setDevices(list))
        .catch(() => !off && setDevices([]));
    void load();
    navigator.mediaDevices?.addEventListener?.("devicechange", load);
    return () => {
      off = true;
      navigator.mediaDevices?.removeEventListener?.("devicechange", load);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, onClose]);

  if (!open) return null;
  const cams = devices.filter((d) => d.kind === "videoinput");
  const mics = devices.filter((d) => d.kind === "audioinput");
  const pick = async (kind: "videoinput" | "audioinput", id: string) => {
    setPicked((p) => ({ ...p, [kind]: id }));
    setError(null);
    try {
      await onPick(kind, id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't switch to that device");
    }
  };
  const select = (kind: "videoinput" | "audioinput", list: MediaDeviceInfo[], label: string) => (
    <label className="relative block min-w-0 flex-1">
      <span className="sr-only">{label}</span>
      <select
        value={picked[kind] ?? list[0]?.deviceId ?? ""}
        onChange={(e) => void pick(kind, e.target.value)}
        disabled={list.length === 0}
        className="h-10 w-full appearance-none rounded-[9px] bg-surface-hover pr-10 pl-3.5 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50"
      >
        {list.length === 0 && <option value="">None found</option>}
        {list.map((d, i) => (
          <option key={d.deviceId || i} value={d.deviceId}>
            {d.label || `${label} ${i + 1}`}
          </option>
        ))}
      </select>
      <CaretDown size={20} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-subtle" />
    </label>
  );
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="devices-title" className="w-full max-w-[460px] animate-rise rounded-[16px] bg-surface p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between">
          <h2 id="devices-title" className="text-xl font-semibold text-foreground">
            Devices
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="press flex size-8 items-center justify-center rounded-full text-subtle hover:bg-surface-hover hover:text-foreground">
            <X size={20} />
          </button>
        </div>
        <p className="mt-6 text-sm font-medium text-subtle">Camera</p>
        <div className="mt-2 flex gap-2.5">
          {select("videoinput", cams, "Camera")}
          <Button variant="secondary" onClick={onCam} className="w-[136px] font-medium">
            {camOn ? "Turn off camera" : "Turn on camera"}
          </Button>
        </div>
        <p className="mt-5 text-sm font-medium text-subtle">Mic</p>
        <div className="mt-2 flex gap-2.5">
          {select("audioinput", mics, "Mic")}
          <Button variant="secondary" onClick={onMic} className="w-[136px] font-medium">
            {micOn ? "Mute mic" : "Unmute mic"}
          </Button>
        </div>
        <LevelMeter level={micOn ? level : 0} className="mt-5" />
        <p className="mt-3 text-xs font-medium text-muted-foreground">{micOn ? "Speak to check your microphone: the bar moves with your voice." : "Your mic is muted."}</p>
        {error && <p className="mt-3 text-xs font-medium text-chili-hi">{error}</p>}
      </div>
    </div>
  );
}

/* ── The mic's level, from the track itself ───────────────────────────── */

/** 0–1, about 15 times a second, from a mic track (a quiet analyser; nothing is recorded or sent). */
export function useMicLevel(track: () => MediaStreamTrack | null, active: boolean) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active) return;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let last = 0;
    let current: MediaStreamTrack | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    const buf = new Uint8Array(256);
    const attach = () => {
      const t = track();
      if (t === current) return;
      source?.disconnect();
      source = null;
      current = t;
      if (!t || t.readyState !== "live") return;
      try {
        ctx ??= new AudioContext();
        analyser ??= Object.assign(ctx.createAnalyser(), { fftSize: 256 });
        source = ctx.createMediaStreamSource(new MediaStream([t]));
        source.connect(analyser);
      } catch {
        source = null;
      }
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 66) return;
      last = now;
      attach();
      if (!analyser || !source) return setLevel((l) => (l === 0 ? l : 0));
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      const next = Math.min(1, (peak / 128) * 2.2);
      setLevel((l) => (Math.abs(l - next) < 0.02 ? l : l * 0.4 + next * 0.6));
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      source?.disconnect();
      void ctx?.close().catch(() => {});
    };
  }, [active, track]);
  return active ? level : 0;
}

/* ── The workspace (Figma 06): panels, widths in twelfths, order, hidden ─ */

export type WorkPanel = "preview" | "health" | "chat" | "actions" | "activity";
type TopPanel = "preview" | "health" | "chat";
type BottomPanel = "actions" | "activity";

export interface Workspace {
  top: TopPanel[];
  bottom: BottomPanel[];
  /** In twelfths. The preview and the second bottom panel fill what's left, so theirs is worked out. */
  width: { health: number; chat: number; actions: number };
  hidden: WorkPanel[];
}

export const DEFAULT_WORKSPACE: Workspace = { top: ["preview", "health", "chat"], bottom: ["actions", "activity"], width: { health: 2, chat: 3, actions: 5 }, hidden: [] };
const WORKSPACE_KEY = "xtream:studio:workspace";
export const WIDTH_LIMITS = { health: [1, 4], chat: [2, 5], actions: [2, 7] } as const;

export function readWorkspace(): Workspace {
  try {
    const raw = JSON.parse(localStorage.getItem(WORKSPACE_KEY) ?? "null") as Partial<Workspace> | null;
    if (!raw || !Array.isArray(raw.top) || !Array.isArray(raw.bottom)) return DEFAULT_WORKSPACE;
    const top = raw.top.filter((p): p is TopPanel => p === "preview" || p === "health" || p === "chat");
    const bottom = raw.bottom.filter((p): p is BottomPanel => p === "actions" || p === "activity");
    if (top.length !== 3 || bottom.length !== 2) return DEFAULT_WORKSPACE;
    const clamp = (k: keyof Workspace["width"], v: unknown) => Math.min(WIDTH_LIMITS[k][1], Math.max(WIDTH_LIMITS[k][0], typeof v === "number" ? Math.round(v) : DEFAULT_WORKSPACE.width[k]));
    const w = raw.width ?? DEFAULT_WORKSPACE.width;
    return {
      top,
      bottom,
      width: { health: clamp("health", w.health), chat: clamp("chat", w.chat), actions: clamp("actions", w.actions) },
      hidden: (raw.hidden ?? []).filter((p): p is WorkPanel => ["health", "chat", "actions", "activity"].includes(p as string)),
    };
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

export function saveWorkspace(w: Workspace) {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(w));
  } catch {
    // Kept for this visit only.
  }
}

/**
 * Where each panel sits on the Control Room's grid: 12 columns, and rows for the session bar, the editor strip, the
 * stage's header, the stage, its capture controls and the bottom panels. The stage keeps its own grid cell, so the
 * live picture is never remounted when the workspace changes.
 */
export const CONTROL_ROWS = (bottom: boolean) => `auto auto 3rem minmax(0,1fr) auto ${bottom ? "164px" : "0px"}`;

export function placeWorkspace(w: Workspace, { health: healthRoom }: { health: boolean }) {
  const hidden = new Set<WorkPanel>(w.hidden);
  if (!healthRoom) hidden.add("health");
  // The chat stands at one end, the full height, so the bottom row sits under the rest.
  const top = w.top.filter((p) => !hidden.has(p));
  const chatAt = top.indexOf("chat");
  if (chatAt > 0 && chatAt < top.length - 1) {
    top.splice(chatAt, 1);
    top.push("chat");
  }
  const widths: Record<WorkPanel, number> = { preview: 0, health: w.width.health, chat: w.width.chat, actions: w.width.actions, activity: 0 };
  widths.preview = 12 - top.filter((p) => p !== "preview").reduce((n, p) => n + widths[p], 0);
  const bottom = w.bottom.filter((p) => !hidden.has(p));
  const chatOn = top.includes("chat");
  const chatLeft = chatOn && top[0] === "chat";
  const room = 12 - (chatOn ? widths.chat : 0);
  if (bottom.length === 2) {
    widths[bottom[0]] = Math.min(widths[bottom[0]] || 6, room - 2);
    widths[bottom[1]] = room - widths[bottom[0]];
  } else if (bottom.length === 1) widths[bottom[0]] = room;

  const hasBottom = bottom.length > 0;
  const cols: Partial<Record<WorkPanel, string>> = {};
  let col = 1;
  for (const p of top) {
    cols[p] = `${col} / span ${widths[p]}`;
    col += widths[p];
  }
  col = chatLeft ? widths.chat + 1 : 1;
  for (const p of bottom) {
    cols[p] = `${col} / span ${widths[p]}`;
    col += widths[p];
  }
  const at = (p: WorkPanel, row: string): CSSProperties | undefined => (cols[p] ? { gridColumn: cols[p], gridRow: row } : undefined);
  const style = {
    previewHead: at("preview", "3"),
    stage: at("preview", "4"),
    capture: at("preview", hasBottom ? "5" : "5 / span 2"),
    health: at("health", hasBottom ? "3 / span 3" : "3 / span 4"),
    chat: at("chat", "3 / span 4"),
    actions: at("actions", "6"),
    activity: at("activity", "6"),
  };
  return { style, widths, hidden, hasBottom, chatLeft };
}

const PANEL_NAMES: Record<WorkPanel, string> = { preview: "Preview", health: "Health", chat: "Chat", actions: "Actions", activity: "Activity" };

/** The Edit workspace strip (Figma 06): each panel's width, place and whether it shows. */
export function WorkspaceEditor({ draft, onChange, onCancel, onReset, onSave }: { draft: Workspace; onChange: (w: Workspace) => void; onCancel: () => void; onReset: () => void; onSave: () => void }) {
  const { widths } = placeWorkspace(draft, { health: true });
  const move = (p: WorkPanel, by: -1 | 1) => {
    const row = (draft.top as WorkPanel[]).includes(p) ? "top" : "bottom";
    const list = [...draft[row]] as WorkPanel[];
    const i = list.indexOf(p);
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    onChange({ ...draft, [row]: list } as Workspace);
  };
  const toggle = (p: WorkPanel) => onChange({ ...draft, hidden: draft.hidden.includes(p) ? draft.hidden.filter((h) => h !== p) : [...draft.hidden, p] });
  const order: WorkPanel[] = [...draft.top, ...draft.bottom];
  return (
    <div className="shrink-0 border-b border-line-subtle bg-canvas-subtle">
      <div className="flex items-center gap-3 px-6 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">Edit workspace</h2>
          <p className="mt-0.5 text-xs font-medium text-muted-foreground">Use the arrows to move panels. Only your workspace changes; viewers see nothing.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel} className="font-medium">
          Cancel
        </Button>
        <Button variant="secondary" size="sm" onClick={onReset} className="font-medium">
          Reset workspace
        </Button>
        <Button variant="live" size="sm" onClick={onSave} className="font-medium">
          Save workspace
        </Button>
      </div>
      <div className="grid grid-cols-5 border-t border-line-subtle">
        {order.map((p) => {
          const row = (draft.top as WorkPanel[]).includes(p) ? (draft.top as WorkPanel[]) : (draft.bottom as WorkPanel[]);
          const i = row.indexOf(p);
          const off = draft.hidden.includes(p);
          const adjustable = p === "health" || p === "chat" || p === "actions";
          const [min, max] = adjustable ? WIDTH_LIMITS[p] : [0, 0];
          return (
            <div key={p} className={cn("border-l border-line-subtle px-4 py-3 first:border-l-0", off && "opacity-60")}>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <SquaresFour size={16} className="text-subtle" />
                {PANEL_NAMES[p]}
              </p>
              <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Width</span>
                <span className="tabular-nums">{adjustable ? `${draft.width[p]} / 12` : off ? "Hidden" : `${widths[p]} / 12`}</span>
              </div>
              {adjustable ? (
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={1}
                  value={draft.width[p]}
                  disabled={off}
                  onChange={(e) => onChange({ ...draft, width: { ...draft.width, [p]: Number(e.target.value) } })}
                  aria-label={`${PANEL_NAMES[p]} width`}
                  className="mt-2 w-full accent-[var(--chili)]"
                />
              ) : (
                <p className="mt-2 text-xs font-medium text-muted-foreground">Fills the rest</p>
              )}
              <div className="mt-2 flex items-center gap-1">
                <button type="button" onClick={() => move(p, -1)} disabled={i === 0} aria-label={`Move ${PANEL_NAMES[p]} left`} className="press flex size-8 items-center justify-center rounded-full text-subtle hover:bg-surface-hover disabled:opacity-30">
                  <ArrowLeft size={16} />
                </button>
                <button type="button" onClick={() => move(p, 1)} disabled={i === row.length - 1} aria-label={`Move ${PANEL_NAMES[p]} right`} className="press flex size-8 items-center justify-center rounded-full text-subtle hover:bg-surface-hover disabled:opacity-30">
                  <ArrowRight size={16} />
                </button>
                <span className="flex-1" />
                {p !== "preview" && (
                  <Button variant="secondary" size="xs" onClick={() => toggle(p)} className="font-medium">
                    {off ? "Show" : "Hide"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Program preview (Figma 34): the stage, large, over a dimmed room. The Studio moves its own stage into this frame. */
export function ProgramPreviewChrome({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <>
      <div aria-hidden className="fixed inset-0 z-[55] bg-black/70" onPointerDown={onClose} />
      <div className="pointer-events-none fixed inset-x-[max(1.5rem,calc(50vw-36rem))] top-[max(1.5rem,calc(50dvh-23rem))] z-[57] flex h-14 items-center justify-between rounded-t-[16px] bg-surface px-5">
        <h2 className="text-base font-semibold text-foreground">Program preview</h2>
        <button type="button" onClick={onClose} aria-label="Close the preview" className="press pointer-events-auto flex size-8 items-center justify-center rounded-full text-subtle hover:bg-surface-hover hover:text-foreground">
          <X size={20} />
        </button>
      </div>
    </>
  );
}

/* ── Stream ended (Figma 14) ─────────────────────────────────────────── */

export interface EndedSummary {
  streamId: string;
  title: string;
  startedAt: Date | null;
  category: string;
  /** Browser (camera or screen) or Encoder. */
  sourceLabel: string;
  duration: string;
  usedBrb: boolean;
  markers: number;
  practice: boolean;
  recorded: boolean;
}

const ENDED_DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

/** What a computer shows after End stream: the session, what happened on it, the replay, and what next. */
export function StreamEnded({ summary: s, onSetUp, onAnalytics }: { summary: EndedSummary; onSetUp: () => void; onAnalytics: () => void }) {
  const meta = [s.startedAt ? ENDED_DATE.format(s.startedAt) : null, s.category, s.sourceLabel].filter(Boolean).join(" · ");
  const replay = s.practice
    ? "Replay unavailable. This rehearsal wasn't recorded."
    : s.recorded
      ? "A replay is being saved to your channel."
      : "Replay unavailable. This stream wasn't recorded.";
  const Icon = s.sourceLabel === "Encoder" ? SignalStream : VideoCamera;
  return (
    <div className="animate-fade-in absolute inset-0 z-40 overflow-y-auto bg-canvas">
      <div className="mx-auto w-full max-w-[560px] px-6 pt-[100px] pb-16">
        <p className="flex items-center gap-2 text-sm font-medium text-chili-hi">
          <Check size={18} />
          Control Room
        </p>
        <h1 className="mt-6 text-[28px] leading-tight font-semibold text-foreground">{s.practice ? "Practice ended" : "Stream ended"}</h1>

        <div className="mt-8 flex items-center gap-3 border-b border-line-subtle pb-6">
          <Icon size={20} className="shrink-0 text-subtle" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold text-foreground">{s.title}</span>
            <span className="mt-[5px] block truncate text-xs font-medium text-muted-foreground">{meta}</span>
          </span>
          <span className="shrink-0 font-mono text-sm font-medium text-subtle tabular-nums">{s.duration}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line-subtle py-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <ClockCounterClockwise size={20} className="text-subtle" />
            {s.usedBrb ? "Be Right Back" : "No scene changes"}
          </span>
          <span className="flex items-center gap-2">
            <Flag size={20} className="text-subtle" />
            {s.markers === 0 ? "No markers" : s.markers === 1 ? "1 marker" : `${s.markers} markers`}
          </span>
        </div>

        <p className="mt-6 text-sm text-muted-foreground">{replay}</p>

        <div className="mt-10 flex flex-wrap gap-2">
          <Button variant="live" onClick={onSetUp}>
            Set up another stream
          </Button>
          <Button variant="secondary" onClick={onAnalytics}>
            View analytics
            <ArrowRight size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
}
