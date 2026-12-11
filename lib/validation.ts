import { z } from "zod";

// Error messages are keys under "errors" in messages/*.json, translated by the page.

const day = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "badDate")]);

export const stopSchema = z.object({
  id: z
    .union([z.literal(""), z.uuid()])
    .optional()
    .default(""),
  place_name: z.string().trim().min(1, "stopName").max(160),
  region: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
  country_code: z.union([z.literal(""), z.string().length(2)]).nullish(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  arrived_on: day.nullish(),
  departed_on: day.nullish(),
  notes: z.string().trim().max(2000).nullish(),
  /** The excursion this stop is a place of; empty for bases and other stops. */
  excursion_id: z.union([z.literal(""), z.uuid()]).nullish(),
});

/** A place added to "Por visitar", picked from place search. */
export const wishSchema = z.object({
  place_name: z.string().trim().min(1, "stopName").max(160),
  region: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
  country_code: z.union([z.literal(""), z.string().length(2)]).nullish(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/** A wish's note: optional, short. Empty means none. */
export const wishNoteSchema = z.string().trim().max(280, "noteTooLong");

export const excursionSchema = z.object({
  id: z.uuid(),
  base_stop_id: z.uuid(),
  left_on: day.nullish(),
  back_on: day.nullish(),
  name: z.string().trim().max(120).nullish(),
});

export const tripSchema = z
  .object({
    id: z
      .union([z.literal(""), z.uuid()])
      .optional()
      .default(""),
    title: z.string().trim().min(1, "titleRequired").max(120),
    description: z.string().trim().max(2000).optional().default(""),
    start_date: day.optional().default(""),
    end_date: day.optional().default(""),
    is_public: z.boolean().optional().default(false),
    from_home: z.boolean().optional().default(true),
    stops: z.array(stopSchema).min(1, "stopRequired").max(100),
    excursions: z.array(excursionSchema).max(50).optional().default([]),
    /** Stops removed by merging into another ({ removed id: kept id }); their photos follow. */
    merge: z.record(z.uuid(), z.uuid()).optional().default({}),
  })
  .superRefine((t, ctx) => {
    // Each excursion leaves from a stop of this trip that isn't itself an excursion place.
    t.excursions.forEach((e, i) => {
      const base = t.stops.find((s) => s.id === e.base_stop_id);
      if (!base || base.excursion_id) ctx.addIssue({ code: "custom", message: "invalid", path: ["excursions", i] });
    });
    const problems = { ...dateProblems(t).errors, ...excursionProblems(t).errors };
    for (const [path, message] of Object.entries(problems)) {
      ctx.addIssue({ code: "custom", message, path: path.split(".").map((p) => (/^\d+$/.test(p) ? +p : p)) });
    }
  });

type DatedTrip = {
  start_date?: string | null;
  end_date?: string | null;
  stops: { arrived_on?: string | null; departed_on?: string | null }[];
};

/**
 * Dates that contradict each other, keyed by field path ("end_date", "stops.2.arrived_on").
 * errors block saving; warnings are only shown. Used live in the editor and again on save.
 * Values are keys under "errors" in messages/*.json.
 */
export function dateProblems(t: DatedTrip) {
  const errors: Record<string, string> = {};
  const warnings: Record<string, string> = {};
  const start = t.start_date || "";
  const end = t.end_date || "";
  if (start && end && end < start) errors.end_date = "endBeforeStart";
  const outside = (d: string) => (start && d < start) || (end && end >= start && d > end);
  let previous = "";
  t.stops.forEach((s, i) => {
    const arrived = s.arrived_on || "";
    const departed = s.departed_on || "";
    if (arrived && departed && departed < arrived) errors[`stops.${i}.departed_on`] = "departBeforeArrive";
    else if (departed && outside(departed)) errors[`stops.${i}.departed_on`] = "stopOutsideTrip";
    if (arrived && outside(arrived)) errors[`stops.${i}.arrived_on`] = "stopOutsideTrip";
    else if (arrived && previous && arrived < previous) warnings[`stops.${i}.arrived_on`] = "stopBeforePrevious";
    if (arrived) previous = arrived;
  });
  return { errors, warnings };
}

type DatedExcursions = {
  end_date?: string | null;
  stops: { id?: string; arrived_on?: string | null; departed_on?: string | null; excursion_id?: string | null }[];
  excursions: { id: string; base_stop_id: string; left_on?: string | null; back_on?: string | null }[];
};

/**
 * Excursion dates, keyed like dateProblems ("excursions.1.back_on"). Coming back before
 * leaving, or two excursions from one base on the same days, blocks saving; days outside
 * the base's stay are only a warning.
 */
export function excursionProblems(t: DatedExcursions) {
  const errors: Record<string, string> = {};
  const warnings: Record<string, string> = {};
  const main = t.stops.filter((s) => !s.excursion_id);
  t.excursions.forEach((e, i) => {
    const left = e.left_on || "";
    const back = e.back_on || left;
    if (!left) return;
    if (back < left) {
      errors[`excursions.${i}.back_on`] = "backBeforeLeft";
      return;
    }
    const at = main.findIndex((s) => s.id === e.base_stop_id);
    if (at >= 0) {
      const base = main[at];
      const from = base.arrived_on || "";
      const to = base.departed_on || main[at + 1]?.arrived_on || t.end_date || "";
      if ((from && left < from) || (to && back > to)) warnings[`excursions.${i}.left_on`] = "excursionOutsideBase";
    }
    const clash = t.excursions.some(
      (o, j) =>
        j < i &&
        o.base_stop_id === e.base_stop_id &&
        !!o.left_on &&
        o.left_on <= back &&
        (o.back_on || o.left_on) >= left,
    );
    if (clash) errors[`excursions.${i}.left_on`] = "excursionsOverlap";
  });
  return { errors, warnings };
}

/** The first and last day among the stops' dates, to fit the trip to them. */
export function stopsSpan(stops: DatedTrip["stops"]) {
  const days = stops
    .flatMap((s) => [s.arrived_on, s.departed_on])
    .filter((d): d is string => !!d)
    .sort();
  return days.length ? { from: days[0], to: days[days.length - 1] } : null;
}

export type TripInput = z.infer<typeof tripSchema>;

/** Home is stored to about 1 km (two decimals), never an exact address. */
const roughly = (n: number) => Math.round(n * 100) / 100;
export const homeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  lat: z.number().min(-90).max(90).transform(roughly),
  lng: z.number().min(-180).max(180).transform(roughly),
});

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, "usernameFormat");

export const profileSchema = z.object({
  display_name: z.string().trim().max(80, "nameTooLong").optional().default(""),
  username: z
    .union([z.literal(""), usernameSchema])
    .optional()
    .default(""),
  units: z.enum(["km", "mi"]).optional().default("km"),
});
