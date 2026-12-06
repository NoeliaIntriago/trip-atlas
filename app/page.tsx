import { redirect } from "next/navigation";
import Link from "next/link";
import { getUserId } from "@/lib/supabase/server";

export default async function Home() {
  if (await getUserId()) redirect("/atlas");
  return (
    <main className="min-h-dvh bg-sea text-white">
      <div className="mx-auto grid min-h-dvh max-w-5xl content-center gap-6 px-4 py-16">
        <h1 className="font-display text-5xl leading-none sm:text-7xl">Trip Atlas</h1>
        <p className="max-w-xl text-lg text-white/85">
          Every trip you&apos;ve taken on one map: the route you followed, the places you stopped and the
          photos from each one.
        </p>
        <div>
          <Link href="/login" className="btn btn-primary">Start your map</Link>
        </div>
      </div>
    </main>
  );
}
