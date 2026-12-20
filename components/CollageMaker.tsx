"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { colors } from "@/lib/colors";
import {
  coverCrop,
  formatCoords,
  FORMATS,
  GAP,
  LAYOUTS,
  layoutCollage,
  MARGIN,
  MAX_CHOSEN,
  maxPhotos,
  pickForMe,
  SIZE,
  type Format,
  type Layout,
  type Rect,
} from "@/lib/collage";
import { arcPath } from "@/lib/route";
import { PageContainer } from "@/components/ui/PageContainer";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

type Pt = { lat: number; lng: number };
export type CollageTrip = {
  id: string;
  title: string;
  slug: string;
  /** "18 – 27 mar 2026 · 10 días · 650 km", as on the trip page. */
  subtitle: string;
  code: string;
  year: string;
  coverId: string | null;
  coverFocus: { x: number; y: number };
  stopOrder: string[];
  route: (Pt & { name: string })[];
  /** Each excursion: its base, its places, its base again. */
  loops: (Pt & { name: string })[][];
  /** Each stop by id: its name and map point, for the place label. */
  places: Record<string, Pt & { name: string }>;
};
export type CollagePhoto = { id: string; stopId: string | null; thumb: string };
type Focus = Record<string, { x: number; y: number }>;
type Show = { title: boolean; map: boolean; sign: boolean };
type Label = { name: string; coords: string };

const INK = colors.ink;
const SOFT = colors.soft;
const MIST = colors.mist;
const ACCENT = colors.primary.light;
const PIN = colors.pin;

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
        <div className="grid justify-items-start gap-3 rounded-card border-2 border-dashed border-line p-8">
          <p className="text-body">{t("noPhotos")}</p>
          <ButtonLink href={`/trips/${trip.id}/photos`} size="sm" icon={<Icon name="camera" size={16} />}>
            {t("addPhotos")}
          </ButtonLink>
        </div>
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
              <div className="flex flex-wrap gap-2.5">
                {LAYOUTS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={layout === l}
                    onClick={() => setLayout(l)}
                    className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-card border-2 bg-mist p-2 text-meta font-semibold text-ink ${
                      layout === l ? "border-primary" : "border-transparent hover:bg-mist-strong"
                    }`}
                  >
                    <LayoutIcon layout={l} on={layout === l} />
                    {t(`layout.${l}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="grid gap-2.5">
              <legend className="mb-2.5 text-lg font-extrabold">{t("format")}</legend>
              <div className="flex flex-wrap gap-2">
                {FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={format === f}
                    onClick={() => setFormat(f)}
                    className={`min-h-9 cursor-pointer rounded-full border-0 px-3.5 text-sm font-semibold ${
                      format === f ? "bg-ink text-bg" : "bg-mist text-ink hover:bg-mist-strong"
                    }`}
                  >
                    {t(`formats.${f}`)}
                  </button>
                ))}
              </div>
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
                    <input
                      type="checkbox"
                      checked={show[key]}
                      disabled={disabled}
                      onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))}
                      className="size-5 accent-primary"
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

// ---------------------------------------------------------------- drawing

type DrawInput = {
  size: { w: number; h: number };
  cells: { photos: Rect[]; panel: Rect | null };
  photos: { img: HTMLImageElement | null; focus?: { x: number; y: number } }[];
  show: Show;
  trip: CollageTrip;
  family: string;
};

function rounded(ctx: CanvasRenderingContext2D, r: Rect, radius = 8) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
}

