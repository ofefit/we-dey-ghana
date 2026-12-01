"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { jobPostSchema } from "./schemas";

export type JobFormState =
  | { error?: string; fieldErrors?: Record<string, string>; message?: string }
  | undefined;

const SIGN_IN_REQUIRED = "Please sign in again to continue.";
const EMPLOYERS_ONLY = "Only employer accounts can post roles.";
const ORG_REQUIRED = "Set up your organisation before posting a role.";
const SAVE_FAILED = "We could not save this role. Please try again.";
const NOT_EDITABLE = "This role can no longer be edited.";
const SUBMIT_FAILED = "We could not submit this role. Please try again.";
const NOT_SUBMITTABLE = "This role cannot be submitted. Refresh the page to see its current status.";

const jobIdSchema = z.uuid();

/** Logs the error code or type only. Never logs titles, descriptions, or account details. */
function logFailure(action: string, detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[jobs] ${action} failed: ${kind}`);
}

/**
 * Creates a new draft role, or updates an existing draft, for the signed-in
 * employer. Only drafts and roles in review can be changed. Open and closed
 * roles are read-only.
 */
export async function saveJobPostAction(
  _previous: JobFormState,
  formData: FormData,
): Promise<JobFormState> {
  const parsed = jobPostSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const rawJobId = String(formData.get("jobId") ?? "");
  const jobId = rawJobId === "" ? null : jobIdSchema.safeParse(rawJobId);
  if (jobId && !jobId.success) {
    return { error: NOT_EDITABLE };
  }

  let savedId: string;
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

    const { data: org, error: orgError } = await supabase
      .from("client_organizations")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (orgError) {
      logFailure("organisation-read", orgError);
      return { error: SAVE_FAILED };
    }
    if (!org) return { error: ORG_REQUIRED };

    if (jobId) {
      const { data: updated, error } = await supabase
        .from("job_posts")
        .update({ title: parsed.data.title, description: parsed.data.description })
        .eq("id", jobId.data)
        .eq("client_org_id", org.id)
        .in("status", ["draft", "pending_review"])
        .select("id");
      if (error) {
        logFailure("job-update", error);
        return { error: SAVE_FAILED };
      }
      if (!updated || updated.length === 0) return { error: NOT_EDITABLE };
      savedId = jobId.data;
    } else {
      const { data: created, error } = await supabase
        .from("job_posts")
        .insert({
          client_org_id: org.id,
          title: parsed.data.title,
          description: parsed.data.description,
        })
        .select("id")
        .single();
      if (error || !created) {
        logFailure("job-insert", error);
        return { error: SAVE_FAILED };
      }
      savedId = created.id;
    }
  } catch (err) {
    logFailure("job-save", err);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/jobs");
  revalidatePath(`/jobs/${savedId}`);
  // redirect() throws by design, so it sits outside the try block above.
  redirect(`/jobs/${savedId}`);
}

/** Sends a draft role to the admin review queue. */
export async function submitJobPostAction(
  _previous: JobFormState,
  formData: FormData,
): Promise<JobFormState> {
  const jobId = jobIdSchema.safeParse(String(formData.get("jobId") ?? ""));
  if (!jobId.success) return { error: NOT_SUBMITTABLE };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("submit_job_post", { p_job_id: jobId.data });
    if (error) {
      logFailure("job-submit", error);
      return { error: SUBMIT_FAILED };
    }
    if (data === "unavailable") return { error: NOT_SUBMITTABLE };
  } catch (err) {
    logFailure("job-submit", err);
    return { error: SUBMIT_FAILED };
  }

  revalidatePath("/jobs");
  revalidatePath(`/jobs/${jobId.data}`);
  return { message: "Submitted. Our team reviews roles before they go live." };
}
