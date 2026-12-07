"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { AtlasMap, type MapTrip } from "@/components/AtlasMap";
import { Postcard } from "@/components/Postcard";
import { Icon } from "@/components/ui/Icon";
import { filterTrips, formatRange, parseDay, presetRange, tripDays, tripYears, type MonthRange } from "@/lib/geo";
import type { Trip } from "@/lib/types";

type Preset = "all" | "thisYear" | "last12" | number | "custom";

/** The map and the trip postcards, with the date filter and sort shared by both. */
export function AtlasView({ trips }: { trips: Trip[] }) {
  const t = useTranslations("atlas");
  const tt = useTranslations("trip");
  const locale = useLocale();
  const [preset, setPreset] = useState<Preset>("all");
  const [range, setRange] = useState<MonthRange>({});
  const [newestFirst, setNewestFirst] = useState(true);

  const years = useMemo(() => tripYears(trips), [trips]);
  const shown = useMemo(() => {
    const list = filterTrips(trips, range);
    return newestFirst ? [...list].reverse() : list;
  }, [trips, range, newestFirst]);

  const mapTrips: MapTrip[] = shown.map((trip) => ({
    id: trip.id,
    title: trip.title,
    stops: trip.stops.map((s) => ({ tripId: trip.id, title: trip.title, place: s.place_name, lat: s.lat, lng: s.lng })),
  }));

  const choose = (p: Exclude<Preset, "custom">) => {
    setPreset(p);
    setRange(presetRange(p));
  };
  const setEnd = (end: "from" | "to", value: string) => {
    setPreset("custom");
    setRange((r) => ({ ...r, [end]: /^\d{4}-\d{2}$/.test(value) ? value : undefined }));
  };

  const chips: [Exclude<Preset, "custom">, string][] = [
    ["all", t("filter.all")],
    ["thisYear", t("filter.thisYear")],
    ["last12", t("filter.last12")],
    ...years.map((y): [number, string] => [y, String(y)]),
  ];

  const datesOf = (trip: Trip) => {
    const days = tripDays(trip);
    return [trip.start_date ? formatRange(trip, locale) : tt("noDates"), days ? tt("days", { count: days }) : null]
      .filter(Boolean)
      .join(" · ");
  };

  return (
    <>
      <section className="bg-mist">
        <div className="mx-auto max-w-[1240px] sm:px-8">
          <AtlasMap trips={mapTrips} linkToCards />
        </div>
      </section>

      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="text-[26px] font-extrabold">{t("trips")}</h2>
            <span className="text-[15px] text-soft">{t("shown", { shown: shown.length, total: trips.length })}</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setNewestFirst((v) => !v)}>
            <Icon name="sort" />
            {newestFirst ? t("newest") : t("oldest")}
          </button>
        </div>

        <div role="group" aria-label={t("filter.label")} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-[10px] bg-mist px-3.5 py-3">
          <div className="flex flex-wrap gap-1.5">
            {chips.map(([p, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={preset === p}
                onClick={() => choose(p)}
                className={`min-h-9 cursor-pointer rounded-full px-3.5 text-sm font-semibold ${
                  preset === p ? "bg-ink text-bg" : "bg-surface text-ink hover:bg-mist-strong"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {(["from", "to"] as const).map((end, i) => (
              <span key={end} className="flex items-center gap-2">
                {i === 1 && <span aria-hidden="true" className="text-soft">–</span>}
                <label className="flex items-center gap-1.5 text-sm font-semibold">
                  {t(`filter.${end}`)}
                  <input
                    type="month"
                    value={range[end] ?? ""}
                    onChange={(e) => setEnd(end, e.target.value)}
                    className="min-h-9 rounded-lg border-[1.5px] border-line bg-surface px-2 text-[15px] font-normal text-ink"
                  />
                </label>
              </span>
            ))}
          </div>
        </div>
        <p className="mt-2 mb-5 text-[13px] text-soft">{t("filter.note")}</p>

        {shown.length === 0 ? (
          <div className="grid justify-items-start gap-3 rounded-[10px] border-2 border-dashed border-line p-8">
            <p className="text-body">{t("filter.none")}</p>
            <button type="button" className="btn btn-sm" onClick={() => choose("all")}>
              <Icon name="calendar" />
              {t("filter.clear")}
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((trip) => (
              <Postcard
                key={trip.id}
                trip={trip}
                dates={datesOf(trip)}
                year={parseDay(trip.start_date)?.getFullYear().toString()}
              />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
