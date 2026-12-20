"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { Checkbox } from "@/components/ui/checkbox";
import { Icon } from "@/components/ui/Icon";
import {
  coverCrop,
  formatCoords,
  FORMATS,
  LAYOUTS,
  layoutCollage,
  MAX_CHOSEN,
  maxPhotos,
  pickForMe,
  SIZE,
  type Format,
  type Layout,
  type Rect,
} from "@/lib/collage";
import { draw, drawLabel, type CollageTrip, type Label, type Show } from "@/lib/collage-draw";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { single, ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Alert } from "@/components/ui/alert";

export type CollagePhoto = { id: string; stopId: string | null; thumb: string };
type Focus = Record<string, { x: number; y: number }>;

/** The trip's photos, served from the app's own address so the picture can be saved. */
const imageUrl = (id: string) => `/api/photos/${id}/image`;

/** "Crear collage": choose photos, a design and a format; see it as it will be saved; download. */
export function CollageMaker({ trip, photos }: { trip: CollageTrip; photos: CollagePhoto[] }) {
  const t = useTranslations("collage");
  const tc = useTranslations("common");
  const [layout, setLayout] = useState<Layout>("postal");
  const [format, setFormat] = useState<Format>("portrait");
  const [chosen, setChosen] = useState<string[]>(() =>
    pickForMe(photos, trip.stopOrder, trip.coverId, maxPhotos("postal", "portrait")),
  );
  const [show, setShow] = useState<Show>({ title: true, map: trip.route.length > 0, sign: true });
  // Where each photo is cropped (percent from left / top); the cover starts where the trip page shows it.
  const [focus, setFocus] = useState<Focus>(() => (trip.coverId ? { [trip.coverId]: trip.coverFocus } : {}));
  // The place label's text, as changed by hand for one photo; another photo starts from its stop again.
  const [labelEdit, setLabelEdit] = useState<(Label & { photo: string }) | null>(null);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  // Photos load once each, and the picture is drawn again as each arrives.
  const images = useRef(new Map<string, HTMLImageElement>());
  const [loaded, setLoaded] = useState<Record<string, "ok" | "failed">>({});
  useEffect(() => {
    for (const id of chosen) {
      if (images.current.has(id)) continue;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => setLoaded((l) => ({ ...l, [id]: "ok" }));
      img.onerror = () => setLoaded((l) => ({ ...l, [id]: "failed" }));
      img.src = imageUrl(id);
      images.current.set(id, img);
    }
  }, [chosen]);
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    // The label's mono font isn't used anywhere on the page, so it is loaded on purpose.
    const mono = getComputedStyle(document.body).getPropertyValue("--font-plex-mono");
    Promise.all([document.fonts.ready, mono ? document.fonts.load(`400 30px ${mono}`).catch(() => null) : null]).then(
      () => setFontReady(true),
    );
    setCanShare(typeof navigator.canShare === "function");
  }, []);

  const max = maxPhotos(layout, format);
  const shown = chosen.slice(0, max);
  const panel = show.title || show.map;
  const cells = useMemo(
    () => layoutCollage(layout, format, shown.length, panel),
    [layout, format, shown.length, panel],
  );
  const first = shown[0];
  const place = first ? trip.places[photos.find((p) => p.id === first)?.stopId ?? ""] : undefined;
  const label: Label = useMemo(
    () =>
      labelEdit && labelEdit.photo === first
        ? { name: labelEdit.name, coords: labelEdit.coords }
        : place
          ? { name: place.name, coords: formatCoords(place.lat, place.lng) }
          : { name: trip.title, coords: "" },
    [labelEdit, first, place, trip.title],
  );
  const editLabel = (part: Partial<Label>) => first && setLabelEdit({ ...label, ...part, photo: first });
  const waiting = !fontReady || shown.some((id) => !loaded[id]);
  const failed = shown.some((id) => loaded[id] === "failed");

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !fontReady) return;
    const family = getComputedStyle(document.body).fontFamily;
    const mono = getComputedStyle(document.body).getPropertyValue("--font-plex-mono") || "monospace";
    if (layout === "label") {
      const img = first ? images.current.get(first) : undefined;
      return drawLabel(ctx, {
        size: SIZE[format],
        photo: { img: img && first && loaded[first] === "ok" ? img : null, focus: first ? focus[first] : undefined },
        label,
        sign: show.sign,
        family,
        mono,
      });
    }
    draw(ctx, {
      size: SIZE[format],
      cells,
      photos: shown.map((id) => {
        const img = images.current.get(id);
        return { img: img && loaded[id] === "ok" ? img : null, focus: focus[id] };
      }),
      show,
      trip,
      family,
    });
  }, [cells, shown, loaded, focus, show, trip, format, fontReady, layout, first, label]);

  // Drag a photo in the preview to move its crop.
  const drag = useRef<{ id: string; cell: Rect; x: number; y: number; start: { x: number; y: number } } | null>(null);
  const toCanvas = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const k = e.currentTarget.width / box.width;
    return { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = toCanvas(e);
    const i = cells.photos.findIndex((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
    if (i < 0 || !shown[i]) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: shown[i], cell: cells.photos[i], ...p, start: focus[shown[i]] ?? { x: 50, y: 50 } };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    const img = d && images.current.get(d.id);
    if (!d || !img?.naturalWidth) return;
    const p = toCanvas(e);
    const crop = coverCrop(img.naturalWidth, img.naturalHeight, d.cell.w, d.cell.h);
    // Moving the photo right shows more of its left side, so the focus goes the other way.
    const per = crop.sw / d.cell.w;
    const clamp = (v: number) => Math.min(100, Math.max(0, v));
    setFocus((f) => ({
      ...f,
      [d.id]: {
        x: clamp(d.start.x - (((p.x - d.x) * per) / img.naturalWidth) * 100),
        y: clamp(d.start.y - (((p.y - d.y) * per) / img.naturalHeight) * 100),
      },
    }));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const toggle = (id: string) => {
    if (chosen.includes(id)) return setChosen((c) => c.filter((x) => x !== id));
    if (chosen.length >= MAX_CHOSEN) return setStatus(t("maxChosen", { count: MAX_CHOSEN }));
    setStatus("");
    setChosen((c) => [...c, id]);
  };

  async function picture(): Promise<Blob | null> {
    const c = canvas.current;
    if (!c) return null;
    return new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.92));
  }
  const fileName = `${trip.slug || "trip"}-collage.jpg`;
  async function download() {
    setSaving(true);
    const blob = await picture();
    setSaving(false);
    if (!blob) return setStatus(t("saveFailed"));
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatus(t("downloaded"));
  }
  async function share() {
    setSaving(true);
    const blob = await picture();
    setSaving(false);
    if (!blob) return setStatus(t("saveFailed"));
    const file = new File([blob], fileName, { type: "image/jpeg" });
    if (!navigator.canShare?.({ files: [file] })) return download();
    try {
      await navigator.share({ files: [file], title: trip.title });
    } catch {
      // Closing the share sheet is not an error.
    }
  }

  const { w, h } = SIZE[format];
  const busy = saving || waiting;

  return (
    <PageContainer className="pt-7 pb-16">
      <Link
        href={`/trips/${trip.id}`}
        className="mb-1.5 inline-flex items-center gap-1 text-ui font-semibold text-soft no-underline hover:text-ink"
      >
        <Icon name="left" size={16} />
        {trip.title}
      </Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[clamp(34px,4.5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">{t("title")}</h1>
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href={`/trips/${trip.id}`} icon="x">
              {tc("cancel")}
            </ButtonLink>
            {canShare && (
              <Button disabled={busy} onClick={share} icon="send">
                {t("share")}
              </Button>
            )}
            <Button onClick={download} variant="primary" icon="download" busy={busy}>
              {t("download")}
            </Button>
          </div>
        )}
      </div>

      {photos.length === 0 ? (
        <Empty>
          <EmptyDescription>{t("noPhotos")}</EmptyDescription>
          <ButtonLink href={`/trips/${trip.id}/photos`} size="sm" icon={<Icon name="camera" size={16} />}>
            {t("addPhotos")}
          </ButtonLink>
        </Empty>
      ) : (
        <div className="flex flex-wrap items-start gap-10">
          <section
            aria-label={t("preview")}
            className="flex min-w-0 flex-[1_1_480px] flex-col items-center gap-4 rounded-[14px] bg-mist p-5 sm:p-8 lg:sticky lg:top-4"
          >
            <canvas
              ref={canvas}
              width={w}
              height={h}
              role="img"
              aria-label={t("previewLabel", { layout: t(`layout.${layout}`), count: shown.length })}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className="h-auto max-h-[min(70vh,640px)] w-auto max-w-full cursor-grab touch-none bg-white shadow-[0_24px_40px_-24px_rgba(17,20,24,0.55)] active:cursor-grabbing"
            />
            <Alert as="p" bare className="min-h-5 text-center text-sm text-soft">
              {waiting ? t("loading") : failed ? t("photoFailed") : status || t("dragHint")}
            </Alert>
          </section>

          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-7">
            <fieldset className="grid gap-2.5">
              <legend className="mb-2.5 text-lg font-extrabold">{t("design")}</legend>
              <ToggleGroup
                aria-label={t("design")}
                className="gap-2.5"
                value={[layout]}
                onValueChange={single<Layout>(setLayout)}
              >
                {LAYOUTS.map((l) => (
                  <ToggleGroupItem
                    key={l}
                    value={l}
                    className="h-auto flex-col rounded-card border-2 border-transparent p-2 text-meta data-pressed:border-primary data-pressed:bg-mist data-pressed:text-ink"
                  >
                    <LayoutIcon layout={l} on={layout === l} />
                    {t(`layout.${l}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </fieldset>

            <fieldset className="grid gap-2.5">
              <legend className="mb-2.5 text-lg font-extrabold">{t("format")}</legend>
              <ToggleGroup aria-label={t("format")} value={[format]} onValueChange={single<Format>(setFormat)}>
                {FORMATS.map((f) => (
                  <ToggleGroupItem key={f} value={f}>
                    {t(`formats.${f}`)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <span className="text-meta text-soft">{t(`formatHint.${format}`)}</span>
            </fieldset>

            <fieldset className="grid gap-2.5">
              <legend className="mb-2.5 text-lg font-extrabold">
                {t("photos")}{" "}
                <span className="text-sm font-medium text-soft">
                  {t("photosCount", { count: chosen.length, max: max })}
                </span>
              </legend>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={() => setChosen(pickForMe(photos, trip.stopOrder, trip.coverId, max))}
                  size="sm"
                  icon={<Icon name="wand" size={16} />}
                >
                  {t("pickForMe")}
                </Button>
                <span className="text-meta text-soft">{t("pickHint")}</span>
              </div>
              <p className="text-meta text-soft">{chosen.length > max ? t("tooMany", { max: max }) : t("orderHint")}</p>
              <ul className="grid max-h-[340px] grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2 overflow-y-auto pr-1">
                {photos.map((p, i) => {
                  const n = chosen.indexOf(p.id);
                  const outside = n >= max;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        aria-pressed={n >= 0}
                        aria-label={n >= 0 ? t("photoIn", { i: i + 1, n: n + 1 }) : t("photoOut", { i: i + 1 })}
                        onClick={() => toggle(p.id)}
                        className={`relative block aspect-square w-full cursor-pointer overflow-hidden rounded-md border-0 bg-mist p-0 ${
                          n >= 0
                            ? "outline-3 outline-offset-[-3px] " + (outside ? "outline-line" : "outline-primary")
                            : ""
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 thumbnail */}
                        <img
                          src={p.thumb}
                          alt=""
                          loading="lazy"
                          className={`size-full object-cover ${n < 0 ? "opacity-80" : outside ? "opacity-50" : ""}`}
                        />
                        {n >= 0 && (
                          <span
                            className={`absolute top-1 left-1 grid h-5 min-w-5 place-items-center rounded-[5px] px-1 text-[11px] font-extrabold text-white ${
                              outside ? "bg-soft" : "bg-primary"
                            }`}
                          >
                            {n + 1}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </fieldset>

            <fieldset className="grid gap-1">
              <legend className="mb-2.5 text-lg font-extrabold">{t("text")}</legend>
              {layout === "label" && (
                <div className="mb-2 grid gap-3">
                  <Field>
                    <FieldLabel htmlFor="label-name">{t("labelName")}</FieldLabel>
                    <Input
                      id="label-name"
                      type="text"
                      value={label.name}
                      maxLength={60}
                      onChange={(e) => editLabel({ name: e.target.value })}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="label-coords">{t("labelCoords")}</FieldLabel>
                    <Input
                      id="label-coords"
                      type="text"
                      value={label.coords}
                      maxLength={60}
                      onChange={(e) => editLabel({ coords: e.target.value })}
                    />
                  </Field>
                  <span className="text-meta text-soft">{place ? t("labelHint") : t("labelNoStop")}</span>
                </div>
              )}
              {(
                [
                  ["title", t("showTitle"), false],
                  ["map", t("showMap"), trip.route.length === 0],
                  ["sign", t("showSign"), false],
                ] as const
              )
                .filter(([key]) => layout !== "label" || key === "sign")
                .map(([key, label, disabled]) => (
                  <label key={key} className="flex min-h-10 items-center gap-2.5 text-ui">
                    <Checkbox
                      checked={show[key]}
                      disabled={disabled}
                      onCheckedChange={(on) => setShow((s) => ({ ...s, [key]: on }))}
                    />
                    {label}
                  </label>
                ))}
            </fieldset>

            <p className="flex items-center gap-2 text-sm text-soft">
              <Icon name="lock" size={16} />
              {t("private")}
            </p>
          </div>
        </div>
      )}
    </PageContainer>
  );
}

/** A small drawing of each design, for its button. */
function LayoutIcon({ layout, on }: { layout: Layout; on: boolean }) {
  if (layout === "label")
    return (
      <span
        aria-hidden="true"
        className={`grid h-[68px] w-[54px] place-items-center rounded p-1 ${on ? "bg-[#9fb1c9]" : "bg-[#cfd8e5]"}`}
      >
        <span className="grid h-3 w-8 gap-[2px] border border-white p-[2px]">
          <span className="h-[2px] w-4 bg-white" />
          <span className="h-[2px] w-6 bg-white/80" />
        </span>
      </span>
    );
  const areas: Record<Exclude<Layout, "label">, string[]> = {
    grid: ["1/1/3/2", "1/2/3/3", "1/3/3/4", "3/1/5/2", "3/2/5/3", "3/3/5/4"],
    big: ["1/1/4/4", "4/1/5/2", "4/2/5/3", "4/3/5/4"],
    postal: ["1/1/3/3", "1/3/2/4", "2/3/3/4", "3/1/5/4"],
    strip: ["1/1/2/4", "2/1/3/4", "3/1/4/4", "4/1/5/4"],
  };
  return (
    <span aria-hidden="true" className="grid h-[68px] w-[54px] grid-cols-3 grid-rows-4 gap-[3px] rounded bg-white p-1">
      {areas[layout].map((a) => (
        <span key={a} style={{ gridArea: a }} className={`rounded-[2px] ${on ? "bg-[#9fb1c9]" : "bg-[#cfd8e5]"}`} />
      ))}
    </span>
  );
}
