"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Photos the browser can read, plus iPhone HEIC files (turned into JPEG before upload). */
export const PHOTO_ACCEPT = "image/*,.heic,.heif";

/**
 * An area that takes files dropped on it. `as="label"` makes the whole area open the file
 * picker (put a <FileInput> inside); `as="div"` leaves that to a button inside it.
 * `className` may be a function of whether files are being dragged over it.
 */
export function FileDrop({
  as: Tag = "div",
  onFiles,
  className,
  children,
}: {
  as?: "div" | "label";
  onFiles: (files: FileList) => void;
  className?: string | ((dragging: boolean) => string);
  children: ReactNode;
}) {
  const [dragging, setDragging] = useState(false);
  return (
    <Tag
      data-slot="file-drop"
      data-dragging={dragging || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        // Moving onto a child also fires dragleave; only leaving the area counts.
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
      }}
      className={typeof className === "function" ? className(dragging) : className}
    >
      {children}
    </Tag>
  );
}

/**
 * The hidden file input, inside a <label> that looks like the picker. It empties after each
 * pick, so choosing a photo that was removed still works.
 */
export function FileInput({
  onFiles,
  multiple = true,
  accept = PHOTO_ACCEPT,
  className,
  ...props
}: Omit<ComponentProps<"input">, "type" | "onChange"> & { onFiles: (files: FileList) => void }) {
  return (
    <input
      type="file"
      multiple={multiple}
      accept={accept}
      className={cn("absolute size-px opacity-0", className)}
      onChange={(e) => {
        if (e.target.files?.length) onFiles(e.target.files);
        e.target.value = "";
      }}
      {...props}
    />
  );
}
