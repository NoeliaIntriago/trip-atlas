"use client";

import { useTranslations } from "next-intl";
import { PlaceSearch } from "@/components/PlaceSearch";
import { useTripForm } from "@/components/trip-form/context";
import { StopFields, StopHead } from "@/components/trip-form/StopRow";
import type { DraftExcursion, DraftStop } from "@/components/trip-form/use-trip-stops";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/DateField";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/input";
import { nightsAway } from "@/lib/excursions";
import { haversineKm } from "@/lib/geo";

/**
 * An excursion inside its base: dates, places, "Agregar parada" and "Más opciones".
 */
export function ExcursionBox({ e, base }: { e: DraftExcursion; base: DraftStop }) {
  const t = useTranslations("editor");
  const {
    addToExcursion,
    changeExcursion,
    dated,
    deleteExcursion,
    excursionsOf,
    joinExcursions,
    main,
    placesOf,
    toNormalStops,
    update,
  } = useTripForm().ts;
  const { ask, err, excursionMessage, naming, setNaming, span } = useTripForm();
  const places = placesOf(e.id);
  const when = dated(e);
  const nights = when.left_on ? nightsAway(when) : null;
  const kind = nights === 0 ? t("excursionDay") : nights ? t("excursionNights", { count: nights }) : t("excursion");
  const message = excursionMessage(e);
  const otherBases = main.filter((m) => m.key !== base.key);
  // The excursion before it from the same base; offered to join when they share a day.
  const siblings = excursionsOf(base);
  const before = siblings[siblings.indexOf(e) - 1];
  const sameDay =
    before &&
    when.left_on &&
    dated(before).left_on &&
    dated(before).left_on <= when.back_on &&
    dated(before).back_on >= when.left_on;
  // Plain stops later on the route that may have been part of this excursion.
  // Not the base itself again: coming back to it is the end of the excursion, not a place of it.
  const later = main.slice(main.indexOf(base) + 1).filter((m) => !excursionsOf(m).length && haversineKm(m, base) > 3);
  return (
    <section
      key={e.id}
      aria-label={e.name || kind}
      className="grid gap-3 rounded-card border border-line bg-mist p-3 sm:ml-[38px]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-full border-[1.5px] border-line bg-surface text-primary">
            <Icon name="loop" size={16} />
          </span>
          <div>
            <h4 className="font-extrabold">{e.name || kind}</h4>
            <p className="text-meta text-soft">
              {e.name ? `${kind} · ` : ""}
              {nights ? t("sleepsAway", { place: base.place_name }) : t("backTo", { place: base.place_name })}
            </p>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button size="icon" icon={<Icon name="more" size={16} />} aria-label={t("moreOptions")} />}
          />
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem
              onClick={() => {
                setNaming(e.id);
                // After the menu has closed and handed focus back, so the field keeps it.
                setTimeout(() => document.getElementById(`name-${e.id}`)?.focus());
              }}
            >
              <Icon name="edit" size={16} />
              {t("nameIt")}
            </DropdownMenuItem>
            {otherBases.length > 0 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Icon name="right" size={16} />
                  {t("moveToBase")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56">
                  {otherBases.map((m) => (
                    <DropdownMenuItem key={m.key} onClick={() => changeExcursion(e.id, { base_stop_id: m.id })}>
                      <Icon name="pin" size={16} className="text-danger" />
                      {m.place_name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {before && (
              <DropdownMenuItem onClick={() => joinExcursions(before, e)}>
                <Icon name="up" size={16} />
                {t("joinPrevious")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => toNormalStops(e)}>
              <Icon name="pin" size={16} />
              {t("toNormalStops")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                const yes =
                  !places.length ||
                  (await ask({
                    title: t("deleteExcursionTitle"),
                    body: t("deleteExcursionBody", { count: places.length }),
                    confirm: t("deleteExcursion"),
                    icon: "trash",
                    danger: true,
                  }));
                if (yes) deleteExcursion(e);
              }}
            >
              <Icon name="trash" size={16} />
              {t("deleteExcursion")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {(naming === e.id || e.name) && (
        <Field>
          <FieldLabel htmlFor={`name-${e.id}`} className="text-xs text-soft">
            {t("excursionName")}
          </FieldLabel>
          <Input
            id={`name-${e.id}`}
            maxLength={120}
            placeholder={t("excursionNamePlaceholder")}
            value={e.name}
            onChange={(ev) => changeExcursion(e.id, { name: ev.target.value })}
            onBlur={() => setNaming("")}
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_9.5rem]">
        <Field>
          <FieldLabel htmlFor={`left-${e.id}`} className="text-xs text-soft">
            {t("departed")}
          </FieldLabel>
          <DateField
            id={`left-${e.id}`}
            span={span}
            label={t("excursionLeft", { place: base.place_name })}
            value={when.left_on}
            className={e.left_on ? "" : "text-soft!"}
            onChange={(v) =>
              changeExcursion(e.id, { left_on: v, back_on: e.back_on && e.back_on >= v ? e.back_on : v })
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`back-${e.id}`} className="text-xs text-soft">
            {t("excursionBack")}
          </FieldLabel>
          <DateField
            id={`back-${e.id}`}
            span={span}
            align="end"
            label={t("excursionBackTo", { place: base.place_name })}
            min={when.left_on || undefined}
            value={when.back_on}
            className={e.back_on ? "" : "text-soft!"}
            onChange={(v) => changeExcursion(e.id, { back_on: v })}
          />
        </Field>
      </div>
      {sameDay ? (
        <Alert bare data-date-error="" className="grid gap-2 rounded-lg bg-surface px-3 py-2.5">
          <p className="text-[14px]">
            {t("sameDayPrompt", {
              places: placesOf(before.id)
                .map((p) => p.place_name)
                .join(", "),
            })}
          </p>
          <Button
            onClick={() => joinExcursions(before, e)}
            variant="primary"
            size="sm"
            icon={<Icon name="loop" size={16} />}
            className="justify-self-start"
          >
            {t("joinYes")}
          </Button>
        </Alert>
      ) : message.error ? (
        <p data-date-error="" className="text-meta text-danger">
          {err(message.error)}
        </p>
      ) : (
        message.warning && <p className="text-meta text-soft">{err(message.warning)}</p>
      )}
      {places.length > 0 && (
        <ol className="grid gap-2">
          {places.map((p) => (
            <li key={p.key} className="grid gap-3 rounded-lg border border-line bg-surface p-3">
              <StopHead s={p} />
              <StopFields s={p} />
            </li>
          ))}
        </ol>
      )}
      {later.length > 0 && (
        <div className="grid gap-1.5">
          <p className="text-meta font-semibold text-soft">{t("moveHere")}</p>
          <div className="flex flex-wrap gap-1.5">
            {later.map((m) => (
              <Button
                key={m.key}

                aria-label={t("moveHereStop", { place: m.place_name })}
                onClick={() => update(m.key, { excursion_id: e.id, fromRoute: true })}
                variant="outline"
                size="sm"
                icon={<Icon name="plus" size={14} />}
              >
                {m.place_name}
              </Button>
            ))}
          </div>
        </div>
      )}
      <PlaceSearch
        id={`add-${e.id}`}
        label={places.length ? t("addToExcursion") : t("firstOfExcursion", { place: base.place_name })}
        onPick={(pl) => addToExcursion(e, pl)}
      />
    </section>
  );
}
