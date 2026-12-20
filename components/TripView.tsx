import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { setShareLink } from "@/app/trips/actions";
import { AtlasMap } from "@/components/AtlasMap";
import { CoverPhoto } from "@/components/CoverPhoto";
import { FavoriteToggle } from "@/components/Favorite";
import { ShareLink } from "@/components/ShareLink";
import { DragHint, NoStopPhotos, PhotoDropZone, StopPhotos, TripPhotosProvider } from "@/components/TripPhotos";
import { Icon } from "@/components/ui/Icon";
import { Stamp } from "@/components/ui/Stamp";
import { tripGradient } from "@/lib/trip-gradient";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { countriesOf, departures, distance, formatDay, formatRange, parseDay, tripDays, tripKm } from "@/lib/geo";
import { excursionsByBase, nightsAway } from "@/lib/excursions";
import { routeKm, splitRoute } from "@/lib/route";
import type { TripPhoto } from "@/lib/trip-photos";
import type { Home, Trip, Units } from "@/lib/types";
import { PageContainer } from "@/components/ui/PageContainer";
import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

/**
 * A trip: banner, timeline with excursions and photos, map and totals. The owner's page can
 * edit (photos, cover, privacy); the public page shows the same trip read-only, without the
 * owner's home (no home dot or legs to it, distances without them) and without photo places.
 */
