"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { type Matcher } from "react-day-picker";
import { enUS, es } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Icon } from "@/components/ui/Icon";
import { inputClass } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const toDate = (iso?: string) => {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined;
};
const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Trips can go back a long way: the month and year lists cover 1950 to five years ahead. */
const START = new Date(1950, 0);
const END = new Date(new Date().getFullYear() + 5, 11);

/**
 * shadcn/ui Date Picker: a button that shows the date and opens a calendar. No typing, so
 * the order of day and month never gets mixed up. The value in and out is ISO (yyyy-mm-dd) or "".
 */
export function DateField({
  value,
  onChange,
  min,
  id,
  label,
  className,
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
  /** Goes on the button, so a <label htmlFor> names it. */
  id?: string;
  /** Accessible name when there is no visible label (e.g. which stop). */
  label?: string;
  className?: string;
  /** The trip's days, lightly highlighted; the calendar opens on them when the field is empty. */
  span?: { from: string; to: string };
  /** Which edge of the field the calendar lines up with. */
  align?: "start" | "end";
  /** Control the calendar from outside (e.g. open Vuelta right after Ida is picked). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Called after a day is picked in the calendar. */
  onPicked?: (iso: string) => void;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const valueId = useId();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };

  const selected = toDate(value);
  const from = toDate(span?.from);
  const to = toDate(span?.to);
  const minDate = toDate(min);
  const disabled: Matcher[] = minDate ? [{ before: minDate }] : [];
  const text = selected ? selected.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : "";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        aria-label={label}
        aria-describedby={valueId}
        className={cn(
          inputClass,
          "flex cursor-pointer items-center gap-2 text-left tabular-nums data-popup-open:outline-3 data-popup-open:outline-offset-2 data-popup-open:outline-ring",
          className,
        )}
      >
        <span id={valueId} className={cn("min-w-0 flex-1 truncate", !text && "text-soft")}>
          {text || t("pickDate")}
        </span>
        <Icon name="calendar" size={16} className="shrink-0 text-soft" />
      </PopoverTrigger>
      <PopoverContent align={align} aria-label={label ?? t("pickDate")} className="w-auto">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          startMonth={START}
          endMonth={END}
          locale={locale === "en" ? enUS : es}
          selected={selected}
          defaultMonth={selected ?? minDate ?? from}
          disabled={disabled}
          modifiers={from ? { trip: to ? { from, to } : from, tripStart: from, tripEnd: to ?? from } : undefined}
          modifiersClassNames={{
            trip: "bg-primary-soft first:rounded-l-full last:rounded-r-full",
            tripStart: "rounded-l-full",
            tripEnd: "rounded-r-full",
          }}
          autoFocus
          onSelect={(d) => {
            if (!d) return; // clicking the chosen day again keeps it
            const iso = toIso(d);
            onChange(iso);
            setOpen(false);
            onPicked?.(iso);
          }}
        />
        {value && (
          <div className="mt-2 flex justify-end border-t border-line pt-2">
            <Button
              size="sm"
              variant="ghost"
              icon={<Icon name="x" size={16} />}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              {t("clearDate")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
