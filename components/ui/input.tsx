import type { ComponentProps } from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@/lib/utils";

/** The look shared by Input, Textarea and NativeSelect. */
export const inputClass =
  "min-h-11 w-full min-w-0 rounded-lg border-[1.5px] border-input bg-surface px-3 py-2 text-base font-normal text-ink placeholder:text-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

/** shadcn/ui Input (Base UI). */
function Input({ className, type, ...props }: ComponentProps<"input">) {
  return <InputPrimitive type={type} data-slot="input" className={cn(inputClass, className)} {...props} />;
}

export { Input };
