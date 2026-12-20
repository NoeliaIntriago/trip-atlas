"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { usePhotos } from "@/components/photos/context";
import { StopPhotos } from "@/components/photos/PhotoThumb";

/** A stop (or, with null, "Sin parada") that takes a photo dragged from another stop. */
export function PhotoDropZone({
  stopId,
  className = "",
  children,
}: {
  stopId: string | null;
  className?: string;
  children: ReactNode;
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
