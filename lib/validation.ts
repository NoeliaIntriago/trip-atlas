import { z } from "zod";

const day = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")]);

export const stopSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).optional().default(""),
  place_name: z.string().trim().min(1, "Every stop needs a place").max(160),
  region: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
  country_code: z.union([z.literal(""), z.string().length(2)]).nullish(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  arrived_on: day.nullish(),
  notes: z.string().trim().max(2000).nullish(),
});

export const tripSchema = z
  .object({
    id: z.union([z.literal(""), z.uuid()]).optional().default(""),
    title: z.string().trim().min(1, "Give the trip a name").max(120),
    description: z.string().trim().max(2000).optional().default(""),
    start_date: day.optional().default(""),
    end_date: day.optional().default(""),
    is_public: z.boolean().optional().default(false),
    stops: z.array(stopSchema).min(1, "Add at least one place").max(100),
  })
  .refine((t) => !t.start_date || !t.end_date || t.end_date >= t.start_date, {
    message: "The trip ends before it starts",
    path: ["end_date"],
  });

export type TripInput = z.infer<typeof tripSchema>;
