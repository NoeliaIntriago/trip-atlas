import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Spinner, drawn as the app's ring. Hidden from screen readers: where it stands in
 * for an icon inside a busy button, the button's aria-busy says it is working. Pass `label`
 * when the spinner is the only sign that something is loading.
 */
function Spinner({ className, size = 18, label, ...props }: ComponentProps<"svg"> & { size?: number; label?: string }) {
  return (
    <svg
      data-slot="spinner"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
      className={cn("shrink-0 animate-spin motion-reduce:animate-[spin_2s_linear_infinite]", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}

export { Spinner };
