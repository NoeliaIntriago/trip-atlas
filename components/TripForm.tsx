"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { deleteTrip, saveTrip, type SaveState } from "@/app/trips/actions";
import { AtlasMap } from "@/components/AtlasMap";
import { PlaceSearch } from "@/components/PlaceSearch";
import { pathKm } from "@/lib/geo";
import type { Place, Trip } from "@/lib/types";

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
  notes: string;
};

let seq = 0;
const newKey = () => `s${Date.now().toString(36)}${seq++}`;

export function TripForm({ trip }: { trip?: Trip }) {
  const t = useTranslations("editor");
  const te = useTranslations("errors");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [state, action, pending] = useActionState<SaveState, FormData>(saveTrip, {});
  const [title, setTitle] = useState(trip?.title ?? "");
  const [description, setDescription] = useState(trip?.description ?? "");
  const [start, setStart] = useState(trip?.start_date ?? "");
  const [end, setEnd] = useState(trip?.end_date ?? "");
  const [isPublic, setIsPublic] = useState(trip?.is_public ?? false);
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
      notes: s.notes ?? "",
    })),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fe = state.fieldErrors ?? {};
  const err = (key?: string) => (key ? te(key as Parameters<typeof te>[0]) : "");

  const addPlace = (p: Place) =>
    setStops((list) => [
      ...list,
      { key: newKey(), id: "", place_name: p.name, region: p.region, country: p.country, country_code: p.country_code, lat: p.lat, lng: p.lng, arrived_on: "", notes: "" },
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

  const payload = JSON.stringify({
    id: trip?.id ?? "",
    title,
    description,
    start_date: start,
    end_date: end,
    is_public: isPublic,
    stops: stops.map(({ key: _key, ...s }) => s), // eslint-disable-line @typescript-eslint/no-unused-vars
  });
  const km = Math.round(pathKm(stops));
  const preview = [
    {
      id: "draft",
      title: title || t("previewTitle"),
      stops: stops.map((s) => ({ tripId: "draft", title: title || t("previewTitle"), place: s.place_name, lat: s.lat, lng: s.lng })),
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form action={action} className="grid content-start gap-4">
        <input type="hidden" name="payload" value={payload} />
        <label className="field">
          {t("name")}
          <input id="title" required maxLength={120} placeholder={t("namePlaceholder")} value={title} onChange={(e) => setTitle(e.target.value)} />
          {fe.title && <span className="text-pin font-normal">{err(fe.title)}</span>}
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="field">
            {t("from")}
            <input id="start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="field">
            {t("to")}
            <input id="end" type="date" min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} />
            {fe.end_date && <span className="text-pin font-normal">{err(fe.end_date)}</span>}
          </label>
        </div>
        <label className="field">
          {t("description")}
          <textarea id="description" rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>

        <fieldset className="panel grid gap-3">
          <legend className="px-1 font-display text-xl">{t("route")}</legend>
          <PlaceSearch onPick={addPlace} autoFocus={!trip} />
          {stops.length === 0 ? (
            <p className="text-soft">{t("noPlaces")}</p>
          ) : (
            <ol className="grid gap-2">
              {stops.map((s, i) => (
                <li key={s.key} className="grid gap-2 rounded-xl border border-line p-3">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-pin text-xs font-bold text-white">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{s.place_name}</div>
                      <div className="text-sm text-soft">{[s.region, s.country].filter(Boolean).join(", ")}</div>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" className="btn btn-sm px-2.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("moveEarlier", { place: s.place_name })}>↑</button>
                      <button type="button" className="btn btn-sm px-2.5" onClick={() => move(i, 1)} disabled={i === stops.length - 1} aria-label={t("moveLater", { place: s.place_name })}>↓</button>
                      <button type="button" className="btn btn-sm px-2.5" onClick={() => remove(s.key)} aria-label={t("remove", { place: s.place_name })}>✕</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
                    <label className="field">
                      {t("arrived")}
                      <input type="date" id={`arrived-${s.key}`} value={s.arrived_on} onChange={(e) => update(s.key, { arrived_on: e.target.value })} />
                    </label>
                    <label className="field">
                      {t("note")}
                      <input id={`note-${s.key}`} maxLength={2000} placeholder={t("optional")} value={s.notes} onChange={(e) => update(s.key, { notes: e.target.value })} />
                    </label>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {fe.stops && <p className="text-sm text-pin">{err(fe.stops)}</p>}
        </fieldset>

        <label className="flex min-h-11 items-center gap-3">
          <input id="public" type="checkbox" className="size-5 accent-pin" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          <span>{t("public")}</span>
        </label>

        <p role="alert" className="min-h-5 text-sm text-pin">{err(state.error)}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? t("saving") : t("save")}</button>
          <Link href="/atlas" className="btn">{tc("cancel")}</Link>
        </div>
      </form>

      <aside className="grid content-start gap-3 lg:sticky lg:top-5 lg:self-start">
        <div className="overflow-hidden rounded-2xl">
          <AtlasMap trips={preview} className="h-[clamp(260px,40vw,440px)]" />
        </div>
        <p className="text-sm text-soft">
          {t("summary", { count: stops.length })}
          {km > 0 ? ` · ${t("summaryKm", { km: km.toLocaleString(locale) })}` : ""}
        </p>
        {trip && (
          <form action={deleteTrip} className="mt-4">
            <input type="hidden" name="id" value={trip.id} />
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>{t("deleteConfirm")}</span>
                <button type="submit" className="btn btn-sm border-pin text-pin">{t("deleteYes")}</button>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>{t("deleteNo")}</button>
              </div>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(true)}>{t("delete")}</button>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}
