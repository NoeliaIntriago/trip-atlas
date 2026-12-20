"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { type IconName } from "@/components/ui/Icon";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export type ConfirmOptions = {
  title: string;
  body?: string;
  /** The button that goes ahead, e.g. "Quitar". */
  confirm: string;
  icon: IconName;
  /** Deleting or turning something off: red button, and Cancelar has the focus. */
  danger?: boolean;
};

/**
 * What should get the focus back after the box closes: what has it now, or, when that is a row
 * of a menu that is about to close (Delete in "Más opciones"), the button that opened the menu.
 */
function focusTarget(): HTMLElement | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return null;
  const menu = active.closest<HTMLElement>("[role=menu]");
  const trigger = menu?.id ? document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(menu.id)}"]`) : null;
  return trigger ?? active;
}

/**
 * "Are you sure?" in the app's own style, in place of the browser's box. `ask(...)` opens it and
 * resolves true or false; put `dialog` anywhere in the component. Escape cancels; a click outside
 * does nothing. The keyboard stays inside while it's open and goes back to where it was after.
 */
export function useConfirm(): [(o: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const tc = useTranslations("common");
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // Opened from code, not from a trigger, so remember what had the focus to give it back.
  const returnTo = useRef<HTMLElement | null>(null);

  const ask = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        returnTo.current = focusTarget();
        setOpts(o);
        setOpen(true);
      }),
    [],
  );
  // Leaving the page with it open counts as "no".
  useEffect(() => () => answer.current?.(false), []);

  const close = (yes: boolean) => {
    answer.current?.(yes);
    answer.current = null;
    setOpen(false);
  };

  const dialog = (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close(false);
      }}
      onOpenChangeComplete={(next) => {
        if (!next) setOpts(null);
      }}
    >
      <AlertDialogContent initialFocus={opts?.danger ? cancelRef : confirmRef} finalFocus={returnTo}>
        {opts && (
          <>
            <AlertDialogTitle>{opts.title}</AlertDialogTitle>
            {opts.body && <AlertDialogDescription>{opts.body}</AlertDialogDescription>}
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={() => close(false)} icon="x">
                {tc("cancel")}
              </Button>
              <Button
                ref={confirmRef}
                variant={opts.danger ? "destructive" : "primary"}
                onClick={() => close(true)}
                icon={opts.icon}
              >
                {opts.confirm}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
  return [ask, dialog];
}
