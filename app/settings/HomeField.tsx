"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeHome, saveHome } from "@/app/profile/actions";
import { PlaceSearch } from "@/components/PlaceSearch";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";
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
            <Button size="sm" icon="edit" onClick={() => setChanging(true)} disabled={pending}>
              {t("homeChange")}
            </Button>
            <Button size="sm" icon="x" onClick={() => run(removeHome)} busy={pending}>
              {t("homeRemove")}
            </Button>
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
              <Button size="sm" icon="x" onClick={() => setChanging(false)}>
                {t("homeKeep")}
              </Button>
            </div>
          )}
        </div>
      )}
      <FieldDescription>{t("homeHint")}</FieldDescription>
      {failed && (
        <Alert inline variant="destructive">
          {t("homeFailed")}
        </Alert>
      )}
    </div>
  );
}
