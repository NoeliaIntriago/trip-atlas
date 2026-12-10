"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { setShareLink } from "@/app/trips/actions";
import { Icon } from "@/components/ui/Icon";
import { SubmitButton } from "@/components/ui/SubmitButton";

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
        className="min-h-10 w-full min-w-0 rounded-lg border-[1.5px] border-line bg-surface px-3 text-[15px]"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={copy}>
          <Icon name={copied ? "check" : "link"} size={16} />
          {copied ? t("copied") : t("copyLink")}
        </button>
        {canShare && (
          <button
            type="button"
            className="btn btn-sm btn-white"
            onClick={() => navigator.share({ title, url }).catch(() => null)}
          >
            <Icon name="send" size={16} />
            {t("share")}
          </button>
        )}
        <a href={url} target="_blank" rel="noopener" className="btn btn-sm btn-white">
          <Icon name="globe" size={16} />
          {t("openPublic")}
        </a>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line pt-2.5">
        <form
          action={setShareLink.bind(null, tripId, true)}
          onSubmit={(e) => {
            if (!window.confirm(t("newLinkConfirm"))) e.preventDefault();
          }}
        >
          <SubmitButton icon="refresh" className="btn btn-sm btn-white">
            {t("newLink")}
          </SubmitButton>
        </form>
        <form
          action={setShareLink.bind(null, tripId, false)}
          onSubmit={(e) => {
            if (!window.confirm(t("stopSharingConfirm"))) e.preventDefault();
          }}
        >
          <SubmitButton icon="lock" className="btn btn-sm btn-white">
            {t("stopSharing")}
          </SubmitButton>
        </form>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? t("copied") : ""}
      </p>
    </div>
  );
}
