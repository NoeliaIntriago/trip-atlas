"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { AtlasMap, flashCard, type MapTrip, type MapWish } from "@/components/AtlasMap";
import { Postcard } from "@/components/Postcard";
import { Icon } from "@/components/ui/Icon";
import { filterTrips, formatRange, parseDay, presetRange, tripDays, tripYears, type MonthRange } from "@/lib/geo";
import type { Home, Trip } from "@/lib/types";

type Preset = "all" | "thisYear" | "last12" | number | "custom";

/** Postcards shown at first, and added by each "Mostrar más". */
const PAGE = 24;

/** The map and the trip postcards, with the date filter and sort shared by both. */
export function AtlasView({
  trips,
  home,
  covers = {},
  wishes = [],
}: {
  trips: Trip[];
  home: Home | null;
  /** "Por visitar" places, shown as hollow pins on the map. */
  wishes?: MapWish[];
  /** Cover photo links by trip id. */
  covers?: Record<string, string>;
}) {
  const t = useTranslations("atlas");
  const tt = useTranslations("trip");
  const locale = useLocale();
  const [preset, setPreset] = useState<Preset>("all");
  const [range, setRange] = useState<MonthRange>({});
  const [newestFirst, setNewestFirst] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  // "★ Favoritos": only starred trips, together with the date filter.
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const favoriteCount = trips.filter((t) => t.is_favorite).length;
  // The postcard under the pointer (or keyboard): its trip comes forward on the map.
  const [cardFocus, setCardFocus] = useState<string | null>(null);
  // The trip under the pointer on the map: its postcard gets an outline.
  const [mapHover, setMapHover] = useState<string | null>(null);
  useEffect(() => {
    if (!mapHover) return;
    const el = document.getElementById(`trip-${mapHover}`);
    el?.classList.add("ring-2", "ring-accent");
    return () => el?.classList.remove("ring-2", "ring-accent");
  }, [mapHover]);

  const years = useMemo(() => tripYears(trips), [trips]);
  const shown = useMemo(() => {
    const list = filterTrips(favoritesOnly ? trips.filter((t) => t.is_favorite) : trips, range);
    return newestFirst ? [...list].reverse() : list;
  }, [trips, range, newestFirst, favoritesOnly]);

  const mapTrips: MapTrip[] = shown.map((trip) => ({
    id: trip.id,
    title: trip.title,
    from_home: trip.from_home,
    stops: trip.stops.map((s) => ({
      tripId: trip.id,
      title: trip.title,
      place: s.place_name,
      lat: s.lat,
      lng: s.lng,
      excursion_id: s.excursion_id,
    })),
  }));

  // A new filter or sort starts the wall again from the top.
  const choose = (p: Exclude<Preset, "custom">) => {
    setPreset(p);
    setRange(presetRange(p));
    setLimit(PAGE);
  };
  const setEnd = (end: "from" | "to", value: string) => {
    setPreset("custom");
    setRange((r) => ({ ...r, [end]: /^\d{4}-\d{2}$/.test(value) ? value : undefined }));
    setLimit(PAGE);
  };

  const visible = shown.slice(0, limit);
  const more = Math.min(PAGE, shown.length - limit);

  /** Show the next cards and move keyboard focus to the first new one. */
  const showMore = () => {
    const firstNew = shown[limit];
    flushSync(() => setLimit((n) => n + PAGE));
    if (firstNew) document.querySelector<HTMLElement>(`#trip-${firstNew.id} a`)?.focus();
  };

  /** A pin was clicked: make sure its card is on the wall, then scroll to it. */
  const openCard = (tripId: string) => {
    const i = shown.findIndex((t) => t.id === tripId);
    if (i >= limit) flushSync(() => setLimit(Math.ceil((i + 1) / PAGE) * PAGE));
    flashCard(tripId);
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
      {/* Edge to edge, like the trip page's banner. */}
      <section className="border-y border-line">
        <AtlasMap
          trips={mapTrips}
          onTripClick={openCard}
          home={home}
          focus={cardFocus}
          onTripHover={setMapHover}
          wishes={wishes}
        />
      </section>

      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="text-[26px] font-extrabold">{t("trips")}</h2>
            <span className="text-[15px] text-soft">{t("shown", { shown: shown.length, total: trips.length })}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={favoritesOnly}
              className={`btn btn-sm ${favoritesOnly ? "bg-ink text-bg hover:bg-ink hover:text-bg" : ""}`}
              onClick={() => {
                setFavoritesOnly((v) => !v);
                setLimit(PAGE);
              }}
            >
              <Icon name="star" className={favoritesOnly ? "fill-current text-gold" : "text-gold"} />
              {t("favorites", { count: favoriteCount })}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setNewestFirst((v) => !v);
                setLimit(PAGE);
              }}
            >
              <Icon name="sort" />
              {newestFirst ? t("newest") : t("oldest")}
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label={t("filter.label")}
          className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-[10px] bg-mist px-3.5 py-3"
        >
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
                {i === 1 && (
                  <span aria-hidden="true" className="text-soft">
                    –
                  </span>
                )}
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
            <p className="text-body">{favoritesOnly && !favoriteCount ? t("noFavorites") : t("filter.none")}</p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setFavoritesOnly(false);
                choose("all");
              }}
            >
              <Icon name="calendar" />
              {t("filter.clear")}
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((trip) => (
                <div
                  key={trip.id}
                  className="grid"
                  onMouseEnter={() => setCardFocus(trip.id)}
                  onMouseLeave={() => setCardFocus((f) => (f === trip.id ? null : f))}
                  onFocus={() => setCardFocus(trip.id)}
                  onBlur={() => setCardFocus((f) => (f === trip.id ? null : f))}
                >
                  <Postcard
                    trip={trip}
                    cover={covers[trip.id]}
                    dates={datesOf(trip)}
                    year={parseDay(trip.start_date)?.getFullYear().toString()}
                  />
                </div>
              ))}
            </div>
            {more > 0 && (
              <div className="mt-8 grid justify-items-center gap-2">
                <button type="button" className="btn" onClick={showMore}>
                  <Icon name="down" />
                  {t("showMore", { count: more })}
                </button>
                <p className="text-sm text-soft">{t("showing", { visible: visible.length, total: shown.length })}</p>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
