"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { AllPhotos } from "@/components/TripPhotos";
import { Icon } from "@/components/ui/Icon";
import { MAX_INPUT_BYTES } from "@/lib/photos";
import { preparePhoto, putFile } from "@/lib/prepare-photo";

type Status = "waiting" | "preparing" | "uploading" | "saving" | "done" | "skipped" | "error" | "canceled";
type Item = {
  id: string;
  name: string;
  status: Status;
  /** Bytes sent and total, while uploading. */
  sent: number;
  total: number;
  thumbUrl?: string;
  /** Key under "photos.errors". */
  error?: string;
};

/** Uploads at once. Photos are prepared (decoded and resized) one at a time to spare phone memory. */
const PARALLEL = 3;

const isPhoto = (f: File) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);

class UploadError extends Error {}

/** SHA-256 of the original file, as hex: the same photo always gives the same value. */
async function fingerprint(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * "page": the full "Agregar fotos" screen. "box": the editor's "Fotos del viaje" box, which
 * uploads in place so you never leave the editor (and its unsaved changes).
 */
export function PhotoUploader({
  tripId,
  used = 0,
  quota = 0,
  variant = "page",
  photoCount = 0,
  onBusyChange,
}: {
  tripId: string;
  used?: number;
  quota?: number;
  variant?: "page" | "box";
  /** Photos the trip already has (shown in the box). */
  photoCount?: number;
  /** Told when uploads start and finish (the editor holds its Save button meanwhile). */
  onBusyChange?: (busy: boolean) => void;
}) {
  const t = useTranslations("photos");
  const locale = useLocale();
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const files = useRef(new Map<string, File>());
  const aborts = useRef(new Map<string, AbortController>());
  const queue = useRef<string[]>([]);
  const running = useRef(0);
  const preparing = useRef<Promise<unknown>>(Promise.resolve());
  const stopped = useRef(false);
  const hashes = useRef(new Set<string>()); // fingerprints picked in this session // the storage limit was reached: don't start more

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const busy = items.some((it) => ["waiting", "preparing", "uploading", "saving"].includes(it.status));
  const done = items.filter((it) => it.status === "done").length;
  // Finished either way: uploaded, or skipped because the trip already has it.
  const settled = items.filter((it) => it.status === "done" || it.status === "skipped").length;
  const failed = items.filter((it) => it.status === "error").length;

  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  // In the editor's box: once a batch finishes, reload the trip's photos so the new ones join
  // the thumbnails, and drop them from the progress list.
  const [refreshed, setRefreshed] = useState(0);
  if (variant === "box" && !busy && done > refreshed) {
    setRefreshed(done);
    setItems((list) => list.filter((it) => it.status !== "done"));
  }
  useEffect(() => {
    if (refreshed) router.refresh();
  }, [refreshed, router]);

  // Leaving mid-upload loses the rest: ask first.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  // Free the thumbnails' memory when leaving the page.
  const thumbs = useRef<string[]>([]);
  useEffect(() => () => thumbs.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function upload(id: string) {
    const file = files.current.get(id)!;
    const abort = new AbortController();
    aborts.current.set(id, abort);
    let sourceHash = "";
    try {
      update(id, { status: "preparing" });
      // Same photo picked twice in this session: skip the second.
      sourceHash = await fingerprint(file);
      if (hashes.current.has(sourceHash)) {
        update(id, { status: "skipped" });
        files.current.delete(id);
        return;
      }
      hashes.current.add(sourceHash);
      // One at a time: wait for the previous photo to finish preparing.
      const prep = preparing.current.then(() => preparePhoto(file));
      preparing.current = prep.catch(() => null);
      const photo = await prep;
      if (abort.signal.aborted) throw new DOMException("aborted", "AbortError");
      const thumbUrl = URL.createObjectURL(photo.thumb);
      thumbs.current.push(thumbUrl);
      const total = photo.display.size + photo.thumb.size;
      update(id, { status: "uploading", thumbUrl, total, sent: 0 });

      const start = await fetch("/api/photos/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tripId, sourceHash, bytes: photo.display.size, thumbBytes: photo.thumb.size }),
        signal: abort.signal,
      });
      if (!start.ok) throw new UploadError((await start.json().catch(() => ({}))).error ?? "server");
      const { photoId, uploadUrl, thumbUrl: thumbPut } = await start.json();

      let thumbSent = 0;
      let mainSent = 0;
      const report = () => update(id, { sent: thumbSent + mainSent });
      await Promise.all([
        putFile(uploadUrl, photo.display, (p) => ((mainSent = p * photo.display.size), report()), abort.signal),
        putFile(thumbPut, photo.thumb, (p) => ((thumbSent = p * photo.thumb.size), report()), abort.signal),
      ]);

      update(id, { status: "saving", sent: total });
      const finish = await fetch("/api/photos/finish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tripId,
          photoId,
          sourceHash,
          width: photo.width,
          height: photo.height,
          takenAt: photo.takenAt,
          lat: photo.lat,
          lng: photo.lng,
        }),
      });
      if (!finish.ok) throw new UploadError((await finish.json().catch(() => ({}))).error ?? "server");
      update(id, { status: "done" });
      files.current.delete(id);
    } catch (e) {
      const duplicate = e instanceof UploadError && e.message === "duplicate";
      // Not uploaded: forget the fingerprint so a retry isn't taken for a duplicate.
      if (!duplicate) hashes.current.delete(sourceHash);
      if ((e as Error).name === "AbortError") update(id, { status: "canceled" });
      else if (duplicate) {
        update(id, { status: "skipped" });
        files.current.delete(id);
      } else {
        const code = e instanceof UploadError ? (e as Error).message : "";
        const error = ["quota", "too-big", "auth", "trip"].includes(code)
          ? code
          : code
            ? "server"
            : e instanceof TypeError && !navigator.onLine
              ? "offline"
              : "unreadable";
        if (code === "quota") stopped.current = true;
        update(id, { status: "error", error });
      }
    } finally {
      aborts.current.delete(id);
    }
  }

  function pump() {
    while (running.current < PARALLEL && queue.current.length && !stopped.current) {
      const id = queue.current.shift()!;
      running.current++;
      upload(id).finally(() => {
        running.current--;
        pump();
      });
    }
    if (stopped.current && queue.current.length) {
      const left = queue.current.splice(0);
      setItems((list) => list.map((it) => (left.includes(it.id) ? { ...it, status: "error", error: "quota" } : it)));
    }
  }

  function add(list: FileList | File[]) {
    const fresh: Item[] = [];
    for (const file of Array.from(list)) {
      const id = crypto.randomUUID();
      const base = { id, name: file.name, sent: 0, total: file.size };
      if (!isPhoto(file)) fresh.push({ ...base, status: "error", error: "notPhoto" });
      else if (file.size > MAX_INPUT_BYTES) fresh.push({ ...base, status: "error", error: "tooLarge" });
      else {
        files.current.set(id, file);
        queue.current.push(id);
        fresh.push({ ...base, status: "waiting" });
      }
    }
    setItems((old) => [...old, ...fresh]);
    stopped.current = false;
    pump();
  }

  function retry() {
    const again = items.filter((it) => it.status === "error" && files.current.has(it.id)).map((it) => it.id);
    setItems((list) =>
      list.map((it) => (again.includes(it.id) ? { ...it, status: "waiting", error: undefined, sent: 0 } : it)),
    );
    queue.current.push(...again);
    stopped.current = false;
    pump();
  }

  function cancelRest() {
    const left = queue.current.splice(0);
    setItems((list) => list.map((it) => (left.includes(it.id) ? { ...it, status: "canceled" } : it)));
    aborts.current.forEach((a) => a.abort());
  }

  const mb = (n: number) =>
    (n / 1024 / 1024).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const usedText = t("used", {
    used: used < 1024 ** 3 ? `${Math.round(used / 1024 / 1024)} MB` : `${mb(used / 1024)} GB`,
    quota: `${Math.round(quota / 1024 ** 3)} GB`,
  });

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) add(e.target.files);
    e.target.value = ""; // so picking the same photo again still works
  };
  const drop = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      if (e.dataTransfer.files.length) add(e.dataTransfer.files);
    },
  };
  const fileInput = (
    <input type="file" multiple accept="image/*,.heic,.heif" className="absolute size-px opacity-0" onChange={pick} />
  );
  const retryable = !busy && failed > 0 && items.some((it) => it.status === "error" && files.current.has(it.id));

  const list = (
    <ul className={variant === "page" ? "mt-3" : "w-full"}>
      {items.map((it) => {
        const pct =
          it.status === "done" || it.status === "saving" || it.status === "skipped"
            ? 100
            : it.total
              ? (it.sent / it.total) * 100
              : 0;
        const label =
          it.status === "uploading"
            ? t("progress", { sent: mb(it.sent), total: mb(it.total) })
            : it.status === "error"
              ? t(`errors.${it.error ?? "server"}`)
              : t(`status.${it.status}`);
        return (
          <li
            key={it.id}
            className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-line py-2.5"
          >
            {it.thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview, not a served image
              <img src={it.thumbUrl} alt="" className="h-11 w-14 rounded object-cover" />
            ) : (
              <div className="h-11 w-14 rounded bg-mist" />
            )}
            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold">{it.name}</div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line">
                <div
                  className={`h-1.5 rounded-full transition-[width] ${it.status === "error" ? "bg-danger" : it.status === "skipped" ? "bg-soft/40" : "bg-accent"}`}
                  style={{ width: `${it.status === "error" ? 100 : pct}%` }}
                />
              </div>
            </div>
            <span
              className={`max-w-48 text-right text-sm ${it.status === "error" ? "text-danger" : "text-soft"} ${
                it.status === "uploading" ? "whitespace-nowrap tabular-nums" : ""
              }`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ul>
  );
  const fixButtons = (small: boolean) => (
    <>
      {busy && (
        <button type="button" className={`btn ${small ? "btn-sm" : ""}`} onClick={cancelRest}>
          <Icon name="x" />
          {t("cancelRest")}
        </button>
      )}
      {retryable && (
        <button type="button" className={`btn ${small ? "btn-sm" : ""}`} onClick={retry}>
          <Icon name="refresh" />
          {t("retry")}
        </button>
      )}
    </>
  );

  if (variant === "box") {
    return (
      <div
        {...drop}
        className={`flex flex-col items-start gap-2.5 rounded-[10px] border-2 border-dashed p-5 ${
          dragging ? "bg-accent-soft border-accent" : "border-line"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-accent">
            <Icon name="camera" size={24} />
          </span>
          <strong>{t("editorTitle")}</strong>
          <span className="text-sm text-soft">{t("count", { count: photoCount + done })}</span>
        </div>
        <span className="text-sm text-soft">{t("editorHint")}</span>
        {photoCount > 0 && <AllPhotos />}
        <label className="btn btn-sm relative has-focus-visible:outline-3 has-focus-visible:outline-accent">
          <Icon name="upload" />
          {t("choose")}
          {fileInput}
        </label>
        {items.length > 0 && (
          <div className="grid w-full gap-2.5" aria-live="polite">
            <span className="text-sm text-soft">{t("ready", { done: settled, total: items.length })}</span>
            {list}
            {(busy || retryable) && <div className="flex flex-wrap gap-2">{fixButtons(true)}</div>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-8">
      <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-4">
        <label
          {...drop}
          className={`relative flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-2 border-dashed border-accent px-6 py-10 text-center has-focus-visible:outline-3 has-focus-visible:outline-accent ${
            dragging ? "bg-accent-soft" : "bg-mist"
          }`}
        >
          <span className="text-accent">
            <Icon name="upload" size={36} />
          </span>
          <strong className="text-xl">{t("drop")}</strong>
          <span className="text-[15px] text-soft">{t("dropHint")}</span>
          {fileInput}
        </label>
        <p className="text-sm text-soft">{t("explain")}</p>
        <p className="text-sm text-soft">{usedText}</p>
      </div>

      <div className="min-w-0 flex-[1_1_460px]" aria-live="polite">
        {items.length > 0 && (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[22px] font-extrabold">
                {busy ? t("uploading", { count: items.length }) : t("uploaded", { count: done })}
              </h2>
              <span className="text-sm text-soft">{t("ready", { done: settled, total: items.length })}</span>
            </div>
            {list}
            {busy && confirmLeave ? (
              <div role="alert" className="mt-4 flex flex-wrap items-center gap-2.5">
                <span className="text-[15px] font-semibold">{t("leaveConfirm")}</span>
                <button type="button" className="btn" onClick={() => setConfirmLeave(false)}>
                  {t("keepWaiting")}
                </button>
                <Link
                  href={`/trips/${tripId}`}
                  className="btn btn-danger"
                  onClick={() => {
                    cancelRest();
                    router.refresh();
                  }}
                >
                  {t("leaveAnyway")}
                </Link>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2.5">
                {fixButtons(false)}
                <Link
                  href={`/trips/${tripId}`}
                  className="btn btn-primary"
                  onClick={(e) => {
                    if (busy) {
                      e.preventDefault();
                      e.stopPropagation(); // tells the page-loading bar we're staying
                      setConfirmLeave(true);
                    } else router.refresh();
                  }}
                >
                  <Icon name="check" />
                  {t("done")}
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
