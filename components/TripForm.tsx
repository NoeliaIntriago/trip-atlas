"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useRef, useState } from "react";
import { deleteTrip, saveTrip, type SaveState } from "@/app/trips/actions";
import { AtlasMap } from "@/components/AtlasMap";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PhotoUploader } from "@/components/PhotoUploader";
import { PlaceSearch } from "@/components/PlaceSearch";
import { DateField } from "@/components/ui/DateField";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { departures, distance, formatDay, tripKm } from "@/lib/geo";
import type { Home, Place, Trip, Units } from "@/lib/types";
import { dateProblems, stopsSpan } from "@/lib/validation";

type DraftStop = {
  key: string;
  id: string;
  place_name: string;
  region: string | null;
  country: string | null;
  country_code: string | null;
  lat: number;
  lng: number;
  arrived_on: string;
  /** Only what was typed in. Empty means "use the next arrival" (or the return date). */
  departed_on: string;
  notes: string;
};

let seq = 0;
const newKey = () => `s${Date.now().toString(36)}${seq++}`;

export function TripForm({
  trip,
  title,
  units,
  home,
  photoCount = 0,
}: {
  trip?: Trip;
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
  const [name, setName] = useState(trip?.title ?? "");
  const [description, setDescription] = useState(trip?.description ?? "");
  const [start, setStart] = useState(trip?.start_date ?? "");
  const [end, setEnd] = useState(trip?.end_date ?? "");
  const [isPublic, setIsPublic] = useState(trip?.is_public ?? false);
  const [fromHome, setFromHome] = useState(trip?.from_home ?? true);
  // After Ida is picked in the calendar, Vuelta's calendar opens next.
  const [endOpen, setEndOpen] = useState(false);
  const [stops, setStops] = useState<DraftStop[]>(
    (trip?.stops ?? []).map((s) => ({
      key: s.id,
      id: s.id,
      place_name: s.place_name,
      region: s.region,
      country: s.country,
      country_code: s.country_code,
      lat: s.lat,
      lng: s.lng,
      arrived_on: s.arrived_on ?? "",
      departed_on: s.departed_on ?? "",
      notes: s.notes ?? "",
    })),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Photos chosen in the box: they upload after the trip saves.
  const [photos, setPhotos] = useState<File[]>([]);
  const saveButton = useRef<HTMLButtonElement>(null);
  const fe = state.fieldErrors ?? {};
  const err = (key?: string) => (key ? te(key as Parameters<typeof te>[0]) : "");

  const addPlace = (p: Place) =>
    setStops((list) => [
      ...list,
      {
        key: newKey(),
        id: "",
        place_name: p.name,
        region: p.region,
        country: p.country,
        country_code: p.country_code,
        lat: p.lat,
        lng: p.lng,
        arrived_on: "",
        departed_on: "",
        notes: "",
      },
    ]);
  const update = (key: string, patch: Partial<DraftStop>) =>
    setStops((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) =>
    setStops((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (key: string) => setStops((list) => list.filter((s) => s.key !== key));

  // What each departure shows: the typed date, else the next arrival, else the return date.
  const shownDepartures = departures(
    stops.map((s) => ({ arrived_on: s.arrived_on || null, departed_on: s.departed_on || null })),
    end || null,
  );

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
    stops: stops.map(({ key: _key, ...s }) => s), // eslint-disable-line @typescript-eslint/no-unused-vars
  });
  const dist = distance(tripKm({ stops, from_home: fromHome }, home), units);
  const preview = [
    {
      id: "draft",
      title: name || t("previewTitle"),
      from_home: fromHome,
      stops: stops.map((s) => ({
        tripId: "draft",
        title: name || t("previewTitle"),
        place: s.place_name,
        lat: s.lat,
        lng: s.lng,
      })),
    },
  ];
  // The greyed suggestion for a stop's Salida, never before its Llegada.
  const suggestDeparture = (i: number) => {
    const d = shownDepartures[i] || "";
    const a = stops[i].arrived_on;
    return a && d && d < a ? a : d;
  };

  // Contradicting dates, checked as you type (and again on save).
  const problems = dateProblems({ start_date: start, end_date: end, stops });
  const live = problems.errors;
  const stopError = (i: number) =>
    live[`stops.${i}.arrived_on`] ??
    live[`stops.${i}.departed_on`] ??
    fe[`stops.${i}.departed_on`] ??
    fe[`stops.${i}.arrived_on`] ??
    fe[`stops.${i}.place_name`];
  const stopWarning = (i: number) => problems.warnings[`stops.${i}.arrived_on`];
  const outside = Object.values(live).includes("stopOutsideTrip");
  const fit = outside ? stopsSpan(stops) : null;
  const endError = live.end_date ?? fe.end_date;

  // Moving Ida past Vuelta moves Vuelta too, keeping the trip's length.
  const changeStart = (iso: string) => {
    if (iso && end && end < iso) {
      const days = start && end >= start ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) : 0;
      setEnd(new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10));
    }
    setStart(iso);
  };

  // Saved with photos waiting: upload them here, then the trip opens.
  if (state.savedId) {
    return (
      <>
        <p className="mb-1.5 text-[15px] text-soft">{name}</p>
        <h1 className="mb-6 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
          {tf("uploadingTitle")}
        </h1>
        <PhotoUploader tripId={state.savedId} initialFiles={photos} />
      </>
    );
  }

  return (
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
      {photos.length > 0 && <input type="hidden" name="withPhotos" value="1" />}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[clamp(34px,4.5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">{title}</h1>
        <div className="flex flex-wrap gap-2.5">
          <Link href={trip ? `/trips/${trip.id}` : "/atlas"} className="btn">
            <Icon name="x" />
            {tc("cancel")}
          </Link>
          <button
            ref={saveButton}
            type="submit"
            className="btn btn-primary"
            disabled={pending}
            aria-busy={pending || undefined}
          >
            {pending ? <Spinner /> : <Icon name="save" />}
            {pending ? t("saving") : photos.length ? t("saveWithPhotos", { count: photos.length }) : t("save")}
          </button>
        </div>
      </div>
      <p role="alert" className="mb-3 min-h-5 text-sm text-danger">
        {err(state.error)}
      </p>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <div className="grid content-start gap-[18px]">
          <label className="field">
            {t("name")}
            <input
              id="title"
              required
              maxLength={120}
              placeholder={t("namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {fe.title && <span className="text-[13px] font-normal text-danger">{err(fe.title)}</span>}
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="field">
              {t("from")}
              <DateField
                id="start"
                value={start}
                onChange={changeStart}
                span={span}
                onPicked={(iso) => {
                  if (!end || end < iso) setEndOpen(true);
                }}
              />
            </label>
            <label className="field">
              {t("to")}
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
                <span data-date-error className="text-[13px] font-normal text-danger">
                  {err(endError)}
                </span>
              )}
            </label>
          </div>
          {fit && (
            <div
              role="status"
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-danger-tint px-4 py-3 text-[15px]"
            >
              <span className="text-danger">{t("datesOutside")}</span>
              <button
                type="button"
                className="btn btn-sm btn-white"
                onClick={() => {
                  setStart(fit.from);
                  setEnd(fit.to);
                }}
              >
                <Icon name="calendar" />
                {fit.from === fit.to
                  ? t("fitTripDay", { day: formatDay(fit.from, locale) })
                  : t("fitTripDates", { from: formatDay(fit.from, locale), to: formatDay(fit.to, locale) })}
              </button>
            </div>
          )}
          <label className="field">
            {t("description")}
            <textarea
              id="description"
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <fieldset className="grid gap-3 rounded-[10px] border border-line bg-mist/40 p-4">
            <legend className="px-1.5 text-lg font-extrabold">{t("route")}</legend>
            <PlaceSearch onPick={addPlace} autoFocus={!trip} />
            {stops.length === 0 ? (
              <p className="text-soft">{t("noPlaces")}</p>
            ) : (
              <ol className="grid gap-2">
                {stops.map((s, i) => (
                  <li key={s.key} className="grid gap-3 rounded-lg border border-line bg-surface p-3">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-[26px] shrink-0 place-items-center rounded-full bg-pin text-[13px] font-extrabold text-white">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold">{s.place_name}</div>
                        <div className="text-[13px] text-soft">{[s.region, s.country].filter(Boolean).join(", ")}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => move(i, -1)}
                          disabled={i === 0}
                          aria-label={t("moveEarlier", { place: s.place_name })}
                        >
                          <Icon name="up" size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => move(i, 1)}
                          disabled={i === stops.length - 1}
                          aria-label={t("moveLater", { place: s.place_name })}
                        >
                          <Icon name="down" size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => remove(s.key)}
                          aria-label={t("remove", { place: s.place_name })}
                        >
                          <Icon name="x" size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_9.5rem_minmax(0,1fr)]">
                      <label className="field text-xs text-soft">
                        {t("arrived")}
                        <DateField
                          span={span}
                          label={t("arrivedAt", { place: s.place_name })}
                          value={s.arrived_on}
                          onChange={(v) => update(s.key, { arrived_on: v })}
                        />
                      </label>
                      <label className="field text-xs text-soft">
                        {t("departed")}
                        <DateField
                          span={span}
                          align="end"
                          label={t("departedFrom", { place: s.place_name })}
                          min={s.arrived_on || undefined}
                          value={s.departed_on || suggestDeparture(i)}
                          onChange={(v) => update(s.key, { departed_on: v })}
                          className={s.departed_on ? "" : "text-soft!"}
                        />
                      </label>
                      <label className="field col-span-2 text-xs text-soft sm:col-span-1">
                        {t("note")}
                        <input
                          id={`note-${s.key}`}
                          maxLength={2000}
                          placeholder={t("optional")}
                          value={s.notes}
                          onChange={(e) => update(s.key, { notes: e.target.value })}
                        />
                      </label>
                    </div>
                    {stopError(i) ? (
                      <p
                        data-date-error={
                          (live[`stops.${i}.arrived_on`] ?? live[`stops.${i}.departed_on`]) ? "" : undefined
                        }
                        className="text-[13px] text-danger"
                      >
                        {err(stopError(i))}
                      </p>
                    ) : (
                      stopWarning(i) && <p className="text-[13px] text-soft">{err(stopWarning(i))}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
            <p className="text-[13px] text-soft">{t("routeHint")}</p>
            <label className="flex min-h-11 items-start gap-3 border-t border-line pt-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-accent"
                checked={fromHome}
                onChange={(e) => setFromHome(e.target.checked)}
              />
              <span className="grid gap-0.5">
                <span className="font-semibold">{t("fromHome")}</span>
                <span className="text-[13px] text-soft">
                  {home
                    ? t("fromHomeHint", { home: home.name })
                    : t.rich("noHome", { link: (chunks) => <Link href="/settings#home">{chunks}</Link> })}
                </span>
              </span>
            </label>
            {fe.stops && <p className="text-sm text-danger">{err(fe.stops)}</p>}
          </fieldset>

          <label className="flex min-h-11 items-center gap-3">
            <input
              id="public"
              type="checkbox"
              className="size-5 accent-accent"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            <span>{t("public")}</span>
          </label>
        </div>

        <aside className="grid content-start gap-3 lg:sticky lg:top-5 lg:self-start">
          <div className="overflow-hidden rounded-[10px] border border-line">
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
                    className="btn btn-sm btn-danger"
                  >
                    {t("deleteYes")}
                  </SubmitButton>
                  <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                    <Icon name="x" />
                    {t("deleteNo")}
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>
                  <Icon name="trash" />
                  {t("delete")}
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}
