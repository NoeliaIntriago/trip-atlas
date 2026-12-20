"use client";

import { useTranslations } from "next-intl";
import { useTripForm } from "@/components/trip-form/context";
import type { DraftStop } from "@/components/trip-form/use-trip-stops";
import { DateField } from "@/components/ui/DateField";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/input";
import { WithTooltip } from "@/components/ui/tooltip";

/**
 * One stop's title row: number (or hollow dot inside an excursion), name, and its buttons.
 */
export function StopHead({ s, n }: { s: DraftStop; n?: number }) {
  const t = useTranslations("editor");
  const { excursionsOf, main, move, placesOf, remove, takeOut } = useTripForm().ts;
  const group = s.excursion_id ? placesOf(s.excursion_id) : main;
  const at = group.indexOf(s);
  return (
    <div className="flex items-start gap-3">
      {n === undefined ? (
        <span aria-hidden="true" className="mt-1 size-3.5 shrink-0 rounded-full border-3 border-pin bg-surface" />
      ) : (
        <span className="mt-0.5 grid size-[26px] shrink-0 place-items-center rounded-full bg-pin text-meta font-extrabold text-white">
          {n + 1}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="font-bold">{s.place_name}</div>
        <div className="text-meta text-soft">
          {[s.region, s.country].filter(Boolean).join(", ")}
          {n !== undefined && excursionsOf(s).length > 0 && ` · ${t("baseTag")}`}
        </div>
      </div>
      <div className="flex gap-1.5">
        <Button
          size="icon"
          onClick={() => move(s.key, -1)}
          disabled={at === 0}
          aria-label={t("moveEarlier", { place: s.place_name })}
          icon={<Icon name="up" size={16} />}
        />
        <Button
          size="icon"
          onClick={() => move(s.key, 1)}
          disabled={at === group.length - 1}
          aria-label={t("moveLater", { place: s.place_name })}
          icon={<Icon name="down" size={16} />}
        />
        {s.excursion_id && (
          // Back to the main route; × deletes it from the trip.
          <WithTooltip label={t(s.fromRoute ? "backToRoute" : "takeOut", { place: s.place_name })}>
            <Button
              size="icon"
              onClick={() => takeOut(s)}
              aria-label={t(s.fromRoute ? "backToRoute" : "takeOut", { place: s.place_name })}
              icon={<Icon name="undo" size={16} />}
            />
          </WithTooltip>
        )}
        {!s.fromRoute && (
          <Button
            size="icon"
            onClick={() => remove(s.key)}
            aria-label={t(s.excursion_id ? "deleteStop" : "remove", { place: s.place_name })}
            icon={<Icon name="x" size={16} />}
          />
        )}
      </div>
    </div>
  );
}

/**
 * A stop's Llegada, Salida and note, with any date message under them.
 */
export function StopFields({ s }: { s: DraftStop }) {
  const t = useTranslations("editor");
  const { indexOf, suggestDeparture, update } = useTripForm().ts;
  const { span, err, live, stopError, stopWarning } = useTripForm();
  const i = indexOf(s.key);
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_9.5rem_minmax(0,1fr)]">
        <Field>
          <FieldLabel htmlFor={`arrived-${s.key}`} className="text-xs text-soft">
            {t("arrived")}
          </FieldLabel>
          <DateField
            id={`arrived-${s.key}`}
            span={span}
            label={t("arrivedAt", { place: s.place_name })}
            value={s.arrived_on}
            onChange={(v) => update(s.key, { arrived_on: v })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`departed-${s.key}`} className="text-xs text-soft">
            {t("departed")}
          </FieldLabel>
          <DateField
            id={`departed-${s.key}`}
            span={span}
            align="end"
            label={t("departedFrom", { place: s.place_name })}
            min={s.arrived_on || undefined}
            value={s.departed_on || suggestDeparture(s)}
            onChange={(v) => update(s.key, { departed_on: v })}
            className={s.departed_on ? "" : "text-soft!"}
          />
        </Field>
        <Field className="col-span-2 sm:col-span-1">
          <FieldLabel htmlFor={`note-${s.key}`} className="text-xs text-soft">
            {t("note")}
          </FieldLabel>
          <Input
            id={`note-${s.key}`}
            maxLength={2000}
            placeholder={t("optional")}
            value={s.notes}
            onChange={(e) => update(s.key, { notes: e.target.value })}
          />
        </Field>
      </div>
      {stopError(i) ? (
        <p
          data-date-error={(live[`stops.${i}.arrived_on`] ?? live[`stops.${i}.departed_on`]) ? "" : undefined}
          className="text-meta text-danger"
        >
          {err(stopError(i))}
        </p>
      ) : (
        stopWarning(i) && <p className="text-meta text-soft">{err(stopWarning(i))}</p>
      )}
    </>
  );
}
