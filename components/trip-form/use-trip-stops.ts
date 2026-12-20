"use client";

import { useEffect, useState } from "react";
import { findReturn, saveOrder } from "@/lib/excursions";
import { departures } from "@/lib/geo";
import type { Place, Trip, Wish } from "@/lib/types";

export type DraftStop = {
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

export type DraftExcursion = { id: string; base_stop_id: string; left_on: string; back_on: string; name: string };

let seq = 0;
const newKey = () => `s${Date.now().toString(36)}${seq++}`;

/**
 * The trip's stops and excursions while it is edited: the lists, every change to them
 * (add, move, take out, join, "Volviste a …"), and what each date field shows.
 */
export function useTripStops({ trip, wish, end }: { trip?: Trip; wish?: Wish; end: string }) {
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

  // The greyed suggestion for a stop's Salida, never before its Llegada.
  const suggestDeparture = (s: DraftStop) => {
    const d = shownDeparture(s);
    const a = s.arrived_on;
    return a && d && d < a ? a : d;
  };

  return {
    stops,
    excursions,
    merge,
    addPlace,
    addToExcursion,
    update,
    changeExcursion,
    move,
    remove,
    newExcursion,
    toNormalStops,
    takeOut,
    joinExcursions,
    deleteExcursion,
    ordered,
    main,
    placesOf,
    dated,
    excursionsOf,
    indexOf,
    offer,
    makeExcursion,
    keepTwoVisits,
    answeredNo,
    askAgain,
    suggestDeparture,
  };
}

export type TripStops = ReturnType<typeof useTripStops>;
