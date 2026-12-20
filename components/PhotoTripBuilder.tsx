"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { AtlasMap } from "@/components/AtlasMap";
import { PhotoUploader } from "@/components/PhotoUploader";
import { Checkbox } from "@/components/ui/checkbox";
import { Icon } from "@/components/ui/Icon";
import type { Cluster } from "@/lib/photo-stops";
import { PlaceSearch } from "@/components/PlaceSearch";
import type { Home } from "@/lib/types";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { WithTooltip } from "@/components/ui/tooltip";
import { PickPhotos } from "@/components/photo-trip/PickPhotos";
import { usePhotoClusters } from "@/components/photo-trip/use-photo-clusters";

/**
 * "Empezar desde fotos": photos are read on the device (date and GPS), grouped into suggested
 * stops named after their town, reviewed, and then the trip is created and the photos upload,
 * each to its stop.
 */
export function PhotoTripBuilder({ home }: { home: Home | null }) {
  const t = useTranslations("fromPhotos");
  const tp = useTranslations("photos");
  const te = useTranslations("editor");
  const {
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
  } = usePhotoClusters();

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
          on ? "border-primary" : "border-transparent"
        }`}
      >
        <Preview url={thumbs[k]} className="pointer-events-none size-full" />
        <span
          className={`absolute top-1 left-1 grid size-5 place-items-center rounded-full ${
            on ? "bg-primary text-primary-foreground" : "border-[1.5px] border-soft bg-white/85"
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

  // One suggested stop: keep it or not, its name, its photos, and "Unir con …".
  const card = (c: Cluster) => {
    const keys = keysIn(c.id);
    const isKept = kept.has(c.id);
    const other = near[c.id] && !together(c.id, near[c.id]) ? near[c.id] : undefined;
    return (
      <li
        key={c.id}
        {...dropZone(c.id)}
        className={`grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-3.5 rounded-card border bg-surface p-4 ${
          dropOver === c.id ? "border-primary bg-primary-soft ring-2 ring-primary" : "border-line"
        } ${isKept ? "" : "opacity-60"}`}
      >
        <Checkbox
          aria-label={t("keep", { place: nameOf(c.id) })}
          checked={isKept}
          onCheckedChange={(on) =>
            setKept((s) => {
              const next = new Set(s);
              if (on) next.add(c.id);
              else next.delete(c.id);
              return next;
            })
          }
          className="mt-1 size-[22px]"
        />
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            {names[c.id] ? (
              <input
                aria-label={t("stopName")}
                value={names[c.id]!.name}
                maxLength={160}
                onChange={(e) => setNames((n) => ({ ...n, [c.id]: { ...n[c.id]!, name: e.target.value } }))}
                className="min-w-0 rounded border-b border-transparent bg-transparent text-lg font-bold hover:border-line focus:border-primary focus:outline-none"
                style={{ width: `${Math.max(4, names[c.id]!.name.length + 1)}ch` }}
              />
            ) : (
              <strong className="text-lg">{nameOf(c.id)}</strong>
            )}
            <span className="text-sm text-soft">
              {keys.length ? `${range(current(c))} · ${tp("count", { count: keys.length })}` : t("emptyStop")}
            </span>
            {canSplit(c) && (
              <WithTooltip label={t("splitHint")}>
                <Button
                  aria-label={t("splitStop", { place: nameOf(c.id) })}
                  onClick={() => split(c)}
                  size="sm"
                  icon={<Icon name="pin" size={14} />}
                  className="min-h-8 px-3 text-meta"
                >
                  {t("split")}
                </Button>
              </WithTooltip>
            )}
          </div>
          {keys.length > 0 && tiles(keys, c.id, nameOf(c.id))}
          {other && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm text-[light-dark(#8a5a00,#f2bd3a)]">{t("near", { place: nameOf(other) })}</span>
              <Button onClick={() => merge(c.id, other)} size="sm" icon="link">
                {t("merge", { place: nameOf(other) })}
              </Button>
            </div>
          )}
        </div>
        <span className="text-meta whitespace-nowrap text-soft">{added.has(c.id) ? t("byHand") : t("byGps")}</span>
      </li>
    );
  };

  if (phase === "uploading" && tripId) {
    return (
      <>
        <p className="mb-1.5 text-ui text-soft">{title}</p>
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
        <p className="mb-6 max-w-[70ch] text-lead text-body">{t("intro")}</p>
        <PickPhotos reading={phase === "reading"} readCount={readCount} readTotal={readTotal} onFiles={read} />
      </>
    );
  }

  // ----- review
  if (!clusters.length) {
    return (
      <div className="grid max-w-[70ch] gap-4">
        <h1 className="text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">{t("noneTitle")}</h1>
        <p className="text-lead text-body">{t("noneText", { count: photos.length })}</p>
        <ButtonLink href="/trips/new" variant="primary" icon="edit" className="justify-self-start">
          {t("manual")}
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <p className="mb-1.5 text-ui text-soft">
        {[t("readCount", { count: photos.length }), span.from ? range(span) : null].filter(Boolean).join(" · ")}
      </p>
      <h1 className="mb-2 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
        {t("found", { count: clusters.length })}
      </h1>
      <p className="mb-6 max-w-[70ch] text-lead text-body">{t("reviewIntro")}</p>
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
                      <li key={o.id} className="grid gap-2.5 rounded-card border border-line bg-mist p-3 sm:ml-[42px]">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-8 place-items-center rounded-full border-[1.5px] border-line bg-surface text-primary">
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
                          <Button
                            onClick={() => setSeparated((s) => new Set(s).add(o.id))}
                            variant="outline"
                            size="sm"
                            icon={<Icon name="pin" size={16} />}
                          >
                            {t("separate")}
                          </Button>
                        </div>
                        <p className="text-meta text-soft">{t("excursionWhy", { place: nameOf(o.base) })}</p>
                        <ul className="grid gap-2">
                          {ordered.filter((p) => o.places.includes(p.id)).map((p) => card(p))}
                        </ul>
                      </li>
                    );
                  })}
              </Fragment>
            ))}

          <li className="grid gap-1.5 rounded-card border border-dashed border-line p-4">
            <PlaceSearch id="add-stop" label={t("missingStop")} onPick={addStop} />
            <span className="text-meta text-soft">{t("missingStopHint")}</span>
          </li>
          {(noStop.length > 0 || dropOver !== null) && (
            <li
              {...dropZone("none")}
              className={`grid gap-2.5 rounded-card border bg-surface p-4 ${
                dropOver === "none" ? "border-primary bg-primary-soft ring-2 ring-primary" : "border-line"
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
                  className="min-h-9 rounded-lg border-[1.5px] border-line bg-surface px-2 text-ui"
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
              <Button
                onClick={() => moveKeys([...selected], target === "none" ? null : target)}
                variant="primary"
                size="sm"
                icon="check"
              >
                {t("move")}
              </Button>
              <Button onClick={() => setSelected(new Set())} size="sm" icon="x">
                {t("clearSelection")}
              </Button>
              {suggested && firstSelected && (
                <span className="basis-full text-meta text-soft">
                  {t("suggestedBecause", { place: nameOf(suggested), day: dayLabel(takenOf(firstSelected)) })}
                </span>
              )}
            </li>
          )}
        </ul>

        <aside className="flex flex-[2_1_340px] flex-col gap-3.5">
          <div className="overflow-hidden rounded-card border border-line">
            <AtlasMap
              className="h-[280px]"
              home={home}
              trips={[
                {
                  id: "draft",
                  title: title || suggestion || "",
                  from_home: fromHome,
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
          <Field>
            <FieldLabel htmlFor="trip-title">{t("tripName")}</FieldLabel>
            <Input
              id="trip-title"
              value={title}
              maxLength={120}
              placeholder={t("tripNamePlaceholder")}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          {suggestion && title !== suggestion && (
            <div className="-mt-1.5 flex flex-wrap items-center gap-2">
              <span className="text-meta text-soft">{t("suggestion")}</span>
              <Button onClick={() => setTitle(suggestion)} size="sm" className="min-h-8 px-3 text-meta">
                {suggestion}
              </Button>
              <span className="text-meta text-soft">{t("tapToUse")}</span>
            </div>
          )}
          <label className="flex min-h-11 items-start gap-3">
            <Checkbox className="mt-0.5" checked={fromHome} onCheckedChange={setFromHome} />
            <span className="grid gap-0.5">
              <span className="font-semibold">{te("fromHome")}</span>
              <span className="text-meta text-soft">
                {home
                  ? te("fromHomeHint", { home: home.name })
                  : te.rich("noHome", { link: (chunks) => <Link href="/settings#home">{chunks}</Link> })}
              </span>
            </span>
          </label>
          {error && (
            <Alert as="p" bare variant="destructive" className="text-sm text-danger">
              {error}
            </Alert>
          )}
          <div className="flex flex-wrap gap-2.5">
            <Button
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
              icon="left"
            >
              {t("back")}
            </Button>
            <Button
              disabled={creating || keptStops.length === 0}
              onClick={create}
              variant="primary"
              icon="plus"
              busy={creating}
            >
              {t("create", { count: keptStops.length })}
            </Button>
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
