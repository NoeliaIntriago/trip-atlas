// The collage canvas: everything drawn on it, at full size. No React here, so it can be tested alone.
import { colors } from "@/lib/colors";
import { coverCrop, GAP, MARGIN, type Rect } from "@/lib/collage";
import { arcPath } from "@/lib/route";

export type Pt = { lat: number; lng: number };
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
export type Show = { title: boolean; map: boolean; sign: boolean };
export type Label = { name: string; coords: string };

const INK = colors.ink;
const SOFT = colors.soft;
const MIST = colors.mist;
const ACCENT = colors.primary.light;
const PIN = colors.pin;

export type DrawInput = {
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
export function draw(ctx: CanvasRenderingContext2D, { size, cells, photos, show, trip, family }: DrawInput) {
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

export type LabelInput = {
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
export function drawLabel(ctx: CanvasRenderingContext2D, { size, photo, label, sign, family, mono }: LabelInput) {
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
