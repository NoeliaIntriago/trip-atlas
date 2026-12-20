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
import { Icon } from "@/components/ui/Icon";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { findReturn, nightsAway, saveOrder } from "@/lib/excursions";
import { departures, distance, formatDay, haversineKm, tripKm } from "@/lib/geo";
import type { Home, Place, Trip, Units, Wish } from "@/lib/types";
import { dateProblems, excursionProblems, stopsSpan } from "@/lib/validation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";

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
  /** The excursion this stop is a place of; "" for bases and other stops. */
  excursion_id: string;
  /** Moved into its excursion from the route: removing it puts it back there. */
  fromRoute?: boolean;
};

type DraftExcursion = { id: string; base_stop_id: string; left_on: string; back_on: string; name: string };

let seq = 0;
const newKey = () => `s${Date.now().toString(36)}${seq++}`;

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
  const [stops, setStops] = useState<DraftStop[]>(
    // From a wish, its id is reused for the new stop: already random, and the same on the
    // server and in the browser (a new one here would differ between the two).
    (
      trip?.stops ?? (wish ? [{ ...wish, arrived_on: null, departed_on: null, notes: null, excursion_id: null }] : [])
    ).map((s) => ({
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
      excursion_id: s.excursion_id ?? "",
    })),
  );
  const [excursions, setExcursions] = useState<DraftExcursion[]>(
    (trip?.excursions ?? []).map((e) => ({
      id: e.id,
      base_stop_id: e.base_stop_id,
      left_on: e.left_on ?? "",
      back_on: e.back_on ?? "",
      name: e.name ?? "",
    })),
  );
  // Second visits merged into their base ({ removed: kept }), so their photos follow on save.
  const [merge, setMerge] = useState<Record<string, string>>({});
  // "No, fueron dos visitas" is remembered for this trip, on this device.
  const noKey = `trip-atlas:two-visits:${trip?.id ?? "new"}`;
  const [twoVisits, setTwoVisits] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      setTwoVisits(new Set(JSON.parse(localStorage.getItem(noKey) ?? "[]")));
    } catch {
      /* nothing remembered */
    }
  }, [noKey]);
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

  const draft = (p: Place, patch: Partial<DraftStop> = {}): DraftStop => ({
    key: newKey(),
    // Made here so an excursion can point to a base saved in the same go.
    id: crypto.randomUUID(),
    place_name: p.name,
    region: p.region,
    country: p.country,
    country_code: p.country_code,
    lat: p.lat,
    lng: p.lng,
    arrived_on: "",
    departed_on: "",
    notes: "",
    excursion_id: "",
    ...patch,
  });
  const addPlace = (p: Place) => setStops((list) => [...list, draft(p)]);
  const addToExcursion = (e: DraftExcursion, p: Place) =>
    // On a day trip each place gets that day.
    setStops((list) => [
      ...list,
      draft(p, {
        excursion_id: e.id,
        arrived_on: dated(e).left_on && dated(e).back_on === dated(e).left_on ? dated(e).left_on : "",
      }),
    ]);
  const update = (key: string, patch: Partial<DraftStop>) =>
    setStops((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const changeExcursion = (id: string, patch: Partial<DraftExcursion>) =>
    setExcursions((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  // Up and down move a stop among its own: the main route, or its excursion's places.
  const move = (key: string, d: -1 | 1) =>
    setStops((list) => {
      const i = list.findIndex((s) => s.key === key);
      const group = list.map((s, k) => [s, k] as const).filter(([s]) => s.excursion_id === list[i].excursion_id);
      const at = group.findIndex(([s]) => s.key === key);
      const other = group[at + d];
      if (!other) return list;
      const next = [...list];
      [next[i], next[other[1]]] = [next[other[1]], next[i]];
      return next;
    });
  // Places of these excursions become normal stops right after their base.
  const unwrap = (list: DraftStop[], ids: string[], baseKey: string) => {
    const freed = list.filter((s) => ids.includes(s.excursion_id)).map((s) => ({ ...s, excursion_id: "" }));
    const rest = list.filter((s) => !ids.includes(s.excursion_id));
    const at = rest.findIndex((s) => s.key === baseKey);
    return [...rest.slice(0, at + 1), ...freed, ...rest.slice(at + 1)];
  };
  // Removing a base keeps its excursions' places, as normal stops where it was.
  const remove = (key: string) => {
    const gone = stops.find((s) => s.key === key);
    if (!gone) return;
    const ids = excursions.filter((e) => e.base_stop_id === gone.id).map((e) => e.id);
    setStops((list) => unwrap(list, ids, key).filter((s) => s.key !== key));
    setExcursions((list) => list.filter((e) => !ids.includes(e.id)));
  };
  const newExcursion = (base: DraftStop) => {
    const id = crypto.randomUUID();
    setExcursions((list) => [...list, { id, base_stop_id: base.id, left_on: "", back_on: "", name: "" }]);
    return id;
  };
  const toNormalStops = (e: DraftExcursion) => {
    const base = stops.find((s) => s.id === e.base_stop_id);
    if (base) setStops((list) => unwrap(list, [e.id], base.key));
    setExcursions((list) => list.filter((x) => x.id !== e.id));
  };
  // Out of its excursion: a normal stop again, right after the base it left from.
  const takeOut = (p: DraftStop) => {
    // Moved in from the route: back to the spot it had there.
    if (p.fromRoute) return update(p.key, { excursion_id: "", fromRoute: false });
    const base = stops.find((s) => s.id === excursions.find((e) => e.id === p.excursion_id)?.base_stop_id);
    setStops((list) => {
      const rest = list.filter((s) => s.key !== p.key);
      const at = base ? rest.findIndex((s) => s.key === base.key) + 1 : rest.length;
      return [...rest.slice(0, at), { ...p, excursion_id: "" }, ...rest.slice(at)];
    });
  };
  // Two excursions that were really one: the later one's places join the earlier one.
  const joinExcursions = (keep: DraftExcursion, gone: DraftExcursion) => {
    const a = dated(keep);
    const b = dated(gone);
    setStops((list) => list.map((s) => (s.excursion_id === gone.id ? { ...s, excursion_id: keep.id } : s)));
    setExcursions((list) =>
      list
        .filter((x) => x.id !== gone.id)
        .map((x) =>
          x.id === keep.id && (keep.left_on || keep.back_on)
            ? {
                ...x,
                left_on: [a.left_on, b.left_on].filter(Boolean).sort()[0] ?? "",
                back_on: [a.back_on, b.back_on].filter(Boolean).sort().at(-1) ?? "",
              }
            : x,
        ),
    );
  };
  const deleteExcursion = (e: DraftExcursion) => {
    setStops((list) => list.filter((s) => s.excursion_id !== e.id));
    setExcursions((list) => list.filter((x) => x.id !== e.id));
  };

  // Saved and shown in this order: each base, then its excursions with their places.
  const ordered = saveOrder(stops, excursions);
  const main = ordered.filter((s) => !s.excursion_id);
  const placesOf = (id: string) => ordered.filter((s) => s.excursion_id === id);
  // An excursion's days: the ones typed in, else the first and last day of its places.
  const dated = (e: DraftExcursion): DraftExcursion => {
    const days = placesOf(e.id)
      .flatMap((p) => [p.arrived_on, p.departed_on])
      .filter(Boolean)
      .sort();
    const left_on = e.left_on || days[0] || "";
    return { ...e, left_on, back_on: e.back_on || (e.left_on ? "" : days.at(-1)) || left_on };
  };
  const excursionsOf = (base: DraftStop) =>
    excursions
      .filter((e) => e.base_stop_id === base.id)
      .sort((a, b) => (dated(a).left_on || "9999").localeCompare(dated(b).left_on || "9999"));
  const indexOf = (key: string) => ordered.findIndex((s) => s.key === key);

  // What each departure shows: the typed date, else the next arrival, else the return date
  // (inside an excursion: the next place's arrival, else the day back to the base).
  const mainDepartures = departures(
    main.map((s) => ({ arrived_on: s.arrived_on || null, departed_on: s.departed_on || null })),
    end || null,
  );
  const shownDeparture = (s: DraftStop) => {
    if (!s.excursion_id) return mainDepartures[main.indexOf(s)] || "";
    const places = placesOf(s.excursion_id);
    const e = excursions.find((x) => x.id === s.excursion_id);
    return places[places.indexOf(s) + 1]?.arrived_on || e?.back_on || e?.left_on || "";
  };

  // "Volviste a Cuenca": offered when a stop repeats an earlier one with plain stops between.
  const back = findReturn(main, twoVisits);
  const offer = back && back.between.every((s) => !excursions.some((e) => e.base_stop_id === s.id)) ? back : null;
  const makeExcursion = () => {
    if (!offer) return;
    const id = crypto.randomUUID();
    const keys = new Set(offer.between.map((s) => s.key));
    const last = offer.between[offer.between.length - 1];
    setExcursions((list) => [
      ...list,
      {
        id,
        base_stop_id: offer.base.id,
        left_on: offer.between[0].arrived_on || shownDeparture(offer.base),
        back_on: offer.again.arrived_on || last.departed_on || "",
        name: "",
      },
    ]);
    setStops((list) =>
      list
        .filter((s) => s.key !== offer.again.key)
        .map((s) =>
          keys.has(s.key)
            ? { ...s, excursion_id: id }
            : s.key === offer.base.key
              ? {
                  // The base's stay now runs to when you left it the second time.
                  ...s,
                  departed_on: offer.again.departed_on || s.departed_on,
                  notes: [s.notes, offer.again.notes].filter(Boolean).join("\n"),
                }
              : s,
        ),
    );
    if (trip?.stops.some((s) => s.id === offer.again.id)) setMerge((m) => ({ ...m, [offer.again.id]: offer.base.id }));
  };
  const rememberTwoVisits = (next: Set<string>) => {
    setTwoVisits(next);
    try {
      localStorage.setItem(noKey, JSON.stringify([...next]));
    } catch {
      /* private mode: asked again next time */
    }
  };
  const keepTwoVisits = () => offer && rememberTwoVisits(new Set(twoVisits).add(`${offer.base.id}:${offer.again.id}`));
  // "No, fueron dos visitas" answered for this stop: offer to take it back.
  const answeredNo = (s: DraftStop) => [...twoVisits].find((pair) => pair.endsWith(`:${s.id}`));
  const askAgain = (pair: string) => {
    const next = new Set(twoVisits);
    next.delete(pair);
    rememberTwoVisits(next);
  };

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
  // The greyed suggestion for a stop's Salida, never before its Llegada.
  const suggestDeparture = (s: DraftStop) => {
    const d = shownDeparture(s);
    const a = s.arrived_on;
    return a && d && d < a ? a : d;
  };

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

  // One stop's title row: number (or hollow dot inside an excursion), name, and its buttons.
  const stopHead = (s: DraftStop, n?: number) => {
    const group = s.excursion_id ? placesOf(s.excursion_id) : main;
    const at = group.indexOf(s);
    return (
      <div className="flex items-start gap-3">
        {n === undefined ? (
          <span aria-hidden="true" className="mt-1 size-3.5 shrink-0 rounded-full border-3 border-pin bg-surface" />
        ) : (
          <span className="mt-0.5 grid size-[26px] shrink-0 place-items-center rounded-full bg-pin text-meta font-extrabold text-white">
            {n + 1}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="font-bold">{s.place_name}</div>
          <div className="text-meta text-soft">
            {[s.region, s.country].filter(Boolean).join(", ")}
            {n !== undefined && excursionsOf(s).length > 0 && ` · ${t("baseTag")}`}
          </div>
        </div>
        <div className="flex gap-1.5">
          <Button
            size="icon"
            onClick={() => move(s.key, -1)}
            disabled={at === 0}
            aria-label={t("moveEarlier", { place: s.place_name })}
            icon={<Icon name="up" size={16} />}
          />
          <Button
            size="icon"
            onClick={() => move(s.key, 1)}
            disabled={at === group.length - 1}
            aria-label={t("moveLater", { place: s.place_name })}
            icon={<Icon name="down" size={16} />}
          />
          {s.excursion_id && (
            // Back to the main route; × deletes it from the trip.
            <Button
              size="icon"
              onClick={() => takeOut(s)}
              aria-label={t(s.fromRoute ? "backToRoute" : "takeOut", { place: s.place_name })}
              title={t(s.fromRoute ? "backToRoute" : "takeOut", { place: s.place_name })}
              icon={<Icon name="undo" size={16} />}
            />
          )}
          {!s.fromRoute && (
            <Button
              size="icon"
              onClick={() => remove(s.key)}
              aria-label={t(s.excursion_id ? "deleteStop" : "remove", { place: s.place_name })}
              icon={<Icon name="x" size={16} />}
            />
          )}
        </div>
      </div>
    );
  };

  // A stop's Llegada, Salida and note, with any date message under them.
  const stopFields = (s: DraftStop) => {
    const i = indexOf(s.key);
    return (
      <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_9.5rem_minmax(0,1fr)]">
          <Field>
            <FieldLabel htmlFor={`arrived-${s.key}`} className="text-xs text-soft">
              {t("arrived")}
            </FieldLabel>
            <DateField
              id={`arrived-${s.key}`}
              span={span}
              label={t("arrivedAt", { place: s.place_name })}
              value={s.arrived_on}
              onChange={(v) => update(s.key, { arrived_on: v })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`departed-${s.key}`} className="text-xs text-soft">
              {t("departed")}
            </FieldLabel>
            <DateField
              id={`departed-${s.key}`}
              span={span}
              align="end"
              label={t("departedFrom", { place: s.place_name })}
              min={s.arrived_on || undefined}
              value={s.departed_on || suggestDeparture(s)}
              onChange={(v) => update(s.key, { departed_on: v })}
              className={s.departed_on ? "" : "text-soft!"}
            />
          </Field>
          <Field className="col-span-2 sm:col-span-1">
            <FieldLabel htmlFor={`note-${s.key}`} className="text-xs text-soft">
              {t("note")}
            </FieldLabel>
            <Input
              id={`note-${s.key}`}
              maxLength={2000}
              placeholder={t("optional")}
              value={s.notes}
              onChange={(e) => update(s.key, { notes: e.target.value })}
            />
          </Field>
        </div>
        {stopError(i) ? (
          <p
            data-date-error={(live[`stops.${i}.arrived_on`] ?? live[`stops.${i}.departed_on`]) ? "" : undefined}
            className="text-meta text-danger"
          >
            {err(stopError(i))}
          </p>
        ) : (
          stopWarning(i) && <p className="text-meta text-soft">{err(stopWarning(i))}</p>
        )}
      </>
    );
  };

  // An excursion inside its base: dates, places, "Agregar parada" and "Más opciones".
  const excursionBox = (e: DraftExcursion, base: DraftStop) => {
    const places = placesOf(e.id);
    const when = dated(e);
    const nights = when.left_on ? nightsAway(when) : null;
    const kind = nights === 0 ? t("excursionDay") : nights ? t("excursionNights", { count: nights }) : t("excursion");
    const message = excursionMessage(e);
    const otherBases = main.filter((m) => m.key !== base.key);
    // The excursion before it from the same base; offered to join when they share a day.
    const siblings = excursionsOf(base);
    const before = siblings[siblings.indexOf(e) - 1];
    const sameDay =
      before &&
      when.left_on &&
      dated(before).left_on &&
      dated(before).left_on <= when.back_on &&
      dated(before).back_on >= when.left_on;
    // Plain stops later on the route that may have been part of this excursion.
    // Not the base itself again: coming back to it is the end of the excursion, not a place of it.
    const later = main.slice(main.indexOf(base) + 1).filter((m) => !excursionsOf(m).length && haversineKm(m, base) > 3);
    return (
      <section
        key={e.id}
        aria-label={e.name || kind}
        className="grid gap-3 rounded-card border border-line bg-mist p-3 sm:ml-[38px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full border-[1.5px] border-line bg-surface text-primary">
              <Icon name="loop" size={16} />
            </span>
            <div>
              <h4 className="font-extrabold">{e.name || kind}</h4>
              <p className="text-meta text-soft">
                {e.name ? `${kind} · ` : ""}
                {nights ? t("sleepsAway", { place: base.place_name }) : t("backTo", { place: base.place_name })}
              </p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button size="icon" icon={<Icon name="more" size={16} />} aria-label={t("moreOptions")} />}
            />
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem
                onClick={() => {
                  setNaming(e.id);
                  // After the menu has closed and handed focus back, so the field keeps it.
                  setTimeout(() => document.getElementById(`name-${e.id}`)?.focus());
                }}
              >
                <Icon name="edit" size={16} />
                {t("nameIt")}
              </DropdownMenuItem>
              {otherBases.length > 0 && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Icon name="right" size={16} />
                    {t("moveToBase")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56">
                    {otherBases.map((m) => (
                      <DropdownMenuItem key={m.key} onClick={() => changeExcursion(e.id, { base_stop_id: m.id })}>
                        <Icon name="pin" size={16} className="text-danger" />
                        {m.place_name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
              {before && (
                <DropdownMenuItem onClick={() => joinExcursions(before, e)}>
                  <Icon name="up" size={16} />
                  {t("joinPrevious")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => toNormalStops(e)}>
                <Icon name="pin" size={16} />
                {t("toNormalStops")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={async () => {
                  // Let the menu close and hand focus back to its button first, so the
                  // confirm box returns focus there and not to a row that is gone.
                  if (places.length) await new Promise((r) => setTimeout(r));
                  const yes =
                    !places.length ||
                    (await ask({
                      title: t("deleteExcursionTitle"),
                      body: t("deleteExcursionBody", { count: places.length }),
                      confirm: t("deleteExcursion"),
                      icon: "trash",
                      danger: true,
                    }));
                  if (yes) deleteExcursion(e);
                }}
              >
                <Icon name="trash" size={16} />
                {t("deleteExcursion")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {(naming === e.id || e.name) && (
          <Field>
            <FieldLabel htmlFor={`name-${e.id}`} className="text-xs text-soft">
              {t("excursionName")}
            </FieldLabel>
            <Input
              id={`name-${e.id}`}
              maxLength={120}
              placeholder={t("excursionNamePlaceholder")}
              value={e.name}
              onChange={(ev) => changeExcursion(e.id, { name: ev.target.value })}
              onBlur={() => setNaming("")}
            />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_9.5rem]">
          <Field>
            <FieldLabel htmlFor={`left-${e.id}`} className="text-xs text-soft">
              {t("departed")}
            </FieldLabel>
            <DateField
              id={`left-${e.id}`}
              span={span}
              label={t("excursionLeft", { place: base.place_name })}
              value={when.left_on}
              className={e.left_on ? "" : "text-soft!"}
              onChange={(v) =>
                changeExcursion(e.id, { left_on: v, back_on: e.back_on && e.back_on >= v ? e.back_on : v })
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`back-${e.id}`} className="text-xs text-soft">
              {t("excursionBack")}
            </FieldLabel>
            <DateField
              id={`back-${e.id}`}
              span={span}
              align="end"
              label={t("excursionBackTo", { place: base.place_name })}
              min={when.left_on || undefined}
              value={when.back_on}
              className={e.back_on ? "" : "text-soft!"}
              onChange={(v) => changeExcursion(e.id, { back_on: v })}
            />
          </Field>
        </div>
        {sameDay ? (
          <Alert bare data-date-error="" className="grid gap-2 rounded-lg bg-surface px-3 py-2.5">
            <p className="text-[14px]">
              {t("sameDayPrompt", {
                places: placesOf(before.id)
                  .map((p) => p.place_name)
                  .join(", "),
              })}
            </p>
            <Button
              onClick={() => joinExcursions(before, e)}
              variant="primary"
              size="sm"
              icon={<Icon name="loop" size={16} />}
              className="justify-self-start"
            >
              {t("joinYes")}
            </Button>
          </Alert>
        ) : message.error ? (
          <p data-date-error="" className="text-meta text-danger">
            {err(message.error)}
          </p>
        ) : (
          message.warning && <p className="text-meta text-soft">{err(message.warning)}</p>
        )}
        {places.length > 0 && (
          <ol className="grid gap-2">
            {places.map((p) => (
              <li key={p.key} className="grid gap-3 rounded-lg border border-line bg-surface p-3">
                {stopHead(p)}
                {stopFields(p)}
              </li>
            ))}
          </ol>
        )}
        {later.length > 0 && (
          <div className="grid gap-1.5">
            <p className="text-meta font-semibold text-soft">{t("moveHere")}</p>
            <div className="flex flex-wrap gap-1.5">
              {later.map((m) => (
                <Button
                  key={m.key}

                  aria-label={t("moveHereStop", { place: m.place_name })}
                  onClick={() => update(m.key, { excursion_id: e.id, fromRoute: true })}
                  variant="outline"
                  size="sm"
                  icon={<Icon name="plus" size={14} />}
                >
                  {m.place_name}
                </Button>
              ))}
            </div>
          </div>
        )}
        <PlaceSearch
          id={`add-${e.id}`}
          label={places.length ? t("addToExcursion") : t("firstOfExcursion", { place: base.place_name })}
          onPick={(pl) => addToExcursion(e, pl)}
        />
      </section>
    );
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
                      {stopHead(s, n)}
                      {stopFields(s)}
                      {excursionsOf(s).map((e) => excursionBox(e, s))}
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
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-primary"
                  checked={fromHome}
                  onChange={(e) => setFromHome(e.target.checked)}
                />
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
  );
}

/** Tells the form whether any of its submissions (save or delete) is still on its way. */
function FormSending({ onChange }: { onChange: (sending: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => onChange(pending), [pending, onChange]);
  return null;
}