export async function TripView({
  trip,
  photos,
  units,
  home,
  owner,
  error,
  byline,
  shareUrl,
}: {
  trip: Trip;
  photos: TripPhoto[];
  units: Units;
  /** The owner's home; always null on public pages. */
  home: Home | null;
  owner: boolean;
  error?: string;
  /** Public page: whose trip it is. */
  byline?: string;
  /** Owner's page of a trip shared by link: that link (copy, new link, stop sharing). */
  shareUrl?: string | null;
}) {
  const cover = photos.find((p) => p.id === trip.cover_photo_id);
  const [t, tp, locale] = await Promise.all([getTranslations("trip"), getTranslations("photos"), getLocale()]);

  const days = tripDays(trip);
  const dist = distance(tripKm(trip, home), units);
  // Bases and other stops make the numbered timeline; excursions sit inside their base.
  const { main } = splitRoute(trip.stops);
  const leave = departures(main, trip.end_date);
  const outings = excursionsByBase(trip.stops, trip.excursions);
  const code = trip.stops.find((s) => s.country_code)?.country_code ?? "?";
  const year = parseDay(trip.start_date)?.getFullYear().toString();
  const subtitle = [
    trip.start_date ? formatRange(trip, locale) : t("noDates"),
    days ? t("days", { count: days }) : null,
    dist > 0 ? t("dist", { n: dist.toLocaleString(locale), units: units }) : null,
    countriesOf(trip.stops).join(", ") || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const totals: [number, string][] = [
    [days ?? 0, t("daysLabel", { count: days ?? 0 })],
    [trip.stops.length, outings.size ? t("places") : t("stopsLabel", { count: trip.stops.length })],
    [dist, t("distLabel", { units: units })],
  ];

  return (
    <>
      <section
        // With a photo, taller on wide screens so the strip shows more than a band of it.
        className={`relative ${cover ? "h-[clamp(320px,30vw,480px)]" : "h-[320px]"}`}
        style={{ background: tripGradient(trip.id) }}
      >
        {cover && (
          <CoverPhoto
            tripId={trip.id}
            src={cover.src}
            width={cover.width}
            height={cover.height}
            x={trip.cover_x}
            y={trip.cover_y}
            canEdit={owner}
          />
        )}
        <div className="absolute top-5 right-4 sm:right-8">
          <Stamp code={code} year={year} size={64} />
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[rgba(17,20,24,0.75)] to-transparent pt-20 pb-7">
          <PageContainer as="div" className="flex flex-wrap items-end justify-between gap-4 text-white">
            <div>
              {owner ? (
                <Link
                  href="/atlas"
                  className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-white/85 no-underline hover:text-white"
                >
                  <Icon name="left" size={16} />
                  {t("back")}
                </Link>
              ) : (
                byline && <p className="mb-2 text-sm font-semibold text-white/85">{t("byline", { name: byline })}</p>
              )}
              <p className="mb-1.5 text-ui font-medium">{subtitle}</p>
              <h1 className="text-[clamp(36px,6vw,56px)] leading-none font-extrabold tracking-[-0.03em]">
                {trip.title}
              </h1>
            </div>
            {owner && (
              <div className="flex flex-wrap items-start gap-2.5">
                <FavoriteToggle tripId={trip.id} title={trip.title} favorite={trip.is_favorite} />
                <ButtonLink href={`/trips/${trip.id}/photos`} variant="outline" icon="camera">
                  {tp("add")}
                </ButtonLink>
                {photos.length > 0 && (
                  <ButtonLink href={`/trips/${trip.id}/collage`} variant="outline" icon="collage">
                    {t("collage")}
                  </ButtonLink>
                )}
                <ButtonLink href={`/trips/${trip.id}/edit`} variant="primary" icon="edit">
                  {t("edit")}
                </ButtonLink>
              </div>
            )}
          </PageContainer>
        </div>
      </section>

      <TripPhotosProvider
        photos={photos}
        stops={trip.stops.map((s) => ({ id: s.id, name: s.place_name }))}
        tripId={trip.id}
        tripTitle={trip.title}
        coverId={trip.cover_photo_id}
        canEdit={owner}
      >
        <PageContainer className="flex flex-wrap gap-10 pt-7 pb-16">
          <div className="grid min-w-0 flex-[3_1_560px] content-start gap-5">
            {trip.description && <p className="max-w-[70ch] text-lg leading-relaxed">{trip.description}</p>}
            <h2 className="sr-only">{t("route")}</h2>
            {owner && <DragHint stopCount={trip.stops.length} />}
            <ol className="grid gap-5">
              {main.map((s, i) => {
                const from = formatDay(s.arrived_on, locale);
                const to = formatDay(leave[i], locale);
                const when = from && to && from !== to ? t("stopDates", { from, to }) : from || to;
                return (
                  <li key={s.id} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3.5">
                    <span className="grid size-7 place-items-center rounded-full bg-pin text-sm font-extrabold text-white">
                      {i + 1}
                    </span>
                    <div className="grid gap-2.5 border-b border-line pb-5">
                      <PhotoDropZone stopId={s.id} className="grid gap-1.5">
                        <div className="flex flex-wrap justify-between gap-3">
                          <h3 className="text-xl font-extrabold">{s.place_name}</h3>
                          {when && <span className="text-sm whitespace-nowrap text-soft">{when}</span>}
                        </div>
                        {(s.region || s.country) && (
                          <p className="text-sm text-soft">{[s.region, s.country].filter(Boolean).join(", ")}</p>
                        )}
                        {s.notes && <p className="text-ui leading-normal text-body">{s.notes}</p>}
                        <StopPhotos stopId={s.id} name={s.place_name} />
                      </PhotoDropZone>
                      {(outings.get(s.id) ?? []).map((e) => {
                        const nights = nightsAway(e);
                        const heading =
                          e.name ||
                          (nights === 0
                            ? t("excursionDay")
                            : nights
                              ? t("excursionNights", { count: nights })
                              : t("excursion"));
                        const left = formatDay(e.left_on, locale);
                        const backDay = formatDay(e.back_on, locale);
                        const span =
                          left && backDay && left !== backDay ? t("stopDates", { from: left, to: backDay }) : left;
                        const km = distance(routeKm([s, ...e.places]), units);
                        return (
                          <section
                            key={e.id}
                            aria-label={`${heading}${span ? `, ${span}` : ""}`}
                            className="mt-1.5 grid gap-3.5 rounded-card border border-line bg-mist p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <span className="grid size-[34px] place-items-center rounded-full border-[1.5px] border-line bg-surface text-primary">
                                  <Icon name="loop" size={18} />
                                </span>
                                <div>
                                  <h4 className="text-lead font-extrabold">{heading}</h4>
                                  <p className="text-sm text-soft">
                                    {[
                                      e.name
                                        ? nights === 0
                                          ? t("excursionDay")
                                          : nights
                                            ? t("excursionNights", { count: nights })
                                            : null
                                        : null,
                                      t("excursionFrom", { place: s.place_name }),
                                      km > 0 ? t("excursionKm", { n: km.toLocaleString(locale), units: units }) : null,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </p>
                                </div>
                              </div>
                              <span className="text-sm font-semibold whitespace-nowrap">{span || t("noDate")}</span>
                            </div>
                            <ol className="grid">
                              {e.places.map((p) => {
                                const pFrom = formatDay(p.arrived_on, locale);
                                const pTo = formatDay(p.departed_on, locale);
                                const pWhen =
                                  pFrom && pTo && pFrom !== pTo
                                    ? t("stopDates", { from: pFrom, to: pTo })
                                    : pFrom || pTo;
                                return (
                                  <li key={p.id} className="grid grid-cols-[24px_minmax(0,1fr)] gap-3">
                                    <div className="flex flex-col items-center" aria-hidden="true">
                                      <span className="mt-1 size-3.5 rounded-full border-3 border-pin bg-surface" />
                                      <span className="mt-1 flex-1 border-l-2 border-dashed border-soft/50" />
                                    </div>
                                    <PhotoDropZone stopId={p.id} className="grid gap-1.5 pb-3.5">
                                      <div className="flex flex-wrap justify-between gap-2.5">
                                        <h5 className="text-base font-bold">{p.place_name}</h5>
                                        <span className="text-meta text-soft">
                                          {[pWhen, p.region].filter(Boolean).join(" · ")}
                                        </span>
                                      </div>
                                      {p.notes && <p className="text-ui leading-normal text-body">{p.notes}</p>}
                                      <StopPhotos stopId={p.id} name={p.place_name} />
                                    </PhotoDropZone>
                                  </li>
                                );
                              })}
                              <li className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-3">
                                <span className="flex justify-center text-pin" aria-hidden="true">
                                  <Icon name="undo" size={16} />
                                </span>
                                <span className="text-sm text-body">
                                  {nights === 0
                                    ? t("backSameDay", { place: s.place_name })
                                    : backDay
                                      ? t("backOn", { place: s.place_name, day: backDay })
                                      : t("backTo", { place: s.place_name })}
                                </span>
                              </li>
                            </ol>
                          </section>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ol>
            {outings.size > 0 && (
              <p className="text-sm text-soft">
                {t("excursionNote", { count: [...outings.values()].reduce((n, l) => n + l.length, 0) })}
              </p>
            )}
            <NoStopPhotos />
          </div>

          <aside className="grid flex-[2_1_340px] content-start gap-4">
            <div className="overflow-hidden rounded-card border border-line">
              <AtlasMap
                className="h-[300px]"
                home={home}
                trips={[
                  {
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
                  },
                ]}
              />
            </div>
            <ul aria-label={t("totals")} className="grid grid-cols-3 gap-3">
              {totals.map(([n, label]) => (
                <li key={label} className="rounded-lg bg-mist p-3.5">
                  <div className="text-[26px] font-extrabold">{n.toLocaleString(locale)}</div>
                  <div className="text-sm text-soft">{label}</div>
                </li>
              ))}
            </ul>
            {owner && (
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm text-soft">
                    <Icon name={shareUrl ? "link" : "lock"} size={16} />
                    {shareUrl ? t("sharedLine") : t("privateLine")}
                  </p>
                  {!shareUrl && (
                    <form action={setShareLink.bind(null, trip.id, true)}>
                      <SubmitButton icon="link" size="sm">
                        {t("shareByLink")}
                      </SubmitButton>
                    </form>
                  )}
                </div>
                {shareUrl && <ShareLink url={shareUrl} title={trip.title} tripId={trip.id} />}
                {error === "share" && (
                  <Alert as="p" bare variant="destructive" className="text-sm text-danger">
                    {t("shareFailed")}
                  </Alert>
                )}
              </div>
            )}
          </aside>
        </PageContainer>
      </TripPhotosProvider>
    </>
  );
}
