import { z } from "zod";

export const MAX_JOB_TITLE_LENGTH = 150;
export const MAX_JOB_DESCRIPTION_LENGTH = 10000;

/** Form-level rules for a job post. Both fields are required. */
export const jobPostSchema = z.object({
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
});

export type JobPostInput = z.infer<typeof jobPostSchema>;
