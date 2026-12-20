"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { usePhotos } from "@/components/photos/context";
import { Icon } from "@/components/ui/Icon";
import type { TripPhoto } from "@/lib/trip-photos";

/** One thumbnail: opens the viewer, and the owner can drag it to another stop. */
export function PhotoThumb({
  photo,
  label,
  className = "",
  children,
}: {
  photo: TripPhoto;
  label: string;
  className?: string;
  children?: ReactNode;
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
          <PhotoThumb key={p.id} photo={p} label={t("openPhoto", { n: i + 1, place: name })} className="h-24">
            {i === shown.length - 1 && more > 0 && (
              <span className="absolute inset-0 grid place-items-center bg-[rgba(17,20,24,0.55)] text-xl font-extrabold text-white">
                +{more}
              </span>
            )}
          </PhotoThumb>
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

/** Every photo as small thumbnails (the editor's "Fotos del viaje" box). */
export function AllPhotos() {
  const t = useTranslations("photos");
  const { photos, stopName } = usePhotos();
  if (!photos.length) return null;
  return (
    <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-1.5">
      {photos.map((p, i) => (
        <PhotoThumb
          key={p.id}
          photo={p}
          label={t("openPhoto", { n: i + 1, place: stopName(p.stopId) })}
          className="aspect-square"
        />
      ))}
    </div>
  );
}
