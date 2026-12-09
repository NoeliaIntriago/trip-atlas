"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { deletePhoto, setCover, setPhotoStop } from "@/app/trips/photo-actions";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import type { TripPhoto } from "@/lib/trip-photos";

type StopRef = { id: string; name: string };
type Ctx = { photos: TripPhoto[]; open: (photoId: string) => void; stopName: (id: string | null) => string };
const PhotosContext = createContext<Ctx | null>(null);
const usePhotos = () => {
  const c = useContext(PhotosContext);
  if (!c) throw new Error("usePhotos outside TripPhotosProvider");
  return c;
};

/** Holds the trip's photos and the viewer. Thumbnails anywhere inside open it. */
export function TripPhotosProvider({
  photos,
  stops,
  tripId,
  tripTitle,
  coverId,
  children,
}: {
  photos: TripPhoto[];
  stops: StopRef[];
  tripId: string;
  tripTitle: string;
  coverId: string | null;
  children: React.ReactNode;
}) {
  const t = useTranslations("photos");
  const [openId, setOpenId] = useState<string | null>(null);
  const stopName = (id: string | null) => stops.find((s) => s.id === id)?.name ?? t("noStop");
  return (
    <PhotosContext.Provider value={{ photos, open: setOpenId, stopName }}>
      {children}
      {openId && (
        <PhotoViewer
          photos={photos}
          startId={openId}
          stops={stops}
          tripId={tripId}
          tripTitle={tripTitle}
          coverId={coverId}
          stopName={stopName}
          onClose={() => setOpenId(null)}
        />
      )}
    </PhotosContext.Provider>
  );
}

