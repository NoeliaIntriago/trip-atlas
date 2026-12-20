"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteTrip, saveTrip, type SaveState } from "@/app/trips/actions";
import { AtlasMap } from "@/components/AtlasMap";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PhotoUploader } from "@/components/PhotoUploader";
import { PlaceSearch } from "@/components/PlaceSearch";
import { DateField } from "@/components/ui/DateField";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Icon } from "@/components/ui/Icon";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { distance, formatDay, tripKm } from "@/lib/geo";
import type { Home, Trip, Units, Wish } from "@/lib/types";
import { dateProblems, excursionProblems, stopsSpan } from "@/lib/validation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { TripFormContext } from "@/components/trip-form/context";
import { ExcursionBox } from "@/components/trip-form/ExcursionBox";
import { StopFields, StopHead } from "@/components/trip-form/StopRow";
import { useTripStops, type DraftExcursion } from "@/components/trip-form/use-trip-stops";

export function TripForm({
  trip,
  title,
  units,
  home,
  photoCount = 0,
  wish,
}: {
  trip?: Trip;
  /** "Ya lo visité": a new trip that starts at this place; saving takes it off the list. */
  wish?: Wish;
  title: string;
  units: Units;
  home: Home | null;
  photoCount?: number;
}) {
  const t = useTranslations("editor");
  const te = useTranslations("errors");
  const tc = useTranslations("common");
  const tf = useTranslations("fromPhotos");
  const locale = useLocale();
  const [state, action, pending] = useActionState<SaveState, FormData>(saveTrip, {});
  const [name, setName] = useState(trip?.title ?? wish?.place_name ?? "");
  const [description, setDescription] = useState(trip?.description ?? wish?.note ?? "");
  const [start, setStart] = useState(trip?.start_date ?? "");
  const [end, setEnd] = useState(trip?.end_date ?? "");
  // Sharing is set on the trip page ("Compartir con enlace"); saving keeps whatever it was.
  const isPublic = trip?.is_public ?? false;
  const [fromHome, setFromHome] = useState(trip?.from_home ?? true);
  // After Ida is picked in the calendar, Vuelta's calendar opens next.
  const [endOpen, setEndOpen] = useState(false);
  // The excursion whose name box or "Mover a otra base" is open.
  const [naming, setNaming] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [ask, confirmDialog] = useConfirm();
  // Saving or "Sí, eliminar" on its way: nothing else can be pressed until it's back.
  const [sending, setSending] = useState(false);
  const busy = pending || sending;
  // Photos chosen in the box: they upload after the trip saves.
  const [photos, setPhotos] = useState<File[]>([]);
  const saveButton = useRef<HTMLButtonElement>(null);
  const fe = state.fieldErrors ?? {};
  const err = (key?: string) => (key ? te(key as Parameters<typeof te>[0]) : "");

  const ts = useTripStops({ trip, wish, end });
  const {
    stops,
    excursions,
    merge,
    addPlace,
    newExcursion,
    ordered,
    main,
    placesOf,
    dated,
    excursionsOf,
    offer,
    makeExcursion,
    keepTwoVisits,
    answeredNo,
    askAgain,
  } = ts;
  // The trip's days, highlighted in every calendar (Ida alone is enough to start).
  const span = start ? { from: start, to: end && end >= start ? end : start } : undefined;

  const payload = JSON.stringify({
    id: trip?.id ?? "",
    title: name,
    description,
    start_date: start,
    end_date: end,
    is_public: isPublic,
    from_home: fromHome,
    stops: ordered.map(({ key: _key, fromRoute: _from, ...s }) => s), // eslint-disable-line @typescript-eslint/no-unused-vars
    excursions: excursions.filter((e) => placesOf(e.id).length).map(dated),
    merge,
  });
  const dist = distance(tripKm({ stops: ordered, from_home: fromHome }, home), units);
  const preview = [
    {
      id: "draft",
      title: name || t("previewTitle"),
      from_home: fromHome,
      stops: ordered.map((s) => ({
        tripId: "draft",
        title: name || t("previewTitle"),
        place: s.place_name,
        lat: s.lat,
        lng: s.lng,
        excursion_id: s.excursion_id,
      })),
    },
  ];
  // Contradicting dates, checked as you type (and again on save).
  const problems = dateProblems({ start_date: start, end_date: end, stops: ordered });
  const sent = excursions.filter((e) => placesOf(e.id).length).map(dated);
  const outings = excursionProblems({ end_date: end, stops: ordered, excursions: sent });
  const excursionMessage = (e: DraftExcursion) => {
    const k = sent.findIndex((x) => x.id === e.id);
    const key = (f: string) => `excursions.${k}.${f}`;
    const error =
      outings.errors[key("left_on")] ?? outings.errors[key("back_on")] ?? fe[key("left_on")] ?? fe[key("back_on")];
    return error ? { error } : { warning: outings.warnings[key("left_on")] };
  };
  const live = { ...problems.errors, ...outings.errors };
  const stopError = (i: number) =>
    live[`stops.${i}.arrived_on`] ??
    live[`stops.${i}.departed_on`] ??
    fe[`stops.${i}.departed_on`] ??
    fe[`stops.${i}.arrived_on`] ??
    fe[`stops.${i}.place_name`];
  const stopWarning = (i: number) => problems.warnings[`stops.${i}.arrived_on`];
  const outside = Object.values(live).includes("stopOutsideTrip");
  const fit = outside ? stopsSpan(ordered) : null;
  const endError = live.end_date ?? fe.end_date;

  // Moving Ida past Vuelta moves Vuelta too, keeping the trip's length.
  const changeStart = (iso: string) => {
    if (iso && end && end < iso) {
      const days = start && end >= start ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) : 0;
      setEnd(new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10));
    }
    setStart(iso);
  };

  // Saved with photos waiting: upload them here; "Listo" opens the trip when they are in.
  if (state.savedId) {
    return (
      <>
        <p className="mb-1.5 text-ui text-soft">{name}</p>
        <h1 className="mb-6 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
          {tf("uploadingTitle")}
        </h1>
        <PhotoUploader tripId={state.savedId} initialFiles={photos} />
      </>
    );
  }

  const form = { ts, span, err, live, stopError, stopWarning, excursionMessage, ask, naming, setNaming };

  return (
    <TripFormContext.Provider value={form}>
      <form
        action={action}
        onSubmit={(e) => {
          // Only Save needs these checks; "Sí, eliminar" is a button of this form too.
          if ((e.nativeEvent as SubmitEvent).submitter !== saveButton.current) return;
          // Don't send dates that contradict each other; their messages are already showing.
          if (Object.keys(live).length) {
            e.preventDefault();
            document.querySelector("[data-date-error]")?.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }}
        onKeyDown={(e) => {
          // Enter in a one-line box would save the whole trip mid-edit (the browser's default).
          // Save only with the button. Text areas keep Enter for new lines; place search uses
          // Enter to pick a result and handles it before this.
          const el = e.target as HTMLElement;
          if (e.key === "Enter" && el instanceof HTMLInputElement && !e.nativeEvent.isComposing) e.preventDefault();
        }}
      >
        <input type="hidden" name="payload" value={payload} />
        {wish && !trip && <input type="hidden" name="wish" value={wish.id} />}
        {/* Outside the fieldset below, so saving never disables its buttons. */}
        {confirmDialog}
        {/* While saving or deleting, every field and button waits, so nothing changes half-way. */}
        <FormSending onChange={setSending} />
        <fieldset disabled={busy} aria-busy={busy || undefined} className="contents">
          {photos.length > 0 && <input type="hidden" name="withPhotos" value="1" />}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[clamp(34px,4.5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">{title}</h1>
            <div className="flex flex-wrap gap-2.5">
              {busy ? (
                <Button disabled icon="x">
                  {tc("cancel")}
                </Button>
              ) : (
                <ButtonLink href={trip ? `/trips/${trip.id}` : "/atlas"} icon="x">
                  {tc("cancel")}
                </ButtonLink>
              )}
              <Button ref={saveButton} type="submit" variant="primary" icon="save" busy={pending}>
                {pending ? t("saving") : photos.length ? t("saveWithPhotos", { count: photos.length }) : t("save")}
              </Button>
            </div>
          </div>
          <Alert as="p" bare variant="destructive" className="mb-3 min-h-5 text-sm text-danger">
            {err(state.error)}
          </Alert>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
            <div className="grid content-start gap-[18px]">
              <Field>
                <FieldLabel htmlFor="title">{t("name")}</FieldLabel>
                <Input
                  id="title"
                  required
                  maxLength={120}
                  placeholder={t("namePlaceholder")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {fe.title && <span className="text-meta font-normal text-danger">{err(fe.title)}</span>}
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="start">{t("from")}</FieldLabel>
                  <DateField
                    id="start"
                    value={start}
                    onChange={changeStart}
                    span={span}
                    onPicked={(iso) => {
                      if (!end || end < iso) setEndOpen(true);
                    }}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="end">{t("to")}</FieldLabel>
                  <DateField
                    id="end"
                    min={start || undefined}
                    value={end}
                    onChange={setEnd}
                    span={span}
                    align="end"
                    open={endOpen}
                    onOpenChange={setEndOpen}
                  />
                  {endError && (
                    <span data-date-error className="text-meta font-normal text-danger">
                      {err(endError)}
                    </span>
                  )}
                </Field>
              </div>
              {fit && (
                <Alert
                  bare
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-danger-tint px-4 py-3 text-ui"
                >
                  <span className="text-danger">{t("datesOutside")}</span>
                  <Button
                    onClick={() => {
                      setStart(fit.from);
                      setEnd(fit.to);
                    }}
                    variant="outline"
                    size="sm"
                    icon="calendar"
                  >
                    {fit.from === fit.to
                      ? t("fitTripDay", { day: formatDay(fit.from, locale) })
                      : t("fitTripDates", { from: formatDay(fit.from, locale), to: formatDay(fit.to, locale) })}
                  </Button>
                </Alert>
              )}
              <Field>
                <FieldLabel htmlFor="description">{t("description")}</FieldLabel>
                <Textarea
                  id="description"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>

              <fieldset className="grid gap-3 rounded-card border border-line bg-mist/40 p-4">
                <legend className="px-1.5 text-lg font-extrabold">{t("route")}</legend>
                <PlaceSearch onPick={addPlace} autoFocus={!trip} />
                {stops.length === 0 ? (
                  <p className="text-soft">{t("noPlaces")}</p>
                ) : (
                  <ol className="grid gap-2">
                    {main.map((s, n) => (
                      <li key={s.key} className="grid gap-3 rounded-lg border border-line bg-surface p-3">
                        <StopHead s={s} n={n} />
                        <StopFields s={s} />
                        {excursionsOf(s).map((e) => (
                          <ExcursionBox key={e.id} e={e} base={s} />
                        ))}
                        <Button
                          onClick={() => {
                            const id = newExcursion(s);
                            requestAnimationFrame(() => document.getElementById(`add-${id}`)?.focus());
                          }}
                          size="sm"
                          icon={<Icon name="loop" size={16} />}
                          className="justify-self-start border-dashed"
                        >
                          {t("newExcursion", { place: s.place_name })}
                        </Button>
                        {answeredNo(s) && offer?.again.key !== s.key && (
                          <p className="flex flex-wrap items-center gap-x-2 text-meta text-soft">
                            {t("twoVisitsChosen")}
                            <button
                              type="button"
                              className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-primary underline"
                              onClick={() => askAgain(answeredNo(s)!)}
                            >
                              {t("askAgain")}
                            </button>
                          </p>
                        )}
                        {offer?.again.key === s.key && (
                          <Alert bare className="grid gap-2.5 rounded-card bg-mist-strong/60 px-4 py-3">
                            <p className="text-ui">
                              {t("returnPrompt", {
                                place: offer.base.place_name,
                                places: new Intl.ListFormat(locale, { type: "conjunction" }).format(
                                  offer.between.map((b) => b.place_name),
                                ),
                              })}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                onClick={makeExcursion}
                                variant="primary"
                                size="sm"
                                icon={<Icon name="loop" size={16} />}
                              >
                                {t("returnYes")}
                              </Button>
                              <Button onClick={keepTwoVisits} variant="outline" size="sm">
                                {t("returnNo")}
                              </Button>
                            </div>
                          </Alert>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                <p className="text-meta text-soft">{t("routeHint")}</p>
                <label className="flex min-h-11 items-start gap-3 border-t border-line pt-3">
                  <Checkbox className="mt-0.5" checked={fromHome} onCheckedChange={setFromHome} />
                  <span className="grid gap-0.5">
                    <span className="font-semibold">{t("fromHome")}</span>
                    <span className="text-meta text-soft">
                      {home
                        ? t("fromHomeHint", { home: home.name })
                        : t.rich("noHome", { link: (chunks) => <Link href="/settings#home">{chunks}</Link> })}
                    </span>
                  </span>
                </label>
                {fe.stops && <p className="text-sm text-danger">{err(fe.stops)}</p>}
              </fieldset>
            </div>

            <aside className="grid content-start gap-3 lg:sticky lg:top-5 lg:self-start">
              <div className="overflow-hidden rounded-card border border-line">
                <AtlasMap trips={preview} className="h-[clamp(260px,36vw,420px)]" home={home} />
              </div>
              <p className="text-sm text-soft">
                {t("summary", { count: stops.length })}
                {dist > 0 ? ` · ${t("summaryDist", { n: dist.toLocaleString(locale), units })}` : ""}
              </p>
              <div className="mt-2">
                <PhotoPicker files={photos} onChange={setPhotos} photoCount={photoCount} />
              </div>
              {trip && (
                <div className="mt-4">
                  {confirmDelete ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{t("deleteConfirm")}</span>
                      <SubmitButton
                        icon="trash"
                        formAction={deleteTrip.bind(null, trip.id)}
                        size="sm"
                        variant="destructive"
                      >
                        {t("deleteYes")}
                      </SubmitButton>
                      <Button onClick={() => setConfirmDelete(false)} size="sm" icon="x">
                        {t("deleteNo")}
                      </Button>
                    </div>
                  ) : (
                    <Button onClick={() => setConfirmDelete(true)} variant="destructive" size="sm" icon="trash">
                      {t("delete")}
                    </Button>
                  )}
                </div>
              )}
            </aside>
          </div>
        </fieldset>
      </form>
    </TripFormContext.Provider>
  );
}

/** Tells the form whether any of its submissions (save or delete) is still on its way. */
function FormSending({ onChange }: { onChange: (sending: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => onChange(pending), [pending, onChange]);
  return null;
}
