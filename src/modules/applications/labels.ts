/** Application statuses and the text shown for each. */

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  rejected: "Not moving forward",
  withdrawn: "Withdrawn",
  hired: "Hired",
};

/** Decisions an employer can make on an applicant. */
export const EMPLOYER_DECISIONS = ["shortlisted", "rejected", "hired"] as const;
export type EmployerDecision = (typeof EMPLOYER_DECISIONS)[number];

export const EMPLOYER_DECISION_LABELS: Record<EmployerDecision, string> = {
  shortlisted: "Shortlist",
  rejected: "Not moving forward",
  hired: "Mark as hired",
};
