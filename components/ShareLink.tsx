"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { setShareLink } from "@/app/trips/actions";
import { useConfirm, type ConfirmOptions } from "@/components/ui/ConfirmDialog";
import { Icon } from "@/components/ui/Icon";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * A trip's secret link, with "Copiar enlace" (and the phone's share sheet where there is one),
 * "Crear un enlace nuevo" and "Dejar de compartir"; both turn the current link off, so they ask first.
 */
export function ShareLink({ url, title, tripId }: { url: string; title: string; tripId: string }) {
  const t = useTranslations("trip");
  const [copied, setCopied] = useState(false);
  // The share sheet exists only in some browsers (phones mostly): known once on the page.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare("share" in navigator), []);
  // Both forms turn the current link off, so they ask first; a yes sends the form for real.
  const [ask, dialog] = useConfirm();
  const confirmed = useRef(false);
  const askFirst = (o: ConfirmOptions) => async (e: FormEvent<HTMLFormElement>) => {
    if (confirmed.current) {
      confirmed.current = false;
      return;
    }
    e.preventDefault();
    const form = e.currentTarget;
    if (!(await ask(o))) return;
    confirmed.current = true;
    form.requestSubmit();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // No clipboard (an old browser or no permission): select the link to copy by hand.
      document.getElementById("share-url")?.focus();
    }
  };
  return (
    <div className="grid gap-2 rounded-lg bg-mist p-3.5">
      <label htmlFor="share-url" className="text-sm font-semibold">
        {t("shareLabel")}
        <span className="block font-normal text-soft">{t("shareHint")}</span>
      </label>
      <input
        id="share-url"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
        className="min-h-10 w-full min-w-0 rounded-lg border-[1.5px] border-line bg-surface px-3 text-ui"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={copy} variant="primary" size="sm" icon={<Icon name={copied ? "check" : "link"} size={16} />}>
          {copied ? t("copied") : t("copyLink")}
        </Button>
        {canShare && (
          <Button
            onClick={() => navigator.share({ title, url }).catch(() => null)}
            variant="outline"
            size="sm"
            icon={<Icon name="send" size={16} />}
          >
            {t("share")}
          </Button>
        )}
        <a href={url} target="_blank" rel="noopener" className={buttonVariants({ size: "sm", variant: "outline" })}>
          <Icon name="globe" size={16} />
          {t("openPublic")}
        </a>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line pt-2.5">
        <form
          action={setShareLink.bind(null, tripId, true)}
          onSubmit={askFirst({
            title: t("newLinkTitle"),
            body: t("newLinkBody"),
            confirm: t("newLink"),
            icon: "refresh",
            danger: true,
          })}
        >
          <SubmitButton icon="refresh" size="sm" variant="outline">
            {t("newLink")}
          </SubmitButton>
        </form>
        <form
          action={setShareLink.bind(null, tripId, false)}
          onSubmit={askFirst({
            title: t("stopSharingTitle"),
            body: t("stopSharingBody"),
            confirm: t("stopSharing"),
            icon: "lock",
            danger: true,
          })}
        >
          <SubmitButton icon="lock" size="sm" variant="outline">
            {t("stopSharing")}
          </SubmitButton>
        </form>
      </div>
      {dialog}
      <p aria-live="polite" className="sr-only">
        {copied ? t("copied") : ""}
      </p>
    </div>
  );
}
