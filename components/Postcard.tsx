import Link from "next/link";
import { FavoriteRibbon } from "@/components/Favorite";
import { Stamp } from "@/components/ui/Stamp";
import { tripGradient } from "@/lib/trip-gradient";
import { routeLabel } from "@/lib/route";
import type { Trip } from "@/lib/types";
import { Card } from "@/components/ui/card";

/** A trip as a postcard: cover photo (or colour block) with a stamp, then dates, name, route and note. */
export function Postcard({ trip, dates, year, cover }: { trip: Trip; dates: string; year?: string; cover?: string }) {
  const code = trip.stops.find((s) => s.country_code)?.country_code ?? "?";
  return (
    <Card as="article" id={`trip-${trip.id}`} className="group relative scroll-mt-5 transition-shadow">
      <div className="relative h-[200px] overflow-hidden" style={{ background: tripGradient(trip.id) }}>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- signed R2 link, already resized
          <img src={cover} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
        )}
        {/* Hangs from the top edge, in the left corner (the stamp has the right one). */}
        <div className="absolute top-0 left-3">
          <FavoriteRibbon tripId={trip.id} title={trip.title} favorite={trip.is_favorite} />
        </div>
        <div className="absolute top-3 right-3">
          <Stamp code={code} year={year} />
        </div>
      </div>
      <div className="grid gap-1.5 px-[18px] pt-4 pb-[18px]">
        <p className="text-meta font-medium text-soft">{dates}</p>
        <h3 className="text-2xl leading-[1.1] font-extrabold">
          {/* The whole card opens the trip; the link covers it. */}
          <Link
            href={`/trips/${trip.id}`}
            className="text-ink no-underline after:absolute after:inset-0 hover:text-primary"
          >
            {trip.title}
          </Link>
        </h3>
        {trip.stops.length > 0 && <p className="text-ui font-semibold text-primary">{routeLabel(trip.stops)}</p>}
        {trip.description && <p className="mt-1 line-clamp-2 text-ui leading-normal text-body">{trip.description}</p>}
      </div>
    </Card>
  );
}
