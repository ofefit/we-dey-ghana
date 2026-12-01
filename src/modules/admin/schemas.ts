import { z } from "zod";

export const REVIEW_DECISIONS = ["approve", "reject"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const MAX_REVIEW_NOTE_LENGTH = 500;

/** Input for an admin decision on a pending talent profile. Blank notes become null. */
export const reviewDecisionSchema = z.object({
  talentId: z.uuid({ error: "This profile could not be found. Refresh the page and try again." }),
  decision: z.enum(REVIEW_DECISIONS, { error: "Choose approve or reject." }),
  reason: z
    .string()
    .trim()
    .max(MAX_REVIEW_NOTE_LENGTH, `Keep the note to ${MAX_REVIEW_NOTE_LENGTH} characters or fewer.`)
    .transform((value) => (value === "" ? null : value)),
});

export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;

/** Input for an admin decision on a submitted job post. Blank notes become null. */
export const jobReviewSchema = z.object({
  jobId: z.uuid({ error: "This role could not be found. Refresh the page and try again." }),
  decision: z.enum(REVIEW_DECISIONS, { error: "Choose approve or reject." }),
  reason: z
    .string()
    .trim()
    .max(MAX_REVIEW_NOTE_LENGTH, `Keep the note to ${MAX_REVIEW_NOTE_LENGTH} characters or fewer.`)
    .transform((value) => (value === "" ? null : value)),
});

export type JobReviewInput = z.infer<typeof jobReviewSchema>;
