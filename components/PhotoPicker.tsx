"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { AllPhotos } from "@/components/TripPhotos";
import { Icon } from "@/components/ui/Icon";
import { MAX_INPUT_BYTES } from "@/lib/photos";
import { previewUrl } from "@/lib/prepare-photo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";

const isPhoto = (f: File) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);
const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/**
 * The editor's "Fotos del viaje" box. Chosen photos wait here, with a preview and a remove
 * button each; they upload only when the trip is saved.
 */
export function PhotoPicker({
  files,
  onChange,
  photoCount,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  /** Photos the trip already has. */
  photoCount: number;
}) {
  const t = useTranslations("photos");
  const [dragging, setDragging] = useState(false);
  const [refused, setRefused] = useState<{ notPhoto: number; tooLarge: number }>({ notPhoto: 0, tooLarge: 0 });
  const [previews, setPreviews] = useState(new Map<File, string | null>());
  const made = useRef(new Set<File>());

  // A preview for each new photo, one at a time (iPhone photos take a moment each).
  // `made` holds the photos still wanted: a removed photo's late preview is thrown away.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const gone = useRef(false);
  useEffect(() => {
    for (const f of files) {
      if (made.current.has(f)) continue;
      made.current.add(f);
      queue.current = queue.current.then(async () => {
        if (!made.current.has(f) || gone.current) return;
        const url = await previewUrl(f);
        if (!made.current.has(f) || gone.current) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        setPreviews((m) => new Map(m).set(f, url));
      });
    }
  }, [files]);

  // Free the previews when leaving.
  const latest = useRef(previews);
  useEffect(() => {
    latest.current = previews;
  });
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      latest.current.forEach((u) => u && URL.revokeObjectURL(u));
    };
  }, []);

  function add(list: FileList) {
    const next = [...files];
    const no = { notPhoto: 0, tooLarge: 0 };
    for (const f of Array.from(list)) {
      if (!isPhoto(f)) no.notPhoto++;
      else if (f.size > MAX_INPUT_BYTES) no.tooLarge++;
      else if (!next.some((g) => sameFile(f, g))) next.push(f);
    }
    setRefused(no);
    onChange(next);
  }

  function remove(f: File) {
    const url = previews.get(f);
    if (url) URL.revokeObjectURL(url);
    setPreviews((m) => {
      const n = new Map(m);
      n.delete(f);
      return n;
    });
    made.current.delete(f);
    onChange(files.filter((g) => g !== f));
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) add(e.dataTransfer.files);
      }}
      className={`flex flex-col items-start gap-2.5 rounded-card border-2 border-dashed p-5 ${
        dragging ? "border-primary bg-primary-soft" : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-primary">
          <Icon name="camera" size={24} />
        </span>
        <strong>{t("editorTitle")}</strong>
        <span className="text-sm text-soft">{t("count", { count: photoCount })}</span>
      </div>
      {photoCount > 0 && <AllPhotos />}
      <span className="text-sm text-soft">{t("editorHint")}</span>
      <label
        className={cn(
          buttonVariants({ size: "sm" }),
          "relative has-focus-visible:outline-3 has-focus-visible:outline-primary",
        )}
      >
        <Icon name="upload" />
        {t("choose")}
        <input
          type="file"
          multiple
          accept="image/*,.heic,.heif"
          className="absolute size-px opacity-0"
          onChange={(e) => {
            if (e.target.files?.length) add(e.target.files);
            e.target.value = ""; // so choosing a removed photo again still works
          }}
        />
      </label>
      {(refused.notPhoto > 0 || refused.tooLarge > 0) && (
        <Alert as="p" bare className="text-sm text-danger">
          {[
            refused.notPhoto ? t("refusedNotPhoto", { count: refused.notPhoto }) : "",
            refused.tooLarge ? t("refusedTooLarge", { count: refused.tooLarge }) : "",
          ]
            .filter(Boolean)
            .join(" ")}
        </Alert>
      )}
      {files.length > 0 && (
        <div className="grid w-full gap-2">
          <span className="text-sm font-semibold">{t("pending", { count: files.length })}</span>
          <ul className="flex flex-wrap gap-1.5">
            {files.map((f) => {
              const url = previews.get(f);
              return (
                <li key={`${f.name}-${f.size}-${f.lastModified}`} className="relative h-16 w-[84px]" title={f.name}>
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local preview made on the device
                    <img src={url} alt="" className="size-full rounded-md object-cover" />
                  ) : (
                    <span
                      className={`grid size-full place-items-center overflow-hidden rounded-md bg-mist px-1 text-center text-[11px] text-soft ${
                        previews.has(f) ? "" : "animate-pulse motion-reduce:animate-none"
                      }`}
                    >
                      {previews.has(f) ? f.name : ""}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={t("removePending", { name: f.name })}
                    onClick={() => remove(f)}
                    className="absolute -top-1.5 -right-1.5 grid size-7 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink shadow-sm hover:text-danger"
                  >
                    <Icon name="x" size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
