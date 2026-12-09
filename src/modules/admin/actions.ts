"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { notifyJobReviewed, notifyTalentReviewed } from "@/modules/notifications/notify";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { jobReviewSchema, reviewDecisionSchema } from "./schemas";

export type ReviewFormState = { error?: string; message?: string } | undefined;

const REVIEW_FAILED = "We could not save that decision. Please try again.";
const NO_PERMISSION = "You do not have permission to review profiles.";
const NOT_PENDING = "This profile is no longer waiting for review.";

/** Logs the error code or type only. Never logs names, notes, or profile content. */
function logFailure(detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[admin] review-talent-profile failed: ${kind}`);
}

/**
 * Approves or rejects a talent profile that is waiting for review.
 * The database function checks that the caller is an admin, so this action
 * is safe even if the page guard is bypassed.
 */
export async function reviewTalentProfileAction(
  _previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const parsed = reviewDecisionSchema.safeParse({
    talentId: String(formData.get("talentId") ?? ""),
    decision: String(formData.get("decision") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });
  if (!parsed.success) {
    const firstMessage = Object.values(fieldErrorsFrom(parsed.error))[0];
    return { error: firstMessage ?? "Please check the decision and try again." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("review_talent_profile", {
      p_talent_id: parsed.data.talentId,
      p_decision: parsed.data.decision,
      p_reason: parsed.data.reason,
    });

    if (error) {
      logFailure(error);
      return { error: error.code === "42501" ? NO_PERMISSION : REVIEW_FAILED };
    }
    if (data === "not_pending") {
      revalidatePath("/admin");
      return { error: NOT_PENDING };
    }

    await notifyTalentReviewed(parsed.data.talentId, parsed.data.decision);
    revalidatePath("/admin");
    return { message: data === "approved" ? "Profile approved." : "Profile rejected." };
  } catch (err) {
    logFailure(err);
    return { error: REVIEW_FAILED };
  }
}

/**
 * Approves a submitted job post (it goes open) or sends it back to draft.
 * The database function checks that the caller is an admin.
 */
export async function reviewJobPostAction(
  _previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const parsed = jobReviewSchema.safeParse({
    jobId: String(formData.get("jobId") ?? ""),
    decision: String(formData.get("decision") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });
  if (!parsed.success) {
    const firstMessage = Object.values(fieldErrorsFrom(parsed.error))[0];
    return { error: firstMessage ?? "Please check the decision and try again." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("review_job_post", {
      p_job_id: parsed.data.jobId,
      p_decision: parsed.data.decision,
      p_reason: parsed.data.reason,
    });

    if (error) {
      logJobFailure(error);
      return { error: error.code === "42501" ? NO_PERMISSION : REVIEW_FAILED };
    }

    revalidatePath("/admin");
    revalidatePath("/jobs");
    if (data === "not_pending") return { error: "This role is no longer waiting for review." };
    await notifyJobReviewed(parsed.data.jobId, parsed.data.decision);
    return {
      message:
        data === "open"
          ? "Role approved. Talent can now see it."
          : "Role sent back to the employer as a draft.",
    };
  } catch (err) {
    logJobFailure(err);
    return { error: REVIEW_FAILED };
  }
}

function logJobFailure(detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[admin] review-job-post failed: ${kind}`);
}
