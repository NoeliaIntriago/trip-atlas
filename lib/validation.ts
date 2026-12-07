import { z } from "zod";

// Error messages are keys under "errors" in messages/*.json, translated by the page.

const day = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "badDate")]);

export const stopSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).optional().default(""),
  place_name: z.string().trim().min(1, "stopName").max(160),
  region: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
  country_code: z.union([z.literal(""), z.string().length(2)]).nullish(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  arrived_on: day.nullish(),
  departed_on: day.nullish(),
  notes: z.string().trim().max(2000).nullish(),
}).refine((s) => !s.arrived_on || !s.departed_on || s.departed_on >= s.arrived_on, {
  message: "departBeforeArrive",
  path: ["departed_on"],
});

export const tripSchema = z
  .object({
    id: z.union([z.literal(""), z.uuid()]).optional().default(""),
    title: z.string().trim().min(1, "titleRequired").max(120),
    description: z.string().trim().max(2000).optional().default(""),
    start_date: day.optional().default(""),
    end_date: day.optional().default(""),
    is_public: z.boolean().optional().default(false),
    stops: z.array(stopSchema).min(1, "stopRequired").max(100),
  })
  .refine((t) => !t.start_date || !t.end_date || t.end_date >= t.start_date, {
    message: "endBeforeStart",
    path: ["end_date"],
  });

export type TripInput = z.infer<typeof tripSchema>;

export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/, "usernameFormat");

export const profileSchema = z.object({
  display_name: z.string().trim().max(80, "nameTooLong").optional().default(""),
  username: z.union([z.literal(""), usernameSchema]).optional().default(""),
  units: z.enum(["km", "mi"]).optional().default("km"),
});
