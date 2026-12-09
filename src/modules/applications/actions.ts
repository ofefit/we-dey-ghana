"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { notifyApplicationDecision, notifyApplicationReceived } from "@/modules/notifications/notify";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { EMPLOYER_DECISIONS } from "./labels";

export type ApplicationFormState = { error?: string; message?: string } | undefined;

const SIGN_IN_REQUIRED = "Please sign in again to continue.";
const NOT_APPROVED = "Your talent profile must be approved before you can apply.";
const ALREADY_APPLIED = "You have already applied for this role.";
const NOT_OPEN = "This role is no longer open to applications.";
const UPDATE_FAILED = "We could not update this application. Please try again.";
const APPLY_FAILED = "We could not send your application. Please try again.";

const idSchema = z.uuid();
const decisionSchema = z.enum(EMPLOYER_DECISIONS);

/** Logs the error code or type only. Never logs names, resumes, or message content. */
function logFailure(action: string, detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[applications] ${action} failed: ${kind}`);
}

/** Talent applies to an open role. The database also requires an approved profile and an open role. */
export async function applyToJobAction(
  _previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const jobId = idSchema.safeParse(String(formData.get("jobId") ?? ""));
  if (!jobId.success) return { error: NOT_OPEN };

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: SIGN_IN_REQUIRED };

    const { data: talent, error: talentError } = await supabase
      .from("talent_profiles")
      .select("id, status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (talentError) {
      logFailure("talent-read", talentError);
      return { error: APPLY_FAILED };
    }
    if (!talent || talent.status !== "approved") return { error: NOT_APPROVED };

    const { error } = await supabase
      .from("applications")
      .insert({ job_post_id: jobId.data, talent_id: talent.id });
    if (error) {
      logFailure("apply", error);
      if (error.code === "23505") return { error: ALREADY_APPLIED };
      // The row-level rule rejects applications to roles that are not open.
      if (error.code === "42501") return { error: NOT_OPEN };
      return { error: APPLY_FAILED };
    }
  } catch (err) {
    logFailure("apply", err);
    return { error: APPLY_FAILED };
  }

  await notifyApplicationReceived(jobId.data);
  revalidatePath(`/jobs/${jobId.data}`);
  revalidatePath("/applications");
  return { message: "Application sent. The employer will be in touch if they want to move forward." };
}

/** Talent withdraws their own application while it is still applied or shortlisted. */
export async function withdrawApplicationAction(
  _previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const applicationId = idSchema.safeParse(String(formData.get("applicationId") ?? ""));
  const jobId = idSchema.safeParse(String(formData.get("jobId") ?? ""));
  if (!applicationId.success) return { error: UPDATE_FAILED };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("applications")
      .update({ status: "withdrawn" })
      .eq("id", applicationId.data)
      .select("id");
    if (error) {
      logFailure("withdraw", error);
      return { error: UPDATE_FAILED };
    }
    if (!data || data.length === 0) return { error: UPDATE_FAILED };
  } catch (err) {
    logFailure("withdraw", err);
    return { error: UPDATE_FAILED };
  }

  if (jobId.success) revalidatePath(`/jobs/${jobId.data}`);
  revalidatePath("/applications");
  return { message: "Application withdrawn." };
}

/** Employer shortlists, rejects, or marks an applicant as hired, for roles they own. */
export async function decideApplicationAction(
  _previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const applicationId = idSchema.safeParse(String(formData.get("applicationId") ?? ""));
  const jobId = idSchema.safeParse(String(formData.get("jobId") ?? ""));
  const decision = decisionSchema.safeParse(String(formData.get("decision") ?? ""));
  if (!applicationId.success || !decision.success) return { error: UPDATE_FAILED };

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("applications")
      .update({ status: decision.data })
      .eq("id", applicationId.data)
      .select("id");
    if (error) {
      logFailure("decide", error);
      return { error: UPDATE_FAILED };
    }
    if (!data || data.length === 0) {
      return { error: "This application can no longer be changed." };
    }
  } catch (err) {
    logFailure("decide", err);
    return { error: UPDATE_FAILED };
  }

  await notifyApplicationDecision(applicationId.data, decision.data);
  if (jobId.success) revalidatePath(`/jobs/${jobId.data}`);
  return { message: "Saved." };
}
