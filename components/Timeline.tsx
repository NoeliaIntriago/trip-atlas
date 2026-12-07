import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { formatRange, haversineKm, parseDay, pathKm, tripDays } from "@/lib/geo";
import type { Trip } from "@/lib/types";

type T = Awaited<ReturnType<typeof getTranslations<"trip">>>;

/** The roadmap: trips in date order on a dashed line, grouped by year. */
export async function Timeline({ trips, editable }: { trips: Trip[]; editable: boolean }) {
  const [t, ta, locale] = await Promise.all([getTranslations("trip"), getTranslations("atlas"), getLocale()]);
  const groups = new Map<string, Trip[]>();
  for (const trip of trips) {
    const y = parseDay(trip.start_date)?.getFullYear().toString() ?? ta("undated");
    groups.set(y, [...(groups.get(y) ?? []), trip]);
  }
  let prev: Trip | null = null;

  return (
    <ol className="relative grid gap-2 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:border-l-2 before:border-dashed before:border-pin/50">
      {[...groups].map(([year, list]) => (
        <li key={year}>
          <h2 className="mb-3 ml-11 mt-6 font-display text-3xl">{year}</h2>
          <ol className="grid gap-5">
            {list.map((trip) => {
              const from = prev?.stops.at(-1);
              const to = trip.stops[0];
              const leg = from && to ? Math.round(haversineKm(from, to)) : null;
              prev = trip;
              return (
                <li key={trip.id} className="relative pl-11">
                  <span className="absolute top-6 left-1 size-5 rounded-full border-4 border-bg bg-pin shadow-[0_0_0_2px_var(--pin)]" />
                  {leg !== null && leg > 0 && (
                    <p className="mb-2 text-sm text-soft">
                      {t("fromPrevious", { km: leg.toLocaleString(locale), place: from!.place_name })}
                    </p>
                  )}
                  <TripCard trip={trip} editable={editable} t={t} locale={locale} />
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
}

function TripCard({ trip, editable, t, locale }: { trip: Trip; editable: boolean; t: T; locale: string }) {
  const days = tripDays(trip);
  const km = Math.round(pathKm(trip.stops));
  const countries = [...new Set(trip.stops.map((s) => s.country).filter(Boolean))];
  return (
    <article id={`trip-${trip.id}`} className="panel scroll-mt-5 transition-shadow">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h3 className="font-display text-2xl leading-tight">{trip.title}</h3>
          <p className="text-sm text-soft">
            <span className="whitespace-nowrap">{trip.start_date ? formatRange(trip, locale) : t("noDates")}</span>
            {days ? <span className="whitespace-nowrap"> · {t("days", { count: days })}</span> : null}
            {km > 0 ? <span className="whitespace-nowrap"> · {t("km", { km: km.toLocaleString(locale) })}</span> : null}
            {countries.length ? <span> · {countries.join(", ")}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {trip.is_public && <span className="rounded-md bg-tint px-2 py-0.5 text-sm text-pin">{t("public")}</span>}
          {editable && (
            <Link href={`/trips/${trip.id}/edit`} className="btn btn-sm">
              {t("edit")}
            </Link>
          )}
        </div>
      </div>
      {trip.stops.length > 0 && (
        <ol className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 font-semibold" aria-label={t("route")}>
          {trip.stops.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden className="text-pin">→</span>}
              <span>{s.place_name}</span>
            </li>
          ))}
        </ol>
      )}
      {trip.description && <p className="mt-2 max-w-[70ch]">{trip.description}</p>}
    </article>
  );
}
