"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { deletePhoto, setCover, setPhotoStop } from "@/app/trips/photo-actions";
import { Alert } from "@/components/ui/alert";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/spinner";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import type { TripPhoto } from "@/lib/trip-photos";

type StopRef = { id: string; name: string };

/** "23 de marzo de 2026, 06:12": the camera's clock, shown as written. */
function takenLabel(takenAt: string | null, locale: string) {
  if (!takenAt) return null;
  const d = new Date(takenAt + "Z");
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(d);
}

export function PhotoViewer({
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
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const [currentId, setCurrentId] = useState(startId);
  const [ask, confirmDialog] = useConfirm();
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
    setError(null);
    setCurrentId(photos[(index + step + photos.length) % photos.length].id);
  };

  // Arrows move between photos (Escape and the focus trap come from Dialog).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // Not while choosing a stop, or while "¿Eliminar esta foto?" is open on top.
      if ((e.target as HTMLElement).tagName === "SELECT" || (e.target as HTMLElement).closest("[role=alertdialog]"))
        return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  // The viewer unmounts as it closes, so give focus back to the thumbnail ourselves.
  useEffect(() => {
    opener.current = document.activeElement;
    return () => (opener.current as HTMLElement | null)?.focus?.();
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
    });
  };

  const when = takenLabel(photo.takenAt, locale);
  const isCover = coverId === photo.id;
  const pill =
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] border-white bg-transparent px-4 text-sm font-semibold text-white hover:bg-white/10 disabled:cursor-wait disabled:opacity-60";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        fullscreen
        aria-label={t("viewer")}
        initialFocus={closeButton}
        finalFocus={false}
        className="flex flex-col"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <div className="text-lg font-extrabold">{stopName(photo.stopId)}</div>
            <div className="text-sm text-[#aab2bf]">
              {[when, tripTitle, t("position", { n: index + 1, total: photos.length })].filter(Boolean).join(" · ")}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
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
                <button
                  type="button"
                  className={pill}
                  disabled={pending}
                  onClick={async () => {
                    const yes = await ask({
                      title: t("deleteConfirm"),
                      confirm: t("delete"),
                      icon: "trash",
                      danger: true,
                    });
                    if (yes) run("delete", () => deletePhoto(photo.id));
                  }}
                >
                  {busy === "delete" ? <Spinner /> : <Icon name="trash" />}
                  <span className="max-sm:sr-only">{t("delete")}</span>
                </button>
              </>
            )}
            <button
              ref={closeButton}
              type="button"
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
        {confirmDialog}
      </DialogContent>
    </Dialog>
  );
}
