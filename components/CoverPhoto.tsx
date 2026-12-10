"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { setCoverFocus } from "@/app/trips/photo-actions";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";

const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));

/**
 * The trip header's cover photo. The header is a wide strip, so "Ajustar portada" lets you drag
 * the photo to choose which part stays in view. Postcards keep the photo centred.
 */
export function CoverPhoto({
  tripId,
  src,
  width,
  height,
  x,
  y,
  canEdit = true,
}: {
  tripId: string;
  /** False on public pages: the photo only, no "Ajustar portada". */
  canEdit?: boolean;
  src: string;
  width: number | null;
  height: number | null;
  x: number;
  y: number;
}) {
  const t = useTranslations("photos");
  const router = useRouter();
  const frame = useRef<HTMLDivElement>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [pos, setPos] = useState({ x, y });
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  // Saved values changed (after saving, or a new cover): show them.
  const [saved, setSaved] = useState({ x, y });
  if (saved.x !== x || saved.y !== y) {
    setSaved({ x, y });
    setPos({ x, y });
  }
  const shown = adjusting ? pos : { x, y };

  /** How far the photo overflows the frame, in pixels: dragging is measured against it. */
  const overflow = () => {
    const r = frame.current?.getBoundingClientRect();
    if (!r || !width || !height) return { ox: 0, oy: 0 };
    const scale = Math.max(r.width / width, r.height / height);
    return { ox: width * scale - r.width, oy: height * scale - r.height };
  };

  const save = () =>
    startTransition(async () => {
      setError(false);
      const r = await setCoverFocus(tripId, pos.x, pos.y);
      if (!r.ok) return setError(true);
      setAdjusting(false);
      router.refresh();
    });

  const img = (pt: { x: number; y: number }, className: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- signed R2 link, already resized
    <img
      src={src}
      alt=""
      draggable={false}
      className={`object-cover select-none ${className}`}
      style={{ objectPosition: `${pt.x}% ${pt.y}%` }}
    />
  );

  return (
    <>
      <div ref={frame} className="absolute inset-0">
        {img(shown, "size-full")}
      </div>
      {!canEdit ? null : !adjusting ? (
        <button
          type="button"
          onClick={() => setAdjusting(true)}
          className="btn btn-sm btn-white absolute top-5 left-4 z-10 opacity-90 hover:opacity-100 sm:left-8"
        >
          <Icon name="image" />
          {t("adjustCover")}
        </button>
      ) : (
        <div className="absolute inset-0 z-20">
          {/* The drag surface: the whole header. Arrow keys move it too. */}
          <div
            tabIndex={0}
            role="application"
            aria-label={t("adjustCoverHelp")}
            className="absolute inset-0 cursor-grab touch-none bg-[rgba(17,20,24,0.15)] outline-none focus-visible:ring-4 focus-visible:ring-white/70 focus-visible:ring-inset active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { px: e.clientX, py: e.clientY, ...pos };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const { ox, oy } = overflow();
              const d = drag.current;
              // Dragging the photo right shows more of its left side.
              setPos({
                x: ox > 0 ? clamp(d.x - ((e.clientX - d.px) / ox) * 100) : d.x,
                y: oy > 0 ? clamp(d.y - ((e.clientY - d.py) / oy) * 100) : d.y,
              });
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 10 : 2;
              const moves: Record<string, [number, number]> = {
                ArrowLeft: [step, 0],
                ArrowRight: [-step, 0],
                ArrowUp: [0, step],
                ArrowDown: [0, -step],
              };
              if (e.key === "Escape") return setAdjusting(false);
              if (e.key === "Enter") return save();
              const m = moves[e.key];
              if (!m) return;
              e.preventDefault();
              setPos((p) => ({ x: clamp(p.x + m[0]), y: clamp(p.y + m[1]) }));
            }}
          />
          <div className="absolute top-4 left-4 grid max-w-[min(340px,calc(100%-2rem))] gap-2.5 rounded-xl bg-surface p-3.5 text-ink shadow-[0_18px_40px_-20px_var(--shadow)] sm:left-8">
            <p className="text-sm font-semibold">{t("adjustCoverHint")}</p>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {t("errors.server")}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm"
                disabled={pending}
                onClick={() => {
                  setPos({ x, y });
                  setAdjusting(false);
                }}
              >
                {t("cancelAdjust")}
              </button>
              <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={save}>
                {pending ? <Spinner /> : <Icon name="check" />}
                {t("saveCover")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
