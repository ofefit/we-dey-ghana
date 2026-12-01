import { z } from "zod";

export const AVAILABILITY_OPTIONS = ["full_time", "part_time", "contract"] as const;

const MAX_HOURLY_RATE_USD = 1000;

/** Form-level rules for the talent profile. Blank optional fields become null. */
export const talentProfileSchema = z.object({
  headline: z
    .string()
    .trim()
    .max(150, "Headline must be 150 characters or fewer.")
    .transform((value) => (value === "" ? null : value)),
  bio: z
    .string()
    .trim()
    .max(3000, "Bio must be 3000 characters or fewer.")
    .transform((value) => (value === "" ? null : value)),
  availability: z.preprocess(
    (value) => (value === "" ? null : value),
    z.enum(AVAILABILITY_OPTIONS, { error: "Choose an availability option." }).nullable(),
  ),
  hourlyRate: z.preprocess(
    (value) => (value === "" || value == null ? null : Number(value)),
    z
      .number({ error: "Enter your rate as a number." })
      .min(0, "Rate cannot be negative.")
      .max(MAX_HOURLY_RATE_USD, `Rate must be ${MAX_HOURLY_RATE_USD} USD or less.`)
      .nullable(),
  ),
});

export type TalentProfileInput = z.infer<typeof talentProfileSchema>;
