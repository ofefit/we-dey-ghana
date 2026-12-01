"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { organizationSchema } from "./schemas";

export type OrganizationFormState =
  | { error?: string; fieldErrors?: Record<string, string>; message?: string; savedAt?: number }
  | undefined;

const SIGN_IN_REQUIRED = "Please sign in again to continue.";
const EMPLOYERS_ONLY = "Only employer accounts can set up an organisation.";
const SAVE_FAILED = "We could not save your organisation. Please try again.";
const DUPLICATE = "An organisation already exists for this account. Refresh the page and try again.";

/** Logs the error code or type only. Never logs names, countries, or account details. */
function logFailure(action: string, detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[clients] ${action} failed: ${kind}`);
}

/**
 * Creates or updates the signed-in employer's organisation. Each employer has one.
 * Row-level security limits writes to the caller's own row, and this action also
 * checks the account is an employer.
 */
export async function saveOrganizationAction(
  _previous: OrganizationFormState,
  formData: FormData,
): Promise<OrganizationFormState> {
  const parsed = organizationSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    country: String(formData.get("country") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: SIGN_IN_REQUIRED };

    const { data: account, error: roleError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (roleError) {
      logFailure("role-read", roleError);
      return { error: SAVE_FAILED };
    }
    if (account?.role !== "client") return { error: EMPLOYERS_ONLY };

    const { data: existing, error: readError } = await supabase
      .from("client_organizations")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (readError) {
      logFailure("organization-read", readError);
      return { error: SAVE_FAILED };
    }

    if (existing) {
      const { error } = await supabase
        .from("client_organizations")
        .update({ name: parsed.data.name, country: parsed.data.country })
        .eq("id", existing.id);
      if (error) {
        logFailure("organization-update", error);
        return { error: SAVE_FAILED };
      }
    } else {
      const { error } = await supabase
        .from("client_organizations")
        .insert({ owner_id: user.id, name: parsed.data.name, country: parsed.data.country });
      if (error) {
        logFailure("organization-insert", error);
        // 23505 is a unique violation: a second save raced the first.
        return { error: error.code === "23505" ? DUPLICATE : SAVE_FAILED };
      }
    }
  } catch (err) {
    logFailure("organization-save", err);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/organization");
  return { message: "Organisation saved.", savedAt: Date.now() };
}
