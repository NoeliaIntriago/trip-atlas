"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A modal box: Escape or a click outside closes it, the keyboard stays inside, the page behind is locked. */
function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/** `fullscreen` fills the screen in near-black (the photo viewer); the default is a centred card. */
function DialogContent({
  className,
  fullscreen = false,
  ...props
}: DialogPrimitive.Popup.Props & { fullscreen?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      {!fullscreen && (
        <DialogPrimitive.Backdrop
          data-slot="dialog-overlay"
          className="fixed inset-0 isolate z-50 bg-[#0b0d12]/55 duration-100 motion-reduce:animate-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        />
      )}
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "z-50 outline-none",
          fullscreen
            ? "fixed inset-0 bg-[#0d0f12] text-white"
            : "fixed top-1/2 left-1/2 grid w-[min(520px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 gap-3 rounded-[14px] border border-line bg-surface p-6 text-ink shadow-[0_24px_48px_-20px_rgba(0,0,0,0.5)] duration-100 motion-reduce:animate-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-[22px] leading-tight font-extrabold", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-ui leading-normal text-body", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="dialog-footer" className={cn("mt-2 flex flex-wrap justify-end gap-2.5", className)} {...props} />
  );
}

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger };
