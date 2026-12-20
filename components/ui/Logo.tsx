import Link from "next/link";
import { LogoMark } from "@/components/ui/LogoMark";

/** The app's name with its mark, linking home (or to the atlas once signed in). */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 text-[22px] font-extrabold tracking-[-0.02em] text-ink no-underline hover:text-ink"
    >
      <LogoMark size={32} />
      Trip Atlas
    </Link>
  );
}
