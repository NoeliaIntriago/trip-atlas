import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <h1 className="font-display text-4xl">Nothing pinned here</h1>
      <p className="text-soft">This page or trip doesn&apos;t exist, or it isn&apos;t yours.</p>
      <Link href="/atlas" className="btn w-max">Back to my atlas</Link>
    </main>
  );
}
