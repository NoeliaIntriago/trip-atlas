/** Collage layouts: where each photo and the trip's text/map panel go on the picture. Pure math, no drawing. */

export type Layout = "grid" | "big" | "postal" | "strip" | "label";
export type Format = "square" | "portrait" | "story";
export type Rect = { x: number; y: number; w: number; h: number };

export const LAYOUTS: Layout[] = ["grid", "big", "postal", "strip", "label"];
export const FORMATS: Format[] = ["square", "portrait", "story"];

/** Full size of the picture, in pixels (Instagram sizes). */
export const SIZE: Record<Format, { w: number; h: number }> = {
  square: { w: 1080, h: 1080 },
  portrait: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
};

/** How many photos each design shows; photos chosen past this stay out of the picture. */
export const MAX_PHOTOS: Record<Layout, number> = { grid: 9, big: 5, postal: 4, strip: 4, label: 1 };

/** The same, for a format: a strip keeps its bands from getting too thin on shorter pictures. */
export function maxPhotos(layout: Layout, format: Format) {
  return layout === "strip" && format !== "story" ? 3 : MAX_PHOTOS[layout];
}
/** Photos you can choose at most. */
export const MAX_CHOSEN = 9;

export const MARGIN = 54;
export const GAP = 16;

/** Splits a rect into `n` columns (or rows) with gaps between them. */
function split(r: Rect, n: number, dir: "cols" | "rows"): Rect[] {
  if (n <= 0) return [];
  const along = dir === "cols" ? r.w : r.h;
  const size = (along - GAP * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) =>
    dir === "cols"
      ? { x: r.x + i * (size + GAP), y: r.y, w: size, h: r.h }
      : { x: r.x, y: r.y + i * (size + GAP), w: r.w, h: size },
  );
}

/** A grid for n photos, with the number of columns that keeps cells closest to slightly tall. */
function grid(r: Rect, n: number): Rect[] {
  let best = 1;
  let bestScore = Infinity;
  for (let cols = 1; cols <= Math.min(3, n); cols++) {
    const rows = Math.ceil(n / cols);
    const aspect = (r.w - GAP * (cols - 1)) / cols / ((r.h - GAP * (rows - 1)) / rows);
    const score = Math.abs(Math.log(aspect / 0.85));
    if (score < bestScore - 1e-9) {
      best = cols;
      bestScore = score;
    }
  }
  const rows = Math.ceil(n / best);
  const cells: Rect[] = [];
  split(r, rows, "rows").forEach((row, i) => {
    // The last row's photos widen to fill it.
    const inRow = i === rows - 1 ? n - best * (rows - 1) : best;
    cells.push(...split(row, inRow, "cols"));
  });
  return cells;
}

/** Where the photos go inside the photo area, for `n` photos (already capped to the design's maximum). */
function photoCells(layout: Layout, r: Rect, n: number): Rect[] {
  if (n <= 0) return [];
  if (n === 1) return [r];
  switch (layout) {
    case "grid":
      return grid(r, n);
    case "strip":
      return split(r, n, "rows");
    case "big": {
      const heroH = (r.h - GAP) * 0.66;
      const hero = { ...r, h: heroH };
      const row = { x: r.x, y: r.y + heroH + GAP, w: r.w, h: r.h - heroH - GAP };
      return [hero, ...split(row, n - 1, "cols")];
    }
    case "label":
      return [r];
    case "postal": {
      const leftW = (r.w - GAP) * (2 / 3);
      const left = { ...r, w: leftW };
      const right = { x: r.x + leftW + GAP, y: r.y, w: r.w - leftW - GAP, h: r.h };
      return [left, ...split(right, n - 1, "rows")];
    }
  }
}

/** "41.3825° N, 2.1852° E": four decimals, about 11 m, as on a map label. */
export function formatCoords(lat: number, lng: number) {
  const part = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v < 0 ? neg : pos}`;
  return `${part(lat, "N", "S")}, ${part(lng, "E", "W")}`;
}

/**
 * The whole picture: photo cells in order, and the panel for name, dates and map (null when
 * neither is shown). The postal design gives the panel more room, like the back of a postcard.
 */
export function layoutCollage(layout: Layout, format: Format, n: number, panel: boolean) {
  const { w, h } = SIZE[format];
  // The place label: one photo to the edges, with the name and coordinates drawn over it.
  if (layout === "label") return { photos: n > 0 ? [{ x: 0, y: 0, w, h }] : [], panel: null };
  const content: Rect = { x: MARGIN, y: MARGIN, w: w - 2 * MARGIN, h: h - 2 * MARGIN };
  const count = Math.min(n, maxPhotos(layout, format));
  if (!panel || count === 0) {
    const area = count === 0 ? null : content;
    return { photos: area ? photoCells(layout, area, count) : [], panel: count === 0 && panel ? content : null };
  }
  const share = layout === "postal" ? 0.4 : format === "story" ? 0.2 : 0.26;
  const panelH = Math.round(content.h * share);
  const photos: Rect = { ...content, h: content.h - panelH - GAP };
  return {
    photos: photoCells(layout, photos, count),
    panel: { x: content.x, y: content.y + photos.h + GAP, w: content.w, h: panelH },
  };
}

/**
 * The part of a photo (sw × sh) to draw so it covers a cell (cw × ch) without stretching,
 * keeping the point at focus (percent from left / top) as near the middle as it can.
 */
export function coverCrop(sw: number, sh: number, cw: number, ch: number, fx = 50, fy = 50) {
  const scale = Math.max(cw / sw, ch / sh);
  const w = cw / scale;
  const h = ch / scale;
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  return { sx: clamp((sw * fx) / 100 - w / 2, sw - w), sy: clamp((sh * fy) / 100 - h / 2, sh - h), sw: w, sh: h };
}

type PickPhoto = { id: string; stopId: string | null };

/**
 * "Elegir por mí": the cover first, then one photo from each stop in route order, then more
 * photos spread across the trip until `count`.
 */
export function pickForMe(photos: PickPhoto[], stopOrder: string[], coverId: string | null, count: number) {
  const chosen: string[] = [];
  const add = (id: string | undefined) => {
    if (id && !chosen.includes(id) && chosen.length < count) chosen.push(id);
  };
  add(photos.find((p) => p.id === coverId)?.id);
  for (const stop of stopOrder) {
    if (chosen.some((id) => photos.find((p) => p.id === id)?.stopId === stop)) continue;
    add(photos.find((p) => p.stopId === stop)?.id);
  }
  // Still room: take photos evenly spread through the trip, not just the first ones.
  const rest = photos.filter((p) => !chosen.includes(p.id));
  const need = count - chosen.length;
  for (let i = 0; i < need && rest.length; i++) add(rest[Math.floor((i * rest.length) / need)]?.id);
  return chosen;
}
