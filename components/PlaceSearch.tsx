"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { Place } from "@/lib/types";
import { Field, FieldLabel } from "@/components/ui/field";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";

/** Type a place, pick one from the list (shadcn/ui Combobox). Keyboard: arrows, Enter, Escape. */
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
  const [status, setStatus] = useState("");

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
  }

  return (
    <div>
      <Combobox<Place>
        items={results}
        filter={null}
        value={null}
        onValueChange={(p) => p && pick(p)}
        inputValue={q}
        onInputValueChange={(v, details) => {
          // Picking an item would fill the box with its label; the box empties instead.
          if (details.reason !== "item-press") setQ(v);
        }}
        itemToStringLabel={(p) => p.label}
        autoHighlight
      >
        <Field>
          <FieldLabel htmlFor={id}>{label ?? t("label")}</FieldLabel>
          <ComboboxInput id={id} autoFocus={autoFocus} placeholder={t("placeholder")} />
        </Field>
        <ComboboxContent className={results.length ? "" : "hidden"}>
          <ComboboxList>
            {(p: Place) => (
              <ComboboxItem key={p.label} value={p}>
                <span className="font-semibold">{p.name}</span>
                <span className="text-soft">
                  {[p.region, p.country]
                    .filter(Boolean)
                    .map((x) => `, ${x}`)
                    .join("")}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <p className="mt-1 text-sm text-soft empty:mt-0" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
