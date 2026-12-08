import { z } from "zod";
import {
  EDUCATION_LEVELS,
  GHANA_REGIONS,
  LOCATION_TYPES,
  MAX_CITY_LENGTH,
  MAX_HOURLY_RATE,
  PAY_CURRENCIES,
  WORK_TYPES,
} from "./labels";

export const MAX_JOB_TITLE_LENGTH = 150;
export const MAX_JOB_DESCRIPTION_LENGTH = 10000;

const blankToNull = (value: string) => (value === "" ? null : value);

/** A required hourly rate. A blank field gives the "Enter..." message, not a number error. */
function requiredHourlyRate(label: string) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : Number(value)),
    z
      .number({ error: `Enter the ${label} hourly rate as a number.` })
      .min(0, `The ${label} rate cannot be negative.`)
      .max(MAX_HOURLY_RATE, `Rates must be ${MAX_HOURLY_RATE} or less.`),
  );
}

/** Form-level rules for a job post. Everything except the education level is required. */
export const jobPostSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Enter a job title.")
      .max(MAX_JOB_TITLE_LENGTH, `Job title must be ${MAX_JOB_TITLE_LENGTH} characters or fewer.`),
    description: z
      .string()
      .trim()
      .min(1, "Describe the role.")
      .max(
        MAX_JOB_DESCRIPTION_LENGTH,
        `Description must be ${MAX_JOB_DESCRIPTION_LENGTH} characters or fewer.`,
      ),
    locationType: z.enum(LOCATION_TYPES, { error: "Choose a region, or remote from anywhere." }),
    region: z.preprocess(
      (value) => (value === "" || value == null ? null : value),
      z.enum(GHANA_REGIONS, { error: "Choose a region from the list." }).nullable(),
    ),
    city: z
      .string()
      .trim()
      .max(MAX_CITY_LENGTH, `City or district must be ${MAX_CITY_LENGTH} characters or fewer.`)
      .transform(blankToNull),
    payMin: requiredHourlyRate("minimum"),
    payMax: requiredHourlyRate("maximum"),
    payCurrency: z.enum(PAY_CURRENCIES, { error: "Choose USD or GBP." }),
    workTypes: z
      .array(z.enum(WORK_TYPES, { error: "Choose a valid work type." }))
      .min(1, "Choose at least one work type.")
      .transform((types) => [...new Set(types)]),
    minEducation: z.preprocess(
      (value) => (value === "" || value == null ? null : value),
      z.enum(EDUCATION_LEVELS, { error: "Choose a valid education level." }).nullable(),
    ),
  })
  .superRefine((value, ctx) => {
    if (value.locationType === "region" && value.region === null) {
      ctx.addIssue({ code: "custom", message: "Choose a region.", path: ["region"] });
    }
    if (value.payMin > value.payMax) {
      ctx.addIssue({
        code: "custom",
        message: "The maximum must be the same as or higher than the minimum.",
        path: ["payMax"],
      });
    }
  });

export type JobPostInput = z.infer<typeof jobPostSchema>;