/**
 * Splits text into lines no wider than maxW, between words, or only at `sep` when given
 * (so "776 km" in "8 días · 776 km" stays together).
 */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, sep = " "): string[] {
  const lines: string[] = [];
  let line = "";
  const parts = sep === " " ? text.split(/\s+/) : text.split(sep);
  for (const word of parts.filter(Boolean)) {
    const test = line ? `${line}${sep}${word}` : word;
    if (line && ctx.measureText(test).width > maxW) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws the whole collage at full size. The preview is this same canvas, shown smaller. */
function draw(ctx: CanvasRenderingContext2D, { size, cells, photos, show, trip, family }: DrawInput) {
  ctx.clearRect(0, 0, size.w, size.h);
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, size.w, size.h);

  cells.photos.forEach((cell, i) => {
    const { img, focus } = photos[i] ?? {};
    ctx.save();
    rounded(ctx, cell);
    ctx.fillStyle = MIST;
    ctx.fill();
    ctx.clip();
    if (img?.naturalWidth) {
      const c = coverCrop(img.naturalWidth, img.naturalHeight, cell.w, cell.h, focus?.x, focus?.y);
      ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, cell.x, cell.y, cell.w, cell.h);
    }
    ctx.restore();
  });

  const font = (weight: number, px: number) => `${weight} ${px}px ${family}`;
  const signature = (x: number, y: number, align: CanvasTextAlign) => {
    ctx.font = font(600, 22);
    ctx.fillStyle = SOFT;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Trip Atlas", x, y);
  };

  const r = cells.panel;
  if (!r) {
    if (show.sign) signature(size.w - MARGIN, size.h - MARGIN / 2 + 8, "right");
    return;
  }
  const mapRect = show.map
    ? show.title
      ? { x: r.x + r.w * 0.52 + GAP, y: r.y, w: r.w * 0.48 - GAP, h: r.h }
      : r
    : null;
  if (show.title) {
    const textW = mapRect && mapRect !== r ? r.w * 0.52 - 8 : r.w;
    const stamp = Math.round(Math.min(96, r.h * 0.34));
    const room = r.h - stamp - 24;
    // The biggest name that fits in three lines, with the dates under it.
    let px = Math.round(Math.min(72, r.h * 0.24));
    let lines: string[] = [];
    let sub: string[] = [];
    for (; px >= 26; px -= 2) {
      ctx.font = font(800, px);
      lines = wrap(ctx, trip.title, textW);
      ctx.font = font(400, Math.max(20, Math.round(px * 0.42)));
      sub = trip.subtitle ? wrap(ctx, trip.subtitle, textW, " · ").slice(0, 2) : [];
      const subPx = Math.max(20, Math.round(px * 0.42));
      if (lines.length <= 3 && lines.length * px * 1.05 + (sub.length ? 12 + sub.length * subPx * 1.3 : 0) <= room)
        break;
    }
    lines = lines.slice(0, 3);
    let y = r.y + 4;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = INK;
    ctx.font = font(800, px);
    for (const l of lines) {
      ctx.fillText(l, r.x, y);
      y += px * 1.05;
    }
    const subPx = Math.max(20, Math.round(px * 0.42));
    ctx.font = font(400, subPx);
    ctx.fillStyle = SOFT;
    y += 12;
    for (const l of sub) {
      ctx.fillText(l, r.x, y);
      y += subPx * 1.3;
    }

    // The stamp, bottom left, a little turned, like on the postcards.
    const sw = stamp;
    const sh = Math.round(stamp * 1.14);
    ctx.save();
    ctx.translate(r.x + sw / 2 + 4, r.y + r.h - sh / 2 - 4);
    ctx.rotate((4 * Math.PI) / 180);
    ctx.fillStyle = colors.white;
    ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PIN;
    ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
    ctx.setLineDash([]);
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = font(800, Math.round(sw * 0.36));
    ctx.fillText(trip.code, 0, trip.year ? -sh * 0.1 : 0);
    if (trip.year) {
      ctx.font = font(400, Math.round(sw * 0.2));
      ctx.fillStyle = SOFT;
      ctx.fillText(trip.year, 0, sh * 0.25);
    }
    ctx.restore();
    if (show.sign) signature(r.x + textW, r.y + r.h - 6, "right");
  } else if (show.sign) {
    signature(size.w - MARGIN, size.h - MARGIN / 2 + 8, "right");
  }
  if (mapRect) drawMap(ctx, mapRect, trip, family);
}

type LabelInput = {
  size: { w: number; h: number };
  photo: { img: HTMLImageElement | null; focus?: { x: number; y: number } };
  label: Label;
  sign: boolean;
  family: string;
  mono: string;
};

/**
 * The place label: one photo to the edges, and in the middle a thin white frame with the place
 * in capitals and its coordinates in a typewriter font under it.
 */
