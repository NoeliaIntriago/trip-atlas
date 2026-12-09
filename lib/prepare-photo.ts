// Browser only: turns a picked photo into the two small JPEGs that get uploaded.
import { DISPLAY_EDGE, THUMB_EDGE } from "@/lib/photos";

export type PreparedPhoto = {
  display: Blob;
  thumb: Blob;
  width: number;
  height: number;
  /** Local clock time "yyyy-mm-ddThh:mm:ss" from the camera, if it wrote one. */
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
};

const looksHeic = (file: File) => /\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/.test(file.type);

/** "2026:03:12 10:22:33" (EXIF) → "2026-03-12T10:22:33". */
export function exifTime(raw: unknown): string | null {
  const m = typeof raw === "string" ? /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(raw) : null;
  if (!m || m[1] === "0000") return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
}

/**
 * Where the EXIF block (a TIFF structure, after "Exif\0\0") starts in a file, or -1.
 * Used for HEIC, whose container the EXIF reader doesn't always understand.
 */
export function findTiff(bytes: Uint8Array): number {
  for (let i = 0; i + 10 <= bytes.length; i++) {
    // "Exif\0\0" then "MM\0*" (big-endian) or "II*\0" (little-endian)
    if (bytes[i] !== 0x45 || bytes[i + 1] !== 0x78 || bytes[i + 2] !== 0x69 || bytes[i + 3] !== 0x66) continue;
    if (bytes[i + 4] !== 0 || bytes[i + 5] !== 0) continue;
    const a = bytes[i + 6],
      b = bytes[i + 7],
      c = bytes[i + 8],
      d = bytes[i + 9];
    if ((a === 0x4d && b === 0x4d && c === 0 && d === 0x2a) || (a === 0x49 && b === 0x49 && c === 0x2a && d === 0)) {
      return i + 6;
    }
  }
  return -1;
}

/** Date and GPS from a photo file, without decoding the image. */
export async function readMeta(file: File) {
  const none = { takenAt: null, lat: null, lng: null };
  try {
    const exifr = (await import("exifr")).default;
    const read = async (input: File | ArrayBuffer) => {
      const [tags, gps] = await Promise.all([
        exifr.parse(input, { pick: ["DateTimeOriginal", "CreateDate"], reviveValues: false }).catch(() => null),
        exifr.gps(input).catch(() => null),
      ]);
      const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n);
      const hasGps = gps && ok(gps.latitude) && ok(gps.longitude) && !(gps.latitude === 0 && gps.longitude === 0);
      return {
        takenAt: exifTime(tags?.DateTimeOriginal) ?? exifTime(tags?.CreateDate),
        lat: hasGps ? gps.latitude : null,
        lng: hasGps ? gps.longitude : null,
      };
    };
    const meta = await read(file);
    if (meta.takenAt || meta.lat !== null || !looksHeic(file)) return meta;
    // HEIC the reader couldn't open: find the EXIF block ourselves and read just that.
    const buffer = await file.arrayBuffer();
    const at = findTiff(new Uint8Array(buffer));
    return at < 0 ? meta : await read(buffer.slice(at));
  } catch {
    return none;
  }
}

/** Decodes the photo, turned the right way up. HEIC (iPhone) needs a converter outside Safari. */
async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (e) {
    if (!looksHeic(file)) throw e;
    // About 3 MB, so it's only downloaded when an iPhone photo actually needs it.
    const { heicTo } = await import("heic-to/next");
    return heicTo({ blob: file, type: "bitmap" });
  }
}

function toJpeg(source: CanvasImageSource, w: number, h: number, edge: number, quality: number) {
  const scale = Math.min(1, edge / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff"; // transparent PNGs get a white background, not black
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, cw, ch);
  return new Promise<{ blob: Blob; canvas: HTMLCanvasElement }>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve({ blob: b, canvas }) : reject(new Error("encode failed"))),
      "image/jpeg",
      quality,
    ),
  );
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const [meta, bitmap] = await Promise.all([readMeta(file), decode(file)]);
  try {
    const display = await toJpeg(bitmap, bitmap.width, bitmap.height, DISPLAY_EDGE, 0.85);
    const { width, height } = display.canvas;
    const thumb = await toJpeg(display.canvas, width, height, THUMB_EDGE, 0.8);
    display.canvas.width = 0; // free the pixels right away; phones run short of memory
    thumb.canvas.width = 0;
    return { display: display.blob, thumb: thumb.blob, width, height, ...meta };
  } finally {
    bitmap.close();
  }
}

/** PUT a file to a signed link, reporting progress (0–1). Rejects on failure or abort. */
export function putFile(url: string, blob: Blob, onProgress: (p: number) => void, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", "image/jpeg");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new DOMException("aborted", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(blob);
  });
}

/** A small preview (168 px wide) as an object URL, made on the device; null if it can't be read.
 *  HEIC (iPhone) needs the converter outside Safari. Revoke the URL when done. */
export async function previewUrl(file: File): Promise<string | null> {
  try {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
        resizeWidth: 168,
        resizeQuality: "medium",
      });
    } catch {
      if (!/\.(heic|heif)$/i.test(file.name) && !/hei[cf]/.test(file.type)) return null;
      const { heicTo } = await import("heic-to/next");
      bitmap = await heicTo({ blob: file, type: "bitmap", options: { resizeWidth: 168, resizeQuality: "medium" } });
    }
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.7));
    return blob ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}
