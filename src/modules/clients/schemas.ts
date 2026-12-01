import { z } from "zod";

export const MAX_ORGANIZATION_NAME_LENGTH = 200;
export const MAX_COUNTRY_LENGTH = 100;

/** Form-level rules for a client organisation. Blank country becomes null. */
export const organizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your organisation's name.")
    .max(
      MAX_ORGANIZATION_NAME_LENGTH,
      `Organisation name must be ${MAX_ORGANIZATION_NAME_LENGTH} characters or fewer.`,
    ),
  country: z
    .string()
    .trim()
    .max(MAX_COUNTRY_LENGTH, `Country must be ${MAX_COUNTRY_LENGTH} characters or fewer.`)
    .transform((value) => (value === "" ? null : value)),
});

export type OrganizationInput = z.infer<typeof organizationSchema>;
