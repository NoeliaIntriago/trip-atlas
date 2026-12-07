"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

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
}: {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  id?: string;
  /** Accessible name when the visible label doesn't say enough (e.g. which stop). */
  label?: string;
  className?: string;
}) {
  const t = useTranslations("common");
  const monthFirst = useLocale() === "en";
  const picker = useRef<HTMLInputElement>(null);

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

  const type = (raw: string) => {
    // Digits only; the slashes appear by themselves as you type.
    const d = raw.replace(/\D/g, "").slice(0, 8);
    const next = d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : "");
    setText(next);
    if (!next) onChange("");
    else {
      const iso = parse(next);
      if (iso) onChange(iso);
    }
  };

  return (
    <span className="relative block">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={monthFirst ? "mm/dd/yyyy" : "dd/mm/aaaa"}
        aria-label={label}
        value={text}
        onChange={(e) => type(e.target.value)}
        onBlur={() => setText(format(value))} // an unfinished or impossible date goes back to the saved one
        className={`pr-10! tabular-nums ${className}`}
      />
      <button
        type="button"
        aria-label={t("pickDate")}
        onClick={() => picker.current?.showPicker?.()}
        className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-soft hover:bg-mist hover:text-ink"
      >
        <Icon name="calendar" size={16} />
      </button>
      {/* Only there to open the browser's calendar; the typed box above is what people use. */}
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pointer-events-none absolute bottom-0 left-0 h-0! min-h-0! border-0! p-0! opacity-0"
      />
    </span>
  );
}
