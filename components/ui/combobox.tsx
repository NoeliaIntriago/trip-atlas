"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** shadcn/ui Combobox on Base UI: a text box with a list to pick from (arrows, Enter, Escape). */
const Combobox = ComboboxPrimitive.Root;

function ComboboxInput({
  className,
  ...props
}: Omit<ComboboxPrimitive.Input.Props, "className"> & { className?: string }) {
  return <ComboboxPrimitive.Input data-slot="combobox-input" render={<Input className={className} />} {...props} />;
}

function ComboboxContent({
  className,
  side = "bottom",
  sideOffset = 4,
  align = "start",
  ...props
}: ComboboxPrimitive.Popup.Props & Pick<ComboboxPrimitive.Positioner.Props, "side" | "align" | "sideOffset">) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner side={side} sideOffset={sideOffset} align={align} className="isolate z-50">
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            "max-h-[min(18rem,var(--available-height))] w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-xl border border-line bg-popover text-popover-foreground shadow-lg duration-100 motion-reduce:animate-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
            className,
          )}
          {...props}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      className={cn("max-h-[inherit] overflow-y-auto overscroll-contain py-1 empty:py-0", className)}
      {...props}
    />
  );
}

function ComboboxItem({ className, ...props }: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        "relative flex w-full cursor-pointer items-baseline px-3 py-2 outline-hidden select-none data-highlighted:bg-mist data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList };
