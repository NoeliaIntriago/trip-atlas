"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { setFavorite } from "@/app/trips/actions";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

/**
 * The favourite star. It fills at once and saves in the background; if saving fails it goes
 * back and says so. "card" is the round button on a postcard, "banner" the trip page button.
 */
export function FavoriteButton({
  tripId,
  title,
  favorite,
  variant,
}: {
  tripId: string;
  title: string;
  favorite: boolean;
  variant: "card" | "banner";
}) {
  const t = useTranslations("trip");
  const [on, setOn] = useOptimistic(favorite);
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const toggle = () =>
    start(async () => {
      setFailed(false);
      setOn(!on);
      if (!(await setFavorite(tripId, !on))) setFailed(true);
    });
  // The same name either way; aria-pressed says whether it is on.
  const label = t("favorite", { title });
  const star = <Icon name="star" size={variant === "card" ? 20 : 18} className={on ? "fill-current" : ""} />;

  if (variant === "banner")
    return (
      <span className="grid justify-items-end gap-1">
        <Button aria-pressed={on} onClick={toggle} variant="outline">
          <span className={on ? "text-gold" : ""}>{star}</span>
          {t("markFavorite")}
        </Button>
        {failed && (
          <Alert as="span" bare variant="destructive" className="text-sm font-semibold text-white">
            {t("favoriteFailed")}
          </Alert>
        )}
      </span>
    );
  // On a postcard: a bookmark ribbon hanging from the top edge. Gold when on; otherwise an
  // outline that shows when you point at the card (always, faintly, on touch screens).
  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        title={label}
        onClick={toggle}
        // Above the link that covers the whole card; the button is taller than the ribbon to be easy to hit.
        className={`group/fav relative z-10 flex h-12 w-10 cursor-pointer justify-center border-0 bg-transparent p-0 transition-opacity ${
          on
            ? ""
            : "opacity-70 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        }`}
      >
        <svg
          width="26"
          height="38"
          viewBox="0 0 26 38"
          aria-hidden="true"
          className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]"
        >
          <path
            d="M1 0h24v36l-12-8-12 8z"
            className={on ? "fill-gold" : "fill-black/25 stroke-white group-hover/fav:fill-black/40"}
            strokeWidth="1.5"
          />
          {on && (
            <path d="M13 8.5l1.7 3.5 3.8.5-2.75 2.7.65 3.8L13 17.2l-3.4 1.8.65-3.8-2.75-2.7 3.8-.5z" fill="white" />
          )}
        </svg>
      </button>
      {failed && (
        <Alert as="span" bare variant="destructive" className="sr-only">
          {t("favoriteFailed")}
        </Alert>
      )}
    </>
  );
}
