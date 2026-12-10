"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createTrip } from "@/app/trips/actions";
import { AtlasMap } from "@/components/AtlasMap";
import { PhotoUploader } from "@/components/PhotoUploader";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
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
import { PlaceSearch } from "@/components/PlaceSearch";
import type { Home, Place } from "@/lib/types";

type PlaceName = { name: string; region: string | null; country: string | null; country_code: string | null };
type Phase = "pick" | "reading" | "review" | "uploading";

const isPhoto = (f: File) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);

/**
 * "Empezar desde fotos": photos are read on the device (date and GPS), grouped into suggested
 * stops named after their town, reviewed, and then the trip is created and the photos upload,
 * each to its stop.
 */
export function PhotoTripBuilder({ home }: { home: Home | null }) {
  const t = useTranslations("fromPhotos");
  const tp = useTranslations("photos");
  const locale = useLocale();
  const [phase, setPhase] = useState<Phase>("pick");
  const [dragging, setDragging] = useState(false);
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
  const tile = (k: string, i: number, where: string) => {
    const on = selected.has(k);
    const d = takenOf(k);
    return (
      <button
        key={k}
        type="button"
        draggable
        aria-pressed={on}
        aria-label={t("photoN", { n: i + 1, day: dayLabel(d), place: where })}
        onClick={() => toggle(k)}
        onDragStart={(e) => {
          dragKeys.current = on ? [...selected] : [k];
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", k);
        }}
        onDragEnd={() => {
          dragKeys.current = [];
          setDropOver(null);
        }}
        className={`relative h-14 w-[74px] cursor-grab overflow-hidden rounded-md border-3 p-0 active:cursor-grabbing ${
          on ? "border-accent" : "border-transparent"
        }`}
      >
        <Preview url={thumbs[k]} className="pointer-events-none size-full" />
        <span
          className={`absolute top-1 left-1 grid size-5 place-items-center rounded-full ${
            on ? "bg-accent text-on-accent" : "border-[1.5px] border-soft bg-white/85"
          }`}
        >
          {on && <Icon name="check" size={13} />}
        </span>
        <span className="absolute right-1 bottom-0.5 text-[11px] font-bold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
          {d ? dayLabel(d) : "—"}
        </span>
      </button>
    );
  };
  const SHOWN = 8;
  const tiles = (keys: string[], id: string, where: string) => {
    const open = expanded.has(id);
    const shown = open ? keys : keys.slice(0, SHOWN);
    return (
      <div role="group" aria-label={where} className="flex flex-wrap gap-1.5">
        {shown.map((k, i) => tile(k, i, where))}
        {keys.length > SHOWN && (
          <button
            type="button"
            className="grid h-14 w-[74px] cursor-pointer place-items-center rounded-md bg-mist text-sm font-bold text-soft"
            onClick={() =>
              setExpanded((s) => {
                const next = new Set(s);
                if (open) next.delete(id);
                else next.add(id);
                return next;
              })
            }
          >
            {open ? tp("showFewer") : `+${keys.length - SHOWN}`}
          </button>
        )}
      </div>
    );
  };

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

  // One suggested stop: keep it or not, its name, its photos, and "Unir con …".
  const card = (c: Cluster) => {
    const keys = keysIn(c.id);
    const isKept = kept.has(c.id);
    const other = near[c.id] && !together(c.id, near[c.id]) ? near[c.id] : undefined;
    return (
      <li
        key={c.id}
        {...dropZone(c.id)}
        className={`grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-3.5 rounded-[10px] border bg-surface p-4 ${
          dropOver === c.id ? "bg-accent-soft border-accent ring-2 ring-accent" : "border-line"
        } ${isKept ? "" : "opacity-60"}`}
      >
        <input
          type="checkbox"
          aria-label={t("keep", { place: nameOf(c.id) })}
          checked={isKept}
          onChange={(e) =>
            setKept((s) => {
              const next = new Set(s);
              if (e.target.checked) next.add(c.id);
              else next.delete(c.id);
              return next;
            })
          }
          className="mt-1 size-[22px] accent-accent"
        />
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            {names[c.id] ? (
              <input
                aria-label={t("stopName")}
                value={names[c.id]!.name}
                maxLength={160}
                onChange={(e) => setNames((n) => ({ ...n, [c.id]: { ...n[c.id]!, name: e.target.value } }))}
                className="min-w-0 rounded border-b border-transparent bg-transparent text-lg font-bold hover:border-line focus:border-accent focus:outline-none"
                style={{ width: `${Math.max(4, names[c.id]!.name.length + 1)}ch` }}
              />
            ) : (
              <strong className="text-lg">{nameOf(c.id)}</strong>
            )}
            <span className="text-sm text-soft">
              {keys.length ? `${range(current(c))} · ${tp("count", { count: keys.length })}` : t("emptyStop")}
            </span>
            {canSplit(c) && (
              <button
                type="button"
                className="btn btn-sm min-h-8 px-3 text-[13px]"
                title={t("splitHint")}
                aria-label={t("splitStop", { place: nameOf(c.id) })}
                onClick={() => split(c)}
              >
                <Icon name="pin" size={14} />
                {t("split")}
              </button>
            )}
          </div>
          {keys.length > 0 && tiles(keys, c.id, nameOf(c.id))}
          {other && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm text-[light-dark(#8a5a00,#f2bd3a)]">{t("near", { place: nameOf(other) })}</span>
              <button type="button" className="btn btn-sm" onClick={() => merge(c.id, other)}>
                <Icon name="link" />
                {t("merge", { place: nameOf(other) })}
              </button>
            </div>
          )}
        </div>
        <span className="text-[13px] whitespace-nowrap text-soft">{added.has(c.id) ? t("byHand") : t("byGps")}</span>
      </li>
    );
  };

  if (phase === "uploading" && tripId) {
    return (
      <>
        <p className="mb-1.5 text-[15px] text-soft">{title}</p>
        <h1 className="mb-6 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
          {t("uploadingTitle")}
        </h1>
        <PhotoUploader
          tripId={tripId}
          initialFiles={[...files.current.values()]}
          stopFor={(f) => stopOfFile.get(f) ?? null}
        />
      </>
    );
  }

  if (phase !== "review") {
    return (
      <>
        <h1 className="mb-2 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
          {t("title")}
        </h1>
        <p className="mb-6 max-w-[70ch] text-[17px] text-body">{t("intro")}</p>
        {phase === "reading" ? (
          <p role="status" className="flex items-center gap-2.5 text-lg font-semibold">
            <Spinner /> {t("reading", { n: readCount, total: readTotal })}
          </p>
        ) : (
          <div className="grid max-w-[640px] gap-4">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                read(e.dataTransfer.files);
              }}
              className={`relative flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-2 border-dashed border-accent px-6 py-10 text-center has-focus-visible:outline-3 has-focus-visible:outline-accent ${
                dragging ? "bg-accent-soft" : "bg-mist"
              }`}
            >
              <span className="text-accent">
                <Icon name="upload" size={36} />
              </span>
              <strong className="text-xl">{tp("drop")}</strong>
              <span className="text-[15px] text-soft">{t("dropHint")}</span>
              <input
                type="file"
                multiple
                accept="image/*,.heic,.heif"
                className="absolute size-px opacity-0"
                onChange={(e) => e.target.files?.length && read(e.target.files)}
              />
            </label>
            <p className="text-sm text-soft">{t("privacy")}</p>
            <Link href="/trips/new" className="btn justify-self-start">
              <Icon name="left" />
              {t("manual")}
            </Link>
          </div>
        )}
      </>
    );
  }

  // ----- review
  if (!clusters.length) {
    return (
      <div className="grid max-w-[70ch] gap-4">
        <h1 className="text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">{t("noneTitle")}</h1>
        <p className="text-[17px] text-body">{t("noneText", { count: photos.length })}</p>
        <Link href="/trips/new" className="btn btn-primary justify-self-start">
          <Icon name="edit" />
          {t("manual")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-1.5 text-[15px] text-soft">
        {[t("readCount", { count: photos.length }), span.from ? range(span) : null].filter(Boolean).join(" · ")}
      </p>
      <h1 className="mb-2 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
        {t("found", { count: clusters.length })}
      </h1>
      <p className="mb-6 max-w-[70ch] text-[17px] text-body">{t("reviewIntro")}</p>
      <div className="flex flex-wrap gap-8">
        <ul className="flex min-w-0 flex-[3_1_560px] flex-col gap-2.5">
          <li className="text-sm text-soft">{t("moveHint")}</li>
          {ordered
            .filter((c) => !outingOf(c.id))
            .map((c) => (
              <Fragment key={c.id}>
                {card(c)}
                {outings
                  .filter((o) => o.base === c.id)
                  .map((o) => {
                    const count = o.places.reduce((n, id) => n + keysIn(id).length, 0);
                    return (
                      <li
                        key={o.id}
                        className="grid gap-2.5 rounded-[10px] border border-line bg-mist p-3 sm:ml-[42px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-8 place-items-center rounded-full border-[1.5px] border-line bg-surface text-accent">
                              <Icon name="loop" size={16} />
                            </span>
                            <div>
                              <strong className="block">{t("excursionFrom", { place: nameOf(o.base) })}</strong>
                              <span className="text-sm text-soft">
                                {[
                                  range({ from: o.from, to: o.to }),
                                  o.places.map(nameOf).join(", "),
                                  tp("count", { count }),
                                ].join(" · ")}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-white"
                            onClick={() => setSeparated((s) => new Set(s).add(o.id))}
                          >
                            <Icon name="pin" size={16} />
                            {t("separate")}
                          </button>
                        </div>
                        <p className="text-[13px] text-soft">{t("excursionWhy", { place: nameOf(o.base) })}</p>
                        <ul className="grid gap-2">
                          {ordered.filter((p) => o.places.includes(p.id)).map((p) => card(p))}
                        </ul>
                      </li>
                    );
                  })}
              </Fragment>
            ))}

          <li className="grid gap-1.5 rounded-[10px] border border-dashed border-line p-4">
            <PlaceSearch id="add-stop" label={t("missingStop")} onPick={addStop} />
            <span className="text-[13px] text-soft">{t("missingStopHint")}</span>
          </li>
          {(noStop.length > 0 || dropOver !== null) && (
            <li
              {...dropZone("none")}
              className={`grid gap-2.5 rounded-[10px] border bg-surface p-4 ${
                dropOver === "none" ? "bg-accent-soft border-accent ring-2 ring-accent" : "border-line"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-2.5">
                <strong className="text-lg">{tp("noStop")}</strong>
                <span className="text-sm text-soft">{tp("count", { count: noStop.length })}</span>
              </div>
              <span className="text-sm text-soft">{t("noStopHint")}</span>
              {noStop.length > 0 && tiles(noStop, "none", tp("noStop"))}
            </li>
          )}
          <li className="text-sm text-soft">{t("droppedHint")}</li>

          {selected.size > 0 && (
            <li className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 shadow-lg">
              <strong className="text-sm">{t("selected", { count: selected.size })}</strong>
              <label className="flex items-center gap-2 text-sm">
                {t("moveTo")}
                <select
                  value={target}
                  onChange={(e) => setMoveTo(e.target.value)}
                  className="min-h-9 rounded-lg border-[1.5px] border-line bg-surface px-2 text-[15px]"
                >
                  {keptStops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {nameOf(c.id)}
                      {keysIn(c.id).length ? ` (${range(current(c))})` : ""}
                    </option>
                  ))}
                  <option value="none">{tp("noStop")}</option>
                </select>
              </label>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => moveKeys([...selected], target === "none" ? null : target)}
              >
                <Icon name="check" />
                {t("move")}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setSelected(new Set())}>
                <Icon name="x" />
                {t("clearSelection")}
              </button>
              {suggested && firstSelected && (
                <span className="basis-full text-[13px] text-soft">
                  {t("suggestedBecause", { place: nameOf(suggested), day: dayLabel(takenOf(firstSelected)) })}
                </span>
              )}
            </li>
          )}
        </ul>

        <aside className="flex flex-[2_1_340px] flex-col gap-3.5">
          <div className="overflow-hidden rounded-[10px] border border-line">
            <AtlasMap
              className="h-[280px]"
              home={home}
              trips={[
                {
                  id: "draft",
                  title: title || suggestion || "",
                  from_home: true,
                  stops: keptStops
                    .filter((c) => !outingOf(c.id))
                    .flatMap((c) => [
                      c,
                      ...outings
                        .filter((o) => o.base === c.id)
                        .flatMap((o) => keptStops.filter((p) => o.places.includes(p.id))),
                    ])
                    .map((c) => ({
                      tripId: "draft",
                      title: "",
                      place: nameOf(c.id),
                      lat: c.lat,
                      lng: c.lng,
                      excursion_id: outingOf(c.id)?.id ?? null,
                    })),
                },
              ]}
            />
          </div>
          <label className="field">
            {t("tripName")}
            <input
              value={title}
              maxLength={120}
              placeholder={t("tripNamePlaceholder")}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {suggestion && title !== suggestion && (
            <div className="-mt-1.5 flex flex-wrap items-center gap-2">
              <span className="text-[13px] text-soft">{t("suggestion")}</span>
              <button
                type="button"
                className="btn btn-sm min-h-8 px-3 text-[13px]"
                onClick={() => setTitle(suggestion)}
              >
                {suggestion}
              </button>
              <span className="text-[13px] text-soft">{t("tapToUse")}</span>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              className="btn"
              disabled={creating}
              onClick={() => {
                setPhase("pick");
                setPhotos([]);
                setClusters([]);
                setNames({});
                setMoved({});
                setSeparated(new Set());
                setAdded(new Set());
                setExpanded(new Set());
                setSelected(new Set());
                files.current.clear();
              }}
            >
              <Icon name="left" />
              {t("back")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={creating || keptStops.length === 0}
              onClick={create}
            >
              {creating ? <Spinner /> : <Icon name="plus" />}
              {t("create", { count: keptStops.length })}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}

function Preview({ url, className = "" }: { url?: string; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a local preview made on the device
    <img src={url} alt="" className={`rounded object-cover ${className}`} />
  ) : (
    <span className={`block animate-pulse rounded bg-mist motion-reduce:animate-none ${className}`} />
  );
}
