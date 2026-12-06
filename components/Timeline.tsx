import Link from "next/link";
import { formatRange, haversineKm, parseDay, pathKm, tripDays } from "@/lib/geo";
import type { Trip } from "@/lib/types";

/** The roadmap: trips in date order on a dashed line, grouped by year. */
export function Timeline({ trips, editable }: { trips: Trip[]; editable: boolean }) {
  const groups = new Map<string, Trip[]>();
  for (const t of trips) {
    const y = parseDay(t.start_date)?.getFullYear().toString() ?? "Undated";
    groups.set(y, [...(groups.get(y) ?? []), t]);
  }
  let prev: Trip | null = null;

  return (
    <ol className="relative grid gap-2 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:border-l-2 before:border-dashed before:border-pin/50">
      {[...groups].map(([year, list]) => (
        <li key={year}>
          <h2 className="mb-3 ml-11 mt-6 font-display text-3xl">{year}</h2>
          <ol className="grid gap-5">
            {list.map((t) => {
              const from = prev?.stops.at(-1);
              const to = t.stops[0];
              const leg = from && to ? Math.round(haversineKm(from, to)) : null;
              prev = t;
              return (
                <li key={t.id} className="relative pl-11">
                  <span className="absolute top-6 left-1 size-5 rounded-full border-4 border-bg bg-pin shadow-[0_0_0_2px_var(--pin)]" />
                  {leg !== null && leg > 0 && (
                    <p className="mb-2 text-sm text-soft">
                      {leg.toLocaleString("en")} km from {from!.place_name}
                    </p>
                  )}
                  <TripCard trip={t} editable={editable} />
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
}

function TripCard({ trip: t, editable }: { trip: Trip; editable: boolean }) {
  const days = tripDays(t);
  const km = Math.round(pathKm(t.stops));
  const countries = [...new Set(t.stops.map((s) => s.country).filter(Boolean))];
  return (
    <article id={`trip-${t.id}`} className="panel scroll-mt-5 transition-shadow">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h3 className="font-display text-2xl leading-tight">{t.title}</h3>
          <p className="text-sm text-soft">
            <span className="whitespace-nowrap">{formatRange(t)}</span>
            {days ? <span className="whitespace-nowrap"> · {days} {days === 1 ? "day" : "days"}</span> : null}
            {km > 0 ? <span className="whitespace-nowrap"> · {km.toLocaleString("en")} km</span> : null}
            {countries.length ? <span> · {countries.join(", ")}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {t.is_public && <span className="rounded-md bg-tint px-2 py-0.5 text-sm text-pin">Public</span>}
          {editable && (
            <Link href={`/trips/${t.id}/edit`} className="btn btn-sm">
              Edit
            </Link>
          )}
        </div>
      </div>
      {t.stops.length > 0 && (
        <ol className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 font-semibold" aria-label="Route">
          {t.stops.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden className="text-pin">→</span>}
              <span>{s.place_name}</span>
            </li>
          ))}
        </ol>
      )}
      {t.description && <p className="mt-2 max-w-[70ch]">{t.description}</p>}
    </article>
  );
}