function drawLabel(ctx: CanvasRenderingContext2D, { size, photo, label, sign, family, mono }: LabelInput) {
  ctx.clearRect(0, 0, size.w, size.h);
  ctx.fillStyle = MIST;
  ctx.fillRect(0, 0, size.w, size.h);
  const { img, focus } = photo;
  if (img?.naturalWidth) {
    const c = coverCrop(img.naturalWidth, img.naturalHeight, size.w, size.h, focus?.x, focus?.y);
    ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, size.w, size.h);
  }

  const name = label.name.trim().toLocaleUpperCase();
  const coords = label.coords.trim();
  // A soft shadow keeps the white readable on a bright sky without a box behind it.
  ctx.shadowColor = "rgba(17, 20, 24, 0.35)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = colors.white;
  ctx.strokeStyle = colors.white;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  if (name || coords) {
    const maxText = size.w - 2 * MARGIN - 2 * 34;
    let namePx = 40;
    ctx.letterSpacing = "2px";
    for (; namePx > 24; namePx -= 2) {
      ctx.font = `400 ${namePx}px ${family}`;
      if (ctx.measureText(name).width <= maxText) break;
    }
    const nameW = name ? ctx.measureText(name).width : 0;
    let monoPx = 30;
    ctx.letterSpacing = "1px";
    for (; monoPx > 18; monoPx -= 1) {
      ctx.font = `400 ${monoPx}px ${mono}`;
      if (ctx.measureText(coords).width <= maxText) break;
    }
    const coordsW = coords ? ctx.measureText(coords).width : 0;

    const padX = 30;
    const padY = 26;
    const gap = name && coords ? 20 : 0;
    const textH = (name ? namePx * 0.74 : 0) + gap + (coords ? monoPx * 0.72 : 0);
    const boxW = Math.max(nameW, coordsW) + 2 * padX;
    const boxH = textH + 2 * padY;
    // A little above the middle, where a horizon or sky usually leaves room.
    const x = Math.round((size.w - boxW) / 2);
    const y = Math.round(size.h * 0.45 - boxH / 2);
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, boxW, boxH);

    let baseline = y + padY;
    if (name) {
      baseline += namePx * 0.74;
      ctx.letterSpacing = "2px";
      ctx.font = `400 ${namePx}px ${family}`;
      ctx.fillText(name, x + padX, baseline);
      baseline += gap;
    }
    if (coords) {
      baseline += monoPx * 0.72;
      ctx.letterSpacing = "1px";
      ctx.font = `400 ${monoPx}px ${mono}`;
      ctx.globalAlpha = 0.9;
      ctx.fillText(coords, x + padX, baseline);
      ctx.globalAlpha = 1;
    }
  }

  if (sign) {
    ctx.letterSpacing = "0px";
    ctx.font = `600 22px ${family}`;
    ctx.textAlign = "right";
    ctx.fillText("Trip Atlas", size.w - MARGIN, size.h - MARGIN / 2 - 8);
  }
  ctx.letterSpacing = "0px";
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** The route on a plain background: curved lines, red pins, and the first and last place named. */
function drawMap(ctx: CanvasRenderingContext2D, r: Rect, trip: CollageTrip, family: string) {
  ctx.save();
  rounded(ctx, r);
  ctx.fillStyle = MIST;
  ctx.fill();
  ctx.clip();

  const main: [number, number][] = trip.route.length > 1 ? arcPath(trip.route) : trip.route.map((p) => [p.lng, p.lat]);
  const loops = trip.loops.map((l) => arcPath(l, 0.3));
  const all = [...main, ...loops.flat()];
  if (!all.length) return ctx.restore();
  const xs = all.map(([lng]) => (lng * Math.PI) / 180);
  const ys = all.map(([, lat]) => mercY(lat));
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = Math.min(r.w, r.h) * 0.2;
  const dx = Math.max(maxX - minX, 1e-6);
  const dy = Math.max(maxY - minY, 1e-6);
  // A single place, or a tiny trip, still gets some room around it.
  const scale = Math.min((r.w - 2 * pad) / dx, (r.h - 2 * pad) / dy, 60000);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const at = ([lng, lat]: [number, number]): [number, number] => [
    r.x + r.w / 2 + ((lng * Math.PI) / 180 - cx) * scale,
    r.y + r.h / 2 - (mercY(lat) - cy) * scale,
  ];
  const line = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.map(at).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 9]);
  loops.forEach(line);
  ctx.setLineDash([]);
  ctx.lineWidth = 6;
  if (main.length > 1) line(main);

  const pin = (p: Pt, radius: number, hollow: boolean) => {
    const [x, y] = at([p.lng, p.lat]);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = hollow ? colors.white : PIN;
    ctx.fill();
    ctx.lineWidth = hollow ? 4 : 3.5;
    ctx.strokeStyle = hollow ? PIN : colors.white;
    ctx.stroke();
  };
  trip.loops.forEach((l) => l.slice(1, -1).forEach((p) => pin(p, 8, true)));
  trip.route.forEach((p, i) => pin(p, i === 0 ? 13 : 10, false));

  // Every stop of the route gets its name where there's room: the start and the end first,
  // then the others; a name that would cover another one is left out. Each place once (a round
  // trip ends where it started).
  const seen = new Set<string>();
  const order = [0, trip.route.length - 1, ...trip.route.map((_, k) => k).slice(1, -1)];
  // Excursion places come last, a little smaller: named only where there's still room.
  const named = [
    ...order.map((k) => trip.route[k] && { ...trip.route[k], side: false }),
    ...trip.loops.flatMap((l) => l.slice(1, -1).map((p) => ({ ...p, side: true }))),
  ].filter((p) => p && !seen.has(p.name) && seen.add(p.name));
  const drawn = all.map(at);
  ctx.lineJoin = "round";
  type Box = { x0: number; x1: number; y0: number; y1: number };
  const placed: Box[] = [];
  const pins = [...trip.route, ...trip.loops.flat()].map((p) => at([p.lng, p.lat]));
  const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  for (const p of named) {
    const [x, y] = at([p.lng, p.lat]);
    const px = p.side ? 19 : 22;
    ctx.font = `${p.side ? 500 : 600} ${px}px ${family}`;
    const w = ctx.measureText(p.name).width;
    const h = px;
    // Right, left, above, below the pin.
    const spots: (Box & { tx: number; ty: number; align: CanvasTextAlign })[] = [
      { x0: x + 18, x1: x + 18 + w, y0: y - h / 2, y1: y + h / 2, tx: x + 18, ty: y, align: "left" },
      { x0: x - 18 - w, x1: x - 18, y0: y - h / 2, y1: y + h / 2, tx: x - 18, ty: y, align: "right" },
      { x0: x - w / 2, x1: x + w / 2, y0: y - 18 - h, y1: y - 18, tx: x, ty: y - 18 - h / 2, align: "center" },
      { x0: x - w / 2, x1: x + w / 2, y0: y + 18, y1: y + 18 + h, tx: x, ty: y + 18 + h / 2, align: "center" },
    ];
    let best: (typeof spots)[number] | null = null;
    let bestScore = Infinity;
    for (const b of spots) {
      if (b.x0 < r.x + 8 || b.x1 > r.x + r.w - 8 || b.y0 < r.y + 6 || b.y1 > r.y + r.h - 6) continue;
      if (placed.some((q) => overlaps(b, q))) continue;
      // Fewer lines and pins under the name is better; right is preferred when it's a tie.
      const pad = { x0: b.x0 - 4, x1: b.x1 + 4, y0: b.y0 - 4, y1: b.y1 + 4 };
      const under = [...drawn, ...pins].filter(
        ([qx, qy]) => qx >= pad.x0 && qx <= pad.x1 && qy >= pad.y0 && qy <= pad.y1,
      );
      const score = under.length * 10 + spots.indexOf(b);
      if (score < bestScore) {
        best = b;
        bestScore = score;
      }
    }
    if (!best) continue;
    placed.push(best);
    ctx.textAlign = best.align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 6;
    ctx.strokeStyle = colors.white;
    ctx.strokeText(p.name, best.tx, best.ty);
    ctx.fillStyle = INK;
    ctx.fillText(p.name, best.tx, best.ty);
  }
  ctx.restore();
}
