"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** A button that stays pressed (aria-pressed). Pressed is always ink on the page colour. */
const toggleVariants = cva(
  "group/toggle inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 data-pressed:bg-ink data-pressed:text-bg [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Grey chip, for use on the page. */
        default: "bg-mist text-ink hover:bg-mist-strong",
        /** White chip, for use on a grey panel. */
        surface: "bg-surface text-ink hover:bg-mist-strong",
        /** Inside a segmented ToggleGroup: no background of its own. */
        segment: "bg-transparent text-soft hover:text-ink",
      },
      size: {
        default: "",
        sm: "min-h-8 px-3 text-meta",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Toggle({ className, variant, size, ...props }: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive data-slot="toggle" className={cn(toggleVariants({ variant, size }), className)} {...props} />;
}

export { Toggle, toggleVariants };
