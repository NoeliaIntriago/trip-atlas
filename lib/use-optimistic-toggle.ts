"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "@/components/ui/toast";

/**
 * An on/off value that flips at once and saves in the background. If `save` resolves false,
 * it flips back (the server value never changed) and a toast says `failedMessage`.
 */
export function useOptimisticToggle(
  value: boolean,
  save: (next: boolean) => Promise<boolean>,
  failedMessage: string,
): [boolean, () => void] {
  const [on, setOn] = useOptimistic(value);
  const [, start] = useTransition();
  const toggle = () =>
    start(async () => {
      setOn(!on);
      if (!(await save(!on))) toast.add({ title: failedMessage, type: "error", priority: "high" });
    });
  return [on, toggle];
}
