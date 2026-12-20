import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The app's own text sizes (app/globals.css), so text-ui is read as a size, not a colour,
// and doesn't knock out text-primary-foreground.
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["ui", "meta", "lead"] } } });

/** Joins class names; when two Tailwind classes clash (px-4 and px-5), the later one wins. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
