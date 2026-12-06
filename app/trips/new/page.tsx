import type { Metadata } from "next";
import { TripForm } from "@/components/TripForm";

export const metadata: Metadata = { title: "New trip" };

export default function NewTripPage() {
  return (
    <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-[4vw]">
      <h1 className="mb-6 font-display text-[clamp(32px,4.5vw,48px)] leading-none">New trip</h1>
      <TripForm />
    </main>
  );
}
