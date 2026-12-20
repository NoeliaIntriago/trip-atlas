"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { DayPicker, type Matcher } from "react-day-picker";
import { enUS, es } from "react-day-picker/locale";
import "react-day-picker/style.css";
import { Icon } from "@/components/ui/Icon";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const toDate = (iso?: string) => {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined;
};
const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * A date typed as dd/mm/aaaa (mm/dd/yyyy in English), with a calendar button.
 * The browser's own date box orders the parts by the device language, not the app's,
 * so Spanish pages could show mm/dd. The value in and out is always ISO (yyyy-mm-dd) or "".
 */
export function DateField({
  value,
  onChange,
  min,
  id,
  label,
  className = "",
  span,
  align = "start",
  open: openProp,
  onOpenChange,
  onPicked,
}: {
  value: string;
  onChange: (iso: string) => void;
  /** Days before this are greyed out in the calendar. */
  min?: string;
  id?: string;
  /** Accessible name when the visible label doesn't say enough (e.g. which stop). */
  label?: string;
  className?: string;
  /** The trip's days, lightly highlighted; the calendar opens on them when the field is empty. */
  span?: { from: string; to: string };
  /** Which edge of the field the calendar lines up with (use "end" near the right of the screen). */
  align?: "start" | "end";
  /** Control the calendar from outside (e.g. open Vuelta right after Ida is picked). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Called after a day is picked in the calendar. */
  onPicked?: (iso: string) => void;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const monthFirst = locale === "en";
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

  const format = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return "";
    return monthFirst ? `${m[2]}/${m[3]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
  };
  const parse = (text: string) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
    if (!m) return null;
    const [day, month] = monthFirst ? [+m[2], +m[1]] : [+m[1], +m[2]];
    const year = +m[3];
    const d = new Date(Date.UTC(year, month - 1, day));
    if (year < 1900 || year > 2100 || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
    return `${m[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };

  const [text, setText] = useState(() => format(value));
  // Follow changes from outside (the calendar, or a departure filled in from the next stop).
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(format(value));
  }

  const input = useRef<HTMLInputElement>(null);
  // Where the cursor goes after the text is tidied: after this many digits.
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = input.current;
    if (caret.current === null || !el || document.activeElement !== el) return;
    let seen = 0;
    let pos = 0;
    while (pos < text.length && seen < caret.current) if (/\d/.test(text[pos++])) seen++;
    caret.current = null;
    el.setSelectionRange(pos, pos);
  }, [text]);

  const type = (raw: string, cursor: number | null) => {
    // Digits only; the slashes appear by themselves as you type. Once a slash is there, each
    // part keeps its own digits, so changing the day never pushes digits into the month.
    const digits = (t: string) => t.replace(/\D/g, "");
    const parts = raw.split("/").map(digits);
    // Typing into a full part replaces the digit after the cursor, like overwriting.
    if (cursor !== null && parts.length >= 3) {
      const before = raw.slice(0, cursor).split("/");
      const i = Math.min(before.length - 1, 2);
      const at = digits(before[before.length - 1]).length;
      const max = i === 2 ? 4 : 2;
      if (parts[i].length > max && at < parts[i].length) parts[i] = parts[i].slice(0, at) + parts[i].slice(at + 1);
    }
    let next: string;
    if (parts.length >= 3)
      next = `${parts[0].slice(0, 2)}/${parts[1].slice(0, 2)}/${parts.slice(2).join("").slice(0, 4)}`;
    else if (parts.length === 2) {
      const rest = parts[1].slice(0, 6);
      next = `${parts[0].slice(0, 2)}/${rest.slice(0, 2)}${rest.length > 2 ? "/" + rest.slice(2) : ""}`;
    } else {
      const d = parts[0].slice(0, 8);
      next = d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : "");
    }
    if (next === "//") next = "";
    caret.current = cursor === null ? null : digits(raw.slice(0, cursor)).length;
    setText(next);
    if (!next) onChange("");
    else {
      const iso = parse(next);
      if (iso) onChange(iso);
    }
  };

  // Close on a click outside or Escape; Escape gives focus back to the calendar button.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }); // re-attached each render so it always sees the latest setOpen

  const selected = toDate(value);
  const from = toDate(span?.from);
  const to = toDate(span?.to);
  const minDate = toDate(min);
  const disabled: Matcher[] = minDate ? [{ before: minDate }] : [];

  return (
    <span ref={box} className="relative block">
      <input
        ref={input}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={monthFirst ? "mm/dd/yyyy" : "dd/mm/aaaa"}
        aria-label={label}
        value={text}
        onChange={(e) => type(e.target.value, e.target.selectionStart)}
        onBlur={() => setText(format(value))} // an unfinished or impossible date goes back to the saved one
        className={cn(inputClass, "pr-10! tabular-nums", className)}
      />
      <button
        ref={button}
        type="button"
        aria-label={t("pickDate")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={() => setOpen(!open)}
        className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-soft hover:bg-mist hover:text-ink"
      >
        <Icon name="calendar" size={16} />
      </button>
      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label={label ?? t("pickDate")}
          className={`ta-cal absolute top-full z-30 mt-2 rounded-xl border border-line bg-surface p-3 font-normal text-ink shadow-[0_18px_40px_-20px_var(--shadow)] ${
            align === "end" ? "right-0" : "left-0"
          }`}
        >
          <DayPicker
            mode="single"
            locale={locale === "en" ? enUS : es}
            selected={selected}
            defaultMonth={selected ?? minDate ?? from}
            disabled={disabled}
            modifiers={from && to ? { trip: { from, to } } : from ? { trip: from } : undefined}
            modifiersClassNames={{ trip: "ta-trip" }}
            autoFocus
            onSelect={(d) => {
              if (!d) return; // clicking the chosen day again keeps it
              const iso = toIso(d);
              onChange(iso);
              setOpen(false);
              button.current?.focus();
              onPicked?.(iso);
            }}
          />
        </div>
      )}
    </span>
  );
}
