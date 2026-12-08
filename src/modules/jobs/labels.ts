/** Options and display text for job post details. Shared by forms, pages, and rules. */

export const LOCATION_TYPES = ["region", "remote"] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

/** Ghana's 16 regions. Candidates see the region, never a street address. */
export const GHANA_REGIONS = [
  "Greater Accra",
  "Ashanti",
  "Western",
  "Western North",
  "Central",
  "Eastern",
  "Volta",
  "Oti",
  "Northern",
  "Savannah",
  "North East",
  "Upper East",
  "Upper West",
  "Bono",
  "Bono East",
  "Ahafo",
] as const;

export const WORK_TYPES = ["full_time", "part_time", "contract"] as const;
export type WorkType = (typeof WORK_TYPES)[number];
export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
};

export const EDUCATION_LEVELS = ["secondary", "diploma", "degree", "postgraduate"] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export const EDUCATION_LABELS: Record<EducationLevel, string> = {
  secondary: "Secondary school",
  diploma: "Diploma or certificate",
  degree: "Bachelor's degree",
  postgraduate: "Postgraduate degree",
};

/** USD only for now. Other currencies can be added later. */
export const PAY_CURRENCIES = ["USD"] as const;
export type PayCurrency = (typeof PAY_CURRENCIES)[number];

export const MAX_CITY_LENGTH = 100;
export const MAX_HOURLY_RATE = 1000;

type LocationFields = { location_type: string; region: string | null; city: string | null };

/** "Remote, from anywhere" or "Kumasi, Ashanti" or "Ashanti". */
export function formatJobLocation(job: LocationFields): string {
  if (job.location_type === "remote") return "Remote, from anywhere";
  if (job.region && job.city) return `${job.city}, ${job.region}`;
  return job.region ?? "Location not set";
}

/** "USD 20 to 30 per hour", or null when no pay range was entered. */
export function formatPayRange(
  min: number | string | null,
  max: number | string | null,
  currency: string | null,
): string | null {
  if (min === null || max === null || currency === null) return null;
  return `${currency} ${Number(min)} to ${Number(max)} per hour`;
}

export function formatWorkTypes(types: string[]): string {
  const labels = types.flatMap((type) =>
    type in WORK_TYPE_LABELS ? [WORK_TYPE_LABELS[type as WorkType]] : [],
  );
  return labels.length > 0 ? labels.join(", ") : "Not stated";
}
