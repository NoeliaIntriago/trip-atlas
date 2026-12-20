"use client";

import { useTranslations } from "next-intl";
import { setFavorite } from "@/app/trips/actions";
import { Icon } from "@/components/ui/Icon";
import { Toggle } from "@/components/ui/toggle";
import { WithTooltip } from "@/components/ui/tooltip";
import { useOptimisticToggle } from "@/lib/use-optimistic-toggle";

type Props = { tripId: string; title: string; favorite: boolean };

/** The star fills at once and saves in the background; if saving fails it goes back and a toast says so. */
function useFavorite({ tripId, favorite }: Props) {
  const t = useTranslations("trip");
  return useOptimisticToggle(favorite, (on) => setFavorite(tripId, on), t("favoriteFailed"));
}

/** The trip page button: white, with a gold star when on. */
export function FavoriteToggle(props: Props) {
  const t = useTranslations("trip");
  const [on, toggle] = useFavorite(props);
  return (
    <Toggle
      variant="surface"
      pressed={on}
      onPressedChange={toggle}
      className="min-h-11 gap-2 px-5 text-ui data-pressed:bg-surface data-pressed:text-ink data-pressed:hover:bg-mist"
    >
      <Icon name="star" className={on ? "fill-current text-gold" : ""} />
      {t("markFavorite")}
    </Toggle>
  );
}

/**
 * On a postcard: a bookmark ribbon hanging from the top edge. Gold when on; otherwise an
 * outline that shows when you point at the card (always, faintly, on touch screens).
 */
export function FavoriteRibbon(props: Props) {
  const t = useTranslations("trip");
  const [on, toggle] = useFavorite(props);
  // The same name either way; aria-pressed says whether it is on.
  const label = t("favorite", { title: props.title });
  return (
    <WithTooltip label={label}>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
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
    </WithTooltip>
  );
}
