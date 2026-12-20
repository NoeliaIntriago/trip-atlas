"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { deletePhoto, setCover, setPhotoStop } from "@/app/trips/photo-actions";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/spinner";
import type { TripPhoto } from "@/lib/trip-photos";
import { Alert } from "@/components/ui/alert";

type StopRef = { id: string; name: string };
type Ctx = {
  photos: TripPhoto[];
  open: (photoId: string) => void;
  stopName: (id: string | null) => string;
  /** The trip's owner: may move, delete and choose the cover (never on a public page). */
  canEdit: boolean;
  /** The photo being dragged to another stop, if any. */
  dragging: string | null;
  setDragging: (id: string | null) => void;
  move: (photoId: string, stopId: string | null) => void;
};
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
  canEdit,
  children,
}: {
  photos: TripPhoto[];
  stops: StopRef[];
  tripId: string;
  tripTitle: string;
  coverId: string | null;
  /** Only for the trip's owner. A public page passes false: no dragging, no editing in the viewer. */
  canEdit: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("photos");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  // After a move: "Foto movida a … · Deshacer", or that it failed.
  const [notice, setNotice] = useState<{ photoId: string; from: string | null; to: string | null } | "failed" | null>(
    null,
  );
  const [, startMove] = useTransition();
  // Photos dragged to another stop show there at once; the saved list replaces them.
  const [moves, setMoves] = useState<Record<string, string | null>>({});
  const [base, setBase] = useState(photos);
  if (base !== photos) {
    setBase(photos);
    setMoves({});
  }
  const shown = photos.map((p) => (p.id in moves ? { ...p, stopId: moves[p.id] } : p));
  const stopName = (id: string | null) => stops.find((s) => s.id === id)?.name ?? t("noStop");
  const move = (photoId: string, stopId: string | null, undoing = false) => {
    if (!canEdit) return;
    const from = shown.find((p) => p.id === photoId)?.stopId ?? null;
    setNotice(null);
    setMoves((m) => ({ ...m, [photoId]: stopId }));
    startMove(async () => {
      const r = await setPhotoStop(photoId, stopId);
      if (!r.ok) {
        setMoves((m) => {
          const next = { ...m };
          delete next[photoId];
          return next;
        });
        setNotice("failed");
      } else if (!undoing) setNotice({ photoId, from, to: stopId });
    });
  };
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(id);
  }, [notice]);
  return (
    <PhotosContext.Provider value={{ photos: shown, open: setOpenId, stopName, canEdit, dragging, setDragging, move }}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
        {notice === "failed" ? (
          <Alert
            as="p"
            bare
            variant="destructive"
            className="rounded-lg bg-ink px-4 py-3 text-ui font-semibold text-surface shadow-lg"
          >
            {t("moveFailed")}
          </Alert>
        ) : notice ? (
          <p className="flex items-center gap-3 rounded-lg bg-ink py-2 pr-2 pl-4 text-ui font-semibold whitespace-nowrap text-surface shadow-lg">
            {t("moved", { place: stopName(notice.to) })}
            <button
              type="button"
              className="min-h-9 cursor-pointer rounded-md px-3 font-bold text-primary-soft underline-offset-2 hover:underline"
              onClick={() => move(notice.photoId, notice.from, true)}
            >
              {t("undo")}
            </button>
          </p>
        ) : null}
      </div>
      {openId && (
        <PhotoViewer
          photos={shown}
          startId={openId}
          stops={stops}
          tripId={tripId}
          tripTitle={tripTitle}
          coverId={coverId}
          canEdit={canEdit}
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
  const { open, setDragging, canEdit } = usePhotos();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => open(photo.id)}
      draggable={canEdit}
      onDragStart={(e) => {
        if (!canEdit) return;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", photo.id);
        setDragging(photo.id);
      }}
      onDragEnd={() => setDragging(null)}
      className={`relative block cursor-zoom-in overflow-hidden rounded bg-mist focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary ${className}`}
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
          className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 justify-self-start text-sm font-bold text-primary hover:text-primary-strong"
        >
          <Icon name={all ? "up" : "chevron"} size={18} />
          {all ? t("showFewer") : t("showAll", { count: mine.length, place: name })}
        </button>
      )}
    </div>
  );
}

/** A stop (or, with null, "Sin parada") that takes a photo dragged from another stop. */
export function PhotoDropZone({
  stopId,
  className = "",
  children,
}: {
  stopId: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const { dragging, setDragging, move, photos, canEdit } = usePhotos();
  const [over, setOver] = useState(false);
  const from = photos.find((p) => p.id === dragging)?.stopId;
  const takes = canEdit && dragging !== null && from !== stopId;
  return (
    <div
      className={`${className} ${
        takes && over ? "rounded-lg bg-primary-soft outline-2 outline-offset-4 outline-primary outline-dashed" : ""
      }`}
      onDragOver={(e) => {
        if (!takes) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (takes) move(dragging!, stopId);
        setDragging(null);
      }}
    >
      {children}
    </div>
  );
}

/** "Sin parada" on the trip page: its photos, and a place to drop one while dragging. */
export function NoStopPhotos() {
  const t = useTranslations("photos");
  const { photos, dragging } = usePhotos();
  const has = photos.some((p) => !p.stopId);
  if (!has && !dragging) return null;
  return (
    <PhotoDropZone stopId={null} className="grid gap-2.5">
      <h3 className="text-xl font-extrabold">{t("noStop")}</h3>
      {has ? <StopPhotos stopId={null} name={t("noStop")} /> : <p className="text-sm text-soft">{t("dropNoStop")}</p>}
    </PhotoDropZone>
  );
}

/** "Arrastra una foto…": shown when there's somewhere to move photos to. */
export function DragHint({ stopCount }: { stopCount: number }) {
  const t = useTranslations("photos");
  const { photos, canEdit } = usePhotos();
  if (!canEdit || !photos.length || stopCount < 2) return null;
  return <p className="text-sm text-soft">{t("dragHint")}</p>;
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
  canEdit,
  stopName,
  onClose,
}: {
  photos: TripPhoto[];
  startId: string;
  stops: StopRef[];
  tripId: string;
  tripTitle: string;
  coverId: string | null;
  canEdit: boolean;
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
          {!canEdit ? null : confirmDelete ? (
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
          <Alert as="p" bare variant="destructive" className="w-full text-sm text-[#ff8f94]">
            {error}
          </Alert>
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
