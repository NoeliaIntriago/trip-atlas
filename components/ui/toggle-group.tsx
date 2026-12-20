"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { createContext, useContext } from "react";
import { type VariantProps } from "class-variance-authority";
import { toggleVariants } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

type Variant = VariantProps<typeof toggleVariants>["variant"];
const ToggleGroupContext = createContext<{ variant: Variant; size: VariantProps<typeof toggleVariants>["size"] }>({
  variant: "default",
  size: "default",
});

/**
 * A row of toggles where one (or, with `multiple`, several) is pressed. Arrow keys move between
 * them. `variant="segment"` draws them as one grey pill (Automático | Claro | Oscuro).
 */
function ToggleGroup<Value extends string>({
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: ToggleGroupPrimitive.Props<Value> & VariantProps<typeof toggleVariants>) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={variant}
      className={cn(
        "flex w-fit flex-wrap items-center",
        variant === "segment" ? "rounded-full bg-mist p-0.5" : "gap-1.5",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size }}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

function ToggleGroupItem<Value extends string>({
  className,
  variant,
  size,
  ...props
}: TogglePrimitive.Props<Value> & VariantProps<typeof toggleVariants>) {
  const context = useContext(ToggleGroupContext);
  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      className={cn(
        "focus-visible:z-10",
        toggleVariants({ variant: variant ?? context.variant, size: size ?? context.size }),
        className,
      )}
      {...props}
    />
  );
}

/** Single choice: Base UI hands over a list, and pressing the chosen item again would empty it. */
function single<T extends string>(set: (v: T) => void) {
  return (values: T[]) => {
    if (values.length) set(values[values.length - 1]);
  };
}

export { ToggleGroup, ToggleGroupItem, single };
