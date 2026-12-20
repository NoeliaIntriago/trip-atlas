"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeHome, saveHome } from "@/app/profile/actions";
import { PlaceSearch } from "@/components/PlaceSearch";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import type { Home, Place } from "@/lib/types";

/** "Mi casa": pick your city once; trips that left from home count the way there and back. */
export function HomeField({ home }: { home: Home | null }) {
  const t = useTranslations("settings");
  const router = useRouter();
  const [changing, setChanging] = useState(!home);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const run = (job: () => Promise<boolean>) =>
    start(async () => {
      const ok = await job();
      setFailed(!ok);
      if (ok) {
        setChanging(false);
        router.refresh();
      }
    });
  const pick = (p: Place) =>
    run(() => saveHome({ name: [p.name, p.country].filter(Boolean).join(", "), lat: p.lat, lng: p.lng }));

  return (
    <div className="grid gap-3">
      {home && !changing ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 font-semibold">
            <span className="text-primary">
              <Icon name="home" />
            </span>
            {home.name}
          </span>
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setChanging(true)} disabled={pending}>
              <Icon name="edit" />
              {t("homeChange")}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => run(removeHome)}
              disabled={pending}
              aria-busy={pending || undefined}
            >
              {pending ? <Spinner /> : <Icon name="x" />}
              {t("homeRemove")}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-2">
          <PlaceSearch onPick={pick} label={t("homeSearch")} autoFocus={Boolean(home)} />
          {pending && (
            <p className="inline-flex items-center gap-2 text-sm text-soft">
              <Spinner size={16} />
              {t("saving")}
            </p>
          )}
          {home && (
            <div>
              <button type="button" className="btn btn-sm" onClick={() => setChanging(false)}>
                <Icon name="x" />
                {t("homeKeep")}
              </button>
            </div>
          )}
        </div>
      )}
      <p className="hint">{t("homeHint")}</p>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t("homeFailed")}
        </p>
      )}
    </div>
  );
}