function Thumb({
  photo,
  label,
  className = "",
  children,
}: {
  photo: TripPhoto;
  label: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const { open } = usePhotos();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => open(photo.id)}
      className={`relative block cursor-zoom-in overflow-hidden rounded bg-mist focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 links, already resized */}
      <img src={photo.thumb} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      {children}
    </button>
  );
}

/** A stop's photos on the trip page: four, "+N" on the last, and a link to show them all. */
export function StopPhotos({ stopId, name }: { stopId: string | null; name: string }) {
  const t = useTranslations("photos");
  const { photos } = usePhotos();
  const [all, setAll] = useState(false);
  const mine = photos.filter((p) => p.stopId === stopId);
  if (!mine.length) return null;
  const shown = all ? mine : mine.slice(0, 4);
  const more = mine.length - shown.length;
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-4 gap-1.5">
        {shown.map((p, i) => (
          <Thumb key={p.id} photo={p} label={t("openPhoto", { n: i + 1, place: name })} className="h-24">
            {i === shown.length - 1 && more > 0 && (
              <span className="absolute inset-0 grid place-items-center bg-[rgba(17,20,24,0.55)] text-xl font-extrabold text-white">
                +{more}
              </span>
            )}
          </Thumb>
        ))}
      </div>
      {mine.length > 4 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          aria-expanded={all}
          className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 justify-self-start text-sm font-bold text-accent hover:text-accent-strong"
        >
          <Icon name={all ? "up" : "chevron"} size={18} />
          {all ? t("showFewer") : t("showAll", { count: mine.length, place: name })}
        </button>
      )}
    </div>
  );
}

/** Every photo as small thumbnails (the editor's "Fotos del viaje" box). */
export function AllPhotos() {
  const t = useTranslations("photos");
  const { photos, stopName } = usePhotos();
  if (!photos.length) return null;
  return (
    <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-1.5">
      {photos.map((p, i) => (
        <Thumb
          key={p.id}
          photo={p}
          label={t("openPhoto", { n: i + 1, place: stopName(p.stopId) })}
          className="aspect-square"
        />
      ))}
    </div>
  );
}

/** "23 de marzo de 2026, 06:12": the camera's clock, shown as written. */
function takenLabel(takenAt: string | null, locale: string) {
  if (!takenAt) return null;
  const d = new Date(takenAt + "Z");
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(d);
}

function PhotoViewer({
  photos,
  startId,
  stops,
  tripId,
  tripTitle,
  coverId,
  stopName,
  onClose,
}: {
  photos: TripPhoto[];
  startId: string;
  stops: StopRef[];
  tripId: string;
  tripTitle: string;
  coverId: string | null;
  stopName: (id: string | null) => string;
  onClose: () => void;
}) {
  const t = useTranslations("photos");
  const locale = useLocale();
  const router = useRouter();
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const [currentId, setCurrentId] = useState(startId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"delete" | "cover" | "stop" | null>(null);

  // The list refreshes from the server after a change; if the shown photo is gone, show its neighbour.
  const found = photos.findIndex((p) => p.id === currentId);
  const [lastIndex, setLastIndex] = useState(Math.max(0, found));
  if (found >= 0 && found !== lastIndex) setLastIndex(found);
  const index = found >= 0 ? found : Math.min(lastIndex, photos.length - 1);
  const photo = photos[index];

  const go = (step: number) => {
    if (!photos.length) return;
    setConfirmDelete(false);
    setError(null);
    setCurrentId(photos[(index + step + photos.length) % photos.length].id);
  };

  // Keyboard: arrows move, Escape closes, Tab stays inside the viewer.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).tagName === "SELECT";
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && !typing) go(1);
      else if (e.key === "ArrowLeft" && !typing) go(-1);
      else if (e.key === "Tab" && dialog.current) {
        const items = dialog.current.querySelectorAll<HTMLElement>("button:not([disabled]), select");
        const first = items[0];
        const last = items[items.length - 1];
        const wrapTo = e.shiftKey
          ? document.activeElement === first
            ? last
            : null
          : document.activeElement === last
            ? first
            : null;
        if (wrapTo) {
          e.preventDefault();
          wrapTo.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  // Lock the page behind, focus the viewer, and give focus back to the thumbnail on close.
  useEffect(() => {
    opener.current = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    return () => {
      document.body.style.overflow = overflow;
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, []);

  // Everything was deleted: nothing left to show.
  useEffect(() => {
    if (!photo) onClose();
  }, [photo, onClose]);

  // Preload the neighbours so arrows feel instant.
  useEffect(() => {
    for (const step of [1, -1]) {
      const p = photos[(index + step + photos.length) % photos.length];
      if (p) new Image().src = p.src;
    }
  }, [index, photos]);

  const swipe = useRef<number | null>(null);

  if (!photo) return null;

  const run = (kind: "delete" | "cover" | "stop", action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(kind);
    setError(null);
    startTransition(async () => {
      const r = await action();
      if (!r.ok) setError(t(`errors.${r.error ?? "server"}`));
      else router.refresh();
      setBusy(null);
      setConfirmDelete(false);
    });
  };

  const when = takenLabel(photo.takenAt, locale);
  const isCover = coverId === photo.id;
  const pill =
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] border-white bg-transparent px-4 text-sm font-semibold text-white hover:bg-white/10 disabled:cursor-wait disabled:opacity-60";

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={t("viewer")}
      className="fixed inset-0 z-50 flex flex-col bg-[#0d0f12] text-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="min-w-0">
          <div className="text-lg font-extrabold">{stopName(photo.stopId)}</div>
          <div className="text-sm text-[#aab2bf]">
            {[when, tripTitle, t("position", { n: index + 1, total: photos.length })].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {confirmDelete ? (
            <>
              <span className="text-sm font-semibold">{t("deleteConfirm")}</span>
              <button type="button" className={pill} onClick={() => setConfirmDelete(false)} disabled={pending}>
                {t("keep")}
              </button>
              <button
                type="button"
                className={`${pill} border-[#ff8f94] text-[#ff8f94]`}
                disabled={pending}
                onClick={() => run("delete", () => deletePhoto(photo.id))}
              >
                {busy === "delete" ? <Spinner /> : <Icon name="trash" />}
                {t("delete")}
              </button>
            </>
          ) : (
            <>
              <label className="flex items-center gap-2 text-sm font-semibold">
                {t("stop")}
                <select
                  value={photo.stopId ?? ""}
                  disabled={pending}
                  onChange={(e) => run("stop", () => setPhotoStop(photo.id, e.target.value || null))}
                  className="min-h-10 max-w-48 cursor-pointer rounded-full border-[1.5px] border-white bg-transparent px-2.5 text-sm font-semibold text-white [&>option]:text-ink"
                >
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="">{t("noStop")}</option>
                </select>
              </label>
              <button
                type="button"
                className={pill}
                disabled={pending}
                aria-pressed={isCover}
                onClick={() => run("cover", () => setCover(tripId, isCover ? null : photo.id))}
              >
                {busy === "cover" ? <Spinner /> : <Icon name={isCover ? "check" : "image"} />}
                {isCover ? t("isCover") : t("makeCover")}
              </button>
              <button type="button" className={pill} disabled={pending} onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" />
                <span className="max-sm:sr-only">{t("delete")}</span>
              </button>
            </>
          )}
          <button
            type="button"
            data-close
            aria-label={t("close")}
            onClick={onClose}
            className="grid size-10 cursor-pointer place-items-center rounded-full bg-white/16 hover:bg-white/25"
          >
            <Icon name="x" />
          </button>
        </div>
        {error && (
          <p role="alert" className="w-full text-sm text-[#ff8f94]">
            {error}
          </p>
        )}
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-4 px-2 py-2 sm:px-6">
        {photos.length > 1 && (
          <button
            type="button"
            aria-label={t("previous")}
            onClick={() => go(-1)}
            className="grid size-12 flex-none cursor-pointer place-items-center rounded-full bg-white/12 hover:bg-white/20 max-sm:hidden"
          >
            <Icon name="left" size={22} />
          </button>
        )}
        <div
          className="flex size-full max-w-[1200px] touch-pan-y items-center justify-center"
          onPointerDown={(e) => (swipe.current = e.clientX)}
          onPointerUp={(e) => {
            if (swipe.current === null) return;
            const dx = e.clientX - swipe.current;
            swipe.current = null;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 link, already resized */}
          <img
            key={photo.id}
            src={photo.src}
            alt={t("photoAlt", { place: stopName(photo.stopId), n: index + 1 })}
            width={photo.width ?? undefined}
            height={photo.height ?? undefined}
            draggable={false}
            className="max-h-full max-w-full rounded object-contain select-none"
            style={{ background: `url(${photo.thumb}) center / contain no-repeat` }}
          />
        </div>
        {photos.length > 1 && (
          <button
            type="button"
            aria-label={t("next")}
            onClick={() => go(1)}
            className="grid size-12 flex-none cursor-pointer place-items-center rounded-full bg-white/12 hover:bg-white/20 max-sm:hidden"
          >
            <Icon name="chevron" size={22} />
          </button>
        )}
      </div>

      {photos.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto px-4 pt-3 pb-5 sm:justify-center sm:px-6">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-label={t("position", { n: i + 1, total: photos.length })}
              aria-current={i === index || undefined}
              onClick={() => go(i - index)}
              className={`h-[52px] w-[72px] flex-none cursor-pointer overflow-hidden rounded-[3px] ${
                i === index ? "outline-3 outline-offset-2 outline-white" : "opacity-60 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 link, already resized */}
              <img src={p.thumb} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
