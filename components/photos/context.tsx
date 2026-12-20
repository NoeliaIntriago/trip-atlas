"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { setPhotoStop } from "@/app/trips/photo-actions";
import { PhotoViewer } from "@/components/photos/PhotoViewer";
import { toast } from "@/components/ui/toast";
import type { TripPhoto } from "@/lib/trip-photos";

export type StopRef = { id: string; name: string };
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
export const usePhotos = () => {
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
  children: ReactNode;
}) {
  const t = useTranslations("photos");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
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
    setMoves((m) => ({ ...m, [photoId]: stopId }));
    startMove(async () => {
      const r = await setPhotoStop(photoId, stopId);
      if (!r.ok) {
        setMoves((m) => {
          const next = { ...m };
          delete next[photoId];
          return next;
        });
        toast.add({ title: t("moveFailed"), type: "error", priority: "high" });
      } else if (!undoing)
        // "Foto movida a … · Deshacer"
        toast.add({
          title: t("moved", { place: stopName(stopId) }),
          actionProps: { children: t("undo"), onClick: () => move(photoId, from, true) },
          timeout: 6000,
        });
    });
  };
  return (
    <PhotosContext.Provider value={{ photos: shown, open: setOpenId, stopName, canEdit, dragging, setDragging, move }}>
      {children}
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
