import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const safe = next?.startsWith("/") && !next.startsWith("//") ? next : "/atlas";
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4 py-12">
      <div>
        <h1 className="font-display text-5xl leading-none">Trip Atlas</h1>
        <p className="mt-3 text-soft">Sign in to pin your trips and build your map.</p>
      </div>
      <LoginForm next={safe} error={error} />
    </main>
  );
}
