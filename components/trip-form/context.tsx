"use client";

import { createContext, useContext } from "react";
import type { ConfirmOptions } from "@/components/ui/ConfirmDialog";
import type { DraftExcursion, TripStops } from "@/components/trip-form/use-trip-stops";

/** What the stop rows and excursion boxes need from the form around them. */
export type TripFormValue = {
  ts: TripStops;
  /** The trip's days, highlighted in every calendar. */
  span?: { from: string; to: string };
  /** An error key from the server or the live checks, as text. */
  err: (key?: string) => string;
  /** Date errors found as you type, by field path. */
  live: Record<string, string>;
  stopError: (i: number) => string | undefined;
  stopWarning: (i: number) => string | undefined;
  excursionMessage: (e: DraftExcursion) => { error?: string; warning?: string };
  ask: (o: ConfirmOptions) => Promise<boolean>;
  /** The excursion whose name box is open. */
  naming: string;
  setNaming: (id: string) => void;
};

export const TripFormContext = createContext<TripFormValue | null>(null);

export function useTripForm() {
  const v = useContext(TripFormContext);
  if (!v) throw new Error("useTripForm outside TripForm");
  return v;
}
