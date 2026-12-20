"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createTrip } from "@/app/trips/actions";
import { formatDay } from "@/lib/geo";
import {
  findExcursions,
  inVisitOrder,
  splitCluster,
  mergeInto,
  nearStops,
  photosSpan,
  stopForDay,
  suggestStops,
  tripNameSuggestion,
  type Cluster,
  type Outing,
  type ReadPhoto,
} from "@/lib/photo-stops";
import { previewUrl, readMeta } from "@/lib/prepare-photo";
import type { Place } from "@/lib/types";

type PlaceName = { name: string; region: string | null; country: string | null; country_code: string | null };
export type Phase = "pick" | "reading" | "review" | "uploading";

const isPhoto = (f: File) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);

/**
 * Everything "Empezar desde fotos" keeps while you work: the photos read on the device, the
 * suggested stops and their names, what was kept, moved, merged or split, and creating the trip.
 */
export function usePhotoClusters() {
  const t = useTranslations("fromPhotos");
  const locale = useLocale();
  const [phase, setPhase] = useState<Phase>("pick");
  const [readCount, setReadCount] = useState(0);
  const [readTotal, setReadTotal] = useState(0);
  const [photos, setPhotos] = useState<ReadPhoto[]>([]);
  const files = useRef(new Map<string, File>());
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [names, setNames] = useState<Record<string, PlaceName | null>>({});
  const [kept, setKept] = useState<Set<string>>(new Set());
  // Photos moved by hand: photo key → stop id, or null for "Sin parada".
  const [moved, setMoved] = useState<Record<string, string | null>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dropOver, setDropOver] = useState<string | null>(null);
  const dragKeys = useRef<string[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [moveTo, setMoveTo] = useState("");
  // Stops added by hand (a place your photos have no location for, like Cuenca).
  const [added, setAdded] = useState<Set<string>>(new Set());
  // Suggested excursions turned back into plain stops ("Separar en paradas").
  const [separated, setSeparated] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState("");
  const [fromHome, setFromHome] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tripId, setTripId] = useState<string | null>(null);
  const [creating, startCreate] = useTransition();

  // Free the previews when leaving.
  const thumbList = useRef<string[]>([]);
  useEffect(() => () => thumbList.current.forEach((u) => URL.revokeObjectURL(u)), []);

  // Names for the stops, one lookup at a time.
  async function lookUp(list: Cluster[]) {
    for (const c of list) {
      try {
        const res = await fetch(`/api/geocode/reverse?lat=${c.lat}&lng=${c.lng}&lang=${locale}`);
        const { place } = res.ok ? await res.json() : { place: null };
        setNames((n) => ({ ...n, [c.id]: place }));
      } catch {
        setNames((n) => ({ ...n, [c.id]: null }));
      }
    }
  }

  async function read(list: FileList | File[]) {
    const picked = Array.from(list).filter(isPhoto);
    if (!picked.length) return;
    setPhase("reading");
    setReadCount(0);
    setReadTotal(picked.length);
    const read: ReadPhoto[] = [];
    for (const [i, file] of picked.entries()) {
      const key = String(i);
      files.current.set(key, file);
      const meta = await readMeta(file);
      read.push({ key, ...meta });
      setReadCount(i + 1);
    }
    const { clusters } = suggestStops(read);
    setPhotos(read);
    setClusters(clusters);
    setKept(new Set(clusters.map((c) => c.id)));
    setPhase("review");

    await lookUp(clusters);
    // Previews last: they take longest (iPhone photos especially).
    for (const p of read) {
      const url = await previewUrl(files.current.get(p.key)!);
      if (url) {
        thumbList.current.push(url);
        setThumbs((m) => ({ ...m, [p.key]: url }));
      }
    }
  }

  const near = useMemo(() => nearStops(clusters), [clusters]);
  const nameOf = (id: string) => names[id]?.name ?? (id in names ? t("unnamed") : t("lookingUp"));
  // Where each photo is now: moved by hand, else its suggested stop, else no stop.
  const homeOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of clusters) for (const k of c.keys) m.set(k, c.id);
    return m;
  }, [clusters]);
  const stopOf = (k: string) => (k in moved ? moved[k] : (homeOf.get(k) ?? null));
  const byTime = useMemo(
    () => [...photos].sort((a, b) => (a.takenAt ?? "9999").localeCompare(b.takenAt ?? "9999")).map((p) => p.key),
    [photos],
  );
  const keysIn = (id: string | null) => byTime.filter((k) => stopOf(k) === id);
  const noStop = keysIn(null);
  const takenOf = (k: string) => photos.find((p) => p.key === k)?.takenAt ?? null;
  const daysOf = (keys: string[]) => {
    const days = keys
      .map((k) => takenOf(k)?.slice(0, 10))
      .filter((d): d is string => !!d)
      .sort();
    return { from: days[0] ?? null, to: days[days.length - 1] ?? null };
  };
  // Stops with the days of the photos they hold now.
  const current = (c: Cluster): Cluster => ({ ...c, ...daysOf(keysIn(c.id)) });
  // In order of the photos they hold now, so a stop added by hand finds its place once it has some.
  const ordered = inVisitOrder(clusters.map(current));
  const keptStops = ordered.filter((c) => kept.has(c.id));
  const span = photosSpan(photos);
  const suggestion = tripNameSuggestion(
    keptStops.map((c) => names[c.id]?.country ?? ""),
    span.from,
    span.to,
    locale,
  );
  // Excursions in the photos as they are now: out from a stop and back to it.
  const outings: Outing[] = findExcursions(
    byTime.flatMap((k) => {
      const stop = stopOf(k);
      const at = takenOf(k);
      return stop && at && kept.has(stop) ? [{ stop, takenAt: at }] : [];
    }),
  ).filter((o) => !separated.has(o.id));
  const outingOf = (id: string) => outings.find((o) => o.places.includes(id));
  // Stops of one excursion (with its base) are meant to be close: no "Unir con …" between them.
  const together = (a: string, b: string) =>
    outings.some((o) => [o.base, ...o.places].includes(a) && [o.base, ...o.places].includes(b));
  // Dates may come with a time ("2026-03-21T11:00:00"): only the day is shown.
  const dayLabel = (d: string | null) => (d ? formatDay(d.slice(0, 10), locale) || "—" : "—");
  const range = (c: { from: string | null; to: string | null }) =>
    !c.from
      ? t("noDates")
      : c.from === c.to
        ? dayLabel(c.from)
        : c.from.slice(0, 7) === c.to?.slice(0, 7)
          ? `${Number(c.from.slice(8, 10))} – ${dayLabel(c.to)}` // same month: "18 – 19 mar"
          : `${dayLabel(c.from)} – ${dayLabel(c.to)}`;

  // "Mover a": suggest the stop of the first selected photo's day, if it isn't there already.
  const firstSelected = byTime.find((k) => selected.has(k));
  const daySuggestion = firstSelected ? stopForDay(takenOf(firstSelected), keptStops.map(current)) : null;
  const suggested = daySuggestion && daySuggestion !== stopOf(firstSelected!) ? daySuggestion : null;
  const target = moveTo || suggested || keptStops[0]?.id || "none";

  function moveKeys(keys: string[], to: string | null) {
    setMoved((m) => ({ ...m, ...Object.fromEntries(keys.map((k) => [k, to])) }));
    setSelected(new Set());
    setMoveTo("");
  }
  const toggle = (k: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  // Drop target props for a stop (or "none" for Sin parada).
  const dropZone = (id: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!dragKeys.current.length) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (dropOver !== id) setDropOver(id);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropOver(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (dragKeys.current.length) moveKeys(dragKeys.current, id === "none" ? null : id);
      dragKeys.current = [];
      setDropOver(null);
    },
  });
  // "¿Falta una parada?": a stop with no photos yet; "Mover a" fills it.
  function addStop(p: Place) {
    const id = crypto.randomUUID();
    setClusters((cs) => [...cs, { id, lat: p.lat, lng: p.lng, keys: [], from: null, to: null }]);
    setNames((n) => ({
      ...n,
      [id]: { name: p.name, region: p.region, country: p.country, country_code: p.country_code },
    }));
    setKept((k) => new Set(k).add(id));
    setAdded((a) => new Set(a).add(id));
    // Photos already selected are offered this stop first.
    setMoveTo(id);
  }

  // "Separar": a stop that holds two places close together becomes one stop for each.
  const canSplit = (c: Cluster) => !added.has(c.id) && splitCluster(c, photos, () => "").length > 1;
  function split(c: Cluster) {
    const parts = splitCluster(c, photos);
    if (parts.length < 2) return;
    setClusters((cs) => cs.flatMap((x) => (x.id === c.id ? parts : [x])));
    if (kept.has(c.id)) setKept((k) => new Set([...k, ...parts.map((p) => p.id)]));
    setNames((n) => {
      const next = { ...n };
      for (const p of parts) delete next[p.id];
      return next;
    });
    lookUp(parts);
  }

  function merge(from: string, into: string) {
    setClusters((cs) => mergeInto(cs, from, into, photos));
    setMoved((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v === from ? into : v])));
    setKept((s) => {
      const next = new Set(s);
      next.delete(from);
      next.add(into);
      return next;
    });
  }

  function create() {
    setError(null);
    const name = title.trim() || suggestion || "";
    if (!name) return setError(t("needTitle"));
    if (keptStops.some((c) => !names[c.id])) return setError(t("needNames"));
    // Each base, then its excursions' places, as the editor saves them.
    const excursions = outings.map((o) => ({
      id: crypto.randomUUID(),
      base_stop_id: o.base,
      left_on: o.from ?? "",
      back_on: o.to ?? "",
      key: o.id,
    }));
    const route = keptStops
      .filter((c) => !outingOf(c.id))
      .flatMap((c) => [
        { c, excursion_id: "" },
        ...outings
          .filter((o) => o.base === c.id)
          .flatMap((o) =>
            keptStops
              .filter((p) => o.places.includes(p.id))
              .map((p) => ({ c: p, excursion_id: excursions.find((e) => e.key === o.id)!.id })),
          ),
      ]);
    const payload = {
      title: name,
      from_home: fromHome,
      start_date: span.from ?? "",
      end_date: span.to ?? "",
      excursions: excursions.map(({ key: _key, ...e }) => e), // eslint-disable-line @typescript-eslint/no-unused-vars
      stops: route.map(({ c, excursion_id }) => {
        const days = daysOf(keysIn(c.id));
        return {
          id: c.id,
          excursion_id,
          place_name: names[c.id]!.name,
          region: names[c.id]!.region,
          country: names[c.id]!.country,
          country_code: names[c.id]!.country_code ?? "",
          lat: c.lat,
          lng: c.lng,
          arrived_on: days.from ?? "",
          departed_on: days.to ?? "",
        };
      }),
    };
    startCreate(async () => {
      const r = await createTrip(payload);
      if ("error" in r) return setError(t("createFailed"));
      setTitle(name);
      setTripId(r.id);
      setPhase("uploading");
    });
  }

  // Which stop each photo goes to once the trip exists (photos of dropped stops: none).
  const stopOfFile = new Map<File, string | null>();
  for (const k of byTime) {
    const id = stopOf(k);
    stopOfFile.set(files.current.get(k)!, id && kept.has(id) ? id : null);
  }

  return {
    phase,
    setPhase,
    readCount,
    readTotal,
    photos,
    setPhotos,
    files,
    thumbs,
    clusters,
    setClusters,
    names,
    setNames,
    kept,
    setKept,
    setMoved,
    expanded,
    setExpanded,
    dropOver,
    setDropOver,
    dragKeys,
    selected,
    setSelected,
    setMoveTo,
    added,
    setAdded,
    setSeparated,
    title,
    setTitle,
    fromHome,
    setFromHome,
    error,
    tripId,
    creating,
    read,
    near,
    nameOf,
    keysIn,
    noStop,
    takenOf,
    current,
    ordered,
    keptStops,
    span,
    suggestion,
    outingOf,
    together,
    dayLabel,
    range,
    firstSelected,
    suggested,
    target,
    moveKeys,
    toggle,
    addStop,
    canSplit,
    split,
    merge,
    create,
    stopOfFile,
    dropZone,
    outings,
  };
}
