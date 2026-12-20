"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import type { Place } from "@/lib/types";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Type a place, pick one from the list. Keyboard: arrows, Enter, Escape. */
export function PlaceSearch({
  onPick,
  autoFocus,
  label,
  id = "place-search",
}: {
  onPick: (p: Place) => void;
  autoFocus?: boolean;
  label?: string;
  /** The box's id; each search on a page needs its own. */
  id?: string;
}) {
  const t = useTranslations("search");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState("");
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setStatus("");
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setStatus(t("searching"));
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(term)}&lang=${locale}`, { signal: ctrl.signal });
        const json = await res.json();
        if (!res.ok) throw new Error("failed");
        setResults(json.places);
        setActive(0);
        setOpen(true);
        setStatus(json.places.length ? "" : t("noResults"));
      } catch (e) {
        if ((e as Error).name !== "AbortError") setStatus(t("failed"));
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, t, locale]);

  function pick(p: Place) {
    onPick(p);
    setQ("");
    setResults([]);
    setOpen(false);
    inputRef.current?.focus();
  }

  return (
    <div className="relative">
      <Field>
        <FieldLabel htmlFor={id}>{label ?? t("label")}</FieldLabel>
        <Input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder={t("placeholder")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
      </Field>
      {open && results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-line bg-surface py-1 shadow-lg"
        >
          {results.map((p, i) => (
            <li
              key={p.label + i}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-mist" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="font-semibold">{p.name}</span>
              <span className="text-soft">
                {[p.region, p.country]
                  .filter(Boolean)
                  .map((x) => `, ${x}`)
                  .join("")}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-sm text-soft empty:mt-0" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
