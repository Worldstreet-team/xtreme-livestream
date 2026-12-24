"use client";

import { useId, useState, type ReactNode } from "react";
import { Check, CaretDown, SignalStream, VideoCamera } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * The pieces every creator page shares (Figma 10): the 32px title with its one action, the 20px section heading,
 * the session row that opens for detail, and the WorldStreet field (14px label over a 44px outlined input).
 */

export function PageTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-10 items-start justify-between gap-4">
      <h1 className="text-[32px] leading-[42px] font-semibold text-foreground">{title}</h1>
      {action}
    </div>
  );
}

export function SectionHeading({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("text-xl font-semibold text-foreground", className)}>{children}</h2>;
}

/** Figma's "✓ Saved" at the title's right, while it's true. */
export function SavedMark({ show, text = "Saved" }: { show: boolean; text?: string }) {
  return (
    <span aria-live="polite" className={cn("flex items-center gap-2 pt-[11px] text-xs font-medium text-muted-foreground transition-opacity", show ? "opacity-100" : "opacity-0")}>
      <Check size={17} />
      {text}
    </span>
  );
}

/**
 * A broadcast as one line (Figma's 100px rows: icon, title, when and what, the length), that opens to show more.
 * `encoder` swaps the camera for the signal icon.
 */
export function SessionRow({
  title,
  meta,
  duration,
  encoder = false,
  children,
  defaultOpen = false,
}: {
  title: string;
  meta: string;
  duration: string;
  encoder?: boolean;
  children?: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const Icon = encoder ? SignalStream : VideoCamera;
  const head = (
    <>
      <Icon size={20} className="shrink-0 text-subtle" />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-base font-semibold text-foreground">{title}</span>
        <span className="mt-[5px] block truncate text-xs font-medium text-muted-foreground">{meta}</span>
      </span>
      <span className="shrink-0 font-mono text-sm font-medium text-subtle tabular-nums">{duration}</span>
    </>
  );
  return (
    <div className="border-b border-line-subtle">
      {children ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          className="press flex h-[99px] w-full items-center gap-4 text-left"
        >
          {head}
          <CaretDown size={20} className={cn("shrink-0 text-subtle transition-transform", open && "rotate-180")} />
        </button>
      ) : (
        <div className="flex h-[99px] items-center gap-4">{head}</div>
      )}
      {children && open && (
        <div id={id} className="animate-rise pb-6">
          {children}
        </div>
      )}
    </div>
  );
}

const FIELD = "w-full min-w-0 rounded-2xl border border-line-control bg-surface px-[13px] text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50";

export function Field({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  hint,
  list,
}: {
  label: string;
  /** A datalist's id, for suggestions. */
  list?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  hint?: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm leading-[21px] font-medium text-subtle">
        {label}
      </label>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} list={list} className={cn(FIELD, "mt-2 h-11")} />
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** Figma's 40px select (9px corners, chevron at the right). */
export function SelectBox({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-subtle">
        {label}
      </label>
      <div className="relative mt-2">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(FIELD, "h-10 appearance-none rounded-[9px] pr-10 pl-[14px] font-medium")}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <CaretDown size={20} className="pointer-events-none absolute top-1/2 right-[14px] -translate-y-1/2 text-subtle" />
      </div>
    </div>
  );
}

export const creatorFieldClass = FIELD;
