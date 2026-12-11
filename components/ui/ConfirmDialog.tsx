"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";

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
 * "Are you sure?" in the app's own style, in place of the browser's box. `ask(...)` opens it and
 * resolves true or false; put `dialog` anywhere in the component. Escape or a click outside
 * cancels; the keyboard stays inside while it's open and goes back to where it was after.
 */
export function useConfirm(): [(o: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const tc = useTranslations("common");
  const ref = useRef<HTMLDialogElement>(null);
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const titleId = useId();
  const bodyId = useId();

  const ask = useCallback(
    (o: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        setOpts(o);
      }),
    [],
  );
  useEffect(() => {
    if (opts && ref.current && !ref.current.open) ref.current.showModal();
  }, [opts]);
  // Leaving the page with it open counts as "no".
  useEffect(() => () => answer.current?.(false), []);

  const close = (yes: boolean) => {
    answer.current?.(yes);
    answer.current = null;
    ref.current?.close();
    setOpts(null);
  };

  const dialog = (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={opts?.body ? bodyId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        close(false);
      }}
      // Only the backdrop is the dialog itself; the box inside covers the rest.
      onClick={(e) => {
        if (e.target === ref.current) close(false);
      }}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[14px] border border-line bg-surface p-0 text-ink shadow-[0_24px_48px_-20px_rgba(0,0,0,0.5)] backdrop:bg-[#0b0d12]/55"
    >
      {opts && (
        <div className="grid gap-3 p-6">
          <h2 id={titleId} className="text-[22px] leading-tight font-extrabold">
            {opts.title}
          </h2>
          {opts.body && (
            <p id={bodyId} className="text-[15px] leading-normal text-body">
              {opts.body}
            </p>
          )}
          <div className="mt-2 flex flex-wrap justify-end gap-2.5">
            <button type="button" className="btn" autoFocus={opts.danger} onClick={() => close(false)}>
              <Icon name="x" />
              {tc("cancel")}
            </button>
            <button
              type="button"
              className={`btn ${opts.danger ? "btn-danger" : "btn-primary"}`}
              autoFocus={!opts.danger}
              onClick={() => close(true)}
            >
              <Icon name={opts.icon} />
              {opts.confirm}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
  return [ask, dialog];
}
